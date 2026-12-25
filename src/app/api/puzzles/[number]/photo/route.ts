import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { getCurrentProfile } from "@/lib/auth/session";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { checkRateLimit } from "@/lib/rate-limit";
import { getResultsDeclared } from "@/lib/settings/site-flags";
import { getPlayerPuzzlePhoto } from "@/lib/proof/queries";
import {
  BUCKET_PUZZLE_PHOTOS,
  downloadPrivateFileBytes,
  removeStorageFiles,
} from "@/lib/uploads/storage";
import {
  MAX_PHOTO_BYTES,
  isValidUserScopedObjectPath,
  validateUploadedFile,
} from "@/lib/uploads/validate-file";

export const dynamic = "force-dynamic";

const confirmSchema = z.object({
  path: z.string().trim().max(300),
  declaredMime: z.enum(["image/jpeg", "image/png"]),
});

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ number: string }> }
) {
  const profile = await getCurrentProfile();
  if (!profile) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { number } = await context.params;
  const puzzleNumber = Number(number);
  if (!Number.isInteger(puzzleNumber) || puzzleNumber < 1 || puzzleNumber > 100) {
    return NextResponse.json({ error: "Invalid puzzle number." }, { status: 400 });
  }

  const photo = await getPlayerPuzzlePhoto(profile.id, puzzleNumber);
  return NextResponse.json({ photo }, { headers: { "Cache-Control": "no-store" } });
}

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
    console.error("[puzzle-photo] Rate limiter misconfigured:", err);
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

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid upload confirmation request." }, { status: 400 });
  }

  const parsed = confirmSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid photo confirmation payload." }, { status: 400 });
  }

  const { path: storagePath, declaredMime } = parsed.data;
  if (
    !isValidUserScopedObjectPath({
      userId: profile.id,
      objectPath: storagePath,
      prefix: `puzzle-${puzzleNumber}`,
      allowedExtensions: ["jpg", "png"],
    })
  ) {
    return NextResponse.json({ error: "Invalid uploaded photo path." }, { status: 400 });
  }

  const admin = createSupabaseAdminClient();
  const { data: puzzleExists } = await admin
    .from("puzzles")
    .select("puzzle_number")
    .eq("puzzle_number", puzzleNumber)
    .maybeSingle();

  if (!puzzleExists) {
    await removeStorageFiles(BUCKET_PUZZLE_PHOTOS, [storagePath]);
    return NextResponse.json({ error: "Puzzle not available yet." }, { status: 404 });
  }

  // Re-download and verify real file size & magic bytes from storage
  const dl = await downloadPrivateFileBytes(BUCKET_PUZZLE_PHOTOS, storagePath);
  if (!dl.ok) {
    return NextResponse.json({ error: dl.error }, { status: 400 });
  }

  const check = validateUploadedFile({
    bytes: dl.bytes,
    declaredMime,
    allowedMimes: ["image/jpeg", "image/png"],
    maxBytes: MAX_PHOTO_BYTES,
    label: "Puzzle photo",
  });

  if (!check.ok) {
    await removeStorageFiles(BUCKET_PUZZLE_PHOTOS, [storagePath]);
    return NextResponse.json({ error: check.error }, { status: 400 });
  }

  const { data: existingPhoto } = await admin
    .from("puzzle_photos")
    .select("storage_path")
    .eq("user_id", profile.id)
    .eq("puzzle_number", puzzleNumber)
    .maybeSingle();

  const nowIso = new Date().toISOString();
  const { error: upsertErr } = await admin.from("puzzle_photos").upsert(
    {
      user_id: profile.id,
      puzzle_number: puzzleNumber,
      storage_path: storagePath,
      mime_type: check.mime,
      size_bytes: check.sizeBytes,
      uploaded_at: nowIso,
    },
    { onConflict: "user_id,puzzle_number" }
  );

  if (upsertErr) {
    await removeStorageFiles(BUCKET_PUZZLE_PHOTOS, [storagePath]);
    console.error("[puzzle-photo] Upsert failed:", upsertErr);
    return NextResponse.json(
      { error: "Could not save your puzzle photo. Please try again." },
      { status: 500 }
    );
  }

  if (existingPhoto?.storage_path && existingPhoto.storage_path !== storagePath) {
    await removeStorageFiles(BUCKET_PUZZLE_PHOTOS, [existingPhoto.storage_path]);
  }

  const photo = await getPlayerPuzzlePhoto(profile.id, puzzleNumber);
  return NextResponse.json({ ok: true, photo });
}
