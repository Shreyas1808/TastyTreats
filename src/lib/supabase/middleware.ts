import { createServerClient, type CookieOptions } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import {
  ADMIN_AUTH_COOKIE_NAME,
  CUSTOMER_AUTH_COOKIE_NAME,
  DESIGNATED_ADMIN_EMAIL,
  getSupabasePublicConfig,
  isSupabaseConfigured,
} from "./env";

function matchesCookieNamespace(cookieName: string, namespace: string): boolean {
  return (
    cookieName === namespace ||
    cookieName.startsWith(`${namespace}.`) ||
    cookieName.startsWith(`${namespace}-`)
  );
}

function createScopedMiddlewareClient(
  request: NextRequest,
  getResponse: () => NextResponse,
  setResponse: (res: NextResponse) => void,
  cookieNamespace: string
) {
  const { url, anonKey } = getSupabasePublicConfig();

  return createServerClient(url, anonKey, {
    cookieOptions: {
      name: cookieNamespace,
    },
    cookies: {
      getAll() {
        return request.cookies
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
        const scoped = cookiesToSet.filter(({ name }) =>
          matchesCookieNamespace(name, cookieNamespace)
        );
        if (scoped.length === 0) return;

        scoped.forEach(({ name, value }) => request.cookies.set(name, value));
        const nextRes = NextResponse.next({ request });
        // Preserve any cookies already queued on the previous response
        for (const existing of getResponse().cookies.getAll()) {
          nextRes.cookies.set(existing);
        }
        scoped.forEach(({ name, value, options }) =>
          nextRes.cookies.set(name, value, options)
        );
        setResponse(nextRes);
      },
    },
  });
}

export async function updateSession(request: NextRequest) {
  let supabaseResponse = NextResponse.next({ request });

  const pathname = request.nextUrl.pathname;
  if (pathname === "/sitemap.xml" || pathname === "/robots.txt") {
    return supabaseResponse;
  }

  if (!isSupabaseConfigured()) {
    return supabaseResponse;
  }

  const isAdminRoute =
    pathname.startsWith("/admin") || pathname.startsWith("/api/admin");

  if (isAdminRoute) {
    // Allow admin OAuth callback to exchange code without interference
    if (pathname === "/admin/auth/callback") {
      return supabaseResponse;
    }

    const adminSupabase = createScopedMiddlewareClient(
      request,
      () => supabaseResponse,
      (res) => {
        supabaseResponse = res;
      },
      ADMIN_AUTH_COOKIE_NAME
    );

    const {
      data: { user },
    } = await adminSupabase.auth.getUser();

    if (pathname === "/admin/login") {
      return supabaseResponse;
    }

    if (!user) {
      if (pathname.startsWith("/api/admin")) {
        return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
      }
      const loginUrl = request.nextUrl.clone();
      loginUrl.pathname = "/admin/login";
      loginUrl.searchParams.set("next", pathname);
      return NextResponse.redirect(loginUrl);
    }

    const { data: adminRole } = await adminSupabase
      .from("user_roles")
      .select("role")
      .eq("user_id", user.id)
      .eq("role", "admin")
      .maybeSingle();

    const isDesignatedAdmin =
      Boolean(adminRole) &&
      user.email?.toLowerCase() === DESIGNATED_ADMIN_EMAIL;

    if (!isDesignatedAdmin) {
      if (pathname.startsWith("/api/admin")) {
        return NextResponse.json(
          { error: "Forbidden: designated admin access required" },
          { status: 403 }
        );
      }
      const loginUrl = request.nextUrl.clone();
      loginUrl.pathname = "/admin/login";
      loginUrl.searchParams.set("error", "unauthorized");
      return NextResponse.redirect(loginUrl);
    }

    return supabaseResponse;
  }

  // Customer OAuth callback exchanges its own code
  if (pathname === "/auth/callback") {
    return supabaseResponse;
  }

  // Skip Supabase Auth network check on public routes when no customer auth cookie exists
  const hasCustomerCookie = request.cookies
    .getAll()
    .some(
      (c) =>
        c.value.length > 0 &&
        matchesCookieNamespace(c.name, CUSTOMER_AUTH_COOKIE_NAME)
    );

  if (!hasCustomerCookie) {
    return supabaseResponse;
  }

  // All customer-facing pages & APIs use ONLY the customer cookie context
  const customerSupabase = createScopedMiddlewareClient(
    request,
    () => supabaseResponse,
    (res) => {
      supabaseResponse = res;
    },
    CUSTOMER_AUTH_COOKIE_NAME
  );

  await customerSupabase.auth.getUser();

  return supabaseResponse;
}
