import { createContext, useCallback, useContext, useEffect, useState } from "react";

// ---- Types (mirror the backend's JSON responses) ----
export type Role = "ADMIN" | "MEMBER";
export type User = { id: string; email: string; name: string; email_verified: boolean; created_at: string };
export type Workspace = {
  id: string;
  name: string;
  timezone: string;
  reminder_time: string | null; // "HH:MM" in the workspace timezone, null = off
  created_at: string;
};
export type MyWorkspace = Workspace & { role: Role; member_count: number };
export type Membership = { user_id: string; workspace_id: string; role: Role; created_at: string; user: User };
export type WorkspaceDetail = Workspace & { memberships: Membership[] };
export type Standup = {
  id: string;
  yesterday: string;
  today: string;
  blockers: string | null;
  user_id: string;
  workspace_id: string;
  date: string;
  created_at: string;
  user: User;
};
export type Invite = { id: string; email: string; workspace_id: string; accepted: boolean; created_at: string };
export type MyInvite = Invite & { workspace: Workspace; invited_by: { id: string; name: string } };
export type Notification = { id: string; text: string; seen: boolean; created_at: string };
export type Summary = {
  from: string;
  to: string;
  members: { id: string; name: string; role: Role; days_posted: number; days: string[] }[]; // days: "YYYY-MM-DD"
  blockers: { id: string; date: string; blockers: string; user: { id: string; name: string } }[];
};

// ---- Logged-in user ----
// The session itself is an httpOnly cookie the browser sends automatically; page code can't read it.
// AppShell loads the user from /auth/me and provides it here for every logged-in page.
export const UserContext = createContext<User | null>(null);
export const useCurrentUser = () => useContext(UserContext)!;

// ---- Fetch wrapper ----
// "/api" is proxied to the Express backend by next.config.ts, so the cookie goes along.
const NO_REDIRECT = ["/auth/login", "/auth/register"]; // a 401 there just means wrong password

export async function api<T = unknown>(path: string, method = "GET", body?: unknown): Promise<T> {
  const res = await fetch("/api" + path, {
    method,
    headers: body === undefined ? undefined : { "Content-Type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  if (res.status === 401 && !NO_REDIRECT.includes(path)) {
    // not logged in, or the cookie expired → back to login
    // Plain function, not a component, so useRouter isn't available; a full page load is fine here.
    // eslint-disable-next-line @next/next/no-location-assign-relative-destination
    window.location.href = "/login";
  }
  if (!res.ok) {
    const data = await res.json().catch(() => null);
    throw new Error(data?.error ?? `Request failed (${res.status})`);
  }
  return res.status === 204 ? (undefined as T) : res.json();
}

/**
 * Load data from a GET endpoint. Call reload() after a change to refetch. Pass null to skip.
 * Results are remembered with the path they came from: when the path changes (another day, week...)
 * you get `undefined` (a loading state) instead of the previous path's data. A reload of the same
 * path keeps showing the current data until the fresh copy arrives, so nothing flickers.
 */
export function useApi<T>(path: string | null) {
  const [result, setResult] = useState<{ path: string; data?: T; error?: string }>();
  const [version, setVersion] = useState(0);

  useEffect(() => {
    if (!path) return;
    let cancelled = false;
    api<T>(path).then(
      (data) => !cancelled && setResult({ path, data }),
      // keep showing the last good data for this path (e.g. a polling hiccup), plus the error
      (e: Error) => !cancelled && setResult((prev) => ({ path, data: prev?.path === path ? prev.data : undefined, error: e.message })),
    );
    return () => {
      cancelled = true;
    };
  }, [path, version]);

  const reload = useCallback(() => setVersion((v) => v + 1), []);
  const current = result?.path === path ? result : undefined;
  return { data: current?.data, error: current?.error, reload };
}

// ---- Dates ----
// A workspace's "today" is the date in its timezone (en-CA formats dates as YYYY-MM-DD).
export const todayIn = (timeZone: string) => new Date().toLocaleDateString("en-CA", { timeZone });
export const browserTimeZone = () => Intl.DateTimeFormat().resolvedOptions().timeZone;
export const dayOf = (iso: string) => iso.slice(0, 10);
export const formatDay = (day: string) =>
  new Date(day + "T00:00:00Z").toLocaleDateString(undefined, {
    weekday: "short",
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  });
