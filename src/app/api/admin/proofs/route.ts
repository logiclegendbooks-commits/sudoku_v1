import { NextResponse, type NextRequest } from "next/server";
import { requireAdminApi } from "@/lib/admin/session";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import {
  BUCKET_PURCHASE_PROOFS,
  createSafeSignedUrl,
  createSafeSignedUrls,
} from "@/lib/uploads/storage";
import { extensionForMime, type AllowedMime } from "@/lib/uploads/validate-file";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const auth = await requireAdminApi();
  if (!auth.ok) return auth.response;

  const statusFilter = request.nextUrl.searchParams.get("status") || "pending";
  const db = createSupabaseAdminClient();

  let query = db
    .from("purchase_proofs")
    .select(
      "id, user_id, order_id, order_id_normalized, duplicate_order_id_flag, screenshot_path, screenshot_mime, book_photo_path, book_photo_mime, status, rejected_part, rejection_reason, rejection_note, submitted_at, reviewed_at"
    )
    .order("submitted_at", { ascending: true })
    .limit(200);

  if (["pending", "approved", "rejected"].includes(statusFilter)) {
    query = query.eq("status", statusFilter);
  }

  const { data: proofs, error } = await query;
  if (error || !proofs) {
    return NextResponse.json({ proofs: [] });
  }

  const userIds = Array.from(new Set(proofs.map((p) => p.user_id)));
  const imagePaths = proofs.flatMap((row) => {
    const paths: string[] = [];
    if (row.screenshot_mime !== "application/pdf" && row.screenshot_path) {
      paths.push(row.screenshot_path as string);
    }
    if (row.book_photo_path) {
      paths.push(row.book_photo_path as string);
    }
    return paths;
  });

  const [profilesRes, imageSignedMap] = await Promise.all([
    db
      .from("profiles")
      .select("id, email, full_name, country_code")
      .in("id", userIds.length > 0 ? userIds : ["00000000-0000-0000-0000-000000000000"]),
    createSafeSignedUrls(BUCKET_PURCHASE_PROOFS, imagePaths),
  ]);

  const profileMap = new Map(
    (profilesRes.data || []).map((p) => [p.id as string, p])
  );

  const enriched = await Promise.all(
    proofs.map(async (row) => {
      const player = profileMap.get(row.user_id as string);
      const sExt = extensionForMime(row.screenshot_mime as AllowedMime);
      const screenshotUrl =
        row.screenshot_mime === "application/pdf"
          ? await createSafeSignedUrl({
              bucket: BUCKET_PURCHASE_PROOFS,
              path: row.screenshot_path as string,
              mimeType: row.screenshot_mime as string,
              downloadName: `proof-screenshot-${row.id}.${sExt}`,
              forceDownload: true,
            })
          : imageSignedMap.get(row.screenshot_path as string) ?? null;
      const bookPhotoUrl = imageSignedMap.get(row.book_photo_path as string) ?? null;

      return {
        id: row.id,
        userId: row.user_id,
        playerEmail: player?.email || "Unknown",
        playerName: player?.full_name || null,
        countryCode: player?.country_code || "",
        orderId: row.order_id,
        duplicateOrderIdFlag: Boolean(row.duplicate_order_id_flag),
        screenshotMime: row.screenshot_mime,
        screenshotUrl,
        bookPhotoMime: row.book_photo_mime,
        bookPhotoUrl,
        status: row.status,
        rejectedPart: row.rejected_part,
        rejectionReason: row.rejection_reason,
        rejectionNote: row.rejection_note,
        submittedAt: row.submitted_at,
        reviewedAt: row.reviewed_at,
      };
    })
  );

  return NextResponse.json(
    { proofs: enriched },
    {
      headers: {
        "X-Robots-Tag": "noindex, nofollow, noarchive",
        "Cache-Control": "no-store",
      },
    }
  );
}
