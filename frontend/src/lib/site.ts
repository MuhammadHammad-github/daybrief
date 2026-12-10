// Public facts about the site, used for SEO metadata, the share image, robots.txt and the sitemap.
// Vercel sets VERCEL_PROJECT_PRODUCTION_URL automatically (e.g. "daybrief-xi.vercel.app"),
// so links stay right if you add a custom domain later. No env var to manage.
export const SITE_URL = process.env.VERCEL_PROJECT_PRODUCTION_URL
  ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`
  : "http://localhost:3000";

export const SITE_NAME = "Daybrief";
export const SITE_TITLE = "Daybrief: async daily standups for teams";
export const SITE_DESCRIPTION =
  "Replace the daily standup meeting. Everyone answers yesterday, today and blockers when it suits them, " +
  "the team gets one feed with blockers highlighted, reminder emails and a weekly summary.";
