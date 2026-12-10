import { Router } from "express";
import { prisma } from "../db.js";
import { requireMember } from "../auth.js";
import { HttpError, str } from "../http.js";
import { APP_URL, sendEmail } from "../email.js";
import { skipTodayIfPast } from "../reminders.js";
import { weekSummary } from "../summary.js";
import { isValidTime, isValidTimeZone, todayIn } from "../time.js";

// Mounted behind requireAuth, so req.userId is always set.
export const workspacesRouter = Router();

const DEFAULT_REMINDER = "10:00"; // matches the schema default

// Create a workspace; the creator becomes its admin.
// The frontend sends the creator's browser timezone; it can be changed later in settings.
workspacesRouter.post("/", async (req, res) => {
  const timezone = req.body?.timezone === undefined ? "UTC" : parseTimeZone(req.body.timezone);
  const workspace = await prisma.workSpace.create({
    data: {
      name: str(req.body?.name, "name", 100),
      timezone,
      ...skipTodayIfPast(timezone, DEFAULT_REMINDER),
      memberships: { create: { user_id: req.userId, role: "ADMIN" } },
    },
  });
  res.status(201).json(workspace);
});

// Workspaces I belong to, with my role in each and how many members they have.
workspacesRouter.get("/", async (req, res) => {
  const memberships = await prisma.membership.findMany({
    where: { user_id: req.userId },
    include: { workspace: { include: { _count: { select: { memberships: true } } } } },
    orderBy: { created_at: "asc" },
  });
  res.json(
    memberships.map(({ workspace: { _count, ...workspace }, role }) => ({
      ...workspace,
      role,
      member_count: _count.memberships,
    })),
  );
});

workspacesRouter.get("/:id", async (req, res) => {
  await requireMember(req.userId, req.params.id);
  const workspace = await prisma.workSpace.findUnique({
    where: { id: req.params.id },
    include: { memberships: { include: { user: true } } },
  });
  res.json(workspace);
});

// Update settings (admin only). Send only the fields you want to change:
// { name?, timezone?: "Asia/Kolkata", reminder_time?: "09:30" | null (null = reminders off) }
workspacesRouter.patch("/:id", async (req, res) => {
  const { workspace: current } = await requireMember(req.userId, req.params.id, "ADMIN");
  const body = req.body ?? {};
  const timezone = body.timezone === undefined ? current.timezone : parseTimeZone(body.timezone);
  const reminder_time = body.reminder_time === undefined ? current.reminder_time : parseReminderTime(body.reminder_time);
  const remindersChanged = timezone !== current.timezone || reminder_time !== current.reminder_time;

  const workspace = await prisma.workSpace.update({
    where: { id: req.params.id },
    data: {
      ...(body.name !== undefined && { name: str(body.name, "name", 100) }),
      timezone,
      reminder_time,
      ...(remindersChanged && skipTodayIfPast(timezone, reminder_time)),
    },
  });
  res.json(workspace);
});

workspacesRouter.delete("/:id", async (req, res) => {
  await requireMember(req.userId, req.params.id, "ADMIN");
  await prisma.workSpace.delete({ where: { id: req.params.id } }); // cascades to memberships, invites, standups
  res.status(204).end();
});

// Change a member's role (admin only).
workspacesRouter.patch("/:id/members/:userId", async (req, res) => {
  const { id, userId } = req.params;
  await requireMember(req.userId, id, "ADMIN");
  const role = req.body?.role;
  if (role !== "ADMIN" && role !== "MEMBER") throw new HttpError(400, "role must be ADMIN or MEMBER");
  if (role === "MEMBER") await ensureNotLastAdmin(id, userId);

  const membership = await prisma.membership.update({
    where: { user_id_workspace_id: { user_id: userId, workspace_id: id } },
    data: { role },
  });
  res.json(membership);
});

// Remove a member (admin), or leave the workspace (yourself).
workspacesRouter.delete("/:id/members/:userId", async (req, res) => {
  const { id, userId } = req.params;
  await requireMember(req.userId, id, userId === req.userId ? undefined : "ADMIN");
  await ensureNotLastAdmin(id, userId);
  await prisma.membership.delete({
    where: { user_id_workspace_id: { user_id: userId, workspace_id: id } },
  });
  res.status(204).end();
});

