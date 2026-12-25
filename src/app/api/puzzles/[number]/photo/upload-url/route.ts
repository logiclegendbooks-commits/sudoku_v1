import crypto from "crypto";
import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { getCurrentProfile } from "@/lib/auth/session";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { checkRateLimit } from "@/lib/rate-limit";
import { getResultsDeclared } from "@/lib/settings/site-flags";
import {
  BUCKET_PUZZLE_PHOTOS,
  createPrivateSignedUploadUrl,
} from "@/lib/uploads/storage";
import {
  MAX_PHOTO_BYTES,
  extensionForMime,
  type AllowedMime,
} from "@/lib/uploads/validate-file";

export const dynamic = "force-dynamic";

const requestSchema = z.object({
  mimeType: z.enum(["image/jpeg", "image/png"]),
  sizeBytes: z.number().int().positive().max(MAX_PHOTO_BYTES, {
    message: "Puzzle photo is too large. Maximum allowed size is 10 MB.",
  }),
});

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ number: string }> }
) {
  const profile = await getCurrentProfile();
  if (!profile) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  // Server check 1: Must be an approved book owner
  if (profile.role !== "book_owner" || profile.book_proof_status !== "approved") {
    return NextResponse.json(
      { error: "Only approved book owners can upload puzzle photos." },
      { status: 403 }
    );
  }

  // Server check 2: Results must not be declared yet
  const resultsDeclared = await getResultsDeclared();
  if (resultsDeclared) {
    return NextResponse.json(
      { error: "Results have been declared. Puzzle photos are locked." },
      { status: 403 }
    );
  }

  // Server check 3: Valid puzzle number (1..100) and exists in puzzles table
  const { number } = await context.params;
  const puzzleNumber = Number(number);
  if (!Number.isInteger(puzzleNumber) || puzzleNumber < 1 || puzzleNumber > 100) {
    return NextResponse.json({ error: "Invalid puzzle number." }, { status: 400 });
  }

  let rl: { success: boolean; retryAfterSec: number };
  try {
    rl = await checkRateLimit("puzzlePhotoUpload", profile.id);
  } catch (err) {
    console.error("[puzzle-photo/upload-url] Rate limiter misconfigured:", err);
    return NextResponse.json(
      { error: "Upload service is temporarily unavailable." },
      { status: 503 }
    );
  }
  if (!rl.success) {
    return NextResponse.json(
      { error: "Too many photo uploads. Please wait a few minutes." },
      { status: 429, headers: { "Retry-After": String(rl.retryAfterSec) } }
    );
  }

  const admin = createSupabaseAdminClient();
  const { data: puzzleExists } = await admin
    .from("puzzles")
    .select("puzzle_number")
    .eq("puzzle_number", puzzleNumber)
    .maybeSingle();

  if (!puzzleExists) {
    return NextResponse.json({ error: "Puzzle not available yet." }, { status: 404 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
  }

  const parsed = requestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Please choose a JPG or PNG photo (up to 10 MB)." },
      { status: 400 }
    );
  }

  const ext = extensionForMime(parsed.data.mimeType as AllowedMime);
  const path = `${profile.id}/puzzle-${puzzleNumber}-${crypto.randomUUID()}.${ext}`;
  const res = await createPrivateSignedUploadUrl({
    bucket: BUCKET_PUZZLE_PHOTOS,
    path,
  });

  if (!res.ok) {
    return NextResponse.json({ error: res.error }, { status: 500 });
  }

  return NextResponse.json({
    path: res.path,
    signedUrl: res.signedUrl,
    token: res.token,
  });
}
