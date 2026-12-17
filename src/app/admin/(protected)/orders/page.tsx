import { AdminOrdersManager } from "@/components/admin/AdminOrdersManager";
import { createAdminServerClient } from "@/lib/supabase/server";
import type { Order } from "@/types/database";

export const dynamic = "force-dynamic";

export default async function AdminOrdersPage() {
  const supabase = await createAdminServerClient();
  if (!supabase) return null;

  const { data } = await supabase
    .from("orders")
    .select(
      `
      *,
      order_items (*),
      order_status_history (*)
    `
    )
    .order("created_at", { ascending: false })
    .limit(200);

  return <AdminOrdersManager initialOrders={(data as Order[]) ?? []} />;
}
