import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // The browser calls /api/... on this site and Next forwards it to the Express backend.
  // Same origin for the browser → the login cookie is first-party and no CORS is needed.
  async rewrites() {
    return [{ source: "/api/:path*", destination: `${process.env.API_URL ?? "http://localhost:4000"}/:path*` }];
  },
  // "/" → your workspaces if you have a login cookie, else the public login page.
  // Visitors and search engines land straight on a real page instead of bouncing through a private one.
  // (Only checks the cookie exists; a stale one still ends up at /login via AppShell's 401 handling.)
  async redirects() {
    return [
      { source: "/", has: [{ type: "cookie", key: "token" }], destination: "/workspaces", permanent: false },
      { source: "/", destination: "/login", permanent: false },
    ];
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
