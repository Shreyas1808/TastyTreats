import { createServerClient, type CookieOptions } from "@supabase/ssr";
import { createClient as createSupabaseJsClient } from "@supabase/supabase-js";
import { cookies } from "next/headers";
import {
  ADMIN_AUTH_COOKIE_NAME,
  CUSTOMER_AUTH_COOKIE_NAME,
  getSupabasePublicConfig,
  isServiceRoleConfigured,
  isSupabaseConfigured,
} from "./env";

function matchesCookieNamespace(cookieName: string, namespace: string): boolean {
  return cookieName === namespace || cookieName.startsWith(`${namespace}.`) || cookieName.startsWith(`${namespace}-`);
}

async function createScopedServerClient(cookieNamespace: string) {
  if (!isSupabaseConfigured()) {
    return null;
  }

  const cookieStore = await cookies();
  const { url, anonKey } = getSupabasePublicConfig();

  return createServerClient(url, anonKey, {
    cookieOptions: {
      name: cookieNamespace,
    },
    cookies: {
      getAll() {
        return cookieStore
          .getAll()
          .filter((c) => matchesCookieNamespace(c.name, cookieNamespace));
      },
      setAll(
        cookiesToSet: Array<{
          name: string;
          value: string;
          options?: CookieOptions;
        }>
      ) {
        try {
          cookiesToSet
            .filter(({ name }) => matchesCookieNamespace(name, cookieNamespace))
            .forEach(({ name, value, options }) =>
              cookieStore.set(name, value, options)
            );
        } catch {
          // Server Component renders cannot mutate cookies directly; middleware handles refresh.
        }
      },
    },
  });
}

/**
 * Customer SSR client isolated to `tt-customer-auth`.
 */
export async function createCustomerServerClient() {
  return createScopedServerClient(CUSTOMER_AUTH_COOKIE_NAME);
}

/**
 * Admin SSR client isolated to `tt-admin-auth`.
 */
export async function createAdminServerClient() {
  return createScopedServerClient(ADMIN_AUTH_COOKIE_NAME);
}

/**
 * Server-only admin client using SUPABASE_SERVICE_ROLE_KEY.
 * NEVER import this module into any Client Component.
 */
export function createServiceRoleClient() {
  if (!isSupabaseConfigured() || !isServiceRoleConfigured()) {
    return null;
  }

  const { url } = getSupabasePublicConfig();
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY!;

  return createSupabaseJsClient(url, serviceKey, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
  });
}
