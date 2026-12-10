"use client";

import { useState } from "react";
import { api, dayOf, formatDay, todayIn, useApi, type Standup, type User, type WorkspaceDetail } from "@/lib/api";
import { Alert, Calendar, Check, ChevronLeft, ChevronRight, Pencil, Send } from "@/components/icons";
import { Avatar } from "@/components/ui";

const shiftDay = (day: string, by: number) => new Date(Date.parse(day) + by * 86_400_000).toISOString().slice(0, 10);
const timeOf = (iso: string) => new Date(iso).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });

export function StandupsTab({ workspace, me }: { workspace: WorkspaceDetail; me: User }) {
  const today = todayIn(workspace.timezone);
  const [day, setDay] = useState(today);
  const [blockersOnly, setBlockersOnly] = useState(false);

  // Blockers view shows the latest blockers across all days; otherwise one day's feed.
  const path = blockersOnly
    ? `/workspaces/${workspace.id}/standups?blockers=true`
    : `/workspaces/${workspace.id}/standups?date=${day}`;
  const { data: standups, error, reload } = useApi<Standup[]>(path);

  const isToday = day === today && !blockersOnly;
  const mine = isToday ? standups?.find((s) => s.user_id === me.id) : undefined;

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_17rem]">
      <div className="min-w-0 space-y-4">
        {/* Toolbar: day picker + view switch */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          {blockersOnly ? (
            <p className="text-sm font-medium text-zinc-700">Latest blockers across all days</p>
          ) : (
            <div className="flex items-center gap-1">
              <button className="btn-icon" onClick={() => setDay(shiftDay(day, -1))} aria-label="Previous day">
                <ChevronLeft className="size-4" />
              </button>
              <label className="btn-ghost relative min-w-36 cursor-pointer">
                <Calendar className="size-4 text-zinc-400" />
                {day === today ? "Today" : formatDay(day)}
                <input
                  type="date"
                  className="absolute inset-0 cursor-pointer opacity-0"
                  value={day}
                  max={today}
                  onClick={(e) => e.currentTarget.showPicker?.()}
                  onChange={(e) => e.target.value && setDay(e.target.value)}
                  aria-label="Pick a day"
                />
              </label>
              <button className="btn-icon" onClick={() => setDay(shiftDay(day, 1))} disabled={day >= today} aria-label="Next day">
                <ChevronRight className="size-4" />
              </button>
            </div>
          )}
          <div className="inline-flex rounded-lg bg-zinc-100 p-0.5 text-sm" role="group" aria-label="View">
            {[
              { on: false, label: "All updates" },
              { on: true, label: "Blockers" },
            ].map((v) => (
              <button
                key={v.label}
                onClick={() => setBlockersOnly(v.on)}
                aria-pressed={blockersOnly === v.on}
                className={`rounded-md px-3 py-1.5 font-medium transition ${
                  blockersOnly === v.on ? "bg-white text-zinc-900 shadow-sm" : "text-zinc-500 hover:text-zinc-900"
                }`}
              >
                {v.label}
              </button>
            ))}
          </div>
        </div>

        {/* key remounts the composer when your saved standup loads, so it starts pre-filled */}
        {isToday && standups && (
          <Composer key={mine?.id ?? "new"} workspaceId={workspace.id} me={me} existing={mine} onSaved={reload} />
        )}

        {error && <p className="error">{error}</p>}
        {!standups && !error && <FeedSkeleton />}
        {standups?.length === 0 && (
          <div className="card flex flex-col items-center border-dashed px-6 py-12 text-center">
            <span className="flex size-11 items-center justify-center rounded-full bg-zinc-100 text-zinc-400">
              {blockersOnly ? <Check className="size-5" /> : <Calendar className="size-5" />}
            </span>
            <p className="mt-3 text-sm font-medium text-zinc-700">
              {blockersOnly ? "No blockers reported" : isToday ? "No updates yet today" : `No updates on ${formatDay(day)}`}
            </p>
            <p className="mt-1 text-sm text-zinc-500">
              {blockersOnly ? "Nothing is slowing the team down. Nice." : isToday ? "Be the first to post." : "Try another day."}
            </p>
          </div>
        )}

        <ul className="space-y-3">
          {standups?.map((s) => <StandupCard key={s.id} standup={s} showDate={blockersOnly} />)}
        </ul>
      </div>

      {!blockersOnly && standups && (
        <CheckIn workspace={workspace} standups={standups} isToday={day === today} label={day === today ? "Today" : formatDay(day)} onShowBlockers={() => setBlockersOnly(true)} />
      )}
    </div>
  );
}

