import { Suspense } from "react";
import type { Metadata } from "next";
import { AppShell } from "./AppShell";

// Logged-in pages: keep them out of search results even if a link to one gets shared publicly.
export const metadata: Metadata = { title: "Workspaces", robots: { index: false, follow: false } };

// (app) is a route group: its pages share this layout without "/app" appearing in the URL.
// Suspense is required because the shell and pages read the URL (usePathname/useParams),
// which only exists in the browser, so Next.js can't prerender them at build time.
export default function AppLayout({ children }: LayoutProps<"/">) {
  return (
    <Suspense fallback={null}>
      <AppShell>{children}</AppShell>
    </Suspense>
  );
}
