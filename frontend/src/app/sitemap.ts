import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/site";

// Served as /sitemap.xml. One public page; add a landing page here if you make one.
export default function sitemap(): MetadataRoute.Sitemap {
  return [{ url: `${SITE_URL}/login`, changeFrequency: "monthly", priority: 1 }];
}
