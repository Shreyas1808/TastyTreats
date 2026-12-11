import { NextResponse } from "next/server";
import { createAdminServerClient } from "@/lib/supabase/server";
import { DELIVERY_STATUS_STAGES } from "@/lib/utils/format";
import type { DeliveryStatus } from "@/types/database";

const DESIGNATED_ADMIN_EMAIL = "tastytreatssmg@gmail.com";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id: orderId } = await context.params;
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

  let body: { delivery_status?: string };
  try {
    body = (await request.json()) as { delivery_status?: string };
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const stage = body.delivery_status as DeliveryStatus;
  if (!DELIVERY_STATUS_STAGES.includes(stage)) {
    return NextResponse.json(
      { error: "Invalid delivery status stage" },
      { status: 400 }
    );
  }

  const { data, error } = await supabase.rpc("admin_update_delivery_status", {
    p_order_id: orderId,
    p_new_delivery_status: stage,
  });

  if (error) {
    return NextResponse.json(
      { error: error.message || "Unable to update delivery status" },
      { status: 400 }
    );
  }

  return NextResponse.json({
    delivery_status: stage,
    data,
  });
}
