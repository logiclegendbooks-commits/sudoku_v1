export const MAX_SCREENSHOT_BYTES = 5 * 1024 * 1024; // 5 MB
export const MAX_PHOTO_BYTES = 10 * 1024 * 1024; // 10 MB

export type AllowedMime = "image/jpeg" | "image/png" | "application/pdf";

export function detectMimeFromBytes(bytes: Uint8Array): AllowedMime | null {
  if (bytes.length < 8) return null;

  // JPEG magic bytes: FF D8 FF
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    return "image/jpeg";
  }

  // PNG magic bytes: 89 50 4E 47 0D 0A 1A 0A
  if (
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47 &&
    bytes[4] === 0x0d &&
    bytes[5] === 0x0a &&
    bytes[6] === 0x1a &&
    bytes[7] === 0x0a
  ) {
    return "image/png";
  }

  // PDF magic bytes: %PDF- (25 50 44 46 2D)
  if (
    bytes[0] === 0x25 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x44 &&
    bytes[3] === 0x46 &&
    bytes[4] === 0x2d
  ) {
    return "application/pdf";
  }

  return null;
}

export function extensionForMime(mime: AllowedMime): string {
  if (mime === "image/jpeg") return "jpg";
  if (mime === "image/png") return "png";
  return "pdf";
}

export interface ValidateUploadResult {
  ok: true;
  mime: AllowedMime;
  ext: string;
  sizeBytes: number;
}

export interface ValidateUploadError {
  ok: false;
  error: string;
}

export function validateUploadedFile(params: {
  bytes: Uint8Array;
  declaredMime?: string;
  allowedMimes: AllowedMime[];
  maxBytes: number;
  label: string;
}): ValidateUploadResult | ValidateUploadError {
  const { bytes, declaredMime, allowedMimes, maxBytes, label } = params;

  if (!bytes || bytes.length === 0) {
    return { ok: false, error: `${label} is empty. Please choose a valid file.` };
  }

  if (bytes.length > maxBytes) {
    const maxMb = Math.round(maxBytes / (1024 * 1024));
    return {
      ok: false,
      error: `${label} is too large. Maximum allowed size is ${maxMb} MB.`,
    };
  }

  const detectedMime = detectMimeFromBytes(bytes);
  if (!detectedMime || !allowedMimes.includes(detectedMime)) {
    const friendlyTypes = allowedMimes
      .map((m) => (m === "image/jpeg" ? "JPG" : m === "image/png" ? "PNG" : "PDF"))
      .join(", ");
    return {
      ok: false,
      error: `${label} must be a valid ${friendlyTypes} file.`,
    };
  }

  // If browser sent a specific MIME type, ensure it does not conflict with detected content
  if (
    declaredMime &&
    declaredMime !== "application/octet-stream" &&
    declaredMime !== detectedMime
  ) {
    return {
      ok: false,
      error: `${label} content does not match its declared file type.`,
    };
  }

  return {
    ok: true,
    mime: detectedMime,
    ext: extensionForMime(detectedMime),
    sizeBytes: bytes.length,
  };
}

export function isValidUserScopedObjectPath(params: {
  userId: string;
  objectPath: string;
  prefix: string;
  allowedExtensions: string[];
}): boolean {
  const { userId, objectPath, prefix, allowedExtensions } = params;
  if (!objectPath || objectPath.includes("..") || objectPath.includes("\\")) {
    return false;
  }
  const extGroup = allowedExtensions.join("|");
  const escapedUser = userId.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const escapedPrefix = prefix.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const regex = new RegExp(
    `^${escapedUser}/${escapedPrefix}-[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\\.(${extGroup})$`,
    "i"
  );
  return regex.test(objectPath);
}

export function normalizeOrderId(raw: string): {
  display: string;
  normalized: string;
} {
  const display = raw.trim().replace(/\s+/g, " ");
  const normalized = display.toUpperCase().replace(/[\s\-_]/g, "");
  return { display, normalized };
}
