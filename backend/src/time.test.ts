import assert from "node:assert/strict";
import { test } from "node:test";
import { isValidTime, isValidTimeZone, localNow, todayIn } from "./time.js";

// Monday 2026-11-30 20:30 UTC
const now = new Date("2026-11-30T20:30:00Z");

test("same instant is a different day in different timezones", () => {
  assert.deepEqual(localNow("UTC", now), { date: "2026-11-30", time: "20:30", weekday: "Mon" });
  assert.deepEqual(localNow("Asia/Kolkata", now), { date: "2026-12-01", time: "02:00", weekday: "Tue" }); // +5:30
  assert.deepEqual(localNow("America/New_York", now), { date: "2026-11-30", time: "15:30", weekday: "Mon" }); // -5
});

test("midnight is 00, not 24", () => {
  assert.equal(localNow("UTC", new Date("2026-11-30T00:05:00Z")).time, "00:05");
});

test("todayIn gives the UTC-midnight Date Prisma stores for a @db.Date", () => {
  assert.equal(todayIn("Asia/Kolkata", now).toISOString(), "2026-12-01T00:00:00.000Z");
});

test("validation", () => {
  assert.ok(isValidTimeZone("Asia/Kolkata"));
  assert.ok(!isValidTimeZone("Mars/Olympus"));
  assert.ok(isValidTime("09:30") && isValidTime("23:59") && isValidTime("00:00"));
  assert.ok(!isValidTime("24:00") && !isValidTime("9:30") && !isValidTime("09:60"));
});
