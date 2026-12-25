import "server-only";
import { cache } from "react";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";

export type UserRole = "free_player" | "book_owner" | "admin";

export interface UserProfile {
  id: string;
  email: string;
  full_name: string;
  role: UserRole;
  book_proof_status: "not_uploaded" | "pending" | "approved" | "rejected";
  country_code: string;
  email_verified_at: string | null;
  play_mode_choice: "free" | "book_owner" | null;
  notify_contest_updates: boolean;
  notify_results: boolean;
  onboarding_completed_at: string | null;
  created_at: string;
  auth_provider?: "email" | "google";
}

export function safeNextPath(next: string | null | undefined, fallback = "/dashboard"): string {
  if (!next || typeof next !== "string") return fallback;
  const trimmed = next.trim();
  if (!trimmed.startsWith("/") || trimmed.startsWith("//") || trimmed.includes("\\")) {
    return fallback;
  }
  return trimmed;
}

export const getCurrentProfile = cache(async (): Promise<UserProfile | null> => {
  try {
    const supabase = await createSupabaseServerClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return null;

    const admin = createSupabaseAdminClient();
    const { data, error } = await admin
      .from("profiles")
      .select(
        "id, email, full_name, role, book_proof_status, country_code, email_verified_at, play_mode_choice, notify_contest_updates, notify_results, onboarding_completed_at, created_at"
      )
      .eq("id", user.id)
      .maybeSingle();

    if (error || !data) return null;

    const provider =
      user.app_metadata?.provider === "google" ||
      (Array.isArray(user.identities) &&
        user.identities.some((i) => i.provider === "google") &&
        !user.identities.some((i) => i.provider === "email"))
        ? "google"
        : "email";

    return {
      ...(data as Omit<UserProfile, "auth_provider">),
      auth_provider: provider,
    };
  } catch {
    return null;
  }
});
