import { Suspense } from "react";
import { AppShell } from "./AppShell";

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
