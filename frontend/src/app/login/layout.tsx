import type { Metadata } from "next";

// The page itself is a client component, which can't export metadata, so it lives here.
// Uses the site-wide title and description; this just marks /login as the page's one true URL
// (the homepage "/" redirects here for logged-out visitors).
export const metadata: Metadata = { alternates: { canonical: "/login" } };

export default function LoginLayout({ children }: LayoutProps<"/login">) {
  return children;
}
