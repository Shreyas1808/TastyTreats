import { redirect } from "next/navigation";
import { AdminShell } from "@/components/admin/AdminShell";
import { createAdminServerClient } from "@/lib/supabase/server";
import { DEFAULT_BUSINESS_SETTINGS } from "@/lib/utils/format";
import type { BusinessSettings } from "@/types/database";

export const dynamic = "force-dynamic";

export default async function ProtectedAdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const supabase = await createAdminServerClient();
  if (!supabase) {
    redirect("/admin/login");
  }

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/admin/login");
  }

  const { data: adminRole } = await supabase
    .from("user_roles")
    .select("role")
    .eq("user_id", user.id)
    .eq("role", "admin")
    .maybeSingle();

  if (
    !adminRole ||
    user.email?.toLowerCase() !== "tastytreatssmg@gmail.com"
  ) {
    redirect("/admin/login?error=unauthorized");
  }

  const [settingsRes, profileRes, pendingCountRes, enquiriesCountRes] =
    await Promise.all([
      supabase
        .from("business_settings")
        .select("*")
        .eq("id", true)
        .maybeSingle(),
      supabase.from("profiles").select("full_name").eq("id", user.id).maybeSingle(),
      supabase
        .from("orders")
        .select("id", { count: "exact", head: true })
        .in("payment_status", ["pending", "verification_submitted"])
        .neq("status", "cancelled"),
      supabase
        .from("customized_enquiries")
        .select("id", { count: "exact", head: true })
        .eq("status", "new"),
    ]);

  const settings =
    (settingsRes.data as BusinessSettings | null) ?? DEFAULT_BUSINESS_SETTINGS;
  const adminName = profileRes.data?.full_name || "Owner";

  return (
    <AdminShell
      adminEmail={user.email ?? ""}
      adminName={adminName}
      logoUrl={settings.logo_url}
      pendingPaymentsCount={pendingCountRes.count ?? 0}
      newEnquiriesCount={enquiriesCountRes.count ?? 0}
    >
      {children}
    </AdminShell>
  );
}
