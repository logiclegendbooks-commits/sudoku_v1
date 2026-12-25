import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { getCurrentProfile } from "@/lib/auth/session";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { checkRateLimit } from "@/lib/rate-limit";
import { VALID_COUNTRY_CODES } from "@/config/countries";

const profilePatchSchema = z.object({
  fullName: z.string().trim().min(2, "Enter your full name.").max(100).optional(),
  countryCode: z
    .string()
    .trim()
    .toUpperCase()
    .refine((v) => VALID_COUNTRY_CODES.has(v), "Please select a valid country.")
    .optional(),
  notifyContestUpdates: z.boolean().optional(),
  notifyResults: z.boolean().optional(),
});

export async function PATCH(request: NextRequest) {
  const profile = await getCurrentProfile();
  if (!profile) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const rl = await checkRateLimit("settingsUpdate", profile.id);
  if (!rl.success) {
    return NextResponse.json(
      { error: "Too many updates. Please wait a moment and try again." },
      { status: 429, headers: { "Retry-After": String(rl.retryAfterSec) } }
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
  }

  const parsed = profilePatchSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid settings values." },
      { status: 400 }
    );
  }

  const updates: Record<string, unknown> = {};
  if (parsed.data.fullName !== undefined) updates.full_name = parsed.data.fullName;
  if (parsed.data.countryCode !== undefined) updates.country_code = parsed.data.countryCode;
  if (parsed.data.notifyContestUpdates !== undefined)
    updates.notify_contest_updates = parsed.data.notifyContestUpdates;
  if (parsed.data.notifyResults !== undefined)
    updates.notify_results = parsed.data.notifyResults;

  if (Object.keys(updates).length === 0) {
    return NextResponse.json({ ok: true });
  }

  const admin = createSupabaseAdminClient();
  const { error } = await admin
    .from("profiles")
    .update(updates)
    .eq("id", profile.id);

  if (error) {
    console.error("[settings/profile] Update failed:", error);
    return NextResponse.json({ error: "Could not save settings." }, { status: 500 });
  }

  return NextResponse.json({ ok: true });
}
