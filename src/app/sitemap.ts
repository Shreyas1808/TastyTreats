import type { MetadataRoute } from "next";
import { buildSitemapEntries } from "@/lib/seo";
import { createPublicAnonClient } from "@/lib/supabase/public";

export const revalidate = 3600;

async function getPublicContentTimestamps(): Promise<{
  menuUpdatedAt?: Date;
  settingsUpdatedAt?: Date;
}> {
  const supabase = createPublicAnonClient();
  if (!supabase) {
    return {};
  }

  try {
    const [productRes, settingsRes] = await Promise.all([
      supabase
        .from("products")
        .select("updated_at")
        .order("updated_at", { ascending: false })
        .limit(1)
        .maybeSingle(),
      supabase
        .from("business_settings")
        .select("updated_at")
        .eq("id", true)
        .maybeSingle(),
    ]);

    const menuUpdatedAt = productRes.data?.updated_at
      ? new Date(productRes.data.updated_at)
      : undefined;
    const settingsUpdatedAt = settingsRes.data?.updated_at
      ? new Date(settingsRes.data.updated_at)
      : undefined;

    return {
      menuUpdatedAt:
        menuUpdatedAt && !Number.isNaN(menuUpdatedAt.getTime())
          ? menuUpdatedAt
          : undefined,
      settingsUpdatedAt:
        settingsUpdatedAt && !Number.isNaN(settingsUpdatedAt.getTime())
          ? settingsUpdatedAt
          : undefined,
    };
  } catch {
    return {};
  }
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const { menuUpdatedAt, settingsUpdatedAt } = await getPublicContentTimestamps();
  const latestUpdate =
    menuUpdatedAt && settingsUpdatedAt
      ? new Date(Math.max(menuUpdatedAt.getTime(), settingsUpdatedAt.getTime()))
      : menuUpdatedAt || settingsUpdatedAt || new Date();

  return buildSitemapEntries(
    {
      "/": latestUpdate,
      "/menu": menuUpdatedAt ?? latestUpdate,
      "/contact": settingsUpdatedAt ?? latestUpdate,
    },
    latestUpdate
  );
}
