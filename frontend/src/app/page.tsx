import type { Metadata } from "next";
import Link from "next/link";
import { Alert, Bell, Chart, Check, Clock, Mail, Users } from "@/components/icons";
import { Avatar, Logo } from "@/components/ui";

// Public homepage. Logged-in visitors never see it: next.config.ts redirects them to /workspaces.
export const metadata: Metadata = { alternates: { canonical: "/" } };

const STEPS = [
  { title: "Create a workspace", body: "Name it, pick your team's timezone and a reminder time." },
  { title: "Invite your team", body: "They get an email and an in-app invite. One click to join." },
  { title: "Post when it suits you", body: "Yesterday, today, blockers. Two minutes, no calendar invite." },
];

const FEATURES = [
  { icon: Clock, title: "Reminders in your timezone", body: "Anyone who hasn't posted gets a nudge at the time you choose, in the workspace's timezone." },
  { icon: Alert, title: "Blockers stand out", body: "Blockers are highlighted in the feed, so the person who can unblock them sees them first." },
  { icon: Chart, title: "Weekly summary", body: "Every Monday: who posted, participation across weekdays, and the blockers from last week." },
  { icon: Bell, title: "Notifications", body: "Invites, reminders and summaries show up in the app and in your inbox." },
  { icon: Users, title: "Roles that make sense", body: "Admins manage members and settings. Everyone else just posts and reads." },
  { icon: Mail, title: "Secure accounts", body: "Verified emails, password reset links, and sessions that stay in sync across tabs." },
];

export default function Home() {
  return (
    <div className="bg-white text-zinc-900">
      <header className="sticky top-0 z-10 border-b border-zinc-200/70 bg-white/80 backdrop-blur">
        <nav className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3 sm:px-6">
          <Link href="/" aria-label="Daybrief home"><Logo /></Link>
          <div className="flex items-center gap-2">
            <Link href="/login" className="btn-ghost border-transparent shadow-none">Log in</Link>
            <Link href="/login?mode=register" className="btn">Get started</Link>
          </div>
        </nav>
      </header>

      <main>
        {/* Hero */}
        <section className="relative overflow-hidden">
          <div
            className="pointer-events-none absolute inset-0"
            style={{
              background:
                "radial-gradient(50% 60% at 10% 0%, color-mix(in oklab, var(--color-brand-200) 60%, transparent), transparent), radial-gradient(40% 50% at 100% 30%, color-mix(in oklab, var(--color-cyan-200) 50%, transparent), transparent)",
            }}
          />
          <div className="relative mx-auto grid max-w-6xl items-center gap-14 px-4 py-20 sm:px-6 lg:grid-cols-2 lg:py-28">
            <div className="animate-fade-up">
              <p className="badge bg-brand-50 text-brand-700 ring-1 ring-brand-200">Async daily standups</p>
              <h1 className="mt-5 text-4xl leading-tight font-semibold tracking-tight sm:text-5xl">
                Standups that don&apos;t need a meeting.
              </h1>
              <p className="mt-5 max-w-lg text-lg text-zinc-600">
                Everyone answers three questions when it suits them. Your team gets one feed, and blockers surface
                before they cost a day.
              </p>
              <div className="mt-8 flex flex-wrap gap-3">
                <Link href="/login?mode=register" className="btn px-5 py-2.5 text-base">Start for free</Link>
                <Link href="/login" className="btn-ghost px-5 py-2.5 text-base">Log in</Link>
              </div>
              <ul className="mt-8 flex flex-wrap gap-x-6 gap-y-2 text-sm text-zinc-500">
                {["Free to use", "No meetings", "Works across timezones"].map((t) => (
                  <li key={t} className="flex items-center gap-1.5"><Check className="size-4 text-brand-600" /> {t}</li>
                ))}
              </ul>
            </div>

            <FeedPreview />
          </div>
        </section>

        {/* How it works */}
        <section className="border-y border-zinc-200/70 bg-zinc-50/60">
          <div className="mx-auto max-w-6xl px-4 py-20 sm:px-6">
            <p className="eyebrow text-brand-600">How it works</p>
            <h2 className="mt-2 text-3xl font-semibold tracking-tight">Up and running in a minute</h2>
            <ol className="mt-10 grid gap-6 md:grid-cols-3">
              {STEPS.map((s, i) => (
                <li key={s.title} className="card p-6">
                  <span className="flex size-8 items-center justify-center rounded-full bg-brand-600 text-sm font-semibold text-white">
                    {i + 1}
                  </span>
                  <h3 className="mt-4 font-semibold">{s.title}</h3>
                  <p className="mt-1 text-sm text-zinc-600">{s.body}</p>
                </li>
              ))}
            </ol>
          </div>
        </section>

        {/* Features */}
        <section className="mx-auto max-w-6xl px-4 py-20 sm:px-6">
          <p className="eyebrow text-brand-600">Features</p>
          <h2 className="mt-2 text-3xl font-semibold tracking-tight">Everything a standup needs, nothing it doesn&apos;t</h2>
          <div className="mt-10 grid gap-x-8 gap-y-10 sm:grid-cols-2 lg:grid-cols-3">
            {FEATURES.map(({ icon: Icon, title, body }) => (
              <div key={title}>
                <span className="flex size-10 items-center justify-center rounded-xl bg-brand-50 text-brand-700 ring-1 ring-brand-100">
                  <Icon className="size-5" />
                </span>
                <h3 className="mt-4 font-semibold">{title}</h3>
                <p className="mt-1 text-sm text-zinc-600">{body}</p>
              </div>
            ))}
          </div>
        </section>

        {/* Final call to action */}
        <section className="px-4 pb-20 sm:px-6">
          <div className="relative mx-auto max-w-6xl overflow-hidden rounded-3xl bg-brand-700 px-6 py-16 text-center text-white">
            <div
              className="pointer-events-none absolute inset-0"
              style={{
                background:
                  "radial-gradient(50% 80% at 0% 0%, color-mix(in oklab, var(--color-brand-400) 55%, transparent), transparent), radial-gradient(50% 80% at 100% 100%, color-mix(in oklab, var(--color-cyan-400) 45%, transparent), transparent)",
              }}
            />
            <div className="relative">
              <h2 className="text-3xl font-semibold tracking-tight">Give your team its mornings back.</h2>
              <p className="mx-auto mt-3 max-w-md text-brand-100">Set up a workspace in a minute and invite your team.</p>
              <Link
                href="/login?mode=register"
                className="mt-8 inline-flex rounded-lg bg-white px-5 py-2.5 font-medium text-brand-700 shadow-sm transition hover:bg-brand-50"
              >
                Create your workspace
              </Link>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-zinc-200/70">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-3 px-4 py-6 text-sm text-zinc-500 sm:flex-row sm:px-6">
          <Logo />
          <p>Yesterday · Today · Blockers. Two minutes a day.</p>
        </div>
      </footer>
    </div>
  );
}

