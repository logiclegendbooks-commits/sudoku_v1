"use client";

import { useEffect, useState, useCallback } from "react";
import { formatDurationMs } from "@/lib/puzzles/timer";

interface AdminSubmissionRow {
  id: string;
  userId: string;
  playerEmail: string;
  playerName: string;
  role: string;
  countryCode: string;
  puzzleNumber: number;
  status: string;
  solvingTimeSeconds: number;
  solvingTimeMs: number;
  wallClockMs: number | null;
  heartbeatCount: number;
  ignoredGapMs: number;
  timingCheck: {
    flagged: boolean;
    reasons: string[];
  };
  submittedAt: string | null;
  updatedAt: string | null;
}

export function SubmissionsClient() {
  const [rows, setRows] = useState<AdminSubmissionRow[]>([]);
  const [q, setQ] = useState("");
  const [status, setStatus] = useState("all");
  const [loading, setLoading] = useState(true);
  const [selectedUserId, setSelectedUserId] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (q.trim()) params.set("q", q.trim());
      if (status !== "all") params.set("status", status);
      const res = await fetch(`/api/admin/submissions?${params.toString()}`);
      const data = (await res.json()) as { submissions?: AdminSubmissionRow[] };
      setRows(data.submissions || []);
    } finally {
      setLoading(false);
    }
  }, [q, status]);

  useEffect(() => {
    void load();
  }, [load]);

  const playerRows = selectedUserId
    ? rows.filter((r) => r.userId === selectedUserId)
    : [];

  return (
    <div className="flex flex-col gap-gutter-lg">
      <header className="flex items-center justify-between gap-gutter-md">
        <div>
          <h1 className="font-headline text-headline-lg text-primary">Submissions</h1>
          <p className="text-body-md text-on-surface-variant">
            Admin-only view of player puzzle progress and solving times.
          </p>
        </div>

        <a
          href="/api/admin/submissions/export"
          className="inline-flex items-center gap-2 min-h-tap-target px-5 rounded-md bg-primary text-on-primary font-label text-label-md font-bold"
        >
          <span className="material-symbols-outlined text-title-md" aria-hidden="true">
            download
          </span>
          <span>Export CSV</span>
        </a>
      </header>

      <div className="flex items-center gap-gutter-md">
        <input
          type="text"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Search email, name, or puzzle #"
          className="flex-1 max-w-sm min-h-tap-target px-3 rounded-md border border-outline-variant bg-surface-container-lowest text-sm"
        />
        <select
          value={status}
          onChange={(e) => setStatus(e.target.value)}
          className="min-h-tap-target px-3 rounded-md border border-outline-variant bg-surface-container-lowest text-sm"
        >
          <option value="all">All statuses</option>
          <option value="submitted">Submitted</option>
          <option value="in_progress">In progress</option>
        </select>
      </div>

      <div className="bg-surface-container-lowest border border-outline-variant rounded-md overflow-hidden">
        {loading ? (
          <p className="p-gutter-lg text-sm text-outline">Loading submissions...</p>
        ) : rows.length === 0 ? (
          <p className="p-gutter-lg text-sm text-outline">No submissions match your filters.</p>
        ) : (
          <table className="w-full text-left text-sm">
            <thead className="bg-surface-container-low border-b border-outline-variant">
              <tr>
                <th className="p-3 font-bold">Player</th>
                <th className="p-3 font-bold">Role</th>
                <th className="p-3 font-bold">Puzzle</th>
                <th className="p-3 font-bold">Status</th>
                <th className="p-3 font-bold">Solving time</th>
                <th className="p-3 font-bold">Timing check</th>
                <th className="p-3 font-bold">Submitted</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-outline-variant">
              {rows.map((r) => (
                <tr key={r.id} className="hover:bg-surface-container-low/60">
                  <td className="p-3">
                    <button
                      type="button"
                      onClick={() => setSelectedUserId(r.userId)}
                      className="text-primary font-bold underline underline-offset-2 cursor-pointer text-left"
                    >
                      {r.playerName || r.playerEmail}
                    </button>
                    <div className="text-xs text-outline">{r.playerEmail}</div>
                  </td>
                  <td className="p-3 capitalize">{r.role.replace("_", " ")}</td>
                  <td className="p-3 font-mono font-bold">#{r.puzzleNumber}</td>
                  <td className="p-3 capitalize">{r.status.replace("_", " ")}</td>
                  <td className="p-3 font-mono text-xs">
                    <div className="font-bold">{formatDurationMs(r.solvingTimeMs)} active</div>
                    <div className="text-outline">
                      Wall: {r.wallClockMs !== null ? formatDurationMs(r.wallClockMs) : "—"} · HB: {r.heartbeatCount} · Gaps: {formatDurationMs(r.ignoredGapMs)}
                    </div>
                  </td>
                  <td className="p-3 text-xs">
                    {r.timingCheck?.flagged ? (
                      <span
                        title={r.timingCheck.reasons.join(" | ")}
                        className="inline-flex items-center px-2 py-0.5 rounded-full bg-gold-container text-on-gold-container font-bold"
                      >
                        Timing check
                      </span>
                    ) : (
                      <span className="text-outline">OK</span>
                    )}
                  </td>
                  <td className="p-3 text-xs text-outline">
                    {r.submittedAt ? new Date(r.submittedAt).toLocaleString() : "—"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {selectedUserId && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-gutter-lg"
        >
          <div className="bg-surface-container-lowest border border-outline-variant rounded-md max-w-2xl w-full max-h-[80vh] overflow-y-auto p-gutter-lg flex flex-col gap-gutter-md">
            <div className="flex items-center justify-between">
              <h2 className="font-headline text-headline-sm text-primary">
                Player view: {playerRows[0]?.playerName || playerRows[0]?.playerEmail}
              </h2>
              <button
                type="button"
                onClick={() => setSelectedUserId(null)}
                className="px-3 py-1 rounded-md border border-outline-variant text-sm font-bold cursor-pointer"
              >
                Close
              </button>
            </div>
            <p className="text-sm text-outline">
              {playerRows[0]?.playerEmail} · {playerRows.length} entries shown
            </p>
            <div className="grid grid-cols-5 gap-2">
              {playerRows.map((p) => (
                <div
                  key={p.id}
                  className="p-2 rounded-sm border border-outline-variant bg-surface-container-low text-xs font-mono"
                >
                  <div className="font-bold">#{p.puzzleNumber}</div>
                  <div>{p.status}</div>
                  <div>{formatDurationMs(p.solvingTimeMs)}</div>
                  {p.timingCheck?.flagged && (
                    <div className="text-gold font-bold">Timing check</div>
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
