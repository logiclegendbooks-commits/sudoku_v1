import crypto from "crypto";
import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { getCurrentProfile } from "@/lib/auth/session";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { checkRateLimit } from "@/lib/rate-limit";
import {
  BUCKET_PURCHASE_PROOFS,
  createPrivateSignedUploadUrl,
  removeStorageFiles,
} from "@/lib/uploads/storage";
import {
  MAX_PHOTO_BYTES,
  MAX_SCREENSHOT_BYTES,
  extensionForMime,
  type AllowedMime,
} from "@/lib/uploads/validate-file";

export const dynamic = "force-dynamic";

const fileMetaSchema = z.object({
  mimeType: z.enum(["image/jpeg", "image/png", "application/pdf"]),
  sizeBytes: z.number().int().positive(),
});

const requestSchema = z.object({
  orderScreenshot: fileMetaSchema.optional(),
  bookPhoto: fileMetaSchema.optional(),
});

export async function POST(request: NextRequest) {
  const profile = await getCurrentProfile();
  if (!profile) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  let rl: { success: boolean; retryAfterSec: number };
  try {
    rl = await checkRateLimit("proofUpload", profile.id);
  } catch (err) {
    console.error("[proof/upload-url] Rate limiter misconfigured:", err);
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
    return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
  }

  const parsed = requestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Please provide valid file metadata (type and size)." },
      { status: 400 }
    );
  }

  const { orderScreenshot, bookPhoto } = parsed.data;
  if (!orderScreenshot && !bookPhoto) {
    return NextResponse.json(
      { error: "No file upload requested." },
      { status: 400 }
    );
  }

  const admin = createSupabaseAdminClient();
  const { data: existing } = await admin
    .from("purchase_proofs")
    .select("status, rejected_part")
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

  if (existing?.status === "rejected") {
    const rp = existing.rejected_part;
    if (rp === "order_id") {
      return NextResponse.json(
        { error: "Only the Order ID can be updated for this rejection." },
        { status: 400 }
      );
    }
    if (rp === "order_screenshot" && (!orderScreenshot || bookPhoto)) {
      return NextResponse.json(
        { error: "Only the order screenshot can be replaced for this rejection." },
        { status: 400 }
      );
    }
    if (rp === "book_photo" && (!bookPhoto || orderScreenshot)) {
      return NextResponse.json(
        { error: "Only the photo of the book can be replaced for this rejection." },
        { status: 400 }
      );
    }
  } else {
    // Initial full submission requires both files
    if (!orderScreenshot || !bookPhoto) {
      return NextResponse.json(
        { error: "Both order screenshot and book photo are required." },
        { status: 400 }
      );
    }
  }

  // Validate declared type and size before issuing signed upload URLs
  if (orderScreenshot) {
    if (orderScreenshot.sizeBytes > MAX_SCREENSHOT_BYTES) {
      return NextResponse.json(
        { error: "Order screenshot is too large. Maximum allowed size is 5 MB." },
        { status: 400 }
      );
    }
  }
  if (bookPhoto) {
    if (bookPhoto.mimeType === "application/pdf") {
      return NextResponse.json(
        { error: "Book photo must be a JPG or PNG image." },
        { status: 400 }
      );
    }
    if (bookPhoto.sizeBytes > MAX_PHOTO_BYTES) {
      return NextResponse.json(
        { error: "Book photo is too large. Maximum allowed size is 10 MB." },
        { status: 400 }
      );
    }
  }

  const createdPaths: string[] = [];
  const responsePayload: {
    orderScreenshot?: { path: string; signedUrl: string; token: string };
    bookPhoto?: { path: string; signedUrl: string; token: string };
  } = {};

  if (orderScreenshot) {
    const ext = extensionForMime(orderScreenshot.mimeType as AllowedMime);
    const path = `${profile.id}/order-screenshot-${crypto.randomUUID()}.${ext}`;
    const res = await createPrivateSignedUploadUrl({
      bucket: BUCKET_PURCHASE_PROOFS,
      path,
    });
    if (!res.ok) {
      return NextResponse.json({ error: res.error }, { status: 500 });
    }
    createdPaths.push(res.path);
    responsePayload.orderScreenshot = {
      path: res.path,
      signedUrl: res.signedUrl,
      token: res.token,
    };
  }

  if (bookPhoto) {
    const ext = extensionForMime(bookPhoto.mimeType as AllowedMime);
    const path = `${profile.id}/book-photo-${crypto.randomUUID()}.${ext}`;
    const res = await createPrivateSignedUploadUrl({
      bucket: BUCKET_PURCHASE_PROOFS,
      path,
    });
    if (!res.ok) {
      if (createdPaths.length > 0) {
        await removeStorageFiles(BUCKET_PURCHASE_PROOFS, createdPaths);
      }
      return NextResponse.json({ error: res.error }, { status: 500 });
    }
    responsePayload.bookPhoto = {
      path: res.path,
      signedUrl: res.signedUrl,
      token: res.token,
    };
  }

  return NextResponse.json(responsePayload);
}
