import { Suspense } from "react";
import type { Metadata } from "next";

// The page itself is a client component, which can't export metadata, so it lives here.
export const metadata: Metadata = { title: "Log in", alternates: { canonical: "/login" } };

// Suspense: the page reads ?mode=register (useSearchParams), which needs a boundary.
export default function LoginLayout({ children }: LayoutProps<"/login">) {
  return <Suspense>{children}</Suspense>;
}
