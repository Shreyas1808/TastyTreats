import { AdminSettingsManager } from "@/components/admin/AdminSettingsManager";
import { createAdminServerClient } from "@/lib/supabase/server";
import { DEFAULT_BUSINESS_SETTINGS } from "@/lib/utils/format";
import type { BusinessSettings } from "@/types/database";

export const dynamic = "force-dynamic";

export default async function AdminSettingsPage() {
  const supabase = await createAdminServerClient();
  let settings = DEFAULT_BUSINESS_SETTINGS;

  if (supabase) {
    const { data } = await supabase
      .from("business_settings")
      .select("*")
      .eq("id", true)
      .maybeSingle();
    if (data) {
      settings = data as BusinessSettings;
    }
  }

  return <AdminSettingsManager initialSettings={settings} />;
}
