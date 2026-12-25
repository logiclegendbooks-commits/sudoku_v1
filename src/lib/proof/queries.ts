import "server-only";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import {
  BUCKET_PURCHASE_PROOFS,
  BUCKET_PUZZLE_PHOTOS,
  createSafeSignedUrl,
} from "@/lib/uploads/storage";
import { extensionForMime, type AllowedMime } from "@/lib/uploads/validate-file";

export interface PurchaseProofView {
  orderId: string;
  status: "pending" | "approved" | "rejected";
  rejectedPart: "order_id" | "order_screenshot" | "book_photo" | null;
  rejectionReason: string | null;
  rejectionNote: string | null;
  screenshotMime: string;
  screenshotUrl: string | null;
  screenshotDownloadUrl: string | null;
  bookPhotoMime: string;
  bookPhotoUrl: string | null;
  submittedAt: string;
  reviewedAt: string | null;
}

export async function getPlayerPurchaseProof(
  userId: string
): Promise<PurchaseProofView | null> {
  const admin = createSupabaseAdminClient();
  const { data } = await admin
    .from("purchase_proofs")
    .select(
      "order_id, status, rejected_part, rejection_reason, rejection_note, screenshot_path, screenshot_mime, book_photo_path, book_photo_mime, submitted_at, reviewed_at"
    )
    .eq("user_id", userId)
    .maybeSingle();

  if (!data) return null;

  const sExt = extensionForMime(data.screenshot_mime as AllowedMime);
  const bExt = extensionForMime(data.book_photo_mime as AllowedMime);

  const [screenshotUrl, screenshotDownloadUrl, bookPhotoUrl] = await Promise.all([
    data.screenshot_mime === "application/pdf"
      ? createSafeSignedUrl({
          bucket: BUCKET_PURCHASE_PROOFS,
          path: data.screenshot_path,
          mimeType: data.screenshot_mime,
          downloadName: `order-screenshot.${sExt}`,
          forceDownload: true,
        })
      : createSafeSignedUrl({
          bucket: BUCKET_PURCHASE_PROOFS,
          path: data.screenshot_path,
          mimeType: data.screenshot_mime,
          downloadName: `order-screenshot.${sExt}`,
        }),
    createSafeSignedUrl({
      bucket: BUCKET_PURCHASE_PROOFS,
      path: data.screenshot_path,
      mimeType: data.screenshot_mime,
      downloadName: `order-screenshot.${sExt}`,
      forceDownload: true,
    }),
    createSafeSignedUrl({
      bucket: BUCKET_PURCHASE_PROOFS,
      path: data.book_photo_path,
      mimeType: data.book_photo_mime,
      downloadName: `book-photo.${bExt}`,
    }),
  ]);

  return {
    orderId: data.order_id,
    status: data.status,
    rejectedPart: data.rejected_part,
    rejectionReason: data.rejection_reason,
    rejectionNote: data.rejection_note,
    screenshotMime: data.screenshot_mime,
    screenshotUrl,
    screenshotDownloadUrl,
    bookPhotoMime: data.book_photo_mime,
    bookPhotoUrl,
    submittedAt: data.submitted_at,
    reviewedAt: data.reviewed_at,
  };
}

export interface PuzzlePhotoView {
  puzzleNumber: number;
  mimeType: string;
  sizeBytes: number;
  uploadedAt: string;
  signedUrl: string | null;
}

export async function getPlayerPuzzlePhoto(
  userId: string,
  puzzleNumber: number
): Promise<PuzzlePhotoView | null> {
  const admin = createSupabaseAdminClient();
  const { data } = await admin
    .from("puzzle_photos")
    .select("puzzle_number, storage_path, mime_type, size_bytes, uploaded_at")
    .eq("user_id", userId)
    .eq("puzzle_number", puzzleNumber)
    .maybeSingle();

  if (!data) return null;

  const ext = extensionForMime(data.mime_type as AllowedMime);
  const signedUrl = await createSafeSignedUrl({
    bucket: BUCKET_PUZZLE_PHOTOS,
    path: data.storage_path,
    mimeType: data.mime_type,
    downloadName: `puzzle-${puzzleNumber}.${ext}`,
  });

  return {
    puzzleNumber: data.puzzle_number,
    mimeType: data.mime_type,
    sizeBytes: data.size_bytes,
    uploadedAt: data.uploaded_at,
    signedUrl,
  };
}

export async function getPlayerPuzzlePhotosList(
  userId: string
): Promise<PuzzlePhotoView[]> {
  const admin = createSupabaseAdminClient();
  const { data } = await admin
    .from("puzzle_photos")
    .select("puzzle_number, storage_path, mime_type, size_bytes, uploaded_at")
    .eq("user_id", userId)
    .order("puzzle_number", { ascending: true });

  if (!data || data.length === 0) return [];

  const views = await Promise.all(
    data.map(async (row) => {
      const ext = extensionForMime(row.mime_type as AllowedMime);
      const signedUrl = await createSafeSignedUrl({
        bucket: BUCKET_PUZZLE_PHOTOS,
        path: row.storage_path,
        mimeType: row.mime_type,
        downloadName: `puzzle-${row.puzzle_number}.${ext}`,
      });
      return {
        puzzleNumber: row.puzzle_number as number,
        mimeType: row.mime_type as string,
        sizeBytes: row.size_bytes as number,
        uploadedAt: row.uploaded_at as string,
        signedUrl,
      };
    })
  );

  return views;
}
