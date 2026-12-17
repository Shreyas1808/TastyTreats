import type { MetadataRoute } from "next";

export const CANONICAL_SITE_URL = "https://tastytreatssmg.in";

export interface PublicRouteConfig {
  path: "/" | "/menu" | "/contact";
  changeFrequency: NonNullable<MetadataRoute.Sitemap[number]["changeFrequency"]>;
  priority: number;
}

export const PUBLIC_INDEXABLE_ROUTES: readonly PublicRouteConfig[] = [
  {
    path: "/",
    changeFrequency: "weekly",
    priority: 1.0,
  },
  {
    path: "/menu",
    changeFrequency: "weekly",
    priority: 0.9,
  },
  {
    path: "/contact",
    changeFrequency: "monthly",
    priority: 0.8,
  },
] as const;

export const DISALLOWED_CRAWL_PATHS = [
  "/admin",
  "/api",
  "/auth",
  "/delivery",
] as const;

export function buildCanonicalUrl(path: string): string {
  const normalizedPath = path.startsWith("/") ? path : `/${path}`;
  return normalizedPath === "/"
    ? `${CANONICAL_SITE_URL}/`
    : `${CANONICAL_SITE_URL}${normalizedPath}`;
}

export function buildSitemapEntries(
  lastModifiedByPath: Partial<Record<PublicRouteConfig["path"], Date>> = {},
  fallbackDate: Date = new Date()
): MetadataRoute.Sitemap {
  return PUBLIC_INDEXABLE_ROUTES.map((route) => ({
    url: buildCanonicalUrl(route.path),
    lastModified: lastModifiedByPath[route.path] ?? fallbackDate,
    changeFrequency: route.changeFrequency,
    priority: route.priority,
  }));
}
