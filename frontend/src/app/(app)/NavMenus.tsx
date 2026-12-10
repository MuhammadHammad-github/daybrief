"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { api, useApi, type MyInvite, type Notification, type User } from "@/lib/api";
import { Bell, LogOut, Mail } from "@/components/icons";
import { Avatar, WorkspaceAvatar } from "@/components/ui";

// ponytail: polls every minute so the badges notice new reminders/invites. Swap for
// server-sent events or websockets if it ever needs to be instant.
const POLL_MS = 60_000;

/** Refetch on an interval while the app is open. */
function usePolling(reload: () => void) {
  useEffect(() => {
    const id = setInterval(reload, POLL_MS);
    return () => clearInterval(id);
  }, [reload]);
}

/**
 * Trigger button + dropdown panel, using the browser's built-in popover:
 * it opens/closes on click, and closes on outside click or Esc with no extra code.
 */
function Dropdown(props: {
  id: string;
  label: string;
  trigger: React.ReactNode;
  triggerClassName?: string;
  count?: number;
  header?: React.ReactNode;
  width?: string;
  onToggle?: (open: boolean) => void;
  children: React.ReactNode;
}) {
  const count = props.count ?? 0;
  return (
    <>
      <button
        popoverTarget={props.id}
        className={props.triggerClassName ?? "btn-icon relative"}
        aria-label={count ? `${props.label} (${count})` : props.label}
      >
        {props.trigger}
        {count > 0 && (
          <span className="absolute top-1 right-1 flex min-w-4 items-center justify-center rounded-full bg-brand-600 px-1 text-[10px] leading-4 font-semibold text-white ring-2 ring-white">
            {count > 9 ? "9+" : count}
          </span>
        )}
      </button>
      <div
        id={props.id}
        popover="auto"
        onToggle={(e) => props.onToggle?.(e.newState === "open")}
        // Fixed under the header, lined up with the right edge of the page content (max-w-5xl = 64rem).
        className={`fixed inset-auto top-15 right-[max(1rem,calc((100vw-64rem)/2+1rem))] m-0 max-w-[calc(100vw-2rem)] overflow-hidden rounded-xl border border-zinc-200 bg-white p-0 text-zinc-900 shadow-xl shadow-zinc-900/10 ${props.width ?? "w-80"}`}
      >
        {props.header ?? (
          <div className="flex items-center justify-between border-b border-zinc-100 px-4 py-3">
            <h2 className="text-sm font-semibold">{props.label}</h2>
            {count > 0 && <span className="badge bg-brand-50 text-brand-700">{count} new</span>}
          </div>
        )}
        <div className="max-h-96 overflow-y-auto">{props.children}</div>
      </div>
    </>
  );
}

const Empty = ({ icon, text }: { icon: React.ReactNode; text: string }) => (
  <div className="flex flex-col items-center gap-2 px-4 py-8 text-center text-sm text-zinc-500">
    <span className="flex size-10 items-center justify-center rounded-full bg-zinc-100 text-zinc-400">{icon}</span>
    {text}
  </div>
);

export function NotificationsMenu() {
  const { data, reload } = useApi<Notification[]>("/notifications");
  usePolling(reload);
  const unread = data?.filter((n) => !n.seen).length ?? 0;

  // Unread ones stay highlighted while the menu is open; closing it marks them all as read.
  async function onToggle(open: boolean) {
    if (open) return reload();
    if (unread) {
      await api("/notifications/seen", "PATCH");
      reload();
    }
  }

  return (
    <Dropdown id="notifications-menu" label="Notifications" trigger={<Bell className="size-5" />} count={unread} onToggle={onToggle}>
      {data?.length === 0 && <Empty icon={<Bell className="size-5" />} text="You're all caught up." />}
      <ul className="divide-y divide-zinc-100">
        {data?.map((n) => (
          <li key={n.id} className={`flex gap-3 px-4 py-3 text-sm ${n.seen ? "" : "bg-brand-50/50"}`}>
            <span className={`mt-1.5 size-2 shrink-0 rounded-full ${n.seen ? "bg-zinc-200" : "bg-brand-600"}`} />
            <div className="min-w-0 flex-1">
              <p className={n.seen ? "text-zinc-600" : "text-zinc-900"}>{n.text}</p>
              <time className="text-xs text-zinc-400">{timeAgo(n.created_at)}</time>
            </div>
          </li>
        ))}
      </ul>
    </Dropdown>
  );
}

