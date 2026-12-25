"use client";

import { useState } from "react";
import type { PuzzlePhotoView } from "@/lib/proof/queries";

interface PuzzlePhotoUploaderProps {
  puzzleNumber: number;
  initialPhoto: PuzzlePhotoView | null;
  resultsDeclared: boolean;
}

export function PuzzlePhotoUploader({
  puzzleNumber,
  initialPhoto,
  resultsDeclared,
}: PuzzlePhotoUploaderProps) {
  const [photo, setPhoto] = useState<PuzzlePhotoView | null>(initialPhoto);
  const [replacing, setReplacing] = useState(false);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  async function handleUpload(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSuccessMsg(null);

    if (!selectedFile) {
      setError("Please select a JPG or PNG photo (up to 10 MB).");
      return;
    }

    setUploading(true);
    try {
      // Step 1: Request a one-time signed upload URL from the server
      const urlRes = await fetch(`/api/puzzles/${puzzleNumber}/photo/upload-url`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mimeType: selectedFile.type,
          sizeBytes: selectedFile.size,
        }),
      });
      const urlData = (await urlRes.json()) as {
        error?: string;
        path?: string;
        signedUrl?: string;
      };
      if (!urlRes.ok || !urlData.signedUrl || !urlData.path) {
        setError(urlData.error || "Could not prepare photo upload. Please check file type and size.");
        setUploading(false);
        return;
      }

      // Step 2: Upload directly to private Supabase Storage
      const putRes = await fetch(urlData.signedUrl, {
        method: "PUT",
        headers: {
          "Content-Type": selectedFile.type || "application/octet-stream",
        },
        body: selectedFile,
      });
      if (!putRes.ok) {
        setError("Could not upload photo to storage. Please try again.");
        setUploading(false);
        return;
      }

      // Step 3: Ask the server to verify stored bytes (magic bytes + size) and save DB row
      const res = await fetch(`/api/puzzles/${puzzleNumber}/photo`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          path: urlData.path,
          declaredMime: selectedFile.type,
        }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        error?: string;
        photo?: PuzzlePhotoView;
      };
      if (!res.ok) {
        setError(data.error || "Could not upload photo. Please try again.");
        setUploading(false);
        return;
      }

      if (data.photo) {
        setPhoto(data.photo);
      }
      setSelectedFile(null);
      setReplacing(false);
      setSuccessMsg(
        `Your finished page for Puzzle ${puzzleNumber} of 100 is saved with your submission.`
      );
    } catch {
      setError("Network error while uploading. Please try again.");
    } finally {
      setUploading(false);
    }
  }

  // State C: Locked after results declared
  if (resultsDeclared) {
    return (
      <section className="bg-surface-container-lowest border border-outline-variant rounded-md p-gutter-lg md:p-gutter-xl shadow-sm flex flex-col gap-gutter-md max-w-2xl">
        <div
          role="status"
          className="bg-surface-container border border-outline-variant rounded-md px-gutter-md py-3 flex items-center gap-gutter-sm"
        >
          <span className="material-symbols-outlined text-primary text-title-lg shrink-0" aria-hidden="true">
            lock
          </span>
          <div>
            <p className="font-label text-label-lg text-on-surface">Photo locked</p>
            <p className="font-body text-sm text-on-surface-variant">
              Results declared. Photos can no longer be replaced.
            </p>
          </div>
        </div>

        {photo?.signedUrl ? (
          <div className="rounded-md border border-outline-variant overflow-hidden h-64 bg-surface-container-low opacity-90">
            <img
              src={photo.signedUrl}
              alt={`Uploaded page for Puzzle ${puzzleNumber}`}
              className="w-full h-full object-cover"
            />
          </div>
        ) : (
          <p className="font-body text-body-md text-outline">
            No page photo was uploaded for this puzzle.
          </p>
        )}
      </section>
    );
  }

  // State A: Photo uploaded (with option to open State B replace)
  if (photo && !replacing) {
    return (
      <section className="bg-surface-container-lowest border border-outline-variant rounded-md p-gutter-lg md:p-gutter-xl shadow-sm flex flex-col gap-gutter-md max-w-2xl">
        {successMsg && (
          <div
            role="status"
            className="bg-success-container/45 border border-success rounded-md px-gutter-md py-3 flex items-center gap-gutter-sm text-on-success-container font-body text-body-md"
          >
            <span className="material-symbols-outlined text-success text-title-md shrink-0" aria-hidden="true">
              check_circle
            </span>
            <span>{successMsg}</span>
          </div>
        )}

        <div className="flex items-center justify-between gap-gutter-sm">
          <h2 className="font-headline text-headline-sm text-on-surface">
            Uploaded page photo
          </h2>
          <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-success-container text-on-success-container font-label text-label-md font-bold">
            Saved
          </span>
        </div>

        {photo.signedUrl && (
          <div className="rounded-md border border-outline-variant overflow-hidden h-64 bg-surface-container-low">
            <img
              src={photo.signedUrl}
              alt={`Uploaded page for Puzzle ${puzzleNumber}`}
              className="w-full h-full object-cover"
            />
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-gutter-sm">
          <p className="font-body text-sm text-outline">
            You can replace this photo before results are declared.
          </p>
          <button
            type="button"
            onClick={() => {
              setReplacing(true);
              setError(null);
              setSuccessMsg(null);
            }}
            className="inline-flex items-center justify-center min-h-tap-target px-gutter-lg py-2 rounded-md border-2 border-primary text-primary font-label text-label-md font-bold hover:bg-surface-container-low cursor-pointer"
          >
            Replace photo
          </button>
        </div>
      </section>
    );
  }

  // State B: Upload or Replace photo form
  return (
    <section className="bg-surface-container-lowest border border-outline-variant rounded-md p-gutter-lg md:p-gutter-xl shadow-sm flex flex-col gap-gutter-md max-w-2xl">
      <div className="flex items-center justify-between gap-gutter-sm">
        <h2 className="font-headline text-headline-sm text-on-surface">
          {photo ? "Replace page photo" : "Upload finished page photo"}
        </h2>
        <span className="inline-flex items-center px-3 py-1 rounded-full bg-gold-container text-on-gold-container font-label text-xs font-bold">
          Book owner
        </span>
      </div>

      <p className="font-body text-body-md text-on-surface-variant">
        Upload a clear photo of your completed printed book page for Puzzle {puzzleNumber}. JPG or PNG, up to 10 MB.
      </p>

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

      <form onSubmit={handleUpload} className="flex flex-col gap-gutter-md">
        <input
          type="file"
          accept=".jpg,.jpeg,.png,image/jpeg,image/png"
          onChange={(e) => setSelectedFile(e.target.files?.[0] ?? null)}
          className="block w-full text-sm text-on-surface-variant file:mr-4 file:py-2.5 file:px-4 file:rounded-md file:border file:border-primary file:text-sm file:font-bold file:bg-surface-container-lowest file:text-primary hover:file:bg-surface-container-low cursor-pointer"
        />

        <div className="flex flex-wrap items-center gap-gutter-sm">
          <button
            type="submit"
            disabled={uploading || !selectedFile}
            className="inline-flex items-center justify-center min-h-tap-target px-gutter-xl py-2.5 rounded-md bg-primary text-on-primary font-label text-label-lg hover:bg-primary-container disabled:opacity-60 cursor-pointer"
          >
            {uploading ? "Uploading..." : photo ? "Save new photo" : "Upload photo"}
          </button>
          {photo && (
            <button
              type="button"
              onClick={() => {
                setReplacing(false);
                setSelectedFile(null);
                setError(null);
              }}
              className="inline-flex items-center justify-center min-h-tap-target px-gutter-lg py-2.5 rounded-md border border-outline-variant text-on-surface-variant font-label text-label-md font-bold hover:bg-surface-container-low cursor-pointer"
            >
              Cancel
            </button>
          )}
        </div>
      </form>
    </section>
  );
}
