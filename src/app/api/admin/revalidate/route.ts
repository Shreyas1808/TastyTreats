import { revalidatePath, revalidateTag } from "next/cache";
import { NextResponse } from "next/server";
import { createAdminServerClient } from "@/lib/supabase/server";
import { DESIGNATED_ADMIN_EMAIL } from "@/lib/supabase/env";
import { STOREFRONT_CACHE_TAGS } from "@/lib/queries/storefront";

export async function POST(request: Request) {
  const supabase = await createAdminServerClient();
  if (!supabase) {
    return NextResponse.json({ error: "Not configured" }, { status: 503 });
  }

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { data: adminRole } = await supabase
    .from("user_roles")
    .select("role")
    .eq("user_id", user.id)
    .eq("role", "admin")
    .maybeSingle();

  if (!adminRole || user.email?.toLowerCase() !== DESIGNATED_ADMIN_EMAIL) {
    return NextResponse.json(
      { error: "Forbidden: designated admin access required" },
      { status: 403 }
    );
  }

  let scope: "catalogue" | "settings" | "all" = "all";
  try {
    const body = (await request.json()) as { scope?: string };
    if (body.scope === "catalogue" || body.scope === "settings") {
      scope = body.scope;
    }
  } catch {
    // Default to revalidating all storefront tags
  }

  if (scope === "catalogue" || scope === "all") {
    revalidateTag(STOREFRONT_CACHE_TAGS.catalogue);
  }
  if (scope === "settings" || scope === "all") {
    revalidateTag(STOREFRONT_CACHE_TAGS.settings);
  }

  revalidatePath("/", "layout");
  revalidatePath("/menu");
  revalidatePath("/contact");

  return NextResponse.json({ revalidated: true, scope });
}
