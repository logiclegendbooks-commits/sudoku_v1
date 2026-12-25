"use client";

import { useEffect, useState, useCallback } from "react";

interface AdminProofItem {
  id: string;
  userId: string;
  playerEmail: string;
  playerName: string | null;
  countryCode: string;
  orderId: string;
  duplicateOrderIdFlag: boolean;
  screenshotMime: string;
  screenshotUrl: string | null;
  bookPhotoMime: string;
  bookPhotoUrl: string | null;
  status: "pending" | "approved" | "rejected";
  rejectedPart: string | null;
  rejectionReason: string | null;
  rejectionNote: string | null;
  submittedAt: string;
  reviewedAt: string | null;
}

const REASONS = [
  { value: "unreadable_image", label: "Unreadable image" },
  { value: "order_id_mismatch", label: "Order ID does not match" },
  { value: "not_official_book", label: "Not the official book" },
  { value: "book_photo_unclear", label: "Book photo unclear" },
  { value: "other", label: "Other" },
];

const PARTS = [
  { value: "order_id", label: "Order ID" },
  { value: "order_screenshot", label: "Order screenshot" },
  { value: "book_photo", label: "Book photo" },
];

export function ProofReviewClient() {
  const [filter, setFilter] = useState<"pending" | "approved" | "rejected" | "all">("pending");
  const [proofs, setProofs] = useState<AdminProofItem[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [acting, setActing] = useState(false);
  const [rejectedPart, setRejectedPart] = useState("book_photo");
  const [rejectionReason, setRejectionReason] = useState("book_photo_unclear");
  const [rejectionNote, setRejectionNote] = useState("");
  const [feedback, setFeedback] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const loadProofs = useCallback(async (status: string) => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/admin/proofs?status=${encodeURIComponent(status)}`);
      const data = (await res.json()) as { proofs?: AdminProofItem[]; error?: string };
      if (!res.ok) {
        setError(data.error || "Failed loading proofs.");
        setProofs([]);
        return;
      }
      const list = data.proofs || [];
      setProofs(list);
      setSelectedId((prev) =>
        list.some((p) => p.id === prev) ? prev : list[0]?.id ?? null
      );
    } catch {
      setError("Network error loading proofs.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadProofs(filter);
  }, [filter, loadProofs]);

  const selected = proofs.find((p) => p.id === selectedId) || null;

  async function handleAction(action: "approve" | "reject") {
    if (!selected) return;
    setActing(true);
    setError(null);
    setFeedback(null);
    try {
      const res = await fetch(`/api/admin/proofs/${selected.id}/review`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(
          action === "approve"
            ? { action: "approve" }
            : { action: "reject", rejectedPart, rejectionReason, rejectionNote }
        ),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        setError(data.error || "Action failed.");
        return;
      }
      setFeedback(
        action === "approve"
          ? `Approved ${selected.playerEmail} (upgraded to book owner).`
          : `Rejected ${selected.playerEmail} (${rejectedPart}).`
      );
      setRejectionNote("");
      await loadProofs(filter);
    } catch {
      setError("Network error.");
    } finally {
      setActing(false);
    }
  }

  return (
    <div className="flex flex-col gap-gutter-lg">
      <header className="flex items-center justify-between gap-gutter-md">
        <div>
          <h1 className="font-headline text-headline-lg text-primary">Proof review</h1>
          <p className="text-body-md text-on-surface-variant">
            Inspect order ID, screenshot, and book photo via short-lived signed URLs.
          </p>
        </div>

        <div className="flex items-center gap-2">
          {(["pending", "approved", "rejected", "all"] as const).map((tab) => (
            <button
              key={tab}
              type="button"
              onClick={() => setFilter(tab)}
              className={`px-4 py-2 rounded-md text-sm font-bold capitalize border cursor-pointer ${
                filter === tab
                  ? "bg-primary text-on-primary border-primary"
                  : "bg-surface-container-lowest text-on-surface border-outline-variant hover:bg-surface-container-low"
              }`}
            >
              {tab === "pending" ? "Waiting" : tab}
            </button>
          ))}
        </div>
      </header>

      {feedback && (
        <div className="rounded-md bg-success-container border border-success px-4 py-3 text-sm text-on-success-container">
          {feedback}
        </div>
      )}
      {error && (
        <div className="rounded-md bg-error-container border border-error px-4 py-3 text-sm text-on-error-container">
          {error}
        </div>
      )}

      <div className="grid grid-cols-12 gap-gutter-lg items-start">
        {/* Queue table */}
        <div className="col-span-5 bg-surface-container-lowest border border-outline-variant rounded-md overflow-hidden">
          {loading ? (
            <p className="p-gutter-lg text-sm text-outline">Loading proofs...</p>
          ) : proofs.length === 0 ? (
            <p className="p-gutter-lg text-sm text-outline">No proofs in this filter.</p>
          ) : (
            <ul className="divide-y divide-outline-variant">
              {proofs.map((item) => (
                <li key={item.id}>
                  <button
                    type="button"
                    onClick={() => setSelectedId(item.id)}
                    className={`w-full text-left p-gutter-md flex flex-col gap-1 cursor-pointer transition-colors ${
                      selectedId === item.id
                        ? "bg-gold-container/35"
                        : "hover:bg-surface-container-low"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold text-sm text-primary truncate">
                        {item.playerName || item.playerEmail}
                      </span>
                      <span className="text-xs font-bold uppercase px-2 py-0.5 rounded-full bg-surface-container text-on-surface-variant">
                        {item.status}
                      </span>
                    </div>
                    <span className="text-xs text-outline truncate">{item.playerEmail}</span>
                    <div className="flex items-center justify-between gap-2 pt-1">
                      <span className="font-mono text-xs text-on-surface">{item.orderId}</span>
                      {item.duplicateOrderIdFlag && (
                        <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-error-container text-error">
                          Duplicate order ID
                        </span>
                      )}
                    </div>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>

        {/* Review side panel */}
        <div className="col-span-7 bg-surface-container-lowest border border-outline-variant rounded-md p-gutter-lg flex flex-col gap-gutter-md">
          {!selected ? (
            <p className="text-sm text-outline">Select a proof from the list to inspect.</p>
          ) : (
            <>
              <div className="flex items-start justify-between gap-4 border-b border-outline-variant pb-gutter-md">
                <div>
                  <h2 className="font-headline text-headline-sm text-primary">
                    {selected.playerName || selected.playerEmail}
                  </h2>
                  <p className="text-sm text-outline">
                    {selected.playerEmail} · Country: {selected.countryCode}
                  </p>
                  <p className="font-mono text-sm mt-1">
                    Order ID: <strong>{selected.orderId}</strong>
                  </p>
                </div>
                {selected.duplicateOrderIdFlag && (
                  <span className="px-3 py-1 rounded-full bg-error-container border border-error text-error text-xs font-bold">
                    Same order ID used on another account
                  </span>
                )}
              </div>

              <div className="grid grid-cols-2 gap-gutter-md">
                <div className="flex flex-col gap-2">
                  <span className="text-sm font-bold text-on-surface">Order screenshot</span>
                  <div className="rounded-md border border-outline-variant h-64 bg-surface-container-low flex items-center justify-center overflow-hidden">
                    {selected.screenshotMime === "application/pdf" ? (
                      <a
                        href={selected.screenshotUrl || "#"}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="px-4 py-2 rounded-md border border-primary text-primary text-sm font-bold"
                      >
                        Download PDF screenshot
                      </a>
                    ) : selected.screenshotUrl ? (
                      <img
                        src={selected.screenshotUrl}
                        alt="Order screenshot"
                        className="w-full h-full object-contain"
                      />
                    ) : (
                      <span className="text-sm text-outline">Unavailable</span>
                    )}
                  </div>
                </div>

                <div className="flex flex-col gap-2">
                  <span className="text-sm font-bold text-on-surface">Book photo</span>
                  <div className="rounded-md border border-outline-variant h-64 bg-surface-container-low flex items-center justify-center overflow-hidden">
                    {selected.bookPhotoUrl ? (
                      <img
                        src={selected.bookPhotoUrl}
                        alt="Book photo"
                        className="w-full h-full object-contain"
                      />
                    ) : (
                      <span className="text-sm text-outline">Unavailable</span>
                    )}
                  </div>
                </div>
              </div>

              {/* Actions */}
              <div className="border-t border-outline-variant pt-gutter-md flex flex-col gap-gutter-md">
                <button
                  type="button"
                  disabled={acting}
                  onClick={() => void handleAction("approve")}
                  className="w-full min-h-tap-target rounded-md bg-success text-on-success font-label text-label-lg cursor-pointer disabled:opacity-60"
                >
                  Approve proof (make Book Owner)
                </button>

                <div className="grid grid-cols-2 gap-gutter-sm">
                  <label className="flex flex-col gap-1">
                    <span className="text-xs font-bold text-on-surface">Rejected part</span>
                    <select
                      value={rejectedPart}
                      onChange={(e) => setRejectedPart(e.target.value)}
                      className="min-h-tap-target px-3 rounded-md border border-outline-variant text-sm"
                    >
                      {PARTS.map((p) => (
                        <option key={p.value} value={p.value}>
                          {p.label}
                        </option>
                      ))}
                    </select>
                  </label>

                  <label className="flex flex-col gap-1">
                    <span className="text-xs font-bold text-on-surface">Reason</span>
                    <select
                      value={rejectionReason}
                      onChange={(e) => setRejectionReason(e.target.value)}
                      className="min-h-tap-target px-3 rounded-md border border-outline-variant text-sm"
                    >
                      {REASONS.map((r) => (
                        <option key={r.value} value={r.value}>
                          {r.label}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>

                <label className="flex flex-col gap-1">
                  <span className="text-xs font-bold text-on-surface">Note to player</span>
                  <textarea
                    rows={2}
                    value={rejectionNote}
                    onChange={(e) => setRejectionNote(e.target.value)}
                    placeholder="Explain what needs to be replaced..."
                    className="p-3 rounded-md border border-outline-variant text-sm"
                  />
                </label>

                <button
                  type="button"
                  disabled={acting}
                  onClick={() => void handleAction("reject")}
                  className="w-full min-h-tap-target rounded-md border-2 border-error text-error font-label text-label-lg hover:bg-error-container cursor-pointer disabled:opacity-60"
                >
                  Reject selected part
                </button>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
