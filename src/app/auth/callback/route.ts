import { NextResponse } from "next/server";
import { createCustomerServerClient } from "@/lib/supabase/server";

export async function GET(request: Request) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get("code");
  const nextParam = searchParams.get("next") ?? "/";
  const safeNext =
    nextParam.startsWith("/") &&
    !nextParam.startsWith("//") &&
    !nextParam.startsWith("/admin")
      ? nextParam
      : "/";

  if (code) {
    const customerSupabase = await createCustomerServerClient();
    if (customerSupabase) {
      const { error } = await customerSupabase.auth.exchangeCodeForSession(code);
      if (!error) {
        return NextResponse.redirect(`${origin}${safeNext}`);
      }
    }
  }

  return NextResponse.redirect(`${origin}/?auth_error=oauth_failed`);
}
