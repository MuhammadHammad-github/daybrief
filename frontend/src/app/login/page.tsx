"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { api } from "@/lib/api";
import { Alert, Mail } from "@/components/icons";
import { Avatar, Logo } from "@/components/ui";

type Mode = "login" | "register" | "forgot";
const COPY: Record<Mode, { title: string; subtitle: string; submit: string }> = {
  login: { title: "Welcome back", subtitle: "Log in to see what your team is up to.", submit: "Log in" },
  register: { title: "Create your account", subtitle: "Start running standups without the meeting.", submit: "Create account" },
  forgot: { title: "Reset your password", subtitle: "We'll email you a link to choose a new one.", submit: "Send reset link" },
};

// One page for log in, sign up and "forgot password".
export default function LoginPage() {
  const router = useRouter();
  // The mode lives in the URL (?mode=register|forgot), not in state: Next keeps this page alive in the
  // background, so state set on an earlier visit would ignore the link that brought you back.
  const param = useSearchParams().get("mode");
  const mode: Mode = param === "register" || param === "forgot" ? param : "login";
  const [error, setError] = useState<string>();
  const [busy, setBusy] = useState(false);
  const [resetSentTo, setResetSentTo] = useState<string>();

  // Clear leftovers from the previous mode whenever it changes (by a button here or a link elsewhere).
  const [shownMode, setShownMode] = useState(mode);
  if (shownMode !== mode) {
    setShownMode(mode);
    setError(undefined);
    setResetSentTo(undefined);
  }

  const switchTo = (next: Mode) => router.replace(next === "login" ? "/login" : `/login?mode=${next}`, { scroll: false });

  async function submit(e: React.SubmitEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const fields = Object.fromEntries(new FormData(form));
    setBusy(true);
    setError(undefined);
    try {
      if (mode === "forgot") {
        await api("/auth/forgot-password", "POST", fields);
        setResetSentTo(String(fields.email));
        return;
      }
      await api(`/auth/${mode}`, "POST", fields); // sets the httpOnly login cookie
      form.reset(); // don't leave the password sitting in a page Next keeps alive in the background
      router.push("/workspaces");
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  const copy = COPY[mode];
  return (
    <main className="grid min-h-screen lg:grid-cols-[1.1fr_1fr]">
      <BrandPanel />

      <section className="flex items-center justify-center px-4 py-12">
        <div className="w-full max-w-sm">
          <Link href="/" className="mb-8 inline-block lg:hidden" aria-label="Daybrief home">
            <Logo />
          </Link>
          <h1 className="text-2xl font-semibold tracking-tight">{copy.title}</h1>
          <p className="mt-1 text-sm text-zinc-500">{copy.subtitle}</p>

          {resetSentTo ? (
            <div className="mt-8 rounded-xl border border-brand-200 bg-brand-50 p-4 text-sm text-brand-900" role="status">
              <p className="flex items-center gap-2 font-medium"><Mail className="size-4" /> Check your inbox</p>
              <p className="mt-1 text-brand-800">
                If an account exists for <strong>{resetSentTo}</strong>, a reset link is on its way. It works for 1 hour.
              </p>
            </div>
          ) : (
            <form onSubmit={submit} className="mt-8 space-y-4">
              {mode === "register" && (
                <div>
                  <label className="label" htmlFor="name">Full name</label>
                  <input className="input" id="name" name="name" required autoComplete="name" placeholder="Maya Chen" />
                </div>
              )}
              <div>
                <label className="label" htmlFor="email">Email</label>
                <input className="input" id="email" name="email" type="email" required autoComplete="email" placeholder="you@company.com" />
              </div>
              {mode !== "forgot" && (
                <div>
                  <div className="flex items-baseline justify-between">
                    <label className="label" htmlFor="password">Password</label>
                    {mode === "login" && (
                      <button type="button" className="text-xs font-medium text-brand-600 hover:text-brand-500" onClick={() => switchTo("forgot")}>
                        Forgot password?
                      </button>
                    )}
                  </div>
                  <input
                    className="input"
                    id="password"
                    name="password"
                    type="password"
                    required
                    minLength={mode === "register" ? 8 : undefined}
                    autoComplete={mode === "register" ? "new-password" : "current-password"}
                    placeholder={mode === "register" ? "At least 8 characters" : "••••••••"}
                  />
                </div>
              )}
              {error && (
                <p className="error flex items-start gap-2" role="alert">
                  <Alert className="mt-0.5 size-4 shrink-0" /> {error}
                </p>
              )}
              <button className="btn w-full py-2.5" disabled={busy}>
                {busy ? "Please wait…" : copy.submit}
              </button>
            </form>
          )}

          <p className="mt-6 text-center text-sm text-zinc-500">
            {mode === "login" ? "New to Daybrief?" : mode === "register" ? "Already have an account?" : "Remembered it?"}{" "}
            <button
              type="button"
              className="font-medium text-brand-600 hover:text-brand-500"
              onClick={() => switchTo(mode === "login" ? "register" : "login")}
            >
              {mode === "login" ? "Create an account" : "Log in"}
            </button>
          </p>
        </div>
      </section>
    </main>
  );
}

// Left half on desktop: product pitch with a preview of what a standup looks like.
function BrandPanel() {
  return (
    <section className="relative hidden flex-col justify-between overflow-hidden bg-brand-700 p-12 text-white lg:flex">
      <div
        className="pointer-events-none absolute inset-0 opacity-90"
        style={{
          background:
            "radial-gradient(60% 50% at 15% 10%, color-mix(in oklab, var(--color-brand-400) 55%, transparent), transparent), radial-gradient(50% 50% at 90% 90%, color-mix(in oklab, var(--color-cyan-400) 45%, transparent), transparent)",
        }}
      />
      <Link href="/" className="relative self-start" aria-label="Daybrief home">
        <Logo light />
      </Link>

      <div className="relative max-w-md">
        <h2 className="text-4xl leading-tight font-semibold tracking-tight">Standups that don&apos;t need a meeting.</h2>
        <p className="mt-4 text-base text-brand-100">
          Everyone answers three questions when it suits them. The team sees one feed, and blockers surface before
          they cost a day.
        </p>

        <div className="relative mt-10 h-80">
          <PreviewCard
            className="absolute top-0 left-0 w-80 -rotate-2"
            name="Priya Sharma"
            today="Finishing the CSV export for billing."
            blocker="Waiting on prod read access."
          />
          <PreviewCard
            className="absolute top-44 left-20 w-80 rotate-1"
            name="Jordan Lee"
            today="E2E tests for settings, then the notifications revamp."
          />
        </div>
      </div>

      <p className="relative text-sm text-brand-200">Yesterday · Today · Blockers. Two minutes a day.</p>
    </section>
  );
}

function PreviewCard({ name, today, blocker, className }: { name: string; today: string; blocker?: string; className: string }) {
  return (
    <div className={`rounded-xl bg-white p-4 text-zinc-900 shadow-2xl shadow-brand-950/40 ${className}`}>
      <div className="flex items-center gap-2">
        <Avatar name={name} size="xs" />
        <span className="text-sm font-medium">{name}</span>
        <span className="ml-auto text-xs text-zinc-400">9:12 AM</span>
      </div>
      <p className="mt-3 eyebrow">Today</p>
      <p className="text-sm text-zinc-700">{today}</p>
      {blocker && (
        <p className="mt-3 flex items-center gap-1.5 rounded-md bg-amber-50 px-2 py-1.5 text-xs text-amber-800">
          <Alert className="size-3.5" /> {blocker}
        </p>
      )}
    </div>
  );
}
