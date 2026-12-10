import { Router } from "express";
import { rateLimit } from "express-rate-limit";
import { prisma } from "../db.js";
import {
  clearSessionCookie,
  hashPassword,
  peekLinkToken,
  readLinkToken,
  requireAuth,
  setSessionCookie,
  signLinkToken,
  verifyPassword,
} from "../auth.js";
import { HttpError, str } from "../http.js";
import { APP_URL, sendEmail } from "../email.js";

export const authRouter = Router();

// Slows down password guessing: 10 failed logins per email per 15 minutes (successful ones don't count).
// Keyed by email, not IP, on purpose: behind the Next.js proxy every request comes from the proxy's
// address, and the X-Forwarded-For header is whatever the client sends, so IPs can't be trusted here.
// ponytail: in-memory counter, per server process. Use a Redis store if you run several instances.
// Trade-off: someone could lock a victim out for 15 minutes by failing on purpose. Add a per-IP limit
// once you deploy behind a host that sets a trustworthy client IP header.
const loginLimiter = rateLimit({
  windowMs: 15 * 60_000,
  limit: 10,
  skipSuccessfulRequests: true,
  keyGenerator: (req) => String(req.body?.email ?? "").trim().toLowerCase(),
  standardHeaders: "draft-8", // tells clients how long to wait (RateLimit / Retry-After headers)
  legacyHeaders: false,
  validate: { xForwardedForHeader: false }, // we don't use IPs, so skip that warning
  message: { error: "Too many failed login attempts. Try again in 15 minutes." },
});

// Endpoints that send an email: at most 5 an hour per account, so nobody can use us to flood an inbox.
const emailLimiter = rateLimit({
  windowMs: 60 * 60_000,
  limit: 5,
  keyGenerator: (req) => req.userId ?? String(req.body?.email ?? "").trim().toLowerCase(),
  standardHeaders: "draft-8",
  legacyHeaders: false,
  validate: { xForwardedForHeader: false },
  message: { error: "Too many emails requested. Try again in an hour." },
});

function newPassword(value: unknown) {
  const password = str(value, "password", 200);
  if (password.length < 8) throw new HttpError(400, "password must be at least 8 characters");
  return password;
}

function sendVerificationEmail(user: { id: string; name: string; email: string }) {
  return sendEmail(
    user.email,
    "Verify your email for Daybrief",
    `Hi ${user.name},\n\nConfirm this is your email address so you can join the workspaces you're invited to:\n\n` +
      `${APP_URL}/verify-email?token=${signLinkToken("verify", user.id)}\n\nThe link works for 3 days.\n\n— Daybrief`,
  ).catch((err) => console.error(`Verification email to ${user.email} failed:`, err));
}

authRouter.post("/register", async (req, res) => {
  const email = str(req.body?.email, "email", 254).toLowerCase();
  const name = str(req.body?.name, "name", 100);
  const password = newPassword(req.body?.password);

  const user = await prisma.user.create({
    data: { email, name, password_hash: await hashPassword(password) },
  });
  await sendVerificationEmail(user);
  setSessionCookie(res, user.id);
  res.status(201).json(user);
});

// The link from the verification email. No login needed: it may be opened on another device.
authRouter.post("/verify", async (req, res) => {
  const userId = readLinkToken("verify", str(req.body?.token, "token", 2000));
  const user = await prisma.user.update({ where: { id: userId }, data: { email_verified: true } });
  res.json(user);
});

authRouter.post("/resend-verification", requireAuth, emailLimiter, async (req, res) => {
  const user = await prisma.user.findUniqueOrThrow({ where: { id: req.userId } });
  if (!user.email_verified) await sendVerificationEmail(user);
  res.status(204).end();
});

// Always 204, whether or not the account exists, so this can't be used to find out who has one.
authRouter.post("/forgot-password", emailLimiter, async (req, res) => {
  const email = str(req.body?.email, "email", 254).toLowerCase();
  const user = await prisma.user.findUnique({ where: { email }, omit: { password_hash: false } });
  if (user) {
    await sendEmail(
      user.email,
      "Reset your Daybrief password",
      `Hi ${user.name},\n\nSomeone (hopefully you) asked to reset your password. Choose a new one here:\n\n` +
        `${APP_URL}/reset-password?token=${signLinkToken("reset", user.id, user.password_hash)}\n\n` +
        `The link works for 1 hour. If you didn't ask for this, ignore this email.\n\n— Daybrief`,
    ).catch((err) => console.error(`Reset email to ${user.email} failed:`, err));
  }
  res.status(204).end();
});

authRouter.post("/reset-password", async (req, res) => {
  const token = str(req.body?.token, "token", 2000);
  const password = newPassword(req.body?.password);
  const found = await prisma.user.findUnique({ where: { id: peekLinkToken(token) ?? "" }, omit: { password_hash: false } });
  readLinkToken("reset", token, found?.password_hash ?? "none"); // throws 400 if forged, expired or already used
  const user = await prisma.user.update({
    where: { id: found!.id },
    // the reset link reached their inbox, which proves the address too
    data: { password_hash: await hashPassword(password), email_verified: true },
  });
  setSessionCookie(res, user.id);
  res.json(user);
});

authRouter.post("/login", loginLimiter, async (req, res) => {
  const email = str(req.body?.email, "email").toLowerCase();
  const password = str(req.body?.password, "password");

  const user = await prisma.user.findUnique({ where: { email }, omit: { password_hash: false } });
  if (!user || !(await verifyPassword(password, user.password_hash))) {
    throw new HttpError(401, "Wrong email or password");
  }
  const { password_hash, ...safeUser } = user;
  setSessionCookie(res, user.id);
  res.json(safeUser);
});

authRouter.post("/logout", (_req, res) => {
  clearSessionCookie(res);
  res.status(204).end();
});

authRouter.get("/me", requireAuth, async (req, res) => {
  const user = await prisma.user.findUnique({ where: { id: req.userId } });
  if (!user) throw new HttpError(404, "User not found");
  res.json(user);
});