const INVITES_ID = "invites-menu";

export function InvitesMenu() {
  const router = useRouter();
  const { data, reload } = useApi<MyInvite[]>("/invites");
  const [error, setError] = useState<string>();
  usePolling(reload);

  async function respond(invite: MyInvite, action: "accept" | "decline") {
    setError(undefined);
    try {
      await api(`/invites/${invite.id}/${action}`, "POST");
      reload();
      if (action === "accept") {
        document.getElementById(INVITES_ID)?.hidePopover();
        router.push(`/workspaces/${invite.workspace.id}`, { transitionTypes: ["nav-forward"] });
      }
    } catch (err) {
      setError((err as Error).message);
    }
  }

  return (
    <Dropdown
      id={INVITES_ID}
      label="Invites"
      trigger={<Mail className="size-5" />}
      count={data?.length ?? 0}
      onToggle={(open) => open && reload()}
    >
      {error && <p className="error m-3">{error}</p>}
      {data?.length === 0 && <Empty icon={<Mail className="size-5" />} text="No pending invites." />}
      <ul className="divide-y divide-zinc-100">
        {data?.map((invite) => (
          <li key={invite.id} className="flex gap-3 px-4 py-3 text-sm">
            <WorkspaceAvatar name={invite.workspace.name} size="md" />
            <div className="min-w-0 flex-1">
              <p className="font-medium">{invite.workspace.name}</p>
              <p className="text-xs text-zinc-500">Invited by {invite.invited_by.name}</p>
              <div className="mt-2.5 flex gap-2">
                <button className="btn px-3 py-1.5 text-xs" onClick={() => respond(invite, "accept")}>Join</button>
                <button className="btn-ghost px-3 py-1.5 text-xs" onClick={() => respond(invite, "decline")}>Decline</button>
              </div>
            </div>
          </li>
        ))}
      </ul>
    </Dropdown>
  );
}

export function AccountMenu({ user }: { user: User }) {
  const router = useRouter();
  return (
    <Dropdown
      id="account-menu"
      label="Account"
      trigger={<Avatar name={user.name} size="sm" />}
      triggerClassName="ml-1 rounded-full ring-offset-2 transition hover:ring-2 hover:ring-zinc-200"
      width="w-64"
      header={
        <div className="flex items-center gap-3 border-b border-zinc-100 px-4 py-3">
          <Avatar name={user.name} size="md" />
          <div className="min-w-0">
            <p className="truncate text-sm font-medium">{user.name}</p>
            <p className="truncate text-xs text-zinc-500">{user.email}</p>
          </div>
        </div>
      }
    >
      <div className="p-1.5">
        <button
          className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-sm text-zinc-700 hover:bg-zinc-100"
          onClick={async () => {
            await api("/auth/logout", "POST");
            router.push("/login");
          }}
        >
          <LogOut className="size-4 text-zinc-400" /> Log out
        </button>
      </div>
    </Dropdown>
  );
}

function timeAgo(iso: string) {
  const minutes = Math.round((Date.now() - Date.parse(iso)) / 60_000);
  if (minutes < 1) return "just now";
  if (minutes < 60) return `${minutes}m ago`;
  if (minutes < 24 * 60) return `${Math.round(minutes / 60)}h ago`;
  return new Date(iso).toLocaleDateString(undefined, { month: "short", day: "numeric" });
}
