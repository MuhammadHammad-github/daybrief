import { prisma } from "./db.js";
import { APP_URL, sendEmail } from "./email.js";
import { localNow } from "./time.js";
import { sendDueSummaries } from "./summary.js";

const CHECK_EVERY_MS = 5 * 60_000;
const WEEKEND = ["Sat", "Sun"];

/**
 * For every workspace whose reminder time has passed today (in its own timezone),
 * email + notify the members who haven't posted yet. Safe to run as often as you like:
 * last_reminder_date makes sure each workspace is reminded at most once per day.
 */
export async function sendDueReminders(now = new Date(), onlyWorkspaceIds?: string[]) {
  const workspaces = await prisma.workSpace.findMany({
    where: { reminder_time: { not: null }, ...(onlyWorkspaceIds && { id: { in: onlyWorkspaceIds } }) },
  });

  for (const ws of workspaces) {
    const local = localNow(ws.timezone, now);
    // ponytail: weekdays only for everyone. Make it a workspace setting if a team works weekends.
    if (WEEKEND.includes(local.weekday) || local.time < ws.reminder_time!) continue;

    const day = new Date(local.date);
    // Claim today's reminder atomically: if two servers run this at once, only one wins.
    const { count } = await prisma.workSpace.updateMany({
      where: { id: ws.id, OR: [{ last_reminder_date: null }, { last_reminder_date: { lt: day } }] },
      data: { last_reminder_date: day },
    });
    if (!count) continue;

    const missing = await prisma.membership.findMany({
      where: { workspace_id: ws.id, user: { standups: { none: { workspace_id: ws.id, date: day } } } },
      include: { user: true },
    });
    if (!missing.length) continue;

    await prisma.notification.createMany({
      data: missing.map((m) => ({ user_id: m.user_id, text: `Reminder: post today's standup in ${ws.name}` })),
    });
    const results = await Promise.allSettled(
      missing.map((m) =>
        sendEmail(
          m.user.email,
          `Reminder: today's standup for ${ws.name}`,
          `Hi ${m.user.name},\n\nYou haven't posted your standup for ${ws.name} today.\n\n` +
            `Post it here: ${APP_URL}/workspaces/${ws.id}\n\n— Daybrief`,
        ),
      ),
    );
    results.forEach((r, i) => r.status === "rejected" && console.error(`Reminder to ${missing[i].user.email} failed:`, r.reason));
    console.log(`Reminded ${missing.length} member(s) of "${ws.name}"`);
  }
}

/**
 * When a workspace is created or its reminder settings change after today's reminder time,
 * mark today as done so nobody gets an instant surprise email. Spread the result into `data`.
 */
export function skipTodayIfPast(timeZone: string, reminderTime: string | null, now = new Date()) {
  const local = localNow(timeZone, now);
  return reminderTime && local.time >= reminderTime ? { last_reminder_date: new Date(local.date) } : {};
}

// ponytail: an in-process timer, not a separate cron service. Running several API servers is safe (each
// send is claimed atomically above, so it goes out once), but if the host sleeps idle servers (free tiers do),
// nothing runs while it sleeps. Then point a real cron (e.g. Render Cron, GitHub Actions) at these functions.
export function startScheduledJobs() {
  const run = () =>
    Promise.all([
      sendDueReminders().catch((err) => console.error("Reminder job failed:", err)),
      sendDueSummaries().catch((err) => console.error("Weekly summary job failed:", err)),
    ]);
  run();
  setInterval(run, CHECK_EVERY_MS);
}