function StandupCard({ standup: s, showDate }: { standup: Standup; showDate: boolean }) {
  return (
    <li className={`card p-5 ${s.blockers ? "border-amber-200" : ""}`}>
      <div className="flex items-center gap-3">
        <Avatar name={s.user.name} size="md" />
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-semibold">{s.user.name}</p>
          <p className="text-xs text-zinc-400">
            {showDate ? `${formatDay(dayOf(s.date))} · ` : ""}
            {timeOf(s.created_at)}
          </p>
        </div>
        {s.blockers && (
          <span className="badge bg-amber-100 text-amber-800">
            <Alert className="size-3" /> Blocked
          </span>
        )}
      </div>

      <dl className="mt-4 grid gap-x-4 gap-y-3 text-sm sm:grid-cols-[6rem_1fr]">
        <dt className="flex items-center gap-2 eyebrow sm:pt-0.5">
          <span className="size-1.5 rounded-full bg-zinc-300" /> Yesterday
        </dt>
        <dd className="whitespace-pre-wrap text-zinc-600">{s.yesterday}</dd>
        <dt className="flex items-center gap-2 eyebrow sm:pt-0.5">
          <span className="size-1.5 rounded-full bg-brand-500" /> Today
        </dt>
        <dd className="whitespace-pre-wrap text-zinc-900">{s.today}</dd>
      </dl>

      {s.blockers && (
        <div className="mt-4 flex gap-2.5 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-3 text-sm">
          <Alert className="mt-0.5 size-4 shrink-0 text-amber-600" />
          <div>
            <p className="font-medium text-amber-900">Blocker</p>
            <p className="whitespace-pre-wrap text-amber-800">{s.blockers}</p>
          </div>
        </div>
      )}
    </li>
  );
}

// Right column: who has posted for the selected day.
function CheckIn(props: { workspace: WorkspaceDetail; standups: Standup[]; isToday: boolean; label: string; onShowBlockers: () => void }) {
  const byUser = new Map(props.standups.map((s) => [s.user_id, s]));
  const members = [...props.workspace.memberships].sort(
    (a, b) => Number(byUser.has(b.user_id)) - Number(byUser.has(a.user_id)) || a.user.name.localeCompare(b.user.name),
  );
  const posted = byUser.size;
  const total = members.length;
  const blockers = props.standups.filter((s) => s.blockers).length;

  return (
    <aside className="space-y-4 self-start lg:sticky lg:top-20">
      <section className="card p-5">
        <p className="eyebrow">Check-in · {props.label}</p>
        <p className="mt-2 text-sm text-zinc-500">
          <span className="text-2xl font-semibold tracking-tight text-zinc-900 tabular-nums">{posted}</span>
          <span className="text-zinc-400"> / {total}</span> posted
        </p>
        <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-zinc-100">
          <div className="h-full rounded-full bg-brand-500 transition-all" style={{ width: `${total ? (posted / total) * 100 : 0}%` }} />
        </div>
        <ul className="mt-4 space-y-2.5">
          {members.map((m) => {
            const s = byUser.get(m.user_id);
            return (
              <li key={m.user_id} className="flex items-center gap-2.5 text-sm">
                <Avatar name={m.user.name} size="xs" />
                <span className={`min-w-0 flex-1 truncate ${s ? "text-zinc-900" : "text-zinc-500"}`}>{m.user.name}</span>
                {s ? (
                  <span className="inline-flex items-center gap-1 text-xs text-emerald-600">
                    <Check className="size-3.5" /> {timeOf(s.created_at)}
                  </span>
                ) : (
                  <span className="text-xs text-zinc-400">{props.isToday ? "Waiting" : "No update"}</span>
                )}
              </li>
            );
          })}
        </ul>
      </section>

      {blockers > 0 && (
        <button
          onClick={props.onShowBlockers}
          className="card flex w-full items-center gap-3 border-amber-200 bg-amber-50/60 p-4 text-left transition hover:bg-amber-50"
        >
          <span className="flex size-9 items-center justify-center rounded-lg bg-amber-100 text-amber-700">
            <Alert className="size-4" />
          </span>
          <span className="flex-1 text-sm">
            <span className="block font-medium text-amber-900">
              {blockers} {blockers === 1 ? "blocker" : "blockers"}
            </span>
            <span className="text-xs text-amber-700">View all recent blockers</span>
          </span>
          <ChevronRight className="size-4 text-amber-600" />
        </button>
      )}
    </aside>
  );
}

