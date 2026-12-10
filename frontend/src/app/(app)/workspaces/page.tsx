"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { api, browserTimeZone, useApi, type MyWorkspace, type Workspace } from "@/lib/api";
import { ChevronRight, Globe, Plus, Users } from "@/components/icons";
import { cityOf, PageSlide, WorkspaceAvatar } from "@/components/ui";
import { closeOnBackdrop } from "@/components/ConfirmDialog";

export default function WorkspacesPage() {
  return <PageSlide><WorkspaceList /></PageSlide>;
}

function WorkspaceList() {
  const { data: workspaces, error } = useApi<MyWorkspace[]>("/workspaces");
  const dialog = useRef<HTMLDialogElement>(null);
  const openCreate = () => dialog.current?.showModal();

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Workspaces</h1>
          <p className="mt-1 text-sm text-zinc-500">Each workspace is a team with its own daily standup.</p>
        </div>
        <button className="btn" onClick={openCreate}>
          <Plus className="size-4" /> New workspace
        </button>
      </div>

      {error && <p className="error">{error}</p>}

      {!workspaces && !error && (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {[0, 1, 2].map((i) => <div key={i} className="card h-32 animate-pulse bg-zinc-100/60" />)}
        </div>
      )}

      {workspaces?.length === 0 && (
        <div className="card flex flex-col items-center px-6 py-14 text-center">
          <span className="flex size-12 items-center justify-center rounded-2xl bg-brand-50 text-brand-600">
            <Users className="size-6" />
          </span>
          <h2 className="mt-4 font-semibold">No workspaces yet</h2>
          <p className="mt-1 max-w-sm text-sm text-zinc-500">
            Create one for your team, or accept an invite from the ✉ menu at the top.
          </p>
          <button className="btn mt-6" onClick={openCreate}>
            <Plus className="size-4" /> Create a workspace
          </button>
        </div>
      )}

      {!!workspaces?.length && (
        <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {workspaces.map((w) => (
            <li key={w.id}>
              <Link
                href={`/workspaces/${w.id}`}
                transitionTypes={["nav-forward"]}
                className="card group flex h-full flex-col p-5 transition hover:-translate-y-0.5 hover:border-brand-200 hover:shadow-md hover:shadow-brand-900/5"
              >
                <div className="flex items-start justify-between">
                  <WorkspaceAvatar name={w.name} size="md" />
                  <span className={`badge ${w.role === "ADMIN" ? "bg-brand-50 text-brand-700" : "bg-zinc-100 text-zinc-600"}`}>
                    {w.role === "ADMIN" ? "Admin" : "Member"}
                  </span>
                </div>
                <h2 className="mt-4 font-semibold text-zinc-900">{w.name}</h2>
                <div className="mt-1 flex items-center gap-3 text-xs text-zinc-500">
                  <span className="inline-flex items-center gap-1">
                    <Users className="size-3.5" /> {w.member_count} {w.member_count === 1 ? "member" : "members"}
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <Globe className="size-3.5" /> {cityOf(w.timezone)}
                  </span>
                  <ChevronRight className="ml-auto size-4 text-zinc-300 transition group-hover:translate-x-0.5 group-hover:text-brand-600" />
                </div>
              </Link>
            </li>
          ))}
        </ul>
      )}

      <CreateWorkspaceDialog dialogRef={dialog} />
    </div>
  );
}

// Native <dialog>: showModal() gives focus trapping, Esc to close and a backdrop for free.
function CreateWorkspaceDialog({ dialogRef }: { dialogRef: React.RefObject<HTMLDialogElement | null> }) {
  const router = useRouter();
  const [error, setError] = useState<string>();
  const [busy, setBusy] = useState(false);

  async function create(e: React.SubmitEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    setBusy(true);
    setError(undefined);
    try {
      const workspace = await api<Workspace>("/workspaces", "POST", {
        name: new FormData(form).get("name"),
        timezone: browserTimeZone(), // the team's timezone starts as yours; admins can change it in Settings
      });
      form.reset(); // Next keeps this page alive in the background, so clear it before leaving
      dialogRef.current?.close();
      router.push(`/workspaces/${workspace.id}`, { transitionTypes: ["nav-forward"] });
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="new-workspace-title"
      className="m-auto w-full max-w-md rounded-2xl border border-zinc-200 bg-white p-0 shadow-2xl backdrop:bg-zinc-900/40 backdrop:backdrop-blur-sm open:animate-fade-up"
      onClose={() => setError(undefined)}
      {...closeOnBackdrop}
    >
      <form onSubmit={create} className="space-y-5 p-6">
        <div>
          <h2 id="new-workspace-title" className="text-lg font-semibold tracking-tight">New workspace</h2>
          <p className="mt-1 text-sm text-zinc-500">You&apos;ll be its admin and can invite your team next.</p>
        </div>
        <div>
          <label className="label" htmlFor="ws-name">Team name</label>
          <input className="input" id="ws-name" name="name" required maxLength={100} placeholder="Acme Dev Team" autoFocus />
          <p className="mt-1.5 flex items-center gap-1 text-xs text-zinc-500">
            <Globe className="size-3.5" /> Uses your current timezone. You can change it later in Settings.
          </p>
        </div>
        {error && <p className="error">{error}</p>}
        <div className="flex justify-end gap-2">
          <button type="button" className="btn-ghost" onClick={() => dialogRef.current?.close()}>Cancel</button>
          <button className="btn" disabled={busy}>{busy ? "Creating…" : "Create workspace"}</button>
        </div>
      </form>
    </dialog>
  );
}
