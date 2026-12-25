import "server-only";
import { cache } from "react";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";

export const getResultsDeclared = cache(async (): Promise<boolean> => {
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
});
