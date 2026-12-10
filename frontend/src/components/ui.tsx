// Small shared visual pieces: logo, avatars, page slide.
import { ViewTransition } from "react";

const SLIDE = { "nav-forward": "nav-forward", "nav-back": "nav-back", default: "none" };

/** Slides a page left/right when a <Link transitionTypes={["nav-forward" | "nav-back"]}> navigates to or from it. CSS in globals.css. */
export function PageSlide({ children }: { children: React.ReactNode }) {
  return <ViewTransition enter={SLIDE} exit={SLIDE} default="none">{children}</ViewTransition>;
}

/** App logo: a mark (three stacked "update" bars) + wordmark. */
export function Logo({ light = false }: { light?: boolean }) {
  return (
    <span className="inline-flex items-center gap-2">
      <span
        className={`flex size-7 items-center justify-center rounded-lg ${
          light ? "bg-white/15 ring-1 ring-white/25" : "bg-brand-600 shadow-sm shadow-brand-600/30"
        }`}
      >
        <svg viewBox="0 0 16 16" className="size-4" aria-hidden>
          <rect x="3" y="3.5" width="10" height="2" rx="1" fill="white" />
          <rect x="3" y="7" width="7" height="2" rx="1" fill="white" opacity=".8" />
          <rect x="3" y="10.5" width="4" height="2" rx="1" fill="white" opacity=".6" />
        </svg>
      </span>
      <span className={`text-[15px] font-semibold tracking-tight ${light ? "text-white" : "text-zinc-900"}`}>Daybrief</span>
    </span>
  );
}

// Soft colour pairs; each name always gets the same one.
const COLORS = [
  "bg-rose-100 text-rose-700",
  "bg-amber-100 text-amber-800",
  "bg-emerald-100 text-emerald-700",
  "bg-sky-100 text-sky-700",
  "bg-violet-100 text-violet-700",
  "bg-pink-100 text-pink-700",
  "bg-teal-100 text-teal-700",
  "bg-indigo-100 text-indigo-700",
];

const colorFor = (seed: string) => COLORS[[...seed].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7) % COLORS.length];

export const initials = (name: string) =>
  name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase())
    .join("");

const SIZES = { xs: "size-6 text-[10px]", sm: "size-8 text-xs", md: "size-9 text-sm", lg: "size-12 text-base" };

/** Round initials avatar for a person. */
export function Avatar({ name, size = "sm" }: { name: string; size?: keyof typeof SIZES }) {
  return (
    <span
      className={`inline-flex shrink-0 items-center justify-center rounded-full font-semibold ${SIZES[size]} ${colorFor(name)}`}
      title={name}
      aria-hidden
    >
      {initials(name)}
    </span>
  );
}

/** Rounded-square initials tile for a workspace. */
export function WorkspaceAvatar({ name, size = "md" }: { name: string; size?: keyof typeof SIZES }) {
  return (
    <span
      className={`inline-flex shrink-0 items-center justify-center rounded-xl font-semibold ${SIZES[size]} ${colorFor(name)}`}
      aria-hidden
    >
      {initials(name)}
    </span>
  );
}

/** "America/New_York" → "New York" */
export const cityOf = (timeZone: string) => timeZone.split("/").pop()!.replaceAll("_", " ");
