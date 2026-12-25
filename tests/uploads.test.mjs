import test from "node:test";
import assert from "node:assert/strict";
import {
  detectMimeFromBytes,
  validateUploadedFile,
  isValidUserScopedObjectPath,
  normalizeOrderId,
  MAX_SCREENSHOT_BYTES,
  MAX_PHOTO_BYTES,
} from "../src/lib/uploads/validate-file.ts";

test("detectMimeFromBytes identifies JPEG, PNG, and PDF accurately", () => {
  const jpeg = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46]);
  const png = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00]);
  const pdf = Buffer.from("%PDF-1.7\n1 0 obj", "ascii");
  const fakeScript = Buffer.from("<script>alert(1)</script>", "utf8");

  assert.equal(detectMimeFromBytes(jpeg), "image/jpeg");
  assert.equal(detectMimeFromBytes(png), "image/png");
  assert.equal(detectMimeFromBytes(pdf), "application/pdf");
  assert.equal(detectMimeFromBytes(fakeScript), null);
});

test("validateUploadedFile rejects spoofed extension/MIME and oversized files", () => {
  const fakeJpeg = Buffer.from("<html onload=alert(1)>", "utf8");
  const resSpoof = validateUploadedFile({
    bytes: fakeJpeg,
    declaredMime: "image/jpeg",
    allowedMimes: ["image/jpeg", "image/png"],
    maxBytes: MAX_PHOTO_BYTES,
    label: "Book photo",
  });
  assert.equal(resSpoof.ok, false);

  const validPng = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x01]);
  const resOk = validateUploadedFile({
    bytes: validPng,
    declaredMime: "image/png",
    allowedMimes: ["image/jpeg", "image/png"],
    maxBytes: MAX_PHOTO_BYTES,
    label: "Book photo",
  });
  assert.equal(resOk.ok, true);
  if (resOk.ok) {
    assert.equal(resOk.mime, "image/png");
    assert.equal(resOk.ext, "png");
  }

  const resMimeMismatch = validateUploadedFile({
    bytes: validPng,
    declaredMime: "image/jpeg",
    allowedMimes: ["image/jpeg", "image/png"],
    maxBytes: MAX_PHOTO_BYTES,
    label: "Book photo",
  });
  assert.equal(resMimeMismatch.ok, false);

  const pdfDisallowed = Buffer.from("%PDF-1.4\n", "ascii");
  const resPdf = validateUploadedFile({
    bytes: pdfDisallowed,
    declaredMime: "application/pdf",
    allowedMimes: ["image/jpeg", "image/png"],
    maxBytes: MAX_PHOTO_BYTES,
    label: "Book photo",
  });
  assert.equal(resPdf.ok, false);

  const big = Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    Buffer.alloc(MAX_SCREENSHOT_BYTES + 1),
  ]);
  const resBig = validateUploadedFile({
    bytes: big,
    declaredMime: "image/png",
    allowedMimes: ["image/jpeg", "image/png", "application/pdf"],
    maxBytes: MAX_SCREENSHOT_BYTES,
    label: "Order screenshot",
  });
  assert.equal(resBig.ok, false);
});

test("normalizeOrderId trims, uppercases, and strips spaces/hyphens/underscores", () => {
  assert.deepEqual(normalizeOrderId("  114-8923410-4451209 "), {
    display: "114-8923410-4451209",
    normalized: "11489234104451209",
  });
  assert.deepEqual(normalizeOrderId("ab-12_ 34"), {
    display: "ab-12_ 34",
    normalized: "AB1234",
  });
});

test("isValidUserScopedObjectPath allows only own UUID paths with valid extensions", () => {
  const userId = "user-123";
  const otherId = "user-999";
  const uuid = "123e4567-e89b-12d3-a456-426614174000";

  assert.equal(
    isValidUserScopedObjectPath({
      userId,
      objectPath: `${userId}/order-screenshot-${uuid}.pdf`,
      prefix: "order-screenshot",
      allowedExtensions: ["jpg", "png", "pdf"],
    }),
    true
  );

  // Cross-user path rejected
  assert.equal(
    isValidUserScopedObjectPath({
      userId,
      objectPath: `${otherId}/order-screenshot-${uuid}.pdf`,
      prefix: "order-screenshot",
      allowedExtensions: ["jpg", "png", "pdf"],
    }),
    false
  );

  // Path traversal rejected
  assert.equal(
    isValidUserScopedObjectPath({
      userId,
      objectPath: `${userId}/../${otherId}/book-photo-${uuid}.jpg`,
      prefix: "book-photo",
      allowedExtensions: ["jpg", "png"],
    }),
    false
  );

  // Disallowed extension rejected (e.g. PDF for book photo)
  assert.equal(
    isValidUserScopedObjectPath({
      userId,
      objectPath: `${userId}/book-photo-${uuid}.pdf`,
      prefix: "book-photo",
      allowedExtensions: ["jpg", "png"],
    }),
    false
  );

  // Non-UUID path rejected
  assert.equal(
    isValidUserScopedObjectPath({
      userId,
      objectPath: `${userId}/puzzle-1.jpg`,
      prefix: "puzzle-1",
      allowedExtensions: ["jpg", "png"],
    }),
    false
  );
});
