import "server-only";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import type { AllowedMime } from "./validate-file";

export const BUCKET_PURCHASE_PROOFS = "purchase-proofs";
export const BUCKET_PUZZLE_PHOTOS = "puzzle-photos";
export const SIGNED_URL_TTL_SECONDS = 300; // 5 minutes

export async function createPrivateSignedUploadUrl(params: {
  bucket: string;
  path: string;
}): Promise<
  | { ok: true; path: string; signedUrl: string; token: string }
  | { ok: false; error: string }
> {
  const admin = createSupabaseAdminClient();
  const { data, error } = await admin.storage
    .from(params.bucket)
    .createSignedUploadUrl(params.path, { upsert: false });

  if (error || !data?.signedUrl || !data?.token) {
    console.error(`[storage] Signed upload URL error (${params.bucket}):`, error);
    return { ok: false, error: "Could not prepare file upload. Please try again." };
  }

  return {
    ok: true,
    path: data.path || params.path,
    signedUrl: data.signedUrl,
    token: data.token,
  };
}

export async function downloadPrivateFileBytes(
  bucket: string,
  path: string
): Promise<{ ok: true; bytes: Uint8Array; contentType: string } | { ok: false; error: string }> {
  const admin = createSupabaseAdminClient();
  const { data, error } = await admin.storage.from(bucket).download(path);

  if (error || !data) {
    console.error(`[storage] Download error (${bucket}/${path}):`, error);
    return { ok: false, error: "Uploaded file could not be found. Please upload it again." };
  }

  const buffer = await data.arrayBuffer();
  return {
    ok: true,
    bytes: new Uint8Array(buffer),
    contentType: data.type || "",
  };
}

export async function uploadPrivateFile(params: {
  bucket: string;
  path: string;
  bytes: Uint8Array;
  contentType: AllowedMime;
  upsert?: boolean;
}): Promise<{ ok: true; path: string } | { ok: false; error: string }> {
  const admin = createSupabaseAdminClient();
  const { error } = await admin.storage
    .from(params.bucket)
    .upload(params.path, params.bytes, {
      contentType: params.contentType,
      upsert: params.upsert ?? false,
      cacheControl: "0",
    });

  if (error) {
    console.error(`[storage] Upload failed (${params.bucket}/${params.path}):`, error);
    return { ok: false, error: "Could not upload file. Please try again." };
  }

  return { ok: true, path: params.path };
}

/**
 * Generates a short-lived signed URL with safe download/disposition behavior
 * so uploaded PDFs and images never execute inline scripts.
 */
export async function createSafeSignedUrl(params: {
  bucket: string;
  path: string;
  mimeType?: string;
  downloadName: string;
  forceDownload?: boolean;
}): Promise<string | null> {
  if (!params.path) return null;
  const admin = createSupabaseAdminClient();

  const shouldDownload =
    params.forceDownload === true || params.mimeType === "application/pdf";

  const { data, error } = await admin.storage
    .from(params.bucket)
    .createSignedUrl(params.path, SIGNED_URL_TTL_SECONDS, {
      download: shouldDownload ? params.downloadName : false,
    });

  if (error || !data?.signedUrl) {
    console.error(`[storage] Signed URL error (${params.bucket}):`, error);
    return null;
  }

  return data.signedUrl;
}

/**
 * Batch-creates short-lived signed URLs for multiple non-PDF image objects
 * in a single Supabase Storage request (PDFs must use createSafeSignedUrl with forceDownload).
 */
export async function createSafeSignedUrls(
  bucket: string,
  paths: string[]
): Promise<Map<string, string>> {
  const result = new Map<string, string>();
  const uniquePaths = Array.from(new Set(paths.filter(Boolean)));
  if (uniquePaths.length === 0) return result;

  const admin = createSupabaseAdminClient();
  const { data, error } = await admin.storage
    .from(bucket)
    .createSignedUrls(uniquePaths, SIGNED_URL_TTL_SECONDS);

  if (error || !data) {
    console.error(`[storage] Batch signed URL error (${bucket}):`, error);
    return result;
  }

  for (const item of data) {
    if (item.path && item.signedUrl && !item.error) {
      result.set(item.path, item.signedUrl);
    }
  }
  return result;
}

export async function removeStorageFiles(
  bucket: string,
  paths: string[]
): Promise<{ ok: true } | { ok: false; error: string }> {
  const clean = paths.filter(Boolean);
  if (clean.length === 0) return { ok: true };

  const admin = createSupabaseAdminClient();
  const { error } = await admin.storage.from(bucket).remove(clean);
  if (error) {
    console.error(`[storage] Remove failed (${bucket}):`, error);
    return { ok: false, error: error.message };
  }
  return { ok: true };
}

/**
 * Deletes every object stored under `${userId}/` in the specified bucket.
 * Returns { ok: false } if listing or removing fails so account deletion aborts safely.
 */
export async function removeAllUserFilesInBucket(
  bucket: string,
  userId: string
): Promise<{ ok: true; deletedCount: number } | { ok: false; error: string }> {
  const admin = createSupabaseAdminClient();
  const pageSize = 1000;
  let totalDeleted = 0;

  while (true) {
    const { data: items, error: listErr } = await admin.storage
      .from(bucket)
      .list(userId, { limit: pageSize, offset: 0 });

    if (listErr) {
      console.error(`[storage] List failed (${bucket}/${userId}):`, listErr);
      return { ok: false, error: `Could not list files in ${bucket}.` };
    }

    if (!items || items.length === 0) {
      break;
    }

    const pathsToDelete = items
      .filter((item) => item.name)
      .map((item) => `${userId}/${item.name}`);

    if (pathsToDelete.length === 0) {
      break;
    }

    const { error: rmErr } = await admin.storage.from(bucket).remove(pathsToDelete);
    if (rmErr) {
      console.error(`[storage] Bulk remove failed (${bucket}/${userId}):`, rmErr);
      return { ok: false, error: `Could not delete files in ${bucket}.` };
    }

    totalDeleted += pathsToDelete.length;
    if (items.length < pageSize) {
      break;
    }
  }

  return { ok: true, deletedCount: totalDeleted };
}
