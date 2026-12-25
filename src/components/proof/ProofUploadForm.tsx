"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import type { PurchaseProofView } from "@/lib/proof/queries";

interface ProofUploadFormProps {
  initialProof: PurchaseProofView | null;
}

const REASON_LABELS: Record<string, string> = {
  unreadable_image: "Unreadable image",
  order_id_mismatch: "Order ID does not match",
  not_official_book: "Not the official book",
  book_photo_unclear: "Book photo unclear",
  other: "Other",
};

const PART_LABELS: Record<string, string> = {
  order_id: "Order ID",
  order_screenshot: "Order screenshot",
  book_photo: "Photo of your book",
};

export function ProofUploadForm({ initialProof }: ProofUploadFormProps) {
  const router = useRouter();
  const [proof, setProof] = useState<PurchaseProofView | null>(initialProof);
  const [orderId, setOrderId] = useState(
    initialProof?.rejectedPart === "order_id" ? "" : initialProof?.orderId || ""
  );
  const [screenshotFile, setScreenshotFile] = useState<File | null>(null);
  const [bookPhotoFile, setBookPhotoFile] = useState<File | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [uploadProgress, setUploadProgress] = useState<number>(0);
  const [uploadStage, setUploadStage] = useState<string>("");
  const [error, setError] = useState<string | null>(null);

  const isRejected = proof?.status === "rejected";
  const rejectedPart = isRejected ? proof?.rejectedPart : null;

  function uploadToSignedUrl(signedUrl: string, file: File, onProgress: (pct: number) => void): Promise<void> {
    return new Promise((resolve, reject) => {
      const xhr = new XMLHttpRequest();
      xhr.open("PUT", signedUrl, true);
      xhr.setRequestHeader("Content-Type", file.type || "application/octet-stream");
      xhr.upload.onprogress = (evt) => {
        if (evt.lengthComputable && evt.total > 0) {
          onProgress(Math.round((evt.loaded / evt.total) * 100));
        }
      };
      xhr.onload = () => {
        if (xhr.status >= 200 && xhr.status < 300) resolve();
        else reject(new Error("Could not upload file to storage. Please try again."));
      };
      xhr.onerror = () => reject(new Error("Network error while uploading file."));
      xhr.send(file);
    });
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    const confirmPayload: {
      orderId?: string;
      screenshotPath?: string;
      screenshotDeclaredMime?: string;
      bookPhotoPath?: string;
      bookPhotoDeclaredMime?: string;
    } = {};

    const urlRequestPayload: {
      orderScreenshot?: { mimeType: string; sizeBytes: number };
      bookPhoto?: { mimeType: string; sizeBytes: number };
    } = {};

    if (isRejected && rejectedPart) {
      if (rejectedPart === "order_id") {
        if (!orderId.trim()) {
          setError("Please enter your corrected Order ID.");
          return;
        }
        confirmPayload.orderId = orderId.trim();
      } else if (rejectedPart === "order_screenshot") {
        if (!screenshotFile) {
          setError("Please choose a new order screenshot (JPG, PNG or PDF, up to 5 MB).");
          return;
        }
        urlRequestPayload.orderScreenshot = {
          mimeType: screenshotFile.type,
          sizeBytes: screenshotFile.size,
        };
      } else if (rejectedPart === "book_photo") {
        if (!bookPhotoFile) {
          setError("Please choose a new photo of your book (JPG or PNG, up to 10 MB).");
          return;
        }
        urlRequestPayload.bookPhoto = {
          mimeType: bookPhotoFile.type,
          sizeBytes: bookPhotoFile.size,
        };
      }
    } else {
      if (!orderId.trim() || !screenshotFile || !bookPhotoFile) {
        setError(
          "Please provide all three parts: Order ID, order screenshot, and photo of your book."
        );
        return;
      }
      confirmPayload.orderId = orderId.trim();
      urlRequestPayload.orderScreenshot = {
        mimeType: screenshotFile.type,
        sizeBytes: screenshotFile.size,
      };
      urlRequestPayload.bookPhoto = {
        mimeType: bookPhotoFile.type,
        sizeBytes: bookPhotoFile.size,
      };
    }

    setSubmitting(true);
    setUploadProgress(0);
    setUploadStage("Preparing upload...");
    try {
      // Step 1: Request one-time signed upload URLs from the server
      if (urlRequestPayload.orderScreenshot || urlRequestPayload.bookPhoto) {
        const urlRes = await fetch("/api/proof/upload-url", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(urlRequestPayload),
        });
        const urlData = (await urlRes.json()) as {
          error?: string;
          orderScreenshot?: { path: string; signedUrl: string };
          bookPhoto?: { path: string; signedUrl: string };
        };
        if (!urlRes.ok) {
          setError(urlData.error || "Could not prepare upload. Please check file type and size.");
          setSubmitting(false);
          setUploadStage("");
          return;
        }

        const totalFiles =
          (urlData.orderScreenshot && screenshotFile ? 1 : 0) +
          (urlData.bookPhoto && bookPhotoFile ? 1 : 0);
        let completedFiles = 0;

        // Step 2: Upload directly to private Supabase Storage with progress
        if (urlData.orderScreenshot && screenshotFile) {
          setUploadStage("Uploading order screenshot...");
          await uploadToSignedUrl(urlData.orderScreenshot.signedUrl, screenshotFile, (pct) => {
            setUploadProgress(Math.round(((completedFiles * 100) + pct) / totalFiles));
          });
          completedFiles += 1;
          confirmPayload.screenshotPath = urlData.orderScreenshot.path;
          confirmPayload.screenshotDeclaredMime = screenshotFile.type;
        }
        if (urlData.bookPhoto && bookPhotoFile) {
          setUploadStage("Uploading book photo...");
          await uploadToSignedUrl(urlData.bookPhoto.signedUrl, bookPhotoFile, (pct) => {
            setUploadProgress(Math.round(((completedFiles * 100) + pct) / totalFiles));
          });
          completedFiles += 1;
          confirmPayload.bookPhotoPath = urlData.bookPhoto.path;
          confirmPayload.bookPhotoDeclaredMime = bookPhotoFile.type;
        }
      }

      // Step 3: Ask the server to verify stored bytes (magic bytes + size) and save DB row
      setUploadProgress(100);
      setUploadStage("Verifying uploaded files...");
      const res = await fetch("/api/proof", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(confirmPayload),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        error?: string;
        proof?: PurchaseProofView;
      };
      if (!res.ok) {
        setError(data.error || "Could not upload your proof. Please try again.");
        setSubmitting(false);
        setUploadStage("");
        return;
      }

      if (data.proof) {
        setProof(data.proof);
      }
      setScreenshotFile(null);
      setBookPhotoFile(null);
      router.refresh();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Network error while uploading. Please try again."
      );
    } finally {
      setSubmitting(false);
      setUploadStage("");
    }
  }

  // Approved state
  if (proof?.status === "approved") {
    return (
      <section className="w-full max-w-xl bg-surface-container-lowest border border-success rounded-md p-gutter-lg md:p-gutter-xl shadow-sm flex flex-col items-center text-center gap-gutter-md">
        <div className="w-16 h-16 rounded-full bg-success text-on-success flex items-center justify-center">
          <span className="material-symbols-outlined text-headline-md" aria-hidden="true">
            verified
          </span>
        </div>
        <h1 className="font-headline text-headline-md text-on-surface">
          Book ownership approved
        </h1>
        <p className="font-body text-body-md text-on-surface-variant">
          Your proof of purchase is approved. You are now a book owner and can upload a photo of each finished puzzle page.
        </p>
        <Link
          href="/dashboard"
          className="inline-flex items-center justify-center min-h-tap-target px-gutter-xl py-3 rounded-md bg-primary text-on-primary font-label text-label-lg"
        >
          Go to dashboard
        </Link>
      </section>
    );
  }

  // Pending review state
  if (proof?.status === "pending") {
    return (
      <section className="w-full max-w-xl bg-surface-container-lowest border border-outline-variant rounded-md p-gutter-lg md:p-gutter-xl shadow-sm flex flex-col items-center text-center gap-gutter-md">
        <div className="w-16 h-16 rounded-full bg-success text-on-success flex items-center justify-center">
          <span className="material-symbols-outlined text-headline-md" aria-hidden="true">
            check_circle
          </span>
        </div>
        <span className="inline-flex items-center gap-gutter-xs px-gutter-md py-1.5 rounded-full bg-gold-container text-on-gold-container font-label text-label-md font-bold">
          <span className="material-symbols-outlined text-body-md shrink-0" aria-hidden="true">
            schedule
          </span>
          <span>Pending review</span>
        </span>
        <h1 className="font-headline text-headline-md text-on-surface">
          Proof submitted
        </h1>
        <p className="font-body text-body-md text-on-surface-variant text-pretty">
          We will review all three parts soon. You can start solving puzzles while we check.
        </p>

        <div className="w-full grid grid-cols-1 sm:grid-cols-3 gap-gutter-sm text-left pt-gutter-xs">
          <div className="rounded-md border border-outline-variant bg-surface-container-low p-gutter-sm flex flex-col gap-1.5">
            <div className="w-full h-16 rounded-sm bg-surface-container-lowest border border-outline-variant flex items-center justify-center px-2">
              <span className="font-mono text-[11px] text-primary text-center break-all">
                {proof.orderId}
              </span>
            </div>
            <span className="font-label text-label-md font-bold text-on-surface">Order ID</span>
          </div>

          <div className="rounded-md border border-outline-variant bg-surface-container-low p-gutter-sm flex flex-col gap-1.5">
            <div className="w-full h-16 rounded-sm bg-surface-container-lowest border border-outline-variant overflow-hidden flex items-center justify-center">
              {proof.screenshotMime === "application/pdf" ? (
                <a
                  href={proof.screenshotDownloadUrl || "#"}
                  className="font-label text-[12px] text-primary underline px-2 text-center"
                >
                  Download PDF
                </a>
              ) : proof.screenshotUrl ? (
                <img
                  src={proof.screenshotUrl}
                  alt="Uploaded order screenshot"
                  className="w-full h-full object-cover"
                />
              ) : (
                <span className="text-[11px] text-outline">Saved</span>
              )}
            </div>
            <span className="font-label text-label-md font-bold text-on-surface">
              Order screenshot
            </span>
          </div>

          <div className="rounded-md border border-outline-variant bg-surface-container-low p-gutter-sm flex flex-col gap-1.5">
            <div className="w-full h-16 rounded-sm bg-surface-container-lowest border border-outline-variant overflow-hidden flex items-center justify-center">
              {proof.bookPhotoUrl ? (
                <img
                  src={proof.bookPhotoUrl}
                  alt="Uploaded book photo"
                  className="w-full h-full object-cover"
                />
              ) : (
                <span className="text-[11px] text-outline">Saved</span>
              )}
            </div>
            <span className="font-label text-label-md font-bold text-on-surface">
              Book photo
            </span>
          </div>
        </div>

        <Link
          href="/dashboard"
          className="inline-flex items-center justify-center min-h-tap-target px-gutter-xl py-3 rounded-md bg-primary text-on-primary font-label text-label-lg"
        >
          Back to dashboard
        </Link>
      </section>
    );
  }

  return (
    <section className="w-full max-w-xl bg-surface-container-lowest border border-outline-variant rounded-md p-gutter-lg md:p-gutter-xl shadow-sm flex flex-col gap-gutter-lg">
      <header className="flex flex-col gap-gutter-sm">
        <p className="font-label text-label-lg text-gold">
          One step to your $1,000 prizes
        </p>
        <h1 className="font-headline text-headline-lg-mobile md:text-headline-lg text-on-surface">
          {isRejected ? "Replace the rejected part" : "Upload your proof of purchase"}
        </h1>
        <p className="font-body text-body-md text-on-surface-variant text-pretty">
          We check every proof by hand. This can take a few days. You can start solving puzzles while we check.
        </p>
      </header>

      {isRejected && rejectedPart && (
        <div
          role="alert"
          className="rounded-md bg-error-container border border-error p-gutter-md flex items-start gap-gutter-sm"
        >
          <span className="material-symbols-outlined text-title-md text-error shrink-0 mt-0.5" aria-hidden="true">
            error
          </span>
          <div className="flex flex-col gap-1">
            <p className="font-label text-label-lg text-on-error-container">
              Your last proof was not accepted.
            </p>
            <p className="font-body text-body-md text-on-error-container">
              <strong>{PART_LABELS[rejectedPart] || rejectedPart}:</strong>{" "}
              {REASON_LABELS[proof?.rejectionReason || ""] || "Please replace this part"}
              {proof?.rejectionNote ? ` — ${proof.rejectionNote}` : ""}
            </p>
            <p className="font-body text-sm text-on-error-container">
              Replace only the rejected part below and resubmit.
            </p>
          </div>
        </div>
      )}

      {error && (
        <div
          role="alert"
          className="flex items-start gap-gutter-xs rounded-md border border-error bg-error-container px-gutter-md py-3 text-body-md text-on-error-container"
        >
          <span className="material-symbols-outlined text-title-md shrink-0 mt-0.5" aria-hidden="true">
            error
          </span>
          <span>{error}</span>
        </div>
      )}

      <form onSubmit={handleSubmit} className="flex flex-col gap-gutter-md">
        {/* Part 1: Order ID */}
        <div className="flex flex-col gap-gutter-xs">
          <div className="flex items-center justify-between gap-2">
            <label htmlFor="order-id" className="font-label text-label-lg text-on-surface">
              1. Amazon Order ID
            </label>
            {isRejected && rejectedPart !== "order_id" && (
              <span className="text-xs font-bold text-success">Accepted / Locked</span>
            )}
          </div>
          <input
            id="order-id"
            type="text"
            value={isRejected && rejectedPart !== "order_id" ? proof?.orderId || "" : orderId}
            onChange={(e) => setOrderId(e.target.value)}
            disabled={isRejected && rejectedPart !== "order_id"}
            placeholder="e.g. 114-8923410-4451209"
            className="w-full min-h-tap-target px-gutter-md py-3 rounded-md bg-surface-container-lowest border border-outline-variant text-body-md text-on-surface placeholder:text-outline focus:border-primary focus:ring-2 focus:ring-primary/20 focus:outline-none disabled:bg-surface-container-low disabled:text-on-surface-variant"
          />
        </div>

        {/* Part 2: Order Screenshot */}
        <div className="flex flex-col gap-gutter-xs">
          <div className="flex items-center justify-between gap-2">
            <label htmlFor="order-screenshot" className="font-label text-label-lg text-on-surface">
              2. Screenshot of your order
            </label>
            {isRejected && rejectedPart !== "order_screenshot" && (
              <span className="text-xs font-bold text-success">Accepted / Locked</span>
            )}
          </div>
          <p className="font-body text-sm text-outline">
            JPG, PNG or PDF, up to 5 MB.
          </p>
          {(!isRejected || rejectedPart === "order_screenshot") && (
            <input
              id="order-screenshot"
              type="file"
              accept=".jpg,.jpeg,.png,.pdf,image/jpeg,image/png,application/pdf"
              onChange={(e) => setScreenshotFile(e.target.files?.[0] ?? null)}
              className="block w-full text-sm text-on-surface-variant file:mr-4 file:py-2.5 file:px-4 file:rounded-md file:border file:border-primary file:text-sm file:font-bold file:bg-surface-container-lowest file:text-primary hover:file:bg-surface-container-low cursor-pointer"
            />
          )}
          {isRejected && rejectedPart !== "order_screenshot" && proof?.screenshotDownloadUrl && (
            <p className="text-sm text-on-surface-variant">
              Current file kept on record.
            </p>
          )}
        </div>

        {/* Part 3: Photo of the Book */}
        <div className="flex flex-col gap-gutter-xs">
          <div className="flex items-center justify-between gap-2">
            <label htmlFor="book-photo" className="font-label text-label-lg text-on-surface">
              3. Photo of your printed book
            </label>
            {isRejected && rejectedPart !== "book_photo" && (
              <span className="text-xs font-bold text-success">Accepted / Locked</span>
            )}
          </div>
          <p className="font-body text-sm text-outline">
            JPG or PNG, up to 10 MB.
          </p>
          {(!isRejected || rejectedPart === "book_photo") && (
            <input
              id="book-photo"
              type="file"
              accept=".jpg,.jpeg,.png,image/jpeg,image/png"
              onChange={(e) => setBookPhotoFile(e.target.files?.[0] ?? null)}
              className="block w-full text-sm text-on-surface-variant file:mr-4 file:py-2.5 file:px-4 file:rounded-md file:border file:border-primary file:text-sm file:font-bold file:bg-surface-container-lowest file:text-primary hover:file:bg-surface-container-low cursor-pointer"
            />
          )}
          {isRejected && rejectedPart !== "book_photo" && (
            <p className="text-sm text-on-surface-variant">
              Current photo kept on record.
            </p>
          )}
        </div>

        {submitting && (
          <div className="flex flex-col gap-1" role="status">
            <div className="flex items-center justify-between text-xs font-mono text-on-surface-variant">
              <span>{uploadStage || "Uploading..."}</span>
              <span>{uploadProgress}%</span>
            </div>
            <div
              className="w-full h-2 rounded-full bg-surface-container overflow-hidden"
              role="progressbar"
              aria-valuenow={uploadProgress}
              aria-valuemin={0}
              aria-valuemax={100}
            >
              <div
                className="h-full bg-primary rounded-full transition-all duration-150"
                style={{ width: `${uploadProgress}%` }}
              />
            </div>
          </div>
        )}

        <button
          type="submit"
          disabled={submitting}
          className="w-full inline-flex items-center justify-center min-h-tap-target px-gutter-lg py-3 rounded-md bg-primary text-on-primary border-2 border-primary font-label text-label-lg hover:bg-primary-container focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary transition-colors disabled:opacity-60 cursor-pointer"
        >
          {submitting
            ? "Uploading..."
            : isRejected
            ? "Resubmit replaced part"
            : "Submit proof for review"}
        </button>
      </form>
    </section>
  );
}
