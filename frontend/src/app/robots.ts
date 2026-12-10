import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/site";

// Served as /robots.txt. Only the public page is worth crawling; the rest needs a login
// or holds one-time tokens in the URL (verify / reset links).
export default function robots(): MetadataRoute.Robots {
  return {
    rules: { userAgent: "*", allow: "/", disallow: ["/api/", "/workspaces", "/verify-email", "/reset-password"] },
    sitemap: `${SITE_URL}/sitemap.xml`,
  };
}
