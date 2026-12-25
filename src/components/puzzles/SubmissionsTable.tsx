"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import type { PuzzleSummary } from "@/lib/puzzles/queries";
import { formatDuration } from "@/lib/sudoku";

type FilterStatus = "all" | "not_started" | "in_progress" | "submitted";

interface SubmissionsTableProps {
  puzzles: PuzzleSummary[];
}

export function SubmissionsTable({ puzzles }: SubmissionsTableProps) {
  const [filter, setFilter] = useState<FilterStatus>("all");
  const [searchNum, setSearchNum] = useState("");

  const filtered = useMemo(() => {
    const trimmed = searchNum.trim();
    return puzzles.filter((p) => {
      if (filter !== "all" && p.status !== filter) return false;
      if (trimmed) {
        return String(p.puzzleNumber).includes(trimmed);
      }
      return true;
    });
  }, [filter, puzzles, searchNum]);

  const chipClass = (active: boolean) =>
    active
      ? "min-h-tap-target px-gutter-md rounded-full bg-primary text-on-primary font-label text-label-md font-bold transition-colors cursor-pointer"
      : "min-h-tap-target px-gutter-md rounded-full bg-surface-container-lowest border border-outline-variant text-on-surface-variant font-label text-label-md hover:border-primary hover:text-primary transition-colors cursor-pointer";

  return (
    <div className="flex flex-col gap-gutter-lg">
      {/* Search & Filter Bar */}
      <section className="flex flex-wrap items-center justify-between gap-gutter-md">
        <div className="relative w-full sm:w-64">
          <label htmlFor="puzzle-search" className="sr-only">
            Go to puzzle number
          </label>
          <span
            className="material-symbols-outlined text-title-md text-on-surface-variant absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
            aria-hidden="true"
          >
            search
          </span>
          <input
            id="puzzle-search"
            type="number"
            min={1}
            max={100}
            value={searchNum}
            onChange={(e) => setSearchNum(e.target.value)}
            placeholder="Go to puzzle number"
            className="w-full min-h-tap-target pl-10 pr-gutter-md rounded-sm border border-outline-variant bg-surface-container-lowest font-body text-body-md text-on-surface placeholder:text-outline focus:border-primary focus:ring-2 focus:ring-primary/20 focus:outline-none"
          />
        </div>

        <div className="flex flex-wrap items-center gap-gutter-xs" role="group" aria-label="Filter by status">
          <button type="button" onClick={() => setFilter("all")} className={chipClass(filter === "all")}>
            All
          </button>
          <button
            type="button"
            onClick={() => setFilter("not_started")}
            className={chipClass(filter === "not_started")}
          >
            Not started
          </button>
          <button
            type="button"
            onClick={() => setFilter("in_progress")}
            className={chipClass(filter === "in_progress")}
          >
            In progress
          </button>
          <button
            type="button"
            onClick={() => setFilter("submitted")}
            className={chipClass(filter === "submitted")}
          >
            Submitted
          </button>
        </div>
      </section>

      {/* All 100 Puzzles Table */}
      <section className="bg-surface-container-lowest border border-outline-variant rounded-md overflow-x-auto">
        <table className="w-full border-collapse text-left min-w-[480px]">
          <thead>
            <tr>
              <th className="sticky top-0 z-10 bg-surface-container-low px-gutter-md sm:px-gutter-lg py-3.5 font-label text-label-md font-bold text-primary border-b border-outline-variant">
                Puzzle number
              </th>
              <th className="sticky top-0 z-10 bg-surface-container-low px-gutter-md sm:px-gutter-lg py-3.5 font-label text-label-md font-bold text-primary border-b border-outline-variant">
                Status
              </th>
              <th className="sticky top-0 z-10 bg-surface-container-low px-gutter-md sm:px-gutter-lg py-3.5 font-label text-label-md font-bold text-primary border-b border-outline-variant">
                Solving time
              </th>
              <th className="sticky top-0 z-10 bg-surface-container-low px-gutter-md sm:px-gutter-lg py-3.5 text-right font-label text-label-md font-bold text-primary border-b border-outline-variant">
                Action
              </th>
            </tr>
          </thead>
          <tbody>
            {filtered.map((p) => {
              const badge =
                p.status === "submitted" ? (
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-success-container text-success font-label text-label-md font-bold">
                    <span className="material-symbols-outlined text-[14px]" aria-hidden="true">
                      check_circle
                    </span>
                    Submitted
                  </span>
                ) : p.status === "in_progress" ? (
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-gold-container text-on-gold-container font-label text-label-md font-bold">
                    <span className="material-symbols-outlined text-[14px]" aria-hidden="true">
                      schedule
                    </span>
                    In progress
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-surface-container-low text-on-surface-variant font-label text-label-md">
                    Not started
                  </span>
                );

              return (
                <tr
                  key={p.puzzleNumber}
                  className="border-b border-outline-variant/70 hover:bg-surface-container-low/60 transition-colors"
                >
                  <td className="px-gutter-md sm:px-gutter-lg py-3 font-mono text-mono-md font-bold text-primary tabular-nums">
                    Puzzle {String(p.puzzleNumber).padStart(3, "0")}
                  </td>
                  <td className="px-gutter-md sm:px-gutter-lg py-3">{badge}</td>
                  <td className="px-gutter-md sm:px-gutter-lg py-3 font-mono text-mono-md text-on-surface-variant tabular-nums">
                    {p.solvingTimeSeconds > 0 ? formatDuration(p.solvingTimeSeconds) : "—"}
                  </td>
                  <td className="px-gutter-md sm:px-gutter-lg py-3 text-right">
                    {p.available ? (
                      <Link
                        href={`/puzzles/${p.puzzleNumber}`}
                        className="inline-flex items-center justify-center min-h-tap-target px-gutter-md rounded-sm border border-outline-variant bg-surface-container-lowest text-primary font-label text-label-md font-bold hover:bg-surface-container-low transition-colors"
                      >
                        {p.status === "submitted"
                          ? "View"
                          : p.status === "in_progress"
                          ? "Continue"
                          : "Solve"}
                      </Link>
                    ) : (
                      <span className="inline-flex items-center justify-center min-h-tap-target px-gutter-md text-outline font-body text-body-md">
                        Coming soon
                      </span>
                    )}
                  </td>
                </tr>
              );
            })}
            {filtered.length === 0 && (
              <tr>
                <td colSpan={4} className="px-gutter-lg py-8 text-center font-body text-body-md text-on-surface-variant">
                  No puzzles match this filter.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </section>
    </div>
  );
}
