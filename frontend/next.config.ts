import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // The browser calls /api/... on this site and Next forwards it to the Express backend.
  // Same origin for the browser → the login cookie is first-party and no CORS is needed.
  async rewrites() {
    return [{ source: "/api/:path*", destination: `${process.env.API_URL ?? "http://localhost:4000"}/:path*` }];
  },
  // Logged-out users get bounced from /workspaces to /login by AppShell.
  async redirects() {
    return [{ source: "/", destination: "/workspaces", permanent: false }];
  },
  cacheComponents: true,
  partialPrefetching: true,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
