import type { MetadataRoute } from "next";
import { getSiteOrigin } from "@/lib/site-config";

export default function robots(): MetadataRoute.Robots {
  const origin = getSiteOrigin();
  if (!origin) {
    return {
      rules: { userAgent: "*", disallow: "/" },
    };
  }
  return {
    rules: { userAgent: "*", allow: "/", disallow: ["/api/"] },
    sitemap: `${origin}/sitemap.xml`,
  };
}
