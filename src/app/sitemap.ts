import type { MetadataRoute } from "next";
import { sitePages } from "@/content/site-pages";
import { getSiteOrigin } from "@/lib/site-config";

const fixedRoutes = [
  "/",
  "/download",
  "/releases",
  "/documentation",
  "/documentation/getting-started",
  "/documentation/quick-scan",
  "/documentation/family-safety",
  "/documentation/troubleshooting",
  "/faq",
  "/support",
  "/contact",
  "/about",
  "/application",
  "/features",
  "/security",
  "/permissions",
  "/compatibility",
  "/specifications",
  "/installation",
  "/known-issues",
  "/updates",
  "/troubleshooting",
];

export default function sitemap(): MetadataRoute.Sitemap {
  const origin = getSiteOrigin();
  if (!origin) return [];
  const contentRoutes = Object.entries(sitePages)
    .filter(([, page]) => !page.draft)
    .map(([path]) => `/${path}`);
  const routes = [...new Set([...fixedRoutes, ...contentRoutes])];

  return routes.map((path) => ({
    url: `${origin}${path}`,
    changeFrequency: path === "/" ? "weekly" : "monthly",
    priority: path === "/" ? 1 : 0.6,
  }));
}
