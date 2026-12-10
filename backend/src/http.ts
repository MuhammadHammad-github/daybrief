import type { ErrorRequestHandler } from "express";

export class HttpError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

// Validates a required string from the request body.
export function str(value: unknown, field: string, max = 2000): string {
  if (typeof value !== "string" || !value.trim()) throw new HttpError(400, `${field} is required`);
  if (value.length > max) throw new HttpError(400, `${field} is too long (max ${max})`);
  return value.trim();
}

export const errorHandler: ErrorRequestHandler = (err, _req, res, _next) => {
  if (err instanceof HttpError) return res.status(err.status).json({ error: err.message });
  if (err?.code === "P2002") return res.status(409).json({ error: "Already exists" }); // unique constraint
  if (err?.code === "P2025") return res.status(404).json({ error: "Not found" }); // record missing
  if (err?.status >= 400 && err?.status < 500) return res.status(err.status).json({ error: err.message }); // e.g. bad JSON
  console.error(err);
  res.status(500).json({ error: "Internal server error" });
};
