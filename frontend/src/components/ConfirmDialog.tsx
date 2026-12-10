"use client";

import { useEffect, useRef, useState } from "react";

/**
 * "Are you sure?" modal for destructive actions, replacing the browser's confirm().
 * Native <dialog>: showModal() gives focus trapping, Esc to close and a backdrop for free.
 * Shows its own busy state and the error if onConfirm throws; closes when onConfirm succeeds.
 */
export function ConfirmDialog(props: {
  open: boolean;
  onClose: () => void;
  icon: React.ReactNode;
  title: string;
  children: React.ReactNode;
  confirmLabel: string;
  busyLabel: string;
  onConfirm: () => Promise<unknown>;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const [error, setError] = useState<string>();
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const dialog = ref.current!;
    if (props.open && !dialog.open) dialog.showModal();
    if (!props.open && dialog.open) dialog.close();
  }, [props.open]);

  async function confirm() {
    setBusy(true);
    setError(undefined);
    try {
      await props.onConfirm();
      props.onClose();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <dialog
      ref={ref}
      aria-labelledby="confirm-title"
      className="m-auto w-full max-w-md rounded-2xl border border-zinc-200 bg-white p-0 shadow-2xl backdrop:bg-zinc-900/40 backdrop:backdrop-blur-sm open:animate-fade-up"
      onClose={() => (setError(undefined), props.onClose())}
    >
      <div className="flex gap-4 p-6">
        <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-red-50 text-red-600">{props.icon}</span>
        <div className="min-w-0">
          <h2 id="confirm-title" className="text-lg font-semibold tracking-tight">{props.title}</h2>
          <div className="mt-1 text-sm text-zinc-500">{props.children}</div>
          {error && <p className="error mt-4" role="alert">{error}</p>}
        </div>
      </div>
      <div className="flex justify-end gap-2 border-t border-zinc-100 bg-zinc-50/60 px-6 py-3">
        {/* autoFocus on Cancel: Enter shouldn't confirm by accident */}
        <button className="btn-ghost" onClick={props.onClose} autoFocus>Cancel</button>
        <button className="btn bg-red-600 hover:bg-red-500 focus-visible:outline-red-600" onClick={confirm} disabled={busy}>
          {busy ? props.busyLabel : props.confirmLabel}
        </button>
      </div>
    </dialog>
  );
}
