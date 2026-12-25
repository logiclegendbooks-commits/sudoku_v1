"use client";

import { useEffect, useState, useCallback } from "react";

interface WinnerRow {
  id: string;
  user_id: string;
  player_email: string;
  player_name: string | null;
  role_at_match: string;
  matched_puzzles: number[];
  matched_count: number;
  grand_prize_eligible: boolean;
  per_puzzle_prize_usd: number;
  total_prize_usd: number;
  verification_status: "pending" | "verified" | "disqualified";
  verification_note: string | null;
  proof: {
    orderId: string;
    status: string;
    duplicateOrderIdFlag: boolean;
    screenshotMime: string;
    screenshotUrl: string | null;
    bookPhotoUrl: string | null;
  } | null;
  puzzlePhotos: Array<{ puzzleNumber: number; signedUrl: string | null }>;
  timingFlags?: Array<{
    puzzleNumber: number;
    solvingTimeMs: number;
    wallClockMs: number | null;
    heartbeatCount: number;
    ignoredGapMs: number;
    reasons: string[];
  }>;
}

interface ResultsPayload {
  solutionsCount: number;
  resultsDeclared: boolean;
  latestRun: {
    id: string;
    run_by: string;
    total_solutions_present: number;
    total_submissions_checked: number;
    total_winners: number;
    status: "draft" | "declared";
    created_at: string;
  } | null;
  winners: WinnerRow[];
}

