"use client";

import { useState } from "react";
import { dayOf, formatDay, todayIn, useApi, type Summary } from "@/lib/api";
import { Alert, Check, ChevronLeft, ChevronRight } from "@/components/icons";
import { Avatar } from "@/components/ui";

const DAY_MS = 86_400_000;
const addDays = (day: string, n: number) => new Date(Date.parse(day) + n * DAY_MS).toISOString().slice(0, 10);
const weekday = (day: string) =>
  new Date(day + "T00:00:00Z").toLocaleDateString(undefined, { weekday: "short", timeZone: "UTC" });
const isWeekend = (day: string) => [0, 6].includes(new Date(day + "T00:00:00Z").getUTCDay());
const WEEKDAYS = 5;

export function SummaryTab({ workspaceId, timezone }: { workspaceId: string; timezone: string }) {
  const today = todayIn(timezone);
  const [to, setTo] = useState(today);
  const { data, error } = useApi<Summary>(`/workspaces/${workspaceId}/summary?to=${to}`);

  const from = addDays(to, -6);
  const days = Array.from({ length: 7 }, (_, i) => addDays(from, i));
  const posts = data?.members.reduce((n, m) => n + m.days_posted, 0) ?? 0;
  // Standups are a weekday thing (reminders skip weekends), and any 7 days hold exactly 5 weekdays.
  // Weekend posts still show in the grid and the "Updates posted" count; they just don't inflate the %.
  const weekdayPosts = (m: Summary["members"][number]) => m.days.filter((d) => !isWeekend(d)).length;
  const possible = (data?.members.length ?? 0) * WEEKDAYS;
  const participation = possible ? Math.round((data!.members.reduce((n, m) => n + weekdayPosts(m), 0) / possible) * 100) : 0;
  const members = data ? [...data.members].sort((a, b) => weekdayPosts(b) - weekdayPosts(a) || a.name.localeCompare(b.name)) : [];

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-1">
        <button className="btn-icon" onClick={() => setTo(addDays(to, -7))} aria-label="Previous week">
          <ChevronLeft className="size-4" />
        </button>
        <span className="min-w-48 text-center text-sm font-medium">
          {formatDay(from)} – {formatDay(to)}
        </span>
        <button className="btn-icon" onClick={() => setTo(addDays(to, 7))} disabled={to >= today} aria-label="Next week">
          <ChevronRight className="size-4" />
        </button>
        {to !== today && (
          <button className="btn-ghost ml-2 py-1.5" onClick={() => setTo(today)}>This week</button>
        )}
      </div>

      {error && <p className="error">{error}</p>}
      {!data && !error && <div className="h-80 animate-pulse rounded-2xl bg-zinc-200/40" />}

      {data && (
        <>
          <div className="grid gap-3 sm:grid-cols-3">
            <Stat label="Participation" value={`${participation}%`} hint="of weekday check-ins" />
            <Stat label="Updates posted" value={String(posts)} hint={`across ${data.members.length} ${data.members.length === 1 ? "member" : "members"}`} />
            <Stat
              label="Blockers raised"
              value={String(data.blockers.length)}
              hint={data.blockers.length ? "see below" : "clear week"}
              tone={data.blockers.length ? "amber" : "default"}
            />
          </div>

          <section className="card overflow-hidden">
            <div className="flex items-center justify-between border-b border-zinc-100 px-5 py-3.5">
              <h2 className="text-sm font-semibold">Who posted</h2>
              <span className="flex items-center gap-3 text-xs text-zinc-400">
                <span className="inline-flex items-center gap-1.5"><span className="size-2.5 rounded-sm bg-brand-500" /> Posted</span>
                <span className="inline-flex items-center gap-1.5"><span className="size-2.5 rounded-sm bg-zinc-100 ring-1 ring-zinc-200 ring-inset" /> Missed</span>
              </span>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="text-xs text-zinc-400">
                    <th className="px-5 py-2.5 text-left font-medium">Member</th>
                    {days.map((d) => (
                      <th key={d} className={`w-10 px-0.5 py-2.5 text-center font-medium ${d === today ? "text-brand-600" : ""}`} title={formatDay(d)}>
                        {weekday(d)}
                      </th>
                    ))}
                    <th className="px-5 py-2.5 text-right font-medium" title="Weekdays posted">Weekdays</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-100">
                  {members.map((m) => (
                    <tr key={m.id}>
                      <td className="px-5 py-3">
                        <span className="flex items-center gap-2.5">
                          <Avatar name={m.name} size="xs" />
                          <span className="truncate">{m.name}</span>
                        </span>
                      </td>
                      {days.map((d) => {
                        const posted = m.days.includes(d);
                        return (
                          <td key={d} className="px-0.5 py-3 text-center">
                            <span
                              className={`mx-auto flex size-6 items-center justify-center rounded-md ${
                                posted ? "bg-brand-500 text-white" : isWeekend(d) ? "bg-zinc-50" : "bg-zinc-100 ring-1 ring-zinc-200 ring-inset"
                              }`}
                              title={`${m.name} · ${formatDay(d)}: ${posted ? "posted" : "no update"}`}
                            >
                              {posted && <Check className="size-3.5" />}
                            </span>
                          </td>
                        );
                      })}
                      <td className={`px-5 py-3 text-right tabular-nums ${weekdayPosts(m) ? "text-zinc-700" : "font-medium text-red-600"}`}>
                        {weekdayPosts(m)}/{WEEKDAYS}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          <section className="card overflow-hidden">
            <div className="border-b border-zinc-100 px-5 py-3.5">
              <h2 className="text-sm font-semibold">Blockers this week</h2>
            </div>
            {data.blockers.length === 0 ? (
              <p className="flex items-center gap-2 px-5 py-6 text-sm text-zinc-500">
                <Check className="size-4 text-emerald-600" /> No blockers reported this week.
              </p>
            ) : (
              <ul className="divide-y divide-zinc-100">
                {data.blockers.map((b) => (
                  <li key={b.id} className="flex gap-3 px-5 py-4">
                    <Avatar name={b.user.name} size="sm" />
                    <div className="min-w-0 flex-1 text-sm">
                      <p>
                        <span className="font-medium">{b.user.name}</span>
                        <span className="text-zinc-400"> · {formatDay(dayOf(b.date))}</span>
                      </p>
                      <p className="mt-1 flex gap-2 text-zinc-700">
                        <Alert className="mt-0.5 size-4 shrink-0 text-amber-500" />
                        <span className="whitespace-pre-wrap">{b.blockers}</span>
                      </p>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </>
      )}
    </div>
  );
}

function Stat({ label, value, hint, tone = "default" }: { label: string; value: string; hint: string; tone?: "default" | "amber" }) {
  return (
    <div className={`card p-5 ${tone === "amber" ? "border-amber-200 bg-amber-50/40" : ""}`}>
      <p className="eyebrow">{label}</p>
      <p className={`mt-2 text-3xl font-semibold tracking-tight tabular-nums ${tone === "amber" ? "text-amber-700" : "text-zinc-900"}`}>{value}</p>
      <p className="mt-1 text-xs text-zinc-500">{hint}</p>
    </div>
  );
}
