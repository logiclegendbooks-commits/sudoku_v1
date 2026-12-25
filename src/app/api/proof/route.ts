import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { getCurrentProfile } from "@/lib/auth/session";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { checkRateLimit } from "@/lib/rate-limit";
import { getPlayerPurchaseProof } from "@/lib/proof/queries";
import {
  BUCKET_PURCHASE_PROOFS,
  downloadPrivateFileBytes,
  removeStorageFiles,
} from "@/lib/uploads/storage";
import {
  MAX_PHOTO_BYTES,
  MAX_SCREENSHOT_BYTES,
  isValidUserScopedObjectPath,
  normalizeOrderId,
  validateUploadedFile,
} from "@/lib/uploads/validate-file";

export const dynamic = "force-dynamic";

const confirmSchema = z.object({
  orderId: z.string().trim().max(80).optional(),
  screenshotPath: z.string().trim().max(300).optional(),
  screenshotDeclaredMime: z.enum(["image/jpeg", "image/png", "application/pdf"]).optional(),
  bookPhotoPath: z.string().trim().max(300).optional(),
  bookPhotoDeclaredMime: z.enum(["image/jpeg", "image/png"]).optional(),
});

export async function GET() {
  const profile = await getCurrentProfile();
  if (!profile) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const proof = await getPlayerPurchaseProof(profile.id);
  return NextResponse.json({ proof }, { headers: { "Cache-Control": "no-store" } });
}

