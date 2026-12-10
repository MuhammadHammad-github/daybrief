// Everything is stored in UTC. A workspace's timezone is only used to answer
// "what day / what time is it for this team right now?" — no date library needed.

export const DAY_MS = 86_400_000;

/** Local date ("2026-12-03"), time ("09:05") and weekday ("Mon") in a timezone. */
export function localNow(timeZone: string, now = new Date()) {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    weekday: "short",
    hourCycle: "h23",
  }).formatToParts(now);
  const p = Object.fromEntries(parts.map((x) => [x.type, x.value]));
  return { date: `${p.year}-${p.month}-${p.day}`, time: `${p.hour}:${p.minute}`, weekday: p.weekday };
}

/** Today in the timezone, as the UTC-midnight Date that Prisma stores in a `@db.Date` column. */
export const todayIn = (timeZone: string, now = new Date()) => new Date(localNow(timeZone, now).date);

export function isValidTimeZone(timeZone: string) {
  try {
    new Intl.DateTimeFormat("en-US", { timeZone });
    return true;
  } catch {
    return false;
  }
}

export const isValidTime = (time: string) => /^([01]\d|2[0-3]):[0-5]\d$/.test(time); // "HH:MM", 24h
