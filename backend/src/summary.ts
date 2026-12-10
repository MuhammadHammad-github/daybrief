import { prisma } from "./db.js";
import { APP_URL, sendEmail } from "./email.js";
import { DAY_MS, localNow } from "./time.js";

// ponytail: every workspace gets it Monday 09:00 local time. Add a workspace setting if teams want another slot or to opt out.
const SUMMARY_WEEKDAY = "Mon";
const SUMMARY_TIME = "09:00";

/** The 7 days ending on `to`: which days each member posted, and every blocker raised. */
export async function weekSummary(workspace_id: string, to: Date) {
  const from = new Date(to.getTime() - 6 * DAY_MS);
  const inRange = { workspace_id, date: { gte: from, lte: to } };

  const [memberships, posts, blockers] = await Promise.all([
    prisma.membership.findMany({ where: { workspace_id }, include: { user: true } }),
    prisma.standup.findMany({ where: inRange, select: { user_id: true, date: true } }),
    prisma.standup.findMany({
      where: { ...inRange, blockers: { not: null } },
      select: { id: true, date: true, blockers: true, user: { select: { id: true, name: true } } },
      orderBy: { date: "desc" },
    }),
  ]);

  const daysByUser = new Map<string, string[]>();
  for (const p of posts) {
    daysByUser.set(p.user_id, [...(daysByUser.get(p.user_id) ?? []), p.date.toISOString().slice(0, 10)]);
  }
  return {
    from,
    to,
    members: memberships.map((m) => {
      const days = (daysByUser.get(m.user_id) ?? []).sort();
      return { id: m.user.id, name: m.user.name, email: m.user.email, role: m.role, days_posted: days.length, days };
    }),
    blockers,
  };
}

const fmt = (d: Date) => d.toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric", timeZone: "UTC" });

/**
 * Monday morning (workspace time): email every member last week's summary (Mon–Sun).
 * Like reminders, last_summary_date makes sure each workspace gets it at most once per week.
 */
export async function sendDueSummaries(now = new Date(), onlyWorkspaceIds?: string[]) {
  const workspaces = await prisma.workSpace.findMany({
    where: onlyWorkspaceIds ? { id: { in: onlyWorkspaceIds } } : {},
  });

  for (const ws of workspaces) {
    const local = localNow(ws.timezone, now);
    if (local.weekday !== SUMMARY_WEEKDAY || local.time < SUMMARY_TIME) continue;

    const monday = new Date(local.date);
    const { count } = await prisma.workSpace.updateMany({
      where: { id: ws.id, OR: [{ last_summary_date: null }, { last_summary_date: { lt: monday } }] },
      data: { last_summary_date: monday },
    });
    if (!count) continue;

    const s = await weekSummary(ws.id, new Date(monday.getTime() - DAY_MS)); // ends yesterday, Sunday
    const posts = s.members.reduce((n, m) => n + m.days_posted, 0);
    if (!posts) continue; // a silent week isn't worth an email

    // Same rule as the summary page: only weekdays count (any 7 days hold exactly 5).
    const weekdayPosts = (m: { days: string[] }) => m.days.filter((d) => ![0, 6].includes(new Date(d).getUTCDay())).length;
    const possible = s.members.length * 5;
    const counted = s.members.reduce((n, m) => n + weekdayPosts(m), 0);
    const width = Math.max(...s.members.map((m) => m.name.length));
    const text =
      `Here's how ${ws.name} did last week (${fmt(s.from)} – ${fmt(s.to)}).\n\n` +
      `Participation: ${Math.round((counted / possible) * 100)}% (${counted} of ${possible} weekday check-ins)\n\n` +
      `Who posted:\n` +
      [...s.members]
        .sort((a, b) => weekdayPosts(b) - weekdayPosts(a) || a.name.localeCompare(b.name))
        .map((m) => `  ${m.name.padEnd(width)}  ${weekdayPosts(m)}/5`)
        .join("\n") +
      `\n\n` +
      (s.blockers.length
        ? `Blockers raised (${s.blockers.length}):\n` +
          s.blockers.map((b) => `  • ${b.user.name}, ${fmt(b.date)}: ${b.blockers}`).join("\n")
        : "No blockers raised. Nice week.") +
      `\n\nFull summary: ${APP_URL}/workspaces/${ws.id}\n\n— Daybrief`;

    await prisma.notification.createMany({
      data: s.members.map((m) => ({ user_id: m.id, text: `Last week's summary for ${ws.name} is in your inbox` })),
    });
    const results = await Promise.allSettled(
      s.members.map((m) => sendEmail(m.email, `${ws.name}: your weekly standup summary`, `Hi ${m.name},\n\n${text}`)),
    );
    results.forEach((r, i) => r.status === "rejected" && console.error(`Summary to ${s.members[i].email} failed:`, r.reason));
    console.log(`Sent weekly summary of "${ws.name}" to ${s.members.length} member(s)`);
  }
}
