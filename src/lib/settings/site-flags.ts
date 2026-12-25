import "server-only";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";

export async function getResultsDeclared(): Promise<boolean> {
  try {
    const admin = createSupabaseAdminClient();
    const { data } = await admin
      .from("site_settings")
      .select("value")
      .eq("key", "results_declared")
      .maybeSingle();

    return data?.value === true;
  } catch {
    return false;
  }
}
