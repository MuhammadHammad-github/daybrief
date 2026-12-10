import { randomBytes, scrypt, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";
import type { RequestHandler, Response } from "express";
import jwt from "jsonwebtoken";
import { prisma } from "./db.js";
import { HttpError } from "./http.js";
import type { Role } from "./generated/prisma/client.js";

declare global {
  namespace Express {
    interface Request {
      userId: string;
    }
  }
}

const scryptAsync = promisify(scrypt) as (
  pw: string,
  salt: string,
  len: number,
) => Promise<Buffer>;

export async function hashPassword(password: string) {
  const salt = randomBytes(16).toString("hex");
  const key = await scryptAsync(password, salt, 64);
  return `${salt}:${key.toString("hex")}`;
}

export async function verifyPassword(password: string, stored: string) {
  const [salt, hash] = stored.split(":");
  const key = await scryptAsync(password, salt, 64);
  return timingSafeEqual(key, Buffer.from(hash, "hex"));
}

const SESSION_DAYS = 7;

// Logs the user in by putting a signed token in a cookie.
// httpOnly: page JavaScript can't read it, so an XSS bug can't steal it.
// sameSite lax: browsers won't send it on POST/PATCH/DELETE from other sites, which blocks CSRF.
export function setSessionCookie(res: Response, userId: string) {
  const token = jwt.sign({ sub: userId }, process.env.JWT_SECRET!, { expiresIn: `${SESSION_DAYS}d` });
  res.cookie("token", token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production", // https only in production
    maxAge: SESSION_DAYS * 86_400_000,
    path: "/",
  });
}

export function clearSessionCookie(res: Response) {
  res.clearCookie("token", { path: "/" });
}

// Links we email ("verify your address", "reset your password") carry a signed token instead of a DB row.
// Each purpose signs with its own key, so a link token can't be used as a login cookie or vice versa.
// Reset links also mix in the current password hash: once the password changes, every old reset link dies.
type LinkPurpose = "verify" | "reset";
const linkKey = (purpose: LinkPurpose, extra: string) => `${process.env.JWT_SECRET}:${purpose}:${extra}`;

export const signLinkToken = (purpose: LinkPurpose, userId: string, extra = "") =>
  jwt.sign({ sub: userId }, linkKey(purpose, extra), { expiresIn: purpose === "reset" ? "1h" : "3d" });

/** The user id inside a link token (unverified: only to look up what `extra` should be). */
export const peekLinkToken = (token: string) => (jwt.decode(token) as jwt.JwtPayload | null)?.sub;

export function readLinkToken(purpose: LinkPurpose, token: string, extra = "") {
  try {
    return (jwt.verify(token, linkKey(purpose, extra)) as jwt.JwtPayload).sub!;
  } catch {
    throw new HttpError(400, `This ${purpose === "reset" ? "reset" : "verification"} link is invalid or has expired.`);
  }
}

// Reads the "token" cookie set at login.
export const requireAuth: RequestHandler = (req, _res, next) => {
  const token = req.headers.cookie?.match(/(?:^|;\s*)token=([^;]+)/)?.[1];
  if (!token) throw new HttpError(401, "Not logged in");
  try {
    req.userId = (
      jwt.verify(token, process.env.JWT_SECRET!) as jwt.JwtPayload
    ).sub!;
  } catch {
    throw new HttpError(401, "Invalid or expired token");
  }
  next();
};

// Throws 404 if the user isn't in the workspace (don't reveal it exists), 403 if not an admin when required.
// Returns the membership with its workspace (routes need e.g. workspace.timezone).
export async function requireMember(
  userId: string,
  workspaceId: string,
  role?: Role,
) {
  const membership = await prisma.membership.findUnique({
    where: {
      user_id_workspace_id: { user_id: userId, workspace_id: workspaceId },
    },
    include: { workspace: true },
  });
  if (!membership) throw new HttpError(404, "Workspace not found");
  if (role === "ADMIN" && membership.role !== "ADMIN")
    throw new HttpError(403, "Admins only");
  return membership;
}
