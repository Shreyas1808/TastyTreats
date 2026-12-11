import { NextResponse } from "next/server";
import type { EmailOtpType } from "@supabase/supabase-js";
import { createAdminServerClient } from "@/lib/supabase/server";
import { DESIGNATED_ADMIN_EMAIL } from "@/lib/supabase/env";

export async function GET(request: Request) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get("code");
  const tokenHash = searchParams.get("token_hash");
  const type = searchParams.get("type") as EmailOtpType | null;
  const nextParam = searchParams.get("next") ?? "/admin";
  const safeNext =
    nextParam.startsWith("/admin") &&
    !nextParam.startsWith("//") &&
    !nextParam.startsWith("/admin/auth")
      ? nextParam
      : "/admin";

  const adminSupabase = await createAdminServerClient();
  if (!adminSupabase) {
    return NextResponse.redirect(`${origin}/admin/login?error=recovery_failed`);
  }

  let verified = false;

  if (code) {
    const { error } = await adminSupabase.auth.exchangeCodeForSession(code);
    verified = !error;
  } else if (tokenHash && type) {
    const { error } = await adminSupabase.auth.verifyOtp({
      token_hash: tokenHash,
      type,
    });
    verified = !error;
  }

  if (!verified) {
    return NextResponse.redirect(`${origin}/admin/login?error=recovery_failed`);
  }

  const {
    data: { user },
  } = await adminSupabase.auth.getUser();

  if (user && user.email?.toLowerCase() === DESIGNATED_ADMIN_EMAIL) {
    const { data: adminRole } = await adminSupabase
      .from("user_roles")
      .select("role")
      .eq("user_id", user.id)
      .eq("role", "admin")
      .maybeSingle();

    if (adminRole) {
      return NextResponse.redirect(`${origin}${safeNext}`);
    }
  }

  // Clear ONLY the admin session if not the designated admin
  await adminSupabase.auth.signOut({ scope: "local" });
  return NextResponse.redirect(`${origin}/admin/login?error=unauthorized`);
}