// A static mock of the standup feed, so visitors see the product before signing up.
function FeedPreview() {
  return (
    <div className="card relative mx-auto w-full max-w-md p-5 shadow-xl shadow-brand-900/10 lg:rotate-1" aria-hidden>
      <div className="flex items-center justify-between">
        <div>
          <p className="font-semibold">Product team</p>
          <p className="text-xs text-zinc-500">Today · 3 of 4 posted</p>
        </div>
        <div className="flex -space-x-1">
          {["Priya Sharma", "Jordan Lee", "Sam Okafor", "Maya Chen"].map((n) => (
            <span key={n} className="rounded-full ring-2 ring-white"><Avatar name={n} size="xs" /></span>
          ))}
        </div>
      </div>
      <div className="mt-5 space-y-3">
        <PreviewPost name="Priya Sharma" time="9:12 AM" today="Finishing the CSV export for billing." blocker="Waiting on prod read access." />
        <PreviewPost name="Jordan Lee" time="9:40 AM" today="E2E tests for settings, then the notifications revamp." />
        <PreviewPost name="Sam Okafor" time="10:05 AM" today="Pairing with Priya on the export, then code review." />
        <div className="flex items-center gap-2 rounded-xl border border-dashed border-zinc-200 px-3 py-2.5 text-sm text-zinc-400">
          <Avatar name="Maya Chen" size="xs" /> Maya Chen <span className="ml-auto text-xs">Waiting</span>
        </div>
      </div>
    </div>
  );
}

function PreviewPost({ name, time, today, blocker }: { name: string; time: string; today: string; blocker?: string }) {
  return (
    <div className="rounded-xl border border-zinc-200/80 p-3">
      <div className="flex items-center gap-2">
        <Avatar name={name} size="xs" />
        <span className="text-sm font-medium">{name}</span>
        <span className="ml-auto text-xs text-zinc-400">{time}</span>
      </div>
      <p className="mt-2 text-sm text-zinc-700">{today}</p>
      {blocker && (
        <p className="mt-2 flex items-center gap-1.5 rounded-md bg-amber-50 px-2 py-1.5 text-xs text-amber-800">
          <Alert className="size-3.5" /> {blocker}
        </p>
      )}
    </div>
  );
}
