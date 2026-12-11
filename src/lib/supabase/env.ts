export const CUSTOMER_AUTH_COOKIE_NAME = "tt-customer-auth";
export const ADMIN_AUTH_COOKIE_NAME = "tt-admin-auth";
export const DESIGNATED_ADMIN_EMAIL = "tastytreatssmg@gmail.com";

export function getSupabasePublishableKey(): string {
  return (
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
    ""
  );
}

export function isSupabaseConfigured(): boolean {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const pubKey = getSupabasePublishableKey();
  return Boolean(
    url &&
      pubKey &&
      url.startsWith("https://") &&
      !url.includes("your-project-id") &&
      !pubKey.includes("your-supabase-anon-key") &&
      !pubKey.includes("your-publishable-key")
  );
}

export function getSupabasePublicConfig() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
  const anonKey = getSupabasePublishableKey();
  return { url, anonKey };
}

export function isServiceRoleConfigured(): boolean {
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  return Boolean(
    key &&
      !key.includes("your-supabase-service-role-key") &&
      !key.includes("your-service-role-key")
  );
}
