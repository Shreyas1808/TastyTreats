import { createBrowserClient } from "@supabase/ssr";
import {
  ADMIN_AUTH_COOKIE_NAME,
  CUSTOMER_AUTH_COOKIE_NAME,
  getSupabasePublicConfig,
  isSupabaseConfigured,
} from "./env";

export { ADMIN_AUTH_COOKIE_NAME, CUSTOMER_AUTH_COOKIE_NAME };

type BrowserClient = ReturnType<typeof createBrowserClient>;

let customerBrowserClient: BrowserClient | null = null;
let adminBrowserClient: BrowserClient | null = null;

/**
 * Customer browser client isolated to the `tt-customer-auth` cookie context.
 * Uses `isSingleton: false` so @supabase/ssr never shares a singleton with the admin client.
 */
export function createCustomerBrowserClient(): BrowserClient | null {
  if (!isSupabaseConfigured()) {
    return null;
  }

  if (!customerBrowserClient) {
    const { url, anonKey } = getSupabasePublicConfig();
    customerBrowserClient = createBrowserClient(url, anonKey, {
      isSingleton: false,
      cookieOptions: {
        name: CUSTOMER_AUTH_COOKIE_NAME,
      },
    });
  }

  return customerBrowserClient;
}

/**
 * Admin browser client isolated to the `tt-admin-auth` cookie context.
 * Uses `isSingleton: false` so @supabase/ssr never shares a singleton with the customer client.
 */
export function createAdminBrowserClient(): BrowserClient | null {
  if (!isSupabaseConfigured()) {
    return null;
  }

  if (!adminBrowserClient) {
    const { url, anonKey } = getSupabasePublicConfig();
    adminBrowserClient = createBrowserClient(url, anonKey, {
      isSingleton: false,
      cookieOptions: {
        name: ADMIN_AUTH_COOKIE_NAME,
      },
    });
  }

  return adminBrowserClient;
}
