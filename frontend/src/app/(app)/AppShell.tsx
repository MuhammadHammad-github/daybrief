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
  const { data: user, reload } = useApi<User>("/auth/me");

  if (!user) return null; // brief blank while /auth/me loads (or while redirecting to /login)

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
      {!user.email_verified && <VerifyBanner email={user.email} onFocusBack={reload} />}
      <main className="mx-auto max-w-5xl px-4 py-8 sm:py-10">
        <UserContext value={user}>{children}</UserContext>
      </main>
    </div>
  );
}

// Shown until the user clicks the link we emailed at sign-up. Invites stay hidden until then.
function VerifyBanner({ email, onFocusBack }: { email: string; onFocusBack: () => void }) {
  const [state, setState] = useState<"idle" | "sending" | "sent" | { error: string }>("idle");

  // They'll usually verify in another tab; re-check when they come back to this one.
  useEffect(() => {
    window.addEventListener("focus", onFocusBack);
    return () => window.removeEventListener("focus", onFocusBack);
  }, [onFocusBack]);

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
