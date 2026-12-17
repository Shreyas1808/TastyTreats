import type { MetadataRoute } from "next";
import { CANONICAL_SITE_URL, DISALLOWED_CRAWL_PATHS } from "@/lib/seo";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: "*",
        allow: "/",
        disallow: [...DISALLOWED_CRAWL_PATHS],
      },
    ],
    sitemap: `${CANONICAL_SITE_URL}/sitemap.xml`,
  };
}
