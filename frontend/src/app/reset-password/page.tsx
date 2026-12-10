"use client";

import { Suspense, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { api } from "@/lib/api";
import { Alert } from "@/components/icons";
import { Logo } from "@/components/ui";

// Opened from the "Reset your password" email: /reset-password?token=...
export default function ResetPasswordPage() {
  return (
    <main className="flex min-h-screen items-center justify-center px-4 py-12">
      <div className="w-full max-w-sm">
        <Logo />
        {/* useSearchParams reads the URL, which only exists in the browser */}
        <Suspense>
          <ResetForm />
        </Suspense>
      </div>
    </main>
  );
}

function ResetForm() {
  const router = useRouter();
  const token = useSearchParams().get("token") ?? "";
  const [error, setError] = useState<string>();
  const [busy, setBusy] = useState(false);

  async function submit(e: React.SubmitEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    setBusy(true);
    setError(undefined);
    try {
      await api("/auth/reset-password", "POST", { token, password: new FormData(form).get("password") }); // also logs you in
      form.reset();
      router.push("/workspaces");
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <h1 className="mt-8 text-2xl font-semibold tracking-tight">Choose a new password</h1>
      <p className="mt-1 text-sm text-zinc-500">You&apos;ll be logged in straight after.</p>
      <form onSubmit={submit} className="mt-8 space-y-4">
        <div>
          <label className="label" htmlFor="password">New password</label>
          <input className="input" id="password" name="password" type="password" required minLength={8} autoComplete="new-password" placeholder="At least 8 characters" autoFocus />
        </div>
        {(error || !token) && (
          <div className="error flex items-start gap-2" role="alert">
            <Alert className="mt-0.5 size-4 shrink-0" />
            <span>
              {error ?? "This link is incomplete. Open the full link from the email, or ask for a new one."}{" "}
              <Link href="/login" className="font-medium underline">Request a new link</Link>
            </span>
          </div>
        )}
        <button className="btn w-full py-2.5" disabled={busy || !token}>{busy ? "Saving…" : "Set password and log in"}</button>
      </form>
    </>
  );
}
