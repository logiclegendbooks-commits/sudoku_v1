"use client";

import { useState } from "react";
import Link from "next/link";
import type { PuzzleSummary } from "@/lib/puzzles/queries";

interface DashboardPuzzleBrowserProps {
  puzzles: PuzzleSummary[];
  initialStartIndex?: number;
}

export function DashboardPuzzleBrowser({
  puzzles,
  initialStartIndex = 0,
}: DashboardPuzzleBrowserProps) {
  const [pageStart, setPageStart] = useState(
    Math.min(Math.max(0, Math.floor(initialStartIndex / 10) * 10), 90)
  );

  const visible = puzzles.slice(pageStart, pageStart + 10);
  const rangeStart = pageStart + 1;
  const rangeEnd = pageStart + 10;

  return (
    <div className="flex flex-col gap-gutter-md">
      <div className="flex flex-wrap items-center justify-between gap-gutter-md pt-gutter-md border-t border-outline-variant">
        <h3 className="font-title text-title-md text-on-surface">
          Puzzles {rangeStart} to {rangeEnd}
        </h3>
        <div className="flex items-center gap-gutter-sm">
          <button
            type="button"
            onClick={() => setPageStart((s) => Math.max(0, s - 10))}
            disabled={pageStart === 0}
            aria-label="Previous 10 puzzles"
            className="w-11 h-11 rounded-full border border-outline-variant bg-surface-container-low text-on-surface hover:border-primary flex items-center justify-center transition-colors disabled:opacity-40 cursor-pointer"
          >
            <span className="material-symbols-outlined text-title-md" aria-hidden="true">
              chevron_left
            </span>
          </button>
          <button
            type="button"
            onClick={() => setPageStart((s) => Math.min(90, s + 10))}
            disabled={pageStart >= 90}
            aria-label="Next 10 puzzles"
            className="w-11 h-11 rounded-full border border-outline-variant bg-surface-container-low text-on-surface hover:border-primary flex items-center justify-center transition-colors disabled:opacity-40 cursor-pointer"
          >
            <span className="material-symbols-outlined text-title-md" aria-hidden="true">
              chevron_right
            </span>
          </button>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-gutter-lg font-body text-body-md text-on-surface-variant">
        <div className="inline-flex items-center gap-gutter-xs">
          <span className="w-4 h-4 rounded-sm bg-surface-container-low border border-outline-variant inline-block shrink-0" aria-hidden="true" />
          <span>Not started</span>
        </div>
        <div className="inline-flex items-center gap-gutter-xs">
          <span className="w-4 h-4 rounded-sm bg-surface-container-lowest border-2 border-primary inline-block shrink-0" aria-hidden="true" />
          <span>In progress</span>
        </div>
        <div className="inline-flex items-center gap-gutter-xs">
          <span className="w-4 h-4 rounded-sm bg-success-container border border-success inline-flex items-center justify-center shrink-0" aria-hidden="true">
            <span className="material-symbols-outlined text-[12px] text-success" aria-hidden="true">
              check
            </span>
          </span>
          <span>Submitted</span>
        </div>
      </div>

      <div className="grid grid-cols-5 sm:grid-cols-10 gap-gutter-sm pt-gutter-xs">
        {visible.map((p) => {
          const tileClass =
            p.status === "submitted"
              ? "bg-success-container border-success text-on-success-container"
              : p.status === "in_progress"
              ? "bg-surface-container-lowest border-2 border-primary text-primary"
              : "bg-surface-container-low border-outline-variant text-on-surface-variant";

          const content = (
            <>
              <span className="font-mono text-mono-md font-bold tabular-nums">
                {p.puzzleNumber}
              </span>
              {p.status === "submitted" && (
                <span className="material-symbols-outlined text-[14px] text-success" aria-hidden="true">
                  check
                </span>
              )}
              {!p.available && (
                <span className="text-[10px] leading-none text-outline">Soon</span>
              )}
            </>
          );

          if (!p.available) {
            return (
              <div
                key={p.puzzleNumber}
                title="Puzzle coming soon"
                className="h-16 rounded-sm border border-outline-variant bg-surface-container/60 text-outline flex flex-col items-center justify-center gap-0.5"
              >
                {content}
              </div>
            );
          }

          return (
            <Link
              key={p.puzzleNumber}
              href={`/puzzles/${p.puzzleNumber}`}
              className={`h-16 rounded-sm border flex flex-col items-center justify-center gap-0.5 hover:border-primary transition-colors ${tileClass}`}
            >
              {content}
            </Link>
          );
        })}
      </div>
    </div>
  );
}
