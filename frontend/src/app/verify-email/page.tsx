"use client";

import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { api } from "@/lib/api";
import { Alert, Check } from "@/components/icons";
import { Logo } from "@/components/ui";

// Opened from the "Verify your email" email: /verify-email?token=...
// Works without being logged in, since the link may be opened on another device.
export default function VerifyEmailPage() {
  return (
    <main className="flex min-h-screen items-center justify-center px-4 py-12">
      <div className="w-full max-w-sm text-center">
        <div className="flex justify-center"><Logo /></div>
        {/* useSearchParams reads the URL, which only exists in the browser */}
        <Suspense>
          <Verify />
        </Suspense>
      </div>
    </main>
  );
}

function Verify() {
  const token = useSearchParams().get("token") ?? "";
  const [result, setResult] = useState<{ ok: true } | { ok: false; error: string }>();

  useEffect(() => {
    // Safe to repeat (dev mode runs effects twice): verifying twice is a no-op.
    api("/auth/verify", "POST", { token }).then(
      () => setResult({ ok: true }),
      (err: Error) => setResult({ ok: false, error: err.message }),
    );
  }, [token]);

  if (!result) return <p className="mt-10 text-sm text-zinc-500">Verifying your email…</p>;

  return (
    <div className="mt-10 flex flex-col items-center">
      <span className={`flex size-12 items-center justify-center rounded-full ${result.ok ? "bg-brand-50 text-brand-600" : "bg-red-50 text-red-600"}`}>
        {result.ok ? <Check className="size-6" /> : <Alert className="size-6" />}
      </span>
      <h1 className="mt-4 text-xl font-semibold tracking-tight">{result.ok ? "Email verified" : "That link didn't work"}</h1>
      <p className="mt-1 text-sm text-zinc-500">
        {result.ok ? "You can now join the workspaces you're invited to." : `${result.error} Log in to get a new one.`}
      </p>
      <Link href="/workspaces" className="btn mt-6">{result.ok ? "Go to Daybrief" : "Log in"}</Link>
    </div>
  );
}
