import { cache } from "react";
import { unstable_cache } from "next/cache";
import { cookies } from "next/headers";
import { createCustomerServerClient } from "@/lib/supabase/server";
import { createPublicAnonClient } from "@/lib/supabase/public";
import {
  CUSTOMER_AUTH_COOKIE_NAME,
  isSupabaseConfigured,
} from "@/lib/supabase/env";
import { DEFAULT_BUSINESS_SETTINGS } from "@/lib/utils/format";
import type {
  BusinessSettings,
  Category,
  ProductWithCategory,
  Profile,
} from "@/types/database";

export const STOREFRONT_CACHE_TAGS = {
  settings: "business-settings",
  catalogue: "storefront-catalogue",
} as const;

function hasCustomerAuthCookie(
  cookieList: Array<{ name: string; value: string }>
): boolean {
  return cookieList.some(
    (c) =>
      c.value.length > 0 &&
      (c.name === CUSTOMER_AUTH_COOKIE_NAME ||
        c.name.startsWith(`${CUSTOMER_AUTH_COOKIE_NAME}.`) ||
        c.name.startsWith(`${CUSTOMER_AUTH_COOKIE_NAME}-`))
  );
}

const fetchCachedBusinessSettings = unstable_cache(
  async (): Promise<{
    settings: BusinessSettings;
    isDatabaseConnected: boolean;
  }> => {
    const supabase = createPublicAnonClient();
    if (!supabase) {
      throw new Error("Supabase client unavailable.");
    }

    const { data, error } = await supabase
      .from("business_settings")
      .select(
        "id, business_name, phone, instagram_url, maps_url, logo_url, upi_qr_image_url, upi_id, delivery_enabled, opening_time, closing_time, opening_days, pickup_slots, timezone, currency, updated_at"
      )
      .eq("id", true)
      .maybeSingle();

    if (error) {
      throw new Error(error.message || "Failed to load business settings.");
    }

    if (!data) {
      return {
        settings: DEFAULT_BUSINESS_SETTINGS,
        isDatabaseConnected: true,
      };
    }

    return {
      settings: data as BusinessSettings,
      isDatabaseConnected: true,
    };
  },
  ["storefront-business-settings-v1"],
  {
    revalidate: 120,
    tags: [STOREFRONT_CACHE_TAGS.settings],
  }
);

export const getBusinessSettings = cache(
  async (): Promise<{
    settings: BusinessSettings;
    isDatabaseConnected: boolean;
  }> => {
    if (!isSupabaseConfigured()) {
      return {
        settings: DEFAULT_BUSINESS_SETTINGS,
        isDatabaseConnected: false,
      };
    }

    try {
      return await fetchCachedBusinessSettings();
    } catch {
      return {
        settings: DEFAULT_BUSINESS_SETTINGS,
        isDatabaseConnected: false,
      };
    }
  }
);

const fetchCachedStorefrontCatalogue = unstable_cache(
  async (): Promise<{
    categories: Category[];
    products: ProductWithCategory[];
    isDatabaseConnected: boolean;
    error: string | null;
  }> => {
    const supabase = createPublicAnonClient();
    if (!supabase) {
      throw new Error("Supabase client unavailable.");
    }

    const [catRes, prodRes] = await Promise.all([
      supabase
        .from("categories")
        .select("id, name, description, display_order, is_active, created_at")
        .eq("is_active", true)
        .order("display_order", { ascending: true }),
      supabase
        .from("products")
        .select(
          `
          id,
          category_id,
          name,
          description,
          price,
          image_url,
          is_available,
          availability_days,
          display_order,
          created_at,
          updated_at,
          category:categories (
            id,
            name,
            description,
            display_order
          )
        `
        )
        .order("display_order", { ascending: true }),
    ]);

    if (catRes.error || prodRes.error) {
      throw new Error(
        catRes.error?.message ?? prodRes.error?.message ?? "Failed to load menu."
      );
    }

    const normalizedProducts: ProductWithCategory[] = (prodRes.data ?? []).map(
      (row) => {
        const rawCat = Array.isArray(row.category)
          ? row.category[0]
          : row.category;
        return {
          ...row,
          price: Number(row.price),
          availability_days: Array.isArray(row.availability_days)
            ? row.availability_days
            : [0, 1, 2, 3, 4, 5, 6],
          category: rawCat as ProductWithCategory["category"],
        };
      }
    );

    return {
      categories: (catRes.data ?? []) as Category[],
      products: normalizedProducts,
      isDatabaseConnected: true,
      error: null,
    };
  },
  ["storefront-catalogue-v1"],
  {
    revalidate: 60,
    tags: [STOREFRONT_CACHE_TAGS.catalogue],
  }
);

export const getStorefrontCatalogue = cache(
  async (): Promise<{
    categories: Category[];
    products: ProductWithCategory[];
    isDatabaseConnected: boolean;
    error: string | null;
  }> => {
    if (!isSupabaseConfigured()) {
      return {
        categories: [],
        products: [],
        isDatabaseConnected: false,
        error: "Supabase environment variables are not configured.",
      };
    }

    try {
      return await fetchCachedStorefrontCatalogue();
    } catch (err) {
      return {
        categories: [],
        products: [],
        isDatabaseConnected: false,
        error:
          err instanceof Error ? err.message : "Failed to load menu.",
      };
    }
  }
);

/**
 * Customer-only session context using `tt-customer-auth`.
 * Short-circuits with zero Supabase network calls when no customer session cookie exists.
 * Never reads `tt-admin-auth`.
 */
export const getCurrentSessionContext = cache(
  async (): Promise<{
    userId: string | null;
    email: string | null;
    profile: Profile | null;
  }> => {
    if (!isSupabaseConfigured()) {
      return { userId: null, email: null, profile: null };
    }

    const cookieStore = await cookies();
    if (!hasCustomerAuthCookie(cookieStore.getAll())) {
      return { userId: null, email: null, profile: null };
    }

    const supabase = await createCustomerServerClient();
    if (!supabase) {
      return { userId: null, email: null, profile: null };
    }

    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return { userId: null, email: null, profile: null };
    }

    const { data: profile } = await supabase
      .from("profiles")
      .select("id, full_name, email, phone, created_at, updated_at")
      .eq("id", user.id)
      .maybeSingle();

    return {
      userId: user.id,
      email: user.email ?? null,
      profile: (profile as Profile | null) ?? null,
    };
  }
);
