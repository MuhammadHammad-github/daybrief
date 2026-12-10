// End-to-end check of the whole API against a running server, a real database and Mailpit.
//   1. docker compose up / start Postgres + Mailpit (SMTP on :1025, inbox API on :8025)
//   2. npm run dev            (the API on :4000)
//   3. npm run test:e2e       (API_URL=http://localhost:3000/api to go through the Next.js proxy instead)
// Creates its own users/workspaces (tagged with a timestamp) and deletes them at the end.
import "dotenv/config";
import assert from "node:assert/strict";
import { prisma } from "../src/db.js";
import { sendDueReminders } from "../src/reminders.js";
import { sendDueSummaries } from "../src/summary.js";

const base = process.env.API_URL ?? "http://localhost:4000";
const mailpit = process.env.MAILPIT_URL ?? "http://localhost:8025";
const tag = Date.now();
const created: string[] = []; // workspace ids to delete at the end
const extraEmails: string[] = []; // other test users to delete at the end
const aliceEmail = `e2e-alice-${tag}@test.dev`, bobEmail = `e2e-bob-${tag}@test.dev`;

type Mail = { ID: string; Subject: string };
/** Emails Mailpit has caught for an address, newest first. */
async function inbox(to: string): Promise<Mail[]> {
  await new Promise((r) => setTimeout(r, 300)); // give Mailpit a moment to store it
  const res = await fetch(`${mailpit}/api/v1/search?query=${encodeURIComponent(`to:"${to}"`)}`);
  return (await res.json()).messages;
}
/** The ?token=... from the newest email to `to` whose subject matches. */
async function linkToken(to: string, subject: RegExp) {
  const mail = (await inbox(to)).find((m) => subject.test(m.Subject));
  assert.ok(mail, `no email matching ${subject} for ${to}`);
  const { Text } = await (await fetch(`${mailpit}/api/v1/message/${mail.ID}`)).json();
  return Text.match(/token=([\w.-]+)/)[1] as string;
}

// `cookie` is the "token=..." pair from a login response, sent back like a browser would.
async function call(method: string, path: string, cookie?: string, body?: unknown) {
  const r = await fetch(base + path, {
    method,
    redirect: "manual",
    headers: { "content-type": "application/json", ...(cookie && { cookie }) },
    body: body ? JSON.stringify(body) : undefined,
  });
  const text = await r.text();
  const setCookie = r.headers.getSetCookie()[0];
  return { status: r.status, body: text ? JSON.parse(text) : null, setCookie, cookie: setCookie?.split(";")[0] };
}