export function ResultsClient() {
  const [data, setData] = useState<ResultsPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [running, setRunning] = useState(false);
  const [selectedWinnerId, setSelectedWinnerId] = useState<string | null>(null);
  const [verifyNote, setVerifyNote] = useState("");
  const [showDeclareModal, setShowDeclareModal] = useState(false);
  const [confirmText, setConfirmText] = useState("");
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/admin/results");
      const json = (await res.json()) as ResultsPayload;
      setData(json);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  async function handleRunMatch() {
    setRunning(true);
    setErr(null);
    setMsg(null);
    try {
      const res = await fetch("/api/admin/results/match", { method: "POST" });
      const json = (await res.json()) as {
        error?: string;
        winnersCount?: number;
        totalSubmissionsChecked?: number;
      };
      if (!res.ok) {
        setErr(json.error || "Could not run match.");
        return;
      }
      setMsg(
        `Match complete: checked ${json.totalSubmissionsChecked ?? 0} submissions, found ${json.winnersCount ?? 0} eligible winners.`
      );
      await load();
    } finally {
      setRunning(false);
    }
  }

  async function handleVerifyWinner(status: "verified" | "disqualified") {
    if (!selectedWinnerId) return;
    setErr(null);
    const res = await fetch(`/api/admin/results/winners/${selectedWinnerId}/verify`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status, note: verifyNote }),
    });
    const json = (await res.json()) as { error?: string };
    if (!res.ok) {
      setErr(json.error || "Could not update verification status.");
      return;
    }
    setMsg(`Winner marked as ${status}.`);
    setVerifyNote("");
    await load();
  }

  async function handleDeclareResults() {
    if (!data?.latestRun) return;
    setErr(null);
    const res = await fetch("/api/admin/results/declare", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ runId: data.latestRun.id, confirmationText: confirmText }),
    });
    const json = (await res.json()) as { error?: string };
    if (!res.ok) {
      setErr(json.error || "Could not declare results.");
      return;
    }
    setShowDeclareModal(false);
    setConfirmText("");
    setMsg("Results declared permanently. Photos are now locked.");
    await load();
  }

  const selectedWinner =
    data?.winners.find((w) => w.id === selectedWinnerId) || null;

  if (loading || !data) {
    return <p className="text-sm text-outline">Loading results console...</p>;
  }

  return (
    <div className="flex flex-col gap-gutter-lg">
      <header className="flex items-center justify-between">
        <div>
          <h1 className="font-headline text-headline-lg text-primary">Results</h1>
          <p className="text-body-md text-on-surface-variant">
            1) Check solutions, 2) Run match, 3) Verify winners, 4) Declare irreversibly.
          </p>
        </div>
        {data.resultsDeclared && (
          <span className="px-4 py-2 rounded-full bg-success text-on-success font-bold text-sm">
            RESULTS DECLARED (LOCKED)
          </span>
        )}
      </header>

      {msg && (
        <div className="rounded-md bg-success-container border border-success px-4 py-3 text-sm text-on-success-container">
          {msg}
        </div>
      )}
      {err && (
        <div className="rounded-md bg-error-container border border-error px-4 py-3 text-sm text-on-error-container">
          {err}
        </div>
      )}

      {/* Steps summary bar */}
      <div className="grid grid-cols-3 gap-gutter-md">
        <div className="bg-surface-container-lowest border border-outline-variant rounded-md p-gutter-lg">
          <p className="text-xs uppercase font-bold text-outline">Step 1 · Official solutions</p>
          <p className="font-headline text-headline-md text-primary mt-1">
            {data.solutionsCount} / 100
          </p>
        </div>
        <div className="bg-surface-container-lowest border border-outline-variant rounded-md p-gutter-lg flex flex-col gap-2">
          <p className="text-xs uppercase font-bold text-outline">Step 2 · Match engine</p>
          <button
            type="button"
            disabled={running || data.resultsDeclared || data.solutionsCount === 0}
            onClick={() => void handleRunMatch()}
            className="min-h-tap-target px-4 rounded-md bg-primary text-on-primary text-sm font-bold cursor-pointer disabled:opacity-50"
          >
            {running ? "Running match..." : "Run match"}
          </button>
        </div>
        <div className="bg-surface-container-lowest border border-outline-variant rounded-md p-gutter-lg flex flex-col gap-2">
          <p className="text-xs uppercase font-bold text-outline">Step 3 · Declare</p>
          <button
            type="button"
            disabled={data.resultsDeclared || !data.latestRun}
            onClick={() => setShowDeclareModal(true)}
            className="min-h-tap-target px-4 rounded-md bg-accent text-on-accent text-sm font-bold cursor-pointer disabled:opacity-50"
          >
            {data.resultsDeclared ? "Already declared" : "Declare results"}
          </button>
        </div>
      </div>

      {/* Winners table (stays visible after declaring) */}
      <section className="bg-surface-container-lowest border border-outline-variant rounded-md overflow-hidden">
        <div className="p-gutter-md border-b border-outline-variant flex items-center justify-between">
          <h2 className="font-headline text-headline-sm text-primary">
            Winners ({data.winners.length})
          </h2>
          {data.latestRun && (
            <span className="text-xs text-outline">
              Last match: {new Date(data.latestRun.created_at).toLocaleString()} ·{" "}
              {data.latestRun.total_submissions_checked} submissions checked
            </span>
          )}
        </div>

        {data.winners.length === 0 ? (
          <p className="p-gutter-lg text-sm text-outline">
            No winners found yet. Run the match after entering official solutions.
          </p>
        ) : (
          <table className="w-full text-left text-sm">
            <thead className="bg-surface-container-low border-b border-outline-variant">
              <tr>
                <th className="p-3 font-bold">Winner</th>
                <th className="p-3 font-bold">Role</th>
                <th className="p-3 font-bold">Matched</th>
                <th className="p-3 font-bold">Timing check</th>
                <th className="p-3 font-bold">Prize total</th>
                <th className="p-3 font-bold">Status</th>
                <th className="p-3 font-bold">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-outline-variant">
              {data.winners.map((w) => (
                <tr key={w.id}>
                  <td className="p-3">
                    <div className="font-bold">{w.player_name || w.player_email}</div>
                    <div className="text-xs text-outline">{w.player_email}</div>
                  </td>
                  <td className="p-3 capitalize">{w.role_at_match.replace("_", " ")}</td>
                  <td className="p-3 font-mono">{w.matched_count} puzzles</td>
                  <td className="p-3 text-xs">
                    {w.timingFlags && w.timingFlags.length > 0 ? (
                      <span
                        title={w.timingFlags.flatMap((t) => t.reasons).join(" | ")}
                        className="inline-flex items-center px-2 py-0.5 rounded-full bg-gold-container text-on-gold-container font-bold"
                      >
                        {w.timingFlags.length} flagged
                      </span>
                    ) : (
                      <span className="text-outline">OK</span>
                    )}
                  </td>
                  <td className="p-3 font-mono font-bold text-gold">
                    ${w.total_prize_usd.toLocaleString()}
                  </td>
                  <td className="p-3 capitalize font-bold">{w.verification_status}</td>
                  <td className="p-3 flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setSelectedWinnerId(w.id)}
                      className="px-3 py-1.5 rounded-md border border-primary text-primary text-xs font-bold cursor-pointer"
                    >
                      Verify
                    </button>
                    {data.resultsDeclared && (
                      <a
                        href={`mailto:${w.player_email}?subject=${encodeURIComponent(
                          "Billionaire by Sudoku — Winner Verification"
                        )}`}
                        className="px-3 py-1.5 rounded-md bg-accent text-on-accent text-xs font-bold"
                      >
                        Contact winner
                      </a>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>

      {/* Verify Winner Side-by-Side Modal */}
      {selectedWinner && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-gutter-lg"
        >
          <div className="bg-surface-container-lowest border border-outline-variant rounded-md max-w-5xl w-full max-h-[88vh] overflow-y-auto p-gutter-lg flex flex-col gap-gutter-md">
            <div className="flex items-center justify-between border-b border-outline-variant pb-3">
              <div>
                <h3 className="font-headline text-headline-sm text-primary">
                  Verify winner: {selectedWinner.player_name || selectedWinner.player_email}
                </h3>
                <p className="text-sm text-outline">
                  Matched puzzles: {selectedWinner.matched_puzzles.join(", ")} · Total:{" "}
                  ${selectedWinner.total_prize_usd.toLocaleString()}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedWinnerId(null)}
                className="px-3 py-1.5 rounded-md border border-outline-variant text-sm font-bold cursor-pointer"
              >
                Close
              </button>
            </div>

            {selectedWinner.proof ? (
              <div className="grid grid-cols-2 gap-gutter-md">
                <div>
                  <p className="text-sm font-bold mb-1">
                    Order screenshot ({selectedWinner.proof.orderId})
                  </p>
                  <div className="h-56 border border-outline-variant rounded-md overflow-hidden bg-surface-container-low flex items-center justify-center">
                    {selectedWinner.proof.screenshotMime === "application/pdf" ? (
                      <a
                        href={selectedWinner.proof.screenshotUrl || "#"}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-primary underline font-bold text-sm"
                      >
                        Download PDF
                      </a>
                    ) : selectedWinner.proof.screenshotUrl ? (
                      <img
                        src={selectedWinner.proof.screenshotUrl}
                        alt="Order screenshot"
                        className="w-full h-full object-contain"
                      />
                    ) : (
                      <span className="text-outline text-sm">Unavailable</span>
                    )}
                  </div>
                </div>
                <div>
                  <p className="text-sm font-bold mb-1">Book photo</p>
                  <div className="h-56 border border-outline-variant rounded-md overflow-hidden bg-surface-container-low flex items-center justify-center">
                    {selectedWinner.proof.bookPhotoUrl ? (
                      <img
                        src={selectedWinner.proof.bookPhotoUrl}
                        alt="Book photo"
                        className="w-full h-full object-contain"
                      />
                    ) : (
                      <span className="text-outline text-sm">Unavailable</span>
                    )}
                  </div>
                </div>
              </div>
            ) : (
              <p className="text-sm text-outline">No proof of purchase on record (free player).</p>
            )}

            {selectedWinner.timingFlags && selectedWinner.timingFlags.length > 0 && (
              <div className="rounded-md bg-gold-container/50 border border-accent p-3 text-xs">
                <p className="font-bold text-on-gold-container mb-1">
                  Timing check (flag only — does not block or disqualify)
                </p>
                <ul className="list-disc pl-4 space-y-0.5 text-on-gold-container">
                  {selectedWinner.timingFlags.map((tf) => (
                    <li key={tf.puzzleNumber}>
                      <strong>Puzzle #{tf.puzzleNumber}:</strong> {tf.reasons.join("; ")}
                    </li>
                  ))}
                </ul>
              </div>
            )}

            <div>
              <p className="text-sm font-bold mb-2">Matched puzzle page photos</p>
              {selectedWinner.puzzlePhotos.length === 0 ? (
                <p className="text-sm text-outline">No puzzle photos uploaded.</p>
              ) : (
                <div className="grid grid-cols-4 gap-gutter-sm">
                  {selectedWinner.puzzlePhotos.map((ph) => (
                    <div
                      key={ph.puzzleNumber}
                      className="border border-outline-variant rounded-md overflow-hidden"
                    >
                      {ph.signedUrl && (
                        <img
                          src={ph.signedUrl}
                          alt={`Puzzle ${ph.puzzleNumber}`}
                          className="w-full h-32 object-cover"
                        />
                      )}
                      <div className="p-1.5 text-xs font-mono font-bold">
                        Puzzle #{ph.puzzleNumber}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {!data.resultsDeclared && (
              <div className="border-t border-outline-variant pt-gutter-md flex flex-col gap-gutter-sm">
                <textarea
                  rows={2}
                  value={verifyNote}
                  onChange={(e) => setVerifyNote(e.target.value)}
                  placeholder="Optional verification note..."
                  className="p-2.5 rounded-md border border-outline-variant text-sm"
                />
                <div className="flex items-center gap-gutter-sm">
                  <button
                    type="button"
                    onClick={() => void handleVerifyWinner("verified")}
                    className="min-h-tap-target px-5 rounded-md bg-success text-on-success font-bold text-sm cursor-pointer"
                  >
                    Mark Verified
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleVerifyWinner("disqualified")}
                    className="min-h-tap-target px-5 rounded-md border-2 border-error text-error font-bold text-sm cursor-pointer"
                  >
                    Disqualify
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Confirm Declare Modal */}
      {showDeclareModal && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-gutter-lg"
        >
          <div className="bg-surface-container-lowest border-2 border-error rounded-md max-w-md w-full p-gutter-lg flex flex-col gap-gutter-md">
            <h3 className="font-headline text-headline-sm text-error">
              Confirm irreversible declaration
            </h3>
            <p className="text-sm text-on-surface-variant">
              This publishes results, locks all puzzle photos permanently, and cannot be undone. Emails will be sent in a later phase.
            </p>
            <label className="flex flex-col gap-1">
              <span className="text-xs font-bold">
                Type <strong>DECLARE RESULTS</strong> to confirm
              </span>
              <input
                type="text"
                value={confirmText}
                onChange={(e) => setConfirmText(e.target.value)}
                placeholder="DECLARE RESULTS"
                className="min-h-tap-target px-3 rounded-md border border-outline-variant font-mono text-sm"
              />
            </label>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowDeclareModal(false)}
                className="px-4 py-2 rounded-md border border-outline-variant text-sm font-bold cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={confirmText !== "DECLARE RESULTS"}
                onClick={() => void handleDeclareResults()}
                className="px-4 py-2 rounded-md bg-error text-on-error text-sm font-bold cursor-pointer disabled:opacity-50"
              >
                Declare permanently
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
