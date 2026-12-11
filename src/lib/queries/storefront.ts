import { createCustomerServerClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { DEFAULT_BUSINESS_SETTINGS } from "@/lib/utils/format";
import type {
  BusinessSettings,
  Category,
  ProductWithCategory,
  Profile,
} from "@/types/database";

export async function getBusinessSettings(): Promise<{
  settings: BusinessSettings;
  isDatabaseConnected: boolean;
}> {
  if (!isSupabaseConfigured()) {
    return {
      settings: DEFAULT_BUSINESS_SETTINGS,
      isDatabaseConnected: false,
    };
  }

  const supabase = await createCustomerServerClient();
  if (!supabase) {
    return {
      settings: DEFAULT_BUSINESS_SETTINGS,
      isDatabaseConnected: false,
    };
  }

  const { data, error } = await supabase
    .from("business_settings")
    .select("*")
    .eq("id", true)
    .maybeSingle();

  if (error || !data) {
    return {
      settings: DEFAULT_BUSINESS_SETTINGS,
      isDatabaseConnected: !error,
    };
  }

  return {
    settings: data as BusinessSettings,
    isDatabaseConnected: true,
  };
}

export async function getStorefrontCatalogue(): Promise<{
  categories: Category[];
  products: ProductWithCategory[];
  isDatabaseConnected: boolean;
  error: string | null;
}> {
  if (!isSupabaseConfigured()) {
    return {
      categories: [],
      products: [],
      isDatabaseConnected: false,
      error: "Supabase environment variables are not configured.",
    };
  }

  const supabase = await createCustomerServerClient();
  if (!supabase) {
    return {
      categories: [],
      products: [],
      isDatabaseConnected: false,
      error: "Supabase client unavailable.",
    };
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
    return {
      categories: [],
      products: [],
      isDatabaseConnected: false,
      error: catRes.error?.message ?? prodRes.error?.message ?? "Failed to load menu.",
    };
  }

  const normalizedProducts: ProductWithCategory[] = (prodRes.data ?? []).map((row) => {
    const rawCat = Array.isArray(row.category) ? row.category[0] : row.category;
    return {
      ...row,
      price: Number(row.price),
      availability_days: Array.isArray(row.availability_days)
        ? row.availability_days
        : [0, 1, 2, 3, 4, 5, 6],
      category: rawCat as ProductWithCategory["category"],
    };
  });

  return {
    categories: (catRes.data ?? []) as Category[],
    products: normalizedProducts,
    isDatabaseConnected: true,
    error: null,
  };
}

/**
 * Customer-only session context using `tt-customer-auth`.
 * Never reads `tt-admin-auth`.
 */
export async function getCurrentSessionContext(): Promise<{
  userId: string | null;
  email: string | null;
  profile: Profile | null;
}> {
  if (!isSupabaseConfigured()) {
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
    .select("*")
    .eq("id", user.id)
    .maybeSingle();

  return {
    userId: user.id,
    email: user.email ?? null,
    profile: (profile as Profile | null) ?? null,
  };
}
