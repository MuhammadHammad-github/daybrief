"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { api, useApi, type Invite, type Role, type User, type WorkspaceDetail } from "@/lib/api";
import { Clock, LogOut, Mail, Send, Trash } from "@/components/icons";
import { Avatar } from "@/components/ui";
import { ConfirmDialog } from "@/components/ConfirmDialog";

type Props = { workspace: WorkspaceDetail; me: User; isAdmin: boolean; onChange: () => void };

export function MembersTab({ workspace, me, isAdmin, onChange }: Props) {
  const router = useRouter();
  const invites = useApi<Invite[]>(isAdmin ? `/workspaces/${workspace.id}/invites` : null);
  const [error, setError] = useState<string>();
  const [sent, setSent] = useState<string>();

  // Run an API call, show its error if it fails, refresh the page data if it works.
  async function run(call: () => Promise<unknown>, after = onChange) {
    setError(undefined);
    try {
      await call();
      after();
    } catch (err) {
      setError((err as Error).message);
    }
  }

  const setRole = (userId: string, role: Role) =>
    run(() => api(`/workspaces/${workspace.id}/members/${userId}`, "PATCH", { role }));

  // The member in the "remove / leave?" dialog. Kept after closing (only `confirmOpen` flips), so the
  // dialog's text doesn't change to "Remove undefined?" in the frame before it disappears.
  const [removing, setRemoving] = useState<{ id: string; name: string }>();
  const [confirmOpen, setConfirmOpen] = useState(false);
  const leaving = removing?.id === me.id;
  async function confirmRemove() {
    await api(`/workspaces/${workspace.id}/members/${removing!.id}`, "DELETE"); // errors show in the dialog
    if (leaving) router.push("/workspaces", { transitionTypes: ["nav-back"] });
    else onChange();
  }

  // The invite form has its own busy/error state, shown next to it (not at the top of the members list).
  const [inviting, setInviting] = useState(false);
  const [inviteError, setInviteError] = useState<string>();
  async function invite(e: React.SubmitEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const email = String(new FormData(form).get("email"));
    setSent(undefined);
    setInviteError(undefined);
    setInviting(true);
    try {
      await api(`/workspaces/${workspace.id}/invites`, "POST", { email }); // also sends the email, so it can take a second
      form.reset();
      setSent(email);
      invites.reload();
    } catch (err) {
      setInviteError((err as Error).message);
    } finally {
      setInviting(false);
    }
  }

  const members = [...workspace.memberships].sort(
    (a, b) => Number(b.role === "ADMIN") - Number(a.role === "ADMIN") || a.user.name.localeCompare(b.user.name),
  );

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_20rem]">
      <section className="card min-w-0 self-start overflow-hidden">
        <div className="border-b border-zinc-100 px-5 py-3.5">
          <h2 className="text-sm font-semibold">
            Members <span className="font-normal text-zinc-400">{members.length}</span>
          </h2>
        </div>
        {error && <p className="error m-4" role="alert">{error}</p>}
        <ul className="divide-y divide-zinc-100">
          {members.map((m) => {
            const isMe = m.user_id === me.id;
            return (
              <li key={m.user_id} className="flex flex-wrap items-center gap-3 px-5 py-3.5">
                <Avatar name={m.user.name} size="md" />
                <div className="min-w-0 flex-1">
                  <p className="flex items-center gap-2 text-sm font-medium">
                    <span className="truncate">{m.user.name}</span>
                    {isMe && <span className="badge bg-zinc-100 text-zinc-600">You</span>}
                  </p>
                  <p className="truncate text-xs text-zinc-500">{m.user.email}</p>
                </div>
                {isAdmin ? (
                  <select
                    className="input w-auto py-1.5"
                    value={m.role}
                    onChange={(e) => setRole(m.user_id, e.target.value as Role)}
                    aria-label={`Role for ${m.user.name}`}
                  >
                    <option value="MEMBER">Member</option>
                    <option value="ADMIN">Admin</option>
                  </select>
                ) : (
                  <span className={`badge ${m.role === "ADMIN" ? "bg-brand-50 text-brand-700" : "bg-zinc-100 text-zinc-600"}`}>
                    {m.role === "ADMIN" ? "Admin" : "Member"}
                  </span>
                )}
                {(isAdmin || isMe) && (
                  <button
                    className="btn-icon hover:bg-red-50 hover:text-red-600"
                    onClick={() => (setRemoving({ id: m.user_id, name: m.user.name }), setConfirmOpen(true))}
                    aria-label={isMe ? "Leave workspace" : `Remove ${m.user.name}`}
                    title={isMe ? "Leave workspace" : "Remove from workspace"}
                  >
                    {isMe ? <LogOut className="size-4" /> : <Trash className="size-4" />}
                  </button>
                )}
              </li>
            );
          })}
        </ul>
      </section>

      {isAdmin && (
        <aside className="space-y-4 self-start">
          <form onSubmit={invite} className="card space-y-3 p-5">
            <div>
              <h2 className="text-sm font-semibold">Invite a teammate</h2>
              <p className="mt-1 text-xs text-zinc-500">
                We&apos;ll email them a link. They join after signing up or logging in with that address.
              </p>
            </div>
            <input
              className="input"
              name="email"
              type="email"
              required
              placeholder="teammate@company.com"
              aria-label="Email"
              onChange={() => (setSent(undefined), setInviteError(undefined))}
            />
            <button className="btn w-full" disabled={inviting}>
              <Send className="size-4" /> {inviting ? "Sending…" : "Send invite"}
            </button>
            {sent && <p className="text-xs text-emerald-700" role="status">Invite sent to {sent}.</p>}
            {inviteError && <p className="text-xs text-red-600" role="alert">{inviteError}</p>}
          </form>

          {!!invites.data?.length && (
            <section className="card p-5">
              <p className="eyebrow">Pending invites</p>
              <ul className="mt-3 space-y-2.5">
                {invites.data.map((i) => (
                  <li key={i.id} className="flex items-center gap-2.5 text-sm">
                    <span className="flex size-6 items-center justify-center rounded-full bg-zinc-100 text-zinc-400">
                      <Mail className="size-3.5" />
                    </span>
                    <span className="min-w-0 flex-1 truncate text-zinc-700">{i.email}</span>
                    <Clock className="size-3.5 text-zinc-300" aria-label="Pending" />
                  </li>
                ))}
              </ul>
            </section>
          )}
        </aside>
      )}

      <ConfirmDialog
        open={confirmOpen}
        onClose={() => setConfirmOpen(false)}
        icon={leaving ? <LogOut className="size-5" /> : <Trash className="size-5" />}
        title={leaving ? `Leave ${workspace.name}?` : `Remove ${removing?.name}?`}
        confirmLabel={leaving ? "Leave workspace" : "Remove member"}
        busyLabel={leaving ? "Leaving…" : "Removing…"}
        onConfirm={confirmRemove}
      >
        {leaving
          ? "You'll stop seeing its standups. An admin can invite you back."
          : `They'll lose access to ${workspace.name}. Their past standups stay in the feed.`}
      </ConfirmDialog>
    </div>
  );
}
