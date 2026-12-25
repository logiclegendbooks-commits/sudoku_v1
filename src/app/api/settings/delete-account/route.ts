import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { getCurrentProfile } from "@/lib/auth/session";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { checkRateLimit } from "@/lib/rate-limit";
import {
  BUCKET_PURCHASE_PROOFS,
  BUCKET_PUZZLE_PHOTOS,
  removeAllUserFilesInBucket,
} from "@/lib/uploads/storage";

const deleteSchema = z.object({
  confirmText: z.string().optional(),
  password: z.string().optional(),
});

export async function POST(request: NextRequest) {
  const profile = await getCurrentProfile();
  if (!profile) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const rl = await checkRateLimit("deleteAccount", profile.id);
  if (!rl.success) {
    return NextResponse.json(
      { error: "Too many attempts. Please wait a few minutes." },
      { status: 429, headers: { "Retry-After": String(rl.retryAfterSec) } }
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
  }

  const parsed = deleteSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid confirmation." }, { status: 400 });
  }

  const supabase = await createSupabaseServerClient();

  // Require confirmation before permanent wipe
  if (profile.auth_provider === "google") {
    if ((parsed.data.confirmText || "").trim().toUpperCase() !== "DELETE") {
      return NextResponse.json(
        { error: "Please type DELETE to confirm permanent account removal." },
        { status: 400 }
      );
    }
  } else {
    if (!parsed.data.password) {
      return NextResponse.json(
        { error: "Enter your password to confirm account deletion." },
        { status: 400 }
      );
    }
    const { error: pwErr } = await supabase.auth.signInWithPassword({
      email: profile.email,
      password: parsed.data.password,
    });
    if (pwErr) {
      return NextResponse.json(
        { error: "Password is incorrect. Your account was not deleted." },
        { status: 400 }
      );
    }
  }

  // Step 1: Delete EVERY file in BOTH private buckets BEFORE deleting the user.
  // If any step fails, abort so the account is never left half deleted.
  const proofCleanup = await removeAllUserFilesInBucket(
    BUCKET_PURCHASE_PROOFS,
    profile.id
  );
  if (!proofCleanup.ok) {
    return NextResponse.json(
      {
        error:
          "Could not remove uploaded proof files right now. Your account was not deleted. Please try again.",
      },
      { status: 500 }
    );
  }

  const photoCleanup = await removeAllUserFilesInBucket(
    BUCKET_PUZZLE_PHOTOS,
    profile.id
  );
  if (!photoCleanup.ok) {
    return NextResponse.json(
      {
        error:
          "Could not remove uploaded puzzle photos right now. Your account was not deleted. Please try again.",
      },
      { status: 500 }
    );
  }

  // Step 2: Delete auth.users row (cascades profiles, submissions, purchase_proofs, puzzle_photos, verification_codes)
  const admin = createSupabaseAdminClient();
  const { error: delErr } = await admin.auth.admin.deleteUser(profile.id);
  if (delErr) {
    console.error("[delete-account] deleteUser failed:", delErr);
    return NextResponse.json(
      { error: "Could not delete your account right now. Please try again." },
      { status: 500 }
    );
  }

  await supabase.auth.signOut();
  return NextResponse.json({ ok: true });
}