export async function POST(request: NextRequest) {
  const profile = await getCurrentProfile();
  if (!profile) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  let rl: { success: boolean; retryAfterSec: number };
  try {
    rl = await checkRateLimit("proofUpload", profile.id);
  } catch (err) {
    console.error("[proof] Rate limiter misconfigured:", err);
    return NextResponse.json(
      { error: "Upload service is temporarily unavailable." },
      { status: 503 }
    );
  }
  if (!rl.success) {
    return NextResponse.json(
      { error: "Too many upload attempts. Please wait a few minutes and try again." },
      { status: 429, headers: { "Retry-After": String(rl.retryAfterSec) } }
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid proof submission request." }, { status: 400 });
  }

  const parsed = confirmSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid proof payload." }, { status: 400 });
  }

  const {
    orderId: rawOrderId,
    screenshotPath,
    screenshotDeclaredMime,
    bookPhotoPath,
    bookPhotoDeclaredMime,
  } = parsed.data;

  const hasOrderIdInput = typeof rawOrderId === "string" && rawOrderId.length > 0;
  const hasScreenshot = Boolean(screenshotPath);
  const hasBookPhoto = Boolean(bookPhotoPath);

  const admin = createSupabaseAdminClient();
  const { data: existing } = await admin
    .from("purchase_proofs")
    .select(
      "id, status, rejected_part, order_id, order_id_normalized, screenshot_path, screenshot_mime, screenshot_size_bytes, book_photo_path, book_photo_mime, book_photo_size_bytes"
    )
    .eq("user_id", profile.id)
    .maybeSingle();

  if (existing?.status === "approved") {
    return NextResponse.json(
      { error: "Your proof of purchase is already approved." },
      { status: 409 }
    );
  }

  if (existing?.status === "pending") {
    return NextResponse.json(
      { error: "Your proof of purchase is already waiting for review." },
      { status: 409 }
    );
  }

  // PARTIAL REPLACEMENT MODE (only allowed when status === 'rejected')
  if (existing?.status === "rejected") {
    const rejectedPart = existing.rejected_part;
    if (!rejectedPart) {
      return NextResponse.json(
        { error: "Unable to determine which proof part needs replacement." },
        { status: 400 }
      );
    }

    if (rejectedPart === "order_id") {
      if (hasScreenshot || hasBookPhoto) {
        return NextResponse.json(
          { error: "Only the Order ID can be updated for this rejection." },
          { status: 400 }
        );
      }
      if (!hasOrderIdInput) {
        return NextResponse.json(
          { error: "Please enter a valid Order ID." },
          { status: 400 }
        );
      }
      const { display, normalized } = normalizeOrderId(rawOrderId as string);
      if (normalized.length < 4 || display.length > 80) {
        return NextResponse.json(
          { error: "Please enter a valid Order ID (4 to 80 characters)." },
          { status: 400 }
        );
      }

      const { count } = await admin
        .from("purchase_proofs")
        .select("id", { count: "exact", head: true })
        .eq("order_id_normalized", normalized)
        .neq("user_id", profile.id);

      const nowIso = new Date().toISOString();
      const { data: updated, error: updErr } = await admin
        .from("purchase_proofs")
        .update({
          order_id: display,
          order_id_normalized: normalized,
          duplicate_order_id_flag: (count ?? 0) > 0,
          status: "pending",
          rejected_part: null,
          rejection_reason: null,
          rejection_note: null,
          submitted_at: nowIso,
          reviewed_at: null,
        })
        .eq("user_id", profile.id)
        .eq("status", "rejected")
        .eq("rejected_part", "order_id")
        .select("id")
        .maybeSingle();

      if (updErr) {
        console.error("[proof] Order ID replace error:", updErr);
        return NextResponse.json({ error: "Could not update Order ID." }, { status: 500 });
      }
      if (!updated) {
        return NextResponse.json(
          { error: "Your proof status changed. Please refresh the page and try again." },
          { status: 409 }
        );
      }

      const { error: profErr } = await admin
        .from("profiles")
        .update({ book_proof_status: "pending" })
        .eq("id", profile.id);
      if (profErr) {
        console.error("[proof] Profile status sync failed:", profErr);
      }

      const proof = await getPlayerPurchaseProof(profile.id);
      return NextResponse.json({ ok: true, proof });
    }

    if (rejectedPart === "order_screenshot") {
      if (hasOrderIdInput || hasBookPhoto) {
        return NextResponse.json(
          { error: "Only the order screenshot can be replaced for this rejection." },
          { status: 400 }
        );
      }
      if (
        !screenshotPath ||
        !isValidUserScopedObjectPath({
          userId: profile.id,
          objectPath: screenshotPath,
          prefix: "order-screenshot",
          allowedExtensions: ["jpg", "png", "pdf"],
        })
      ) {
        return NextResponse.json(
          { error: "Invalid uploaded order screenshot path." },
          { status: 400 }
        );
      }

      const dl = await downloadPrivateFileBytes(BUCKET_PURCHASE_PROOFS, screenshotPath);
      if (!dl.ok) {
        return NextResponse.json({ error: dl.error }, { status: 400 });
      }

      const check = validateUploadedFile({
        bytes: dl.bytes,
        declaredMime: screenshotDeclaredMime,
        allowedMimes: ["image/jpeg", "image/png", "application/pdf"],
        maxBytes: MAX_SCREENSHOT_BYTES,
        label: "Order screenshot",
      });
      if (!check.ok) {
        await removeStorageFiles(BUCKET_PURCHASE_PROOFS, [screenshotPath]);
        return NextResponse.json({ error: check.error }, { status: 400 });
      }

      const oldPath = existing.screenshot_path;
      const nowIso = new Date().toISOString();
      const { data: updated, error: updErr } = await admin
        .from("purchase_proofs")
        .update({
          screenshot_path: screenshotPath,
          screenshot_mime: check.mime,
          screenshot_size_bytes: check.sizeBytes,
          status: "pending",
          rejected_part: null,
          rejection_reason: null,
          rejection_note: null,
          submitted_at: nowIso,
          reviewed_at: null,
        })
        .eq("user_id", profile.id)
        .eq("status", "rejected")
        .eq("rejected_part", "order_screenshot")
        .select("id")
        .maybeSingle();

      if (updErr || !updated) {
        await removeStorageFiles(BUCKET_PURCHASE_PROOFS, [screenshotPath]);
        if (updErr) {
          console.error("[proof] Screenshot replace error:", updErr);
          return NextResponse.json(
            { error: "Could not save replacement screenshot." },
            { status: 500 }
          );
        }
        return NextResponse.json(
          { error: "Your proof status changed. Please refresh the page and try again." },
          { status: 409 }
        );
      }

      if (oldPath && oldPath !== screenshotPath) {
        await removeStorageFiles(BUCKET_PURCHASE_PROOFS, [oldPath]);
      }

      const { error: profErr } = await admin
        .from("profiles")
        .update({ book_proof_status: "pending" })
        .eq("id", profile.id);
      if (profErr) {
        console.error("[proof] Profile status sync failed:", profErr);
      }

      const proof = await getPlayerPurchaseProof(profile.id);
      return NextResponse.json({ ok: true, proof });
    }

    if (rejectedPart === "book_photo") {
      if (hasOrderIdInput || hasScreenshot) {
        return NextResponse.json(
          { error: "Only the photo of the book can be replaced for this rejection." },
          { status: 400 }
        );
      }
      if (
        !bookPhotoPath ||
        !isValidUserScopedObjectPath({
          userId: profile.id,
          objectPath: bookPhotoPath,
          prefix: "book-photo",
          allowedExtensions: ["jpg", "png"],
        })
      ) {
        return NextResponse.json(
          { error: "Invalid uploaded book photo path." },
          { status: 400 }
        );
      }

      const dl = await downloadPrivateFileBytes(BUCKET_PURCHASE_PROOFS, bookPhotoPath);
      if (!dl.ok) {
        return NextResponse.json({ error: dl.error }, { status: 400 });
      }

      const check = validateUploadedFile({
        bytes: dl.bytes,
        declaredMime: bookPhotoDeclaredMime,
        allowedMimes: ["image/jpeg", "image/png"],
        maxBytes: MAX_PHOTO_BYTES,
        label: "Book photo",
      });
      if (!check.ok) {
        await removeStorageFiles(BUCKET_PURCHASE_PROOFS, [bookPhotoPath]);
        return NextResponse.json({ error: check.error }, { status: 400 });
      }

      const oldPath = existing.book_photo_path;
      const nowIso = new Date().toISOString();
      const { data: updated, error: updErr } = await admin
        .from("purchase_proofs")
        .update({
          book_photo_path: bookPhotoPath,
          book_photo_mime: check.mime,
          book_photo_size_bytes: check.sizeBytes,
          status: "pending",
          rejected_part: null,
          rejection_reason: null,
          rejection_note: null,
          submitted_at: nowIso,
          reviewed_at: null,
        })
        .eq("user_id", profile.id)
        .eq("status", "rejected")
        .eq("rejected_part", "book_photo")
        .select("id")
        .maybeSingle();

      if (updErr || !updated) {
        await removeStorageFiles(BUCKET_PURCHASE_PROOFS, [bookPhotoPath]);
        if (updErr) {
          console.error("[proof] Book photo replace error:", updErr);
          return NextResponse.json(
            { error: "Could not save replacement book photo." },
            { status: 500 }
          );
        }
        return NextResponse.json(
          { error: "Your proof status changed. Please refresh the page and try again." },
          { status: 409 }
        );
      }

      if (oldPath && oldPath !== bookPhotoPath) {
        await removeStorageFiles(BUCKET_PURCHASE_PROOFS, [oldPath]);
      }

      const { error: profErr } = await admin
        .from("profiles")
        .update({ book_proof_status: "pending" })
        .eq("id", profile.id);
      if (profErr) {
        console.error("[proof] Profile status sync failed:", profErr);
      }

      const proof = await getPlayerPurchaseProof(profile.id);
      return NextResponse.json({ ok: true, proof });
    }
  }

  // INITIAL FULL SUBMISSION (all 3 parts required)
  if (!hasOrderIdInput || !screenshotPath || !bookPhotoPath) {
    return NextResponse.json(
      {
        error:
          "Please provide all three required parts: Order ID, order screenshot, and photo of your book.",
      },
      { status: 400 }
    );
  }

  const validScreenPath = isValidUserScopedObjectPath({
    userId: profile.id,
    objectPath: screenshotPath,
    prefix: "order-screenshot",
    allowedExtensions: ["jpg", "png", "pdf"],
  });
  const validBookPath = isValidUserScopedObjectPath({
    userId: profile.id,
    objectPath: bookPhotoPath,
    prefix: "book-photo",
    allowedExtensions: ["jpg", "png"],
  });

  if (!validScreenPath || !validBookPath) {
    return NextResponse.json(
      { error: "Invalid uploaded file paths." },
      { status: 400 }
    );
  }

  const { display: orderId, normalized: orderIdNormalized } = normalizeOrderId(
    rawOrderId as string
  );
  if (orderIdNormalized.length < 4 || orderId.length > 80) {
    await removeStorageFiles(BUCKET_PURCHASE_PROOFS, [screenshotPath, bookPhotoPath]);
    return NextResponse.json(
      { error: "Please enter a valid Order ID (4 to 80 characters)." },
      { status: 400 }
    );
  }

  const [dlScreen, dlBook] = await Promise.all([
    downloadPrivateFileBytes(BUCKET_PURCHASE_PROOFS, screenshotPath),
    downloadPrivateFileBytes(BUCKET_PURCHASE_PROOFS, bookPhotoPath),
  ]);

  if (!dlScreen.ok || !dlBook.ok) {
    await removeStorageFiles(BUCKET_PURCHASE_PROOFS, [screenshotPath, bookPhotoPath]);
    return NextResponse.json(
      { error: "One or more uploaded files could not be found. Please upload again." },
      { status: 400 }
    );
  }

  const screenshotCheck = validateUploadedFile({
    bytes: dlScreen.bytes,
    declaredMime: screenshotDeclaredMime,
    allowedMimes: ["image/jpeg", "image/png", "application/pdf"],
    maxBytes: MAX_SCREENSHOT_BYTES,
    label: "Order screenshot",
  });
  const bookPhotoCheck = validateUploadedFile({
    bytes: dlBook.bytes,
    declaredMime: bookPhotoDeclaredMime,
    allowedMimes: ["image/jpeg", "image/png"],
    maxBytes: MAX_PHOTO_BYTES,
    label: "Book photo",
  });

  if (!screenshotCheck.ok || !bookPhotoCheck.ok) {
    await removeStorageFiles(BUCKET_PURCHASE_PROOFS, [screenshotPath, bookPhotoPath]);
    return NextResponse.json(
      {
        error: !screenshotCheck.ok
          ? screenshotCheck.error
          : !bookPhotoCheck.ok
          ? bookPhotoCheck.error
          : "Invalid uploaded files.",
      },
      { status: 400 }
    );
  }

  // Flag (do NOT block) duplicate order IDs on other accounts for admin review in Phase 4
  const { count: duplicateCount } = await admin
    .from("purchase_proofs")
    .select("id", { count: "exact", head: true })
    .eq("order_id_normalized", orderIdNormalized)
    .neq("user_id", profile.id);

  const nowIso = new Date().toISOString();
  const { error: insertErr } = await admin.from("purchase_proofs").insert({
    user_id: profile.id,
    order_id: orderId,
    order_id_normalized: orderIdNormalized,
    duplicate_order_id_flag: (duplicateCount ?? 0) > 0,
    screenshot_path: screenshotPath,
    screenshot_mime: screenshotCheck.mime,
    screenshot_size_bytes: screenshotCheck.sizeBytes,
    book_photo_path: bookPhotoPath,
    book_photo_mime: bookPhotoCheck.mime,
    book_photo_size_bytes: bookPhotoCheck.sizeBytes,
    status: "pending",
    rejected_part: null,
    rejection_reason: null,
    rejection_note: null,
    submitted_at: nowIso,
    reviewed_at: null,
  });

  if (insertErr) {
    await removeStorageFiles(BUCKET_PURCHASE_PROOFS, [screenshotPath, bookPhotoPath]);
    if ((insertErr as { code?: string }).code === "23505") {
      return NextResponse.json(
        { error: "Your proof of purchase was already submitted. Please refresh the page." },
        { status: 409 }
      );
    }
    console.error("[proof] Insert failed:", insertErr);
    return NextResponse.json(
      { error: "Could not save your proof of purchase. Please try again." },
      { status: 500 }
    );
  }

  const { error: profErr } = await admin
    .from("profiles")
    .update({ book_proof_status: "pending" })
    .eq("id", profile.id);
  if (profErr) {
    console.error("[proof] Profile status sync failed:", profErr);
  }

  const proof = await getPlayerPurchaseProof(profile.id);
  return NextResponse.json({ ok: true, proof }, { status: 201 });
}