function Composer({ workspaceId, me, existing, onSaved }: { workspaceId: string; me: User; existing?: Standup; onSaved: () => void }) {
  const [open, setOpen] = useState(!existing);
  const [error, setError] = useState<string>();
  const [busy, setBusy] = useState(false);

  if (!open) {
    return (
      <div className="card flex items-center gap-3 border-emerald-200 bg-emerald-50/50 p-4">
        <span className="flex size-8 items-center justify-center rounded-full bg-emerald-100 text-emerald-700">
          <Check className="size-4" />
        </span>
        <p className="flex-1 text-sm text-emerald-900">
          You&apos;ve posted today&apos;s standup.
        </p>
        <button className="btn-ghost py-1.5" onClick={() => setOpen(true)}>
          <Pencil className="size-3.5" /> Edit
        </button>
      </div>
    );
  }

  async function submit(e: React.SubmitEvent<HTMLFormElement>) {
    e.preventDefault();
    setBusy(true);
    setError(undefined);
    try {
      await api(`/workspaces/${workspaceId}/standups`, "POST", Object.fromEntries(new FormData(e.currentTarget)));
      setOpen(false); // collapse to "✓ You've posted today's standup"
      onSaved();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  const field = (name: string, label: string, dot: string, opts: { required?: boolean; placeholder: string; value?: string | null }) => (
    <div>
      <label htmlFor={name} className="mb-1.5 flex items-center gap-2 text-sm font-medium text-zinc-700">
        <span className={`size-1.5 rounded-full ${dot}`} />
        {label}
        {!opts.required && <span className="font-normal text-zinc-400">optional</span>}
      </label>
      <textarea className="input" id={name} name={name} required={opts.required} placeholder={opts.placeholder} defaultValue={opts.value ?? ""} />
    </div>
  );

  return (
    <form onSubmit={submit} className="card overflow-hidden">
      <div className="flex items-center gap-3 border-b border-zinc-100 px-5 py-4">
        <Avatar name={me.name} size="md" />
        <div>
          <p className="text-sm font-semibold">{existing ? "Edit today's standup" : "Post today's standup"}</p>
          <p className="text-xs text-zinc-500">Takes about a minute. Your team sees it right away.</p>
        </div>
      </div>
      <div className="space-y-4 p-5">
        {field("yesterday", "What did you do yesterday?", "bg-zinc-300", { required: true, placeholder: "Shipped the login page, reviewed two PRs…", value: existing?.yesterday })}
        {field("today", "What are you doing today?", "bg-brand-500", { required: true, placeholder: "Starting on the settings screen…", value: existing?.today })}
        {field("blockers", "Anything blocking you?", "bg-amber-500", { placeholder: "Waiting on access to…", value: existing?.blockers })}
        {error && <p className="error">{error}</p>}
      </div>
      <div className="flex items-center justify-end gap-2 border-t border-zinc-100 bg-zinc-50/60 px-5 py-3">
        {existing && <button type="button" className="btn-ghost" onClick={() => setOpen(false)}>Cancel</button>}
        <button className="btn" disabled={busy}>
          <Send className="size-4" /> {busy ? "Saving…" : existing ? "Save changes" : "Post update"}
        </button>
      </div>
    </form>
  );
}

function FeedSkeleton() {
  return (
    <div className="space-y-3">
      {[0, 1].map((i) => (
        <div key={i} className="card animate-pulse space-y-4 p-5">
          <div className="flex items-center gap-3">
            <div className="size-9 rounded-full bg-zinc-200" />
            <div className="h-3 w-32 rounded bg-zinc-200" />
          </div>
          <div className="h-3 w-3/4 rounded bg-zinc-100" />
          <div className="h-3 w-1/2 rounded bg-zinc-100" />
        </div>
      ))}
    </div>
  );
}