// Invite someone by email (admin only). They get an email, and see it under GET /invites once they register/log in.
workspacesRouter.post("/:id/invites", async (req, res) => {
  const { id } = req.params;
  await requireMember(req.userId, id, "ADMIN");
  const inviter = await prisma.user.findUniqueOrThrow({ where: { id: req.userId } });
  const email = str(req.body?.email, "email", 254).toLowerCase();

  const invitee = await prisma.user.findUnique({
    where: { email },
    include: { memberships: { where: { workspace_id: id } } },
  });
  if (invitee?.memberships.length) throw new HttpError(409, "Already a member");

  // One invite row per email per workspace. A pending one is a duplicate; an accepted one belongs to
  // someone who has since left or been removed, so it's reopened to let them back in.
  const key = { email_workspace_id: { email, workspace_id: id } };
  const existing = await prisma.invite.findUnique({ where: key });
  if (existing && !existing.accepted) throw new HttpError(409, "Already invited. They'll see it when they log in.");
  const invite = await prisma.invite.upsert({
    where: key,
    create: { email, workspace_id: id, invited_by_id: req.userId },
    update: { accepted: false, invited_by_id: req.userId, created_at: new Date() },
    include: { workspace: true },
  });
  if (invitee?.email_verified) {
    // unverified accounts don't get it: whoever registered that address may not own it
    await prisma.notification.create({
      data: { user_id: invitee.id, text: `You've been invited to ${invite.workspace.name}` },
    });
  }
  // The invite is saved either way; a failed email is logged, not shown as a failed invite.
  await sendEmail(
    email,
    `${inviter.name} invited you to ${invite.workspace.name} on Daybrief`,
    `${inviter.name} invited you to join ${invite.workspace.name} for async daily standups.\n\n` +
      `${invitee ? "Log in" : "Sign up with this email address"} to accept: ${APP_URL}/login\n\n— Daybrief`,
  ).catch((err) => console.error(`Invite email to ${email} failed:`, err));
  res.status(201).json(invite);
});

workspacesRouter.get("/:id/invites", async (req, res) => {
  await requireMember(req.userId, req.params.id, "ADMIN");
  const invites = await prisma.invite.findMany({
    where: { workspace_id: req.params.id, accepted: false },
    orderBy: { created_at: "desc" },
  });
  res.json(invites);
});

// Post today's standup ("today" in the workspace's timezone). Posting again the same day edits it.
workspacesRouter.post("/:id/standups", async (req, res) => {
  const { workspace } = await requireMember(req.userId, req.params.id);
  const blockers = typeof req.body?.blockers === "string" ? req.body.blockers.trim() : req.body?.blockers; // "  " → no blockers
  const answers = {
    yesterday: str(req.body?.yesterday, "yesterday"),
    today: str(req.body?.today, "today"),
    blockers: blockers ? str(blockers, "blockers") : null,
  };
  const date = todayIn(workspace.timezone);
  const standup = await prisma.standup.upsert({
    where: { user_id_workspace_id_date: { user_id: req.userId, workspace_id: req.params.id, date } },
    create: { ...answers, date, user_id: req.userId, workspace_id: req.params.id },
    update: answers,
  });
  res.json(standup);
});

// ?date=2026-12-03 → that day only. No date → latest 50.
// ?blockers=true → only standups that have blockers.
workspacesRouter.get("/:id/standups", async (req, res) => {
  await requireMember(req.userId, req.params.id);
  const date = parseDay(req.query.date, "date");

  const standups = await prisma.standup.findMany({
    where: {
      workspace_id: req.params.id,
      ...(date && { date }),
      ...(req.query.blockers === "true" && { blockers: { not: null } }),
    },
    include: { user: true },
    orderBy: { created_at: "desc" },
    take: date ? undefined : 50,
  });
  res.json(standups);
});

// Weekly summary: the 7 days ending on ?to=2026-12-03 (default: today).
// Per member: which days they posted. Plus every blocker raised that week.
workspacesRouter.get("/:id/summary", async (req, res) => {
  const workspace_id = req.params.id;
  const { workspace } = await requireMember(req.userId, workspace_id);
  res.json(await weekSummary(workspace_id, parseDay(req.query.to, "to") ?? todayIn(workspace.timezone)));
});

function parseTimeZone(value: unknown) {
  if (typeof value !== "string" || !isValidTimeZone(value)) {
    throw new HttpError(400, "timezone must be an IANA name like Asia/Kolkata");
  }
  return value;
}

function parseReminderTime(value: unknown) {
  if (value === null) return null; // reminders off
  if (typeof value !== "string" || !isValidTime(value)) throw new HttpError(400, "reminder_time must look like 09:30");
  return value;
}

function parseDay(value: unknown, field: string) {
  if (value === undefined) return null;
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value) || isNaN(Date.parse(value))) {
    throw new HttpError(400, `${field} must look like 2026-12-03`);
  }
  return new Date(value); // YYYY-MM-DD parses as UTC midnight
}

// A workspace must always keep at least one admin.
async function ensureNotLastAdmin(workspaceId: string, userId: string) {
  const admins = await prisma.membership.findMany({
    where: { workspace_id: workspaceId, role: "ADMIN" },
    select: { user_id: true },
  });
  if (admins.length === 1 && admins[0].user_id === userId) {
    throw new HttpError(400, "A workspace needs at least one admin. Promote someone else first.");
  }
}