try {
  // --- register / login / sessions ---
  let r = await call("POST", "/auth/register", undefined, { email: aliceEmail, name: "Alice", password: "password123" });
  assert.equal(r.status, 201); assert.equal(r.body.password_hash, undefined); assert.equal(r.body.token, undefined);
  assert.equal(r.body.email_verified, false);
  assert.match(r.setCookie!, /HttpOnly/i); assert.match(r.setCookie!, /SameSite=Lax/i);
  assert.equal((await call("POST", "/auth/register", undefined, { email: aliceEmail, name: "A", password: "password123" })).status, 409);
  assert.equal((await call("POST", "/auth/login", undefined, { email: aliceEmail, password: "wrongpass" })).status, 401);
  r = await call("POST", "/auth/login", undefined, { email: aliceEmail, password: "password123" });
  assert.equal(r.status, 200); assert.equal(r.body.password_hash, undefined);
  let alice = r.cookie!;
  assert.equal((await call("GET", "/auth/me", alice)).body.email, aliceEmail);
  assert.equal((await call("GET", "/workspaces")).status, 401);
  assert.equal((await call("GET", "/workspaces", alice.slice(0, -3) + "xyz")).status, 401); // tampered cookie

  // --- login rate limit: 10 failed tries per email, then blocked even with the right password ---
  const target = `e2e-target-${tag}@test.dev`;
  extraEmails.push(target);
  await call("POST", "/auth/register", undefined, { email: target, name: "T", password: "password123" });
  for (let i = 0; i < 10; i++) {
    assert.equal((await call("POST", "/auth/login", undefined, { email: target, password: "wrong" })).status, 401);
  }
  r = await call("POST", "/auth/login", undefined, { email: target.toUpperCase(), password: "password123" });
  assert.equal(r.status, 429); assert.match(r.body.error, /Too many/); // same account, any casing
  r = await call("POST", "/auth/login", undefined, { email: aliceEmail, password: "password123" });
  assert.equal(r.status, 200); // other accounts unaffected

  r = await call("POST", "/auth/logout", alice);
  assert.equal(r.status, 204); assert.match(r.setCookie!, /token=;/); // logout clears the cookie

  // --- email verification ---
  assert.equal((await call("POST", "/auth/verify", undefined, { token: "nonsense" })).status, 400);
  const verifyToken = await linkToken(aliceEmail, /Verify your email/);
  assert.equal((await call("GET", "/auth/me", `token=${verifyToken}`)).status, 401); // a link token isn't a login
  r = await call("POST", "/auth/verify", undefined, { token: verifyToken });
  assert.equal(r.status, 200); assert.equal(r.body.email_verified, true);
  assert.equal((await call("POST", "/auth/resend-verification")).status, 401);

  // --- forgot / reset password ---
  assert.equal((await call("POST", "/auth/forgot-password", undefined, { email: `nobody-${tag}@test.dev` })).status, 204); // no hint either way
  assert.equal((await inbox(`nobody-${tag}@test.dev`)).length, 0);
  assert.equal((await call("POST", "/auth/forgot-password", undefined, { email: aliceEmail.toUpperCase() })).status, 204);
  const resetToken = await linkToken(aliceEmail, /Reset your Daybrief password/);
  assert.equal((await call("POST", "/auth/reset-password", undefined, { token: resetToken, password: "short" })).status, 400);
  assert.equal((await call("POST", "/auth/reset-password", undefined, { token: verifyToken, password: "newpassword1" })).status, 400); // wrong kind of link
  r = await call("POST", "/auth/reset-password", undefined, { token: resetToken, password: "newpassword1" });
  assert.equal(r.status, 200); assert.ok(r.cookie); assert.equal(r.body.password_hash, undefined); // logged in
  assert.equal((await call("POST", "/auth/reset-password", undefined, { token: resetToken, password: "another123" })).status, 400); // single use
  assert.equal((await call("POST", "/auth/login", undefined, { email: aliceEmail, password: "password123" })).status, 401);
  r = await call("POST", "/auth/login", undefined, { email: aliceEmail, password: "newpassword1" });
  assert.equal(r.status, 200);
  alice = r.cookie!;

  r = await call("POST", "/auth/register", undefined, { email: bobEmail, name: "Bob", password: "password123" });
  const bob = r.cookie!, bobId = r.body.id;

  r = await call("POST", "/workspaces", alice, { name: "Team" });
  assert.equal(r.status, 201); const ws = r.body.id; created.push(ws);
  assert.equal(r.body.timezone, "UTC"); assert.equal(r.body.reminder_time, "10:00");

  // --- settings validation ---
  assert.equal((await call("POST", "/workspaces", alice, { name: "Bad", timezone: "Mars/Base" })).status, 400);
  assert.equal((await call("PATCH", `/workspaces/${ws}`, alice, { reminder_time: "25:00" })).status, 400);
  assert.equal((await call("PATCH", `/workspaces/${ws}`, alice, { timezone: "Nope" })).status, 400);
  r = await call("PATCH", `/workspaces/${ws}`, alice, { reminder_time: null });
  assert.equal(r.status, 200); assert.equal(r.body.reminder_time, null); assert.equal(r.body.name, "Team"); // name untouched

  // --- "today" follows the workspace timezone ---
  r = await call("POST", "/workspaces", alice, { name: "India team", timezone: "Asia/Kolkata" });
  const india = r.body.id; created.push(india);
  r = await call("POST", `/workspaces/${india}/standups`, alice, { yesterday: "a", today: "b" });
  const kolkataToday = new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" });
  assert.equal(r.body.date.slice(0, 10), kolkataToday);
  assert.equal((await call("GET", `/workspaces/${ws}`, bob)).status, 404); // not a member
  assert.equal((await call("POST", `/workspaces/${ws}/invites`, bob, { email: "x@y.z" })).status, 404);

  // --- invites (need a verified email to see or accept) ---
  r = await call("POST", `/workspaces/${ws}/invites`, alice, { email: bobEmail });
  assert.equal(r.status, 201); const invite = r.body.id;
  const inviteMail = (await inbox(bobEmail)).filter((m) => /invited you/.test(m.Subject));
  assert.equal(inviteMail.length, 1); assert.match(inviteMail[0].Subject, /Alice invited you to Team/);
  assert.equal((await call("POST", `/workspaces/${ws}/invites`, alice, { email: bobEmail })).status, 409);
  assert.equal((await call("GET", "/notifications", bob)).body.length, 0); // unverified: no in-app notice
  assert.deepEqual((await call("GET", "/invites", bob)).body, []);
  assert.equal((await call("POST", `/invites/${invite}/accept`, bob)).status, 403);
  assert.equal((await call("POST", "/auth/resend-verification", bob)).status, 204);
  await call("POST", "/auth/verify", undefined, { token: await linkToken(bobEmail, /Verify your email/) });
  assert.equal((await call("GET", "/invites", bob)).body.length, 1);
  assert.equal((await call("POST", `/invites/${invite}/accept`, alice)).status, 404); // not alice's invite
  assert.equal((await call("POST", `/invites/${invite}/accept`, bob)).status, 200);
  assert.equal((await call("GET", "/workspaces", bob)).body[0].role, "MEMBER");

  // --- standups ---
  assert.equal((await call("POST", `/workspaces/${ws}/standups`, bob, { yesterday: "a", today: "b" })).status, 200);
  assert.equal((await call("POST", `/workspaces/${ws}/standups`, bob, { yesterday: "a" })).status, 400);
  // posting again the same day edits, doesn't duplicate
  assert.equal((await call("POST", `/workspaces/${ws}/standups`, bob, { yesterday: "a", today: "c", blockers: "CI is down" })).status, 200);
  await call("POST", `/workspaces/${ws}/standups`, alice, { yesterday: "x", today: "y" });
  const today = new Date().toISOString().slice(0, 10);
  r = await call("GET", `/workspaces/${ws}/standups?date=${today}`, alice);
  assert.equal(r.body.length, 2);
  assert.equal(r.body.find((s: any) => s.user_id === bobId).today, "c");
  r = await call("GET", `/workspaces/${ws}/standups?blockers=true`, alice);
  assert.equal(r.body.length, 1); assert.equal(r.body[0].blockers, "CI is down");
  assert.equal((await call("GET", `/workspaces/${ws}/standups?date=yesterday`, alice)).status, 400);

  r = await call("GET", `/workspaces/${ws}/summary`, alice);
  assert.equal(r.status, 200);
  assert.deepEqual(r.body.members.map((m: any) => m.days_posted), [1, 1]);
  assert.equal(r.body.blockers.length, 1); assert.equal(r.body.blockers[0].user.name, "Bob");
  assert.equal((await call("GET", `/workspaces/${ws}/summary?to=2000-01-01`, alice)).body.blockers.length, 0);
  assert.equal((await call("GET", `/workspaces/${ws}/summary`, undefined)).status, 401);

  // --- roles ---
  assert.equal((await call("PATCH", `/workspaces/${ws}`, bob, { name: "x" })).status, 403);
  const me = (await call("GET", "/auth/me", alice)).body.id;
  assert.equal((await call("DELETE", `/workspaces/${ws}/members/${me}`, alice)).status, 400); // last admin
  assert.equal((await call("DELETE", `/workspaces/${ws}/members/${bobId}`, bob)).status, 204); // bob leaves
  r = await call("POST", `/workspaces/${ws}/invites`, alice, { email: bobEmail }); // ...and can be invited back
  assert.equal(r.status, 201);
  assert.equal((await call("POST", `/invites/${r.body.id}/accept`, bob)).status, 200);
  assert.equal((await call("DELETE", `/workspaces/${ws}/members/${bobId}`, alice)).status, 204); // admin removes him
  assert.equal((await call("DELETE", `/workspaces/${ws}`, alice)).status, 204);

  // --- reminders (called directly with fake clocks, limited to this test's workspace) ---
  const rName = `Reminders-${tag}`;
  r = await call("POST", "/workspaces", alice, { name: rName, timezone: "UTC" });
  const rws = r.body.id; created.push(rws);
  const reminderCount = async () =>
    (await call("GET", "/notifications", alice)).body.filter((n: any) => n.text.includes(`Reminder: post today's standup in ${rName}`)).length;

  // someone who already posted today isn't reminded
  await call("POST", `/workspaces/${rws}/standups`, alice, { yesterday: "a", today: "b" });
  await prisma.workSpace.update({ where: { id: rws }, data: { reminder_time: "00:00", last_reminder_date: null } });
  if (!["Sat", "Sun"].includes(new Date().toUTCString().slice(0, 3))) {
    await sendDueReminders(new Date(`${today}T23:59:00Z`), [rws]);
    assert.equal(await reminderCount(), 0);
  }

  await prisma.workSpace.update({ where: { id: rws }, data: { reminder_time: "09:00", last_reminder_date: null } });
  await sendDueReminders(new Date("2026-12-05T10:00:00Z"), [rws]); // Saturday → skipped
  assert.equal(await reminderCount(), 0);
  await sendDueReminders(new Date("2026-12-07T08:59:00Z"), [rws]); // Monday, before 09:00 → not yet
  assert.equal(await reminderCount(), 0);
  await sendDueReminders(new Date("2026-12-07T09:30:00Z"), [rws]); // Monday after 09:00 → reminded
  assert.equal(await reminderCount(), 1);
  await sendDueReminders(new Date("2026-12-07T09:35:00Z"), [rws]); // same day again → no duplicate
  assert.equal(await reminderCount(), 1);
  assert.equal((await inbox(aliceEmail)).filter((m) => m.Subject.includes(`Reminder: today's standup for ${rName}`)).length, 1);
  await sendDueReminders(new Date("2026-12-08T09:30:00Z"), [rws]); // next day → reminded again
  assert.equal(await reminderCount(), 2);

  // --- weekly summary email (Monday 09:00 workspace time, covering Mon–Sun before) ---
  const quiet = (await call("POST", "/workspaces", alice, { name: `Quiet-${tag}` })).body.id;
  created.push(quiet);
  await prisma.standup.create({
    data: { user_id: me, workspace_id: rws, date: new Date("2026-12-02"), yesterday: "a", today: "b", blockers: "VPN keeps dropping" },
  });
  const summaryMails = async () => (await inbox(aliceEmail)).filter((m) => m.Subject.includes("weekly standup summary"));
  await sendDueSummaries(new Date("2026-12-06T10:00:00Z"), [rws, quiet]); // Sunday → not yet
  await sendDueSummaries(new Date("2026-12-07T08:59:00Z"), [rws, quiet]); // Monday before 09:00 → not yet
  assert.equal((await summaryMails()).length, 0);
  await sendDueSummaries(new Date("2026-12-07T09:01:00Z"), [rws, quiet]);
  await sendDueSummaries(new Date("2026-12-07T09:30:00Z"), [rws, quiet]); // again → no duplicate
  const sent = await summaryMails();
  assert.equal(sent.length, 1); // only the workspace that had posts; the quiet one is skipped
  assert.match(sent[0].Subject, new RegExp(`${rName}: your weekly standup summary`));
  const { Text } = await (await fetch(`${mailpit}/api/v1/message/${sent[0].ID}`)).json();
  assert.match(Text, /Mon, Nov 30 – Sun, Dec 6/);
  assert.match(Text, /Alice\s+1\/5/); // Dec 2 is a Wednesday: 1 of 5 weekdays
  assert.match(Text, /Participation: 20% \(1 of 5 weekday check-ins\)/);
  assert.match(Text, /VPN keeps dropping/);

  console.log("ALL CHECKS PASSED");
} finally {
  await prisma.workSpace.deleteMany({ where: { id: { in: created } } });
  await prisma.user.deleteMany({ where: { email: { in: [aliceEmail, bobEmail, ...extraEmails] } } }); // cascades
  await prisma.$disconnect();
}
