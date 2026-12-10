"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { api, type WorkspaceDetail } from "@/lib/api";
import { Check, Trash } from "@/components/icons";
import { ConfirmDialog } from "@/components/ConfirmDialog";

const TIMEZONES = Intl.supportedValuesOf("timeZone");

// Admin-only workspace settings: name, timezone, daily reminder, delete.
export function SettingsTab({ workspace, onChange }: { workspace: WorkspaceDetail; onChange: () => void }) {
  const [remindersOn, setRemindersOn] = useState(workspace.reminder_time !== null);
  const [error, setError] = useState<string>();
  const [saved, setSaved] = useState(false);
  const [busy, setBusy] = useState(false);

  async function save(e: React.SubmitEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    setBusy(true);
    setError(undefined);
    setSaved(false);
    try {
      await api(`/workspaces/${workspace.id}`, "PATCH", {
        name: form.get("name"),
        timezone: form.get("timezone"),
        reminder_time: remindersOn ? form.get("reminder_time") : null,
      });
      setSaved(true);
      onChange();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  const router = useRouter();
  const [confirmDelete, setConfirmDelete] = useState(false);

  return (
    <div className="max-w-3xl space-y-6">
      <form onSubmit={save} className="card overflow-hidden" onChange={() => setSaved(false)}>
        <div className="divide-y divide-zinc-100">
          <Row title="Workspace name" description="Shown to members and in emails.">
            <input className="input" id="name" name="name" required maxLength={100} defaultValue={workspace.name} aria-label="Workspace name" />
          </Row>

          <Row title="Timezone" description="Decides when the team's day starts and when reminders go out.">
            <select className="input" id="timezone" name="timezone" defaultValue={workspace.timezone} aria-label="Timezone">
              {/* "UTC" isn't always in the browser's list */}
              {!TIMEZONES.includes(workspace.timezone) && <option value={workspace.timezone}>{workspace.timezone}</option>}
              {TIMEZONES.map((tz) => <option key={tz} value={tz}>{tz.replaceAll("_", " ")}</option>)}
            </select>
          </Row>

          <Row title="Daily reminder" description="On weekdays, emails anyone who hasn't posted by this time.">
            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                role="switch"
                aria-checked={remindersOn}
                aria-label="Daily reminder"
                onClick={() => (setRemindersOn(!remindersOn), setSaved(false))}
                className={`relative h-6 w-11 shrink-0 rounded-full transition ${remindersOn ? "bg-brand-600" : "bg-zinc-200"}`}
              >
                <span className={`absolute top-0.5 left-0.5 size-5 rounded-full bg-white shadow transition ${remindersOn ? "translate-x-5" : ""}`} />
              </button>
              {remindersOn ? (
                <span className="flex items-center gap-2 text-sm text-zinc-600">
                  at
                  <input type="time" name="reminder_time" required className="input w-auto py-1.5" defaultValue={workspace.reminder_time ?? "10:00"} aria-label="Reminder time" />
                </span>
              ) : (
                <span className="text-sm text-zinc-500">Off</span>
              )}
            </div>
          </Row>

          <Row title="Weekly summary" description="Last week's check-ins and blockers, emailed to every member.">
            <p className="text-sm text-zinc-600 sm:pt-1">Mondays at 09:00, workspace time. Skipped if nobody posted.</p>
          </Row>
        </div>

        <div className="flex items-center justify-end gap-3 border-t border-zinc-100 bg-zinc-50/60 px-5 py-3">
          {error && <p className="mr-auto text-sm text-red-600" role="alert">{error}</p>}
          {saved && (
            <span className="inline-flex items-center gap-1 text-sm text-emerald-700">
              <Check className="size-4" /> Saved
            </span>
          )}
          <button className="btn" disabled={busy}>{busy ? "Saving…" : "Save changes"}</button>
        </div>
      </form>

      <section className="card flex flex-wrap items-center justify-between gap-4 border-red-200 p-5">
        <div>
          <h2 className="text-sm font-semibold text-red-700">Delete workspace</h2>
          <p className="mt-1 text-sm text-zinc-500">Permanently removes all members, invites and standups.</p>
        </div>
        <button className="btn-danger border border-red-200" onClick={() => setConfirmDelete(true)}>
          <Trash className="size-4" /> Delete
        </button>
      </section>

      <ConfirmDialog
        open={confirmDelete}
        onClose={() => setConfirmDelete(false)}
        icon={<Trash className="size-5" />}
        title={`Delete ${workspace.name}?`}
        confirmLabel="Delete workspace"
        busyLabel="Deleting…"
        onConfirm={async () => {
          await api(`/workspaces/${workspace.id}`, "DELETE");
          router.push("/workspaces", { transitionTypes: ["nav-back"] });
        }}
      >
        This permanently removes its {workspace.memberships.length} {workspace.memberships.length === 1 ? "member" : "members"},
        pending invites and every standup. This can&apos;t be undone.
      </ConfirmDialog>
    </div>
  );
}

function Row({ title, description, children }: { title: string; description: string; children: React.ReactNode }) {
  return (
    <div className="grid gap-3 px-5 py-5 sm:grid-cols-[14rem_1fr] sm:gap-8">
      <div>
        <h3 className="text-sm font-medium text-zinc-900">{title}</h3>
        <p className="mt-0.5 text-xs text-zinc-500">{description}</p>
      </div>
      <div className="sm:pt-0.5">{children}</div>
    </div>
  );
}
