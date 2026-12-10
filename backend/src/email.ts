import nodemailer from "nodemailer";

// Plain SMTP, so any provider works (Mailpit locally; Resend, Brevo, SES, Gmail... in production).
// Switching provider = changing SMTP_* in .env, no code changes.
const transport = nodemailer.createTransport({
  host: process.env.SMTP_HOST,
  port: Number(process.env.SMTP_PORT) || 587,
  secure: Number(process.env.SMTP_PORT) === 465, // 465 = TLS from the start; others upgrade via STARTTLS
  auth: process.env.SMTP_USER ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS } : undefined,
});

export const APP_URL = process.env.APP_URL ?? "http://localhost:3000";

export async function sendEmail(to: string, subject: string, text: string) {
  if (!process.env.SMTP_HOST) {
    console.log(`[email skipped: SMTP_HOST not set] to=${to} subject="${subject}"`);
    return;
  }
  await transport.sendMail({ from: process.env.MAIL_FROM ?? "Daybrief <no-reply@localhost>", to, subject, text });
}
