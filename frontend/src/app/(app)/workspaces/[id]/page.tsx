"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useApi, useCurrentUser, type WorkspaceDetail } from "@/lib/api";
import { ArrowLeft, Chart, Globe, List, Settings, Users } from "@/components/icons";
import { cityOf, PageSlide, WorkspaceAvatar } from "@/components/ui";
import { StandupsTab } from "./StandupsTab";
import { SummaryTab } from "./SummaryTab";
import { MembersTab } from "./MembersTab";
import { SettingsTab } from "./SettingsTab";

const TABS = [
  { id: "standups", label: "Standups", icon: List },
  { id: "summary", label: "Weekly summary", icon: Chart },
  { id: "members", label: "Members", icon: Users },
  { id: "settings", label: "Settings", icon: Settings, adminOnly: true },
] as const;
type Tab = (typeof TABS)[number]["id"];

function placeUnderline(nav: HTMLElement | null, bar: HTMLElement | null, animate: boolean) {
  const active = nav?.querySelector<HTMLElement>('[aria-selected="true"]');
  if (!active || !bar) return;
  bar.style.transitionProperty = animate && bar.style.width ? "" : "none"; // first placement and resizes jump; tab switches slide
  bar.style.left = `${active.offsetLeft}px`;
  bar.style.width = `${active.offsetWidth}px`;
}

export default function WorkspacePage() {
  return <PageSlide><Workspace /></PageSlide>;
}

function Workspace() {
  const { id } = useParams<{ id: string }>();
  const me = useCurrentUser();
  const workspace = useApi<WorkspaceDetail>(`/workspaces/${id}`);
  const [tab, setTab] = useState<Tab>("standups");
  const navRef = useRef<HTMLElement>(null);
  const barRef = useRef<HTMLSpanElement>(null);

  // Slide the underline to the selected tab after every render (it's two style writes)...
  useLayoutEffect(() => placeUnderline(navRef.current, barRef.current, true));
  // ...and snap it into place when the tabs resize: window resize, the sm: padding change, fonts loading.
  const loaded = !!workspace.data;
  useEffect(() => {
    const nav = navRef.current;
    if (!nav) return;
    const observer = new ResizeObserver(() => placeUnderline(nav, barRef.current, false));
    [nav, ...nav.querySelectorAll("button")].forEach((el) => observer.observe(el));
    return () => observer.disconnect();
  }, [loaded]);

  // Browser tab / history title. Metadata can't do this (the name loads in the browser), so set it
  // directly and put the previous title back when leaving.
  const name = workspace.data?.name;
  useEffect(() => {
    if (!name) return;
    const previous = document.title;
    document.title = `${name} · Daybrief`;
    return () => void (document.title = previous);
  }, [name]);

  if (workspace.error) {
    return (
      <div className="card flex flex-col items-center px-6 py-14 text-center">
        <h1 className="font-semibold">Workspace not found</h1>
        <p className="mt-1 text-sm text-zinc-500">It may have been deleted, or you&apos;re no longer a member.</p>
        <Link href="/workspaces" transitionTypes={["nav-back"]} className="btn-ghost mt-6"><ArrowLeft className="size-4" /> All workspaces</Link>
      </div>
    );
  }
  if (!workspace.data) {
    return (
      <div className="space-y-4">
        <div className="h-14 w-72 animate-pulse rounded-xl bg-zinc-200/60" />
        <div className="h-64 animate-pulse rounded-2xl bg-zinc-200/40" />
      </div>
    );
  }

  const ws = workspace.data;
  const isAdmin = ws.memberships.some((m) => m.user_id === me.id && m.role === "ADMIN");

  return (
    <div className="space-y-6">
      <div>
        <Link href="/workspaces" transitionTypes={["nav-back"]} className="inline-flex items-center gap-1 text-sm text-zinc-500 hover:text-zinc-900">
          <ArrowLeft className="size-3.5" /> All workspaces
        </Link>
        <div className="mt-3 flex items-center gap-4">
          <WorkspaceAvatar name={ws.name} size="lg" />
          <div className="min-w-0">
            <h1 className="truncate text-2xl font-semibold tracking-tight">{ws.name}</h1>
            <div className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-zinc-500">
              <span className="inline-flex items-center gap-1">
                <Users className="size-3.5" /> {ws.memberships.length} {ws.memberships.length === 1 ? "member" : "members"}
              </span>
              <span className="inline-flex items-center gap-1">
                <Globe className="size-3.5" /> {cityOf(ws.timezone)} time
              </span>
              {isAdmin && <span className="badge bg-brand-50 text-brand-700">Admin</span>}
            </div>
          </div>
        </div>
      </div>

      {/* inset shadow instead of border-b: the active underline paints over it without overflowing (which showed a scrollbar) */}
      <nav ref={navRef} className="relative -mx-4 flex gap-1 overflow-x-auto px-4 shadow-[inset_0_-1px_0_var(--color-zinc-200)] [scrollbar-width:none] sm:mx-0 sm:px-0" role="tablist">
        {TABS.filter((t) => !("adminOnly" in t) || isAdmin).map(({ id: tabId, label, icon: Icon }) => (
          <button
            key={tabId}
            role="tab"
            aria-selected={tab === tabId}
            onClick={() => setTab(tabId)}
            className={`inline-flex shrink-0 items-center gap-2 px-3 py-3 text-sm font-medium transition ${
              tab === tabId ? "text-zinc-900" : "text-zinc-500 hover:text-zinc-900"
            }`}
          >
            <Icon className={`size-4 transition ${tab === tabId ? "text-brand-600" : ""}`} />
            {label}
          </button>
        ))}
        {/* one underline that slides to the active tab; positioned by the layout effect above */}
        <span ref={barRef} className="absolute bottom-0 h-0.5 rounded-full bg-brand-600 transition-[left,width] duration-300 ease-out" />
      </nav>

      {/* key remounts the wrapper on every tab switch, which replays the fade-up */}
      <div key={tab} className="animate-fade-up">
        {tab === "standups" && <StandupsTab workspace={ws} me={me} />}
        {tab === "summary" && <SummaryTab workspaceId={ws.id} timezone={ws.timezone} />}
        {tab === "members" && <MembersTab workspace={ws} me={me} isAdmin={isAdmin} onChange={workspace.reload} />}
        {tab === "settings" && isAdmin && <SettingsTab workspace={ws} onChange={workspace.reload} />}
      </div>
    </div>
  );
}
