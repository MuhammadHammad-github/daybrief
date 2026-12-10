"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { api, useApi, UserContext, type User } from "@/lib/api";
import { Mail } from "@/components/icons";
import { Logo } from "@/components/ui";
import { AccountMenu, InvitesMenu, NotificationsMenu } from "./NavMenus";

// Wraps every logged-in page: loads who you are (a 401 sends you to /login), and shows the top bar.
export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const { data: user, error, reload } = useApi<User>("/auth/me");

  // All tabs share one login cookie. If another tab logs out, or logs in as someone else (e.g. via a
  // password-reset link), this tab would keep showing the old account while acting as the new one.
  // So whenever the tab is focused again, re-check who's logged in.
  useEffect(() => {
    if (!user) return;
    async function recheck() {
      const now = await api<User>("/auth/me").catch(() => null); // logged out → api() sends us to /login
      if (!now) return;
      if (now.id !== user!.id) window.location.reload(); // another account: drop every bit of this tab's state
      else if (now.email_verified !== user!.email_verified) reload(); // verified in another tab: hide the banner
    }
    window.addEventListener("focus", recheck);
    return () => window.removeEventListener("focus", recheck);
  }, [user, reload]);

  if (!user) return <Loading error={error} onRetry={reload} />; // also shown while a 401 redirects to /login

  return (
    <div className="min-h-screen">
      {/* named so it stays put while page content slides (see ::view-transition-*(site-header) in globals.css) */}
      <header className="sticky top-0 z-30 border-b border-zinc-200/80 bg-white/80 backdrop-blur-md" style={{ viewTransitionName: "site-header" }}>
        <div className="mx-auto flex h-14 max-w-5xl items-center gap-6 px-4">
          <Link href="/workspaces" transitionTypes={["nav-back"]} aria-label="Daybrief home">
            <Logo />
          </Link>
          <nav className="hidden sm:block">
            <Link
              href="/workspaces"
              transitionTypes={["nav-back"]}
              className={`rounded-md px-2.5 py-1.5 text-sm font-medium transition ${
                pathname === "/workspaces" ? "bg-zinc-100 text-zinc-900" : "text-zinc-500 hover:text-zinc-900"
              }`}
            >
              Workspaces
            </Link>
          </nav>
          <div className="ml-auto flex items-center gap-0.5">
            <InvitesMenu />
            <NotificationsMenu />
            <AccountMenu user={user} />
          </div>
        </div>
      </header>
      {!user.email_verified && <VerifyBanner email={user.email} />}
      <main className="mx-auto max-w-5xl px-4 py-8 sm:py-10">
        <UserContext value={user}>{children}</UserContext>
      </main>
    </div>
  );
}

// Shown until the user clicks the link we emailed at sign-up. Invites stay hidden until then.
// Full-page placeholder until we know who's logged in. On free hosting the API sleeps when idle and
// takes ~30s to wake, so after a few seconds say so instead of looking broken.
function Loading({ error, onRetry }: { error?: string; onRetry: () => void }) {
  const [slow, setSlow] = useState(false);
  useEffect(() => {
    const id = setTimeout(() => setSlow(true), 4000);
    return () => clearTimeout(id);
  }, []);

  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-4 px-4 text-center" role="status">
      <span className={error ? "" : "animate-pulse"}><Logo /></span>
      {error ? (
        <>
          <p className="text-sm text-zinc-500">Couldn&apos;t reach the server. {error}</p>
          <button className="btn-ghost" onClick={onRetry}>Try again</button>
        </>
      ) : (
        slow && <p className="max-w-xs text-sm text-zinc-500">Waking up the server. This can take up to 30 seconds the first time.</p>
      )}
    </div>
  );
}

// It disappears by itself when they verify in another tab (AppShell re-checks on focus).
function VerifyBanner({ email }: { email: string }) {
  const [state, setState] = useState<"idle" | "sending" | "sent" | { error: string }>("idle");

  async function resend() {
    setState("sending");
    try {
      await api("/auth/resend-verification", "POST");
      setState("sent");
    } catch (err) {
      setState({ error: (err as Error).message });
    }
  }

  return (
    <div className="border-b border-amber-200 bg-amber-50">
      <div className="mx-auto flex max-w-5xl flex-wrap items-center gap-x-3 gap-y-1 px-4 py-2.5 text-sm text-amber-900">
        <Mail className="size-4 shrink-0 text-amber-600" />
        <p className="min-w-0 flex-1">
          Verify <strong>{email}</strong> to see and accept workspace invites. Check your inbox for the link.
        </p>
        {state === "sent" ? (
          <span className="font-medium text-amber-800">Sent. Check your inbox.</span>
        ) : typeof state === "object" ? (
          <span className="text-red-700">{state.error}</span>
        ) : (
          <button className="font-medium text-amber-900 underline underline-offset-2 hover:text-amber-700" onClick={resend} disabled={state === "sending"}>
            {state === "sending" ? "Sending…" : "Resend email"}
          </button>
        )}
      </div>
    </div>
  );
}
