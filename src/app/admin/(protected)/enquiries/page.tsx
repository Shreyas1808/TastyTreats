import { AdminEnquiriesManager } from "@/components/admin/AdminEnquiriesManager";
import { createAdminServerClient } from "@/lib/supabase/server";
import type { CustomizedEnquiry } from "@/types/database";

export const dynamic = "force-dynamic";

export default async function AdminEnquiriesPage() {
  const supabase = await createAdminServerClient();
  if (!supabase) return null;

  const { data } = await supabase
    .from("customized_enquiries")
    .select("*")
    .order("created_at", { ascending: false })
    .limit(200);

  return (
    <AdminEnquiriesManager
      initialEnquiries={(data as CustomizedEnquiry[]) ?? []}
    />
  );
}
