import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { getSupabasePublicConfig, isSupabaseConfigured } from "./env";

let publicAnonClient: SupabaseClient | null = null;

/**
 * Cookie-free public Supabase client for non-sensitive public reads (`categories`,
 * `products`, `business_settings`) inside Next.js `unstable_cache` and `sitemap.ts`.
 * Never reads or writes user cookies or sensitive tables.
 */
export function createPublicAnonClient(): SupabaseClient | null {
  if (!isSupabaseConfigured()) {
    return null;
  }

  if (!publicAnonClient) {
    const { url, anonKey } = getSupabasePublicConfig();
    publicAnonClient = createClient(url, anonKey, {
      auth: {
        autoRefreshToken: false,
        persistSession: false,
      },
    });
  }

  return publicAnonClient;
}
