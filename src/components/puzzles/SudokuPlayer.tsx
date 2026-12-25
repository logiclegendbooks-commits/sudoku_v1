"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  countDigits,
  findGridConflicts,
  formatDuration,
} from "@/lib/sudoku";
import type { PuzzlePhotoView } from "@/lib/proof/queries";
import { PuzzlePhotoUploader } from "./PuzzlePhotoUploader";

interface SudokuPlayerProps {
  puzzleNumber: number;
  title: string;
  startingGrid: string;
  initialGrid: string;
  initialStatus: "not_started" | "in_progress" | "submitted";
  initialSolvingSeconds: number;
  submittedCount: number;
  isBookOwner: boolean;
  amazonUrl: string;
  initialPhoto?: PuzzlePhotoView | null;
  resultsDeclared?: boolean;
}

type SaveState = "idle" | "saving" | "saved" | "error";

export function SudokuPlayer({
  puzzleNumber,
  startingGrid,
  initialGrid,
  initialStatus,
  initialSolvingSeconds,
  submittedCount,
  isBookOwner,
  amazonUrl,
  initialPhoto = null,
  resultsDeclared = false,
}: SudokuPlayerProps) {
  const [grid, setGrid] = useState<string>(initialGrid);
  const [selectedIdx, setSelectedIdx] = useState<number | null>(null);
  const [status, setStatus] = useState<"not_started" | "in_progress" | "submitted">(
    initialStatus
  );
  const [elapsedSeconds, setElapsedSeconds] = useState<number>(initialSolvingSeconds);
  const [saveState, setSaveState] = useState<SaveState>(
    initialStatus === "in_progress" ? "saved" : "idle"
  );
  const [saveError, setSaveError] = useState<string | null>(null);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const autosaveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const isDirtyRef = useRef(false);

  const conflicts = useMemo(() => findGridConflicts(grid), [grid]);
  const digitCounts = useMemo(() => countDigits(grid), [grid]);
  const isComplete = !grid.includes("0");
  const selectedDigit = selectedIdx !== null ? grid[selectedIdx] : "0";

  // Live solving timer (stops once submitted)
  useEffect(() => {
    if (status === "submitted") return;
    const interval = setInterval(() => {
      setElapsedSeconds((s) => s + 1);
    }, 1000);
    return () => clearInterval(interval);
  }, [status]);

  const persistProgress = useCallback(
    async (gridToSave: string) => {
      if (status === "submitted") return;
      setSaveState("saving");
      setSaveError(null);
      try {
        const res = await fetch(`/api/puzzles/${puzzleNumber}/save`, {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ currentGrid: gridToSave }),
        });
        const data = (await res.json()) as {
          ok?: boolean;
          error?: string;
          solvingTimeSeconds?: number;
        };
        if (!res.ok) {
          setSaveState("error");
          setSaveError(data.error || "Could not save progress.");
          return;
        }
        isDirtyRef.current = false;
        setSaveState("saved");
        if (typeof data.solvingTimeSeconds === "number") {
          setElapsedSeconds((prev) => Math.max(prev, data.solvingTimeSeconds!));
        }
      } catch {
        setSaveState("error");
        setSaveError("Connection error while saving.");
      }
    },
    [puzzleNumber, status]
  );

  const applyCellDigit = useCallback(
    (idx: number, digit: string) => {
      if (status === "submitted") return;
      if (startingGrid[idx] !== "0") return; // Given clue is locked

      setSubmitError(null);
      setGrid((prev) => {
        if (prev[idx] === digit) return prev;
        const next = prev.slice(0, idx) + digit + prev.slice(idx + 1);
        isDirtyRef.current = true;
        if (autosaveTimerRef.current) clearTimeout(autosaveTimerRef.current);
        autosaveTimerRef.current = setTimeout(() => {
          void persistProgress(next);
        }, 1200);
        return next;
      });
    },
    [persistProgress, startingGrid, status]
  );

  // Clean up pending autosave timer on unmount
  useEffect(() => {
    return () => {
      if (autosaveTimerRef.current) clearTimeout(autosaveTimerRef.current);
    };
  }, []);

  // Keyboard support for desktop players
  useEffect(() => {
    if (status === "submitted") return;
    function onKeyDown(e: KeyboardEvent) {
      if (selectedIdx === null) return;
      const target = e.target as HTMLElement | null;
      if (target && ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName)) return;

      if (e.key >= "1" && e.key <= "9") {
        e.preventDefault();
        applyCellDigit(selectedIdx, e.key);
      } else if (e.key === "Backspace" || e.key === "Delete" || e.key === "0") {
        e.preventDefault();
        applyCellDigit(selectedIdx, "0");
      } else if (e.key === "ArrowUp" && selectedIdx >= 9) {
        e.preventDefault();
        setSelectedIdx(selectedIdx - 9);
      } else if (e.key === "ArrowDown" && selectedIdx < 72) {
        e.preventDefault();
        setSelectedIdx(selectedIdx + 9);
      } else if (e.key === "ArrowLeft" && selectedIdx % 9 > 0) {
        e.preventDefault();
        setSelectedIdx(selectedIdx - 1);
      } else if (e.key === "ArrowRight" && selectedIdx % 9 < 8) {
        e.preventDefault();
        setSelectedIdx(selectedIdx + 1);
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [applyCellDigit, selectedIdx, status]);

  function handleClear() {
    if (status === "submitted") return;
    setSubmitError(null);
    setGrid(startingGrid);
    if (autosaveTimerRef.current) clearTimeout(autosaveTimerRef.current);
    void persistProgress(startingGrid);
  }

  async function handleSubmit() {
    if (status === "submitted" || submitting) return;
    setSubmitError(null);

    if (!isComplete) {
      setSubmitError("Please fill in all 81 cells before submitting.");
      return;
    }
    if (conflicts.firstMessage) {
      setSubmitError(`Fix the rule check first: ${conflicts.firstMessage}`);
      return;
    }

    setSubmitting(true);
    try {
      if (autosaveTimerRef.current) clearTimeout(autosaveTimerRef.current);
      const res = await fetch(`/api/puzzles/${puzzleNumber}/submit`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ currentGrid: grid }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        error?: string;
        solvingTimeSeconds?: number;
      };
      if (!res.ok) {
        setSubmitError(data.error || "Could not submit puzzle.");
        setSubmitting(false);
        return;
      }
      if (typeof data.solvingTimeSeconds === "number") {
        setElapsedSeconds(data.solvingTimeSeconds);
      }
      setStatus("submitted");
      setSaveState("saved");
    } catch {
      setSubmitError("Network error while submitting. Please try again.");
    } finally {
      setSubmitting(false);
    }
  }

  const displaySubmittedCount =
    initialStatus !== "submitted" && status === "submitted"
      ? submittedCount + 1
      : submittedCount;
  const progressPct = Math.min(100, Math.round((displaySubmittedCount / 100) * 100));

  const prevPuzzle = puzzleNumber > 1 ? puzzleNumber - 1 : null;
  const nextPuzzle = puzzleNumber < 100 ? puzzleNumber + 1 : null;

  return (
    <div className="flex flex-col gap-gutter-lg">
      {/* Top Back Link & Prev/Next Puzzle Navigation */}
      <div className="flex flex-wrap items-center justify-between gap-gutter-md">
        <Link
          href="/dashboard"
          className="inline-flex items-center gap-gutter-xs min-h-tap-target font-label text-label-lg text-primary hover:underline underline-offset-4"
        >
          <span className="material-symbols-outlined text-title-md" aria-hidden="true">
            arrow_back
          </span>
          <span>Back to dashboard</span>
        </Link>

        <div className="flex items-center gap-gutter-sm">
          {prevPuzzle ? (
            <Link
              href={`/puzzles/${prevPuzzle}`}
              className="inline-flex items-center gap-gutter-xs min-h-tap-target px-gutter-md py-2 rounded-md bg-surface-container-lowest border border-outline-variant font-label text-label-md text-on-surface hover:bg-surface-container-low"
            >
              <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                chevron_left
              </span>
              <span>Previous</span>
            </Link>
          ) : (
            <span className="inline-flex items-center gap-gutter-xs min-h-tap-target px-gutter-md py-2 rounded-md bg-surface-container border border-outline-variant font-label text-label-md text-outline">
              <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                chevron_left
              </span>
              <span>Previous</span>
            </span>
          )}

          {nextPuzzle ? (
            <Link
              href={`/puzzles/${nextPuzzle}`}
              className="inline-flex items-center gap-gutter-xs min-h-tap-target px-gutter-md py-2 rounded-md bg-surface-container-lowest border border-outline-variant font-label text-label-md text-on-surface hover:bg-surface-container-low"
            >
              <span>Next</span>
              <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                chevron_right
              </span>
            </Link>
          ) : (
            <span className="inline-flex items-center gap-gutter-xs min-h-tap-target px-gutter-md py-2 rounded-md bg-surface-container border border-outline-variant font-label text-label-md text-outline">
              <span>Next</span>
              <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                chevron_right
              </span>
            </span>
          )}
        </div>
      </div>

      {/* Submitted State */}
      {status === "submitted" && (
        <div className="flex flex-col gap-gutter-lg">
          <div
            role="status"
            className="bg-success-container/45 border border-success rounded-md px-gutter-lg py-gutter-md flex items-center gap-gutter-md"
          >
            <span
              className="material-symbols-outlined text-success text-headline-sm shrink-0"
              aria-hidden="true"
            >
              check_circle
            </span>
            <div className="flex flex-col">
              <h1 className="font-headline text-headline-sm text-on-success-container">
                Puzzle submitted
              </h1>
              <p className="font-body text-body-md text-on-success-container">
                Puzzle {puzzleNumber} of 100 has been recorded
                {isBookOwner
                  ? " for the $1 BILLION grand prize and $1,000 per-puzzle tier."
                  : " for the $1 BILLION grand prize."}{" "}
                Your solving time:{" "}
                <span className="font-mono font-bold tabular-nums">
                  {formatDuration(elapsedSeconds)}
                </span>
                .
              </p>
            </div>
          </div>

          <p className="font-body text-body-md text-outline">
            Whether a puzzle matches the official solution is decided after results are declared.
          </p>

          {!isBookOwner && (
            <div className="flex items-center justify-center py-gutter-sm">
              <section className="w-full max-w-xl bg-surface-container-lowest border-2 border-accent rounded-md p-gutter-lg md:p-gutter-xl shadow-[0_12px_36px_rgba(246,190,57,0.22)] flex flex-col gap-gutter-md text-center items-center">
                <span className="w-12 h-12 rounded-full bg-gold-container text-on-gold-container flex items-center justify-center">
                  <span className="material-symbols-outlined text-headline-md" aria-hidden="true">
                    menu_book
                  </span>
                </span>
                <h2 className="font-headline text-headline-md text-on-surface text-balance">
                  Want to win $1,000 for every puzzle you match?
                </h2>
                <p className="font-body text-body-lg text-on-surface-variant text-pretty max-w-prose">
                  Get the printed book and upload your proof of purchase.
                </p>
                <div className="flex flex-wrap items-center justify-center gap-gutter-md pt-gutter-xs w-full">
                  <a
                    href={amazonUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center justify-center gap-gutter-sm min-h-tap-target px-gutter-xl py-3 rounded-md bg-accent text-on-accent font-label text-label-lg hover:bg-secondary-container transition-colors duration-state-change"
                  >
                    <span>Get the book on Amazon</span>
                    <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                      open_in_new
                    </span>
                  </a>
                  <Link
                    href="/my-submissions"
                    className="inline-flex items-center justify-center min-h-tap-target px-gutter-lg py-3 rounded-md bg-surface-container-lowest text-on-surface-variant border border-outline-variant font-label text-label-md font-bold hover:bg-surface-container-low transition-colors"
                  >
                    View all 100 puzzles
                  </Link>
                </div>
              </section>
            </div>
          )}

          {isBookOwner && (
            <div className="flex flex-col gap-gutter-md">
              <PuzzlePhotoUploader
                puzzleNumber={puzzleNumber}
                initialPhoto={initialPhoto}
                resultsDeclared={resultsDeclared}
              />
              <div>
                <Link
                  href="/my-submissions"
                  className="inline-flex items-center justify-center min-h-tap-target px-gutter-lg py-2 rounded-md bg-primary text-on-primary font-label text-label-lg"
                >
                  View all 100 puzzles
                </Link>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Active Puzzle State */}
      {status !== "submitted" && (
        <>
          <section className="flex flex-col gap-gutter-sm">
            <div className="flex flex-wrap items-center justify-between gap-gutter-md">
              <div className="flex flex-col gap-gutter-xs">
                <div className="flex flex-wrap items-center gap-gutter-md">
                  <h1 className="font-headline text-headline-lg-mobile md:text-headline-lg text-on-surface">
                    Puzzle {puzzleNumber} of 100
                  </h1>
                  <span
                    className="inline-flex items-center gap-1.5 px-3 py-1 rounded-sm bg-surface-container-low border border-outline-variant font-mono text-mono-md text-primary tabular-nums"
                    title="Solving time is recorded only for fastest-solver gifts, never for prizes."
                  >
                    <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                      timer
                    </span>
                    <span>Time: {formatDuration(elapsedSeconds)}</span>
                  </span>
                </div>
                <p className="font-body text-body-lg text-on-surface-variant">
                  {isBookOwner
                    ? "Open for the $1 BILLION grand prize and $1,000 per-puzzle tier."
                    : "Open for the $1 BILLION grand prize."}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-gutter-md">
                {isBookOwner ? (
                  <span className="inline-flex items-center gap-gutter-xs px-gutter-md py-1.5 rounded-full bg-gold-container text-on-gold-container font-label text-label-md font-bold">
                    <span className="material-symbols-outlined text-body-md shrink-0" aria-hidden="true">
                      workspace_premium
                    </span>
                    <span>Book owner</span>
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-gutter-xs px-gutter-md py-1.5 rounded-full bg-surface-container-low border border-outline-variant text-on-surface-variant font-label text-label-md font-bold">
                    <span className="material-symbols-outlined text-body-md shrink-0" aria-hidden="true">
                      person
                    </span>
                    <span>Free player</span>
                  </span>
                )}
              </div>
            </div>

            <div className="flex items-center gap-gutter-md max-w-md">
              <div
                className="flex-1 h-2 rounded-full bg-surface-container overflow-hidden"
                role="progressbar"
                aria-valuenow={displaySubmittedCount}
                aria-valuemin={0}
                aria-valuemax={100}
              >
                <div className="h-full bg-accent rounded-full" style={{ width: `${progressPct}%` }} />
              </div>
              <span className="font-mono text-mono-md text-on-surface-variant tabular-nums">
                {displaySubmittedCount} / 100 submitted
              </span>
            </div>
          </section>

          <section className="bg-surface-container-lowest border border-outline-variant rounded-md p-gutter-md sm:p-gutter-xl shadow-sm grid grid-cols-1 lg:grid-cols-12 gap-gutter-lg lg:gap-gutter-xl items-start">
            {/* Left: Interactive 9x9 Sudoku Grid */}
            <div className="lg:col-span-7 flex flex-col gap-gutter-md items-center">
              {conflicts.firstMessage && (
                <div
                  role="alert"
                  className="w-full max-w-[486px] flex items-center gap-gutter-sm px-gutter-md py-gutter-sm rounded-sm bg-error-container border border-error text-on-error-container"
                >
                  <span className="material-symbols-outlined text-error text-title-md shrink-0" aria-hidden="true">
                    error
                  </span>
                  <span className="font-label text-label-md font-bold">
                    {conflicts.firstMessage}
                  </span>
                </div>
              )}

              <div
                className="w-full max-w-[486px] grid grid-cols-9 border-2 border-primary rounded-sm overflow-hidden bg-surface-container-lowest font-mono text-title-md sm:text-title-lg tabular-nums select-none"
                aria-label={`Puzzle ${puzzleNumber} nine by nine Sudoku grid`}
              >
                {Array.from({ length: 81 }, (_, idx) => {
                  const row = Math.floor(idx / 9);
                  const col = idx % 9;
                  const box = Math.floor(row / 3) * 3 + Math.floor(col / 3);
                  const value = grid[idx];
                  const isGiven = startingGrid[idx] !== "0";
                  const isSelected = selectedIdx === idx;
                  const isConflict = conflicts.conflictIndices.has(idx);

                  const selRow = selectedIdx !== null ? Math.floor(selectedIdx / 9) : -1;
                  const selCol = selectedIdx !== null ? selectedIdx % 9 : -1;
                  const selBox =
                    selectedIdx !== null
                      ? Math.floor(selRow / 3) * 3 + Math.floor(selCol / 3)
                      : -1;
                  const isRelated =
                    selectedIdx !== null &&
                    !isSelected &&
                    (row === selRow || col === selCol || box === selBox);
                  const isSameDigitGlow =
                    selectedDigit !== "0" &&
                    value === selectedDigit &&
                    !isSelected;

                  const rightBorder =
                    col === 2 || col === 5
                      ? "border-r-2 border-r-primary"
                      : col < 8
                      ? "border-r border-r-outline-variant"
                      : "";
                  const bottomBorder =
                    row === 2 || row === 5
                      ? "border-b-2 border-b-primary"
                      : row < 8
                      ? "border-b border-b-outline-variant"
                      : "";

                  let bgClass = "bg-surface-container-lowest";
                  if (isConflict) {
                    bgClass = "bg-error-container text-error";
                  } else if (isSelected) {
                    bgClass = "bg-gold-container ring-2 ring-inset ring-primary";
                  } else if (isSameDigitGlow) {
                    bgClass = "bg-accent/35 ring-1 ring-inset ring-accent";
                  } else if (isRelated) {
                    bgClass = "bg-surface-container-low";
                  }

                  const textClass = isConflict
                    ? "text-error font-bold"
                    : isGiven
                    ? "text-primary font-bold"
                    : "text-on-surface-variant font-semibold";

                  return (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => setSelectedIdx(idx)}
                      aria-label={`Row ${row + 1}, Column ${col + 1}${
                        value !== "0" ? `, digit ${value}` : ", empty"
                      }${isGiven ? " (locked)" : ""}`}
                      className={`aspect-square flex items-center justify-center focus:outline-none transition-colors ${rightBorder} ${bottomBorder} ${bgClass} ${textClass} cursor-pointer`}
                    >
                      {value === "0" ? "" : value}
                    </button>
                  );
                })}
              </div>

              <p className="w-full max-w-[486px] text-outline font-body text-sm sm:text-body-md">
                Bold navy digits are locked. Tap any empty cell to enter a number.
              </p>
            </div>

            {/* Right: Number Pad & Actions */}
            <div className="lg:col-span-5 flex flex-col gap-gutter-lg">
              <div className="flex flex-col gap-gutter-sm">
                <h2 className="font-title text-title-md text-on-surface">Number pad</h2>
                <div className="grid grid-cols-5 gap-gutter-sm">
                  {["1", "2", "3", "4", "5", "6", "7", "8", "9"].map((d) => {
                    const placedCount = digitCounts[d] ?? 0;
                    // Per brief: a digit placed 9 times disappears from the number pad
                    if (placedCount >= 9) {
                      return <div key={d} className="min-h-tap-target" aria-hidden="true" />;
                    }
                    return (
                      <button
                        key={d}
                        type="button"
                        onClick={() => {
                          if (selectedIdx !== null) applyCellDigit(selectedIdx, d);
                        }}
                        disabled={selectedIdx === null || startingGrid[selectedIdx] !== "0"}
                        className="min-h-tap-target rounded-md bg-surface-container-low border border-outline-variant font-mono text-title-md text-primary hover:bg-surface-container hover:border-primary transition-colors disabled:opacity-50 cursor-pointer"
                      >
                        {d}
                      </button>
                    );
                  })}
                  <button
                    type="button"
                    aria-label="Erase cell"
                    onClick={() => {
                      if (selectedIdx !== null) applyCellDigit(selectedIdx, "0");
                    }}
                    disabled={selectedIdx === null || startingGrid[selectedIdx] !== "0"}
                    className="min-h-tap-target rounded-md bg-surface-container border border-outline-variant font-label text-label-md font-bold text-on-surface-variant hover:bg-surface-container-high inline-flex items-center justify-center gap-1 disabled:opacity-50 cursor-pointer"
                  >
                    <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                      backspace
                    </span>
                  </button>
                </div>
              </div>

              {submitError && (
                <div
                  role="alert"
                  className="flex items-start gap-gutter-xs rounded-md border border-error bg-error-container px-gutter-md py-3 text-body-md text-on-error-container"
                >
                  <span className="material-symbols-outlined text-title-md shrink-0 mt-0.5" aria-hidden="true">
                    error
                  </span>
                  <span>{submitError}</span>
                </div>
              )}

              <div className="flex flex-col gap-gutter-sm pt-gutter-sm border-t border-outline-variant">
                <div className="grid grid-cols-2 gap-gutter-sm">
                  <button
                    type="button"
                    onClick={handleClear}
                    className="min-h-tap-target px-gutter-md py-3 rounded-md bg-surface-container-lowest text-on-surface border border-outline-variant font-label text-label-lg hover:bg-surface-container-low transition-colors cursor-pointer"
                  >
                    Clear
                  </button>
                  <button
                    type="button"
                    onClick={() => void persistProgress(grid)}
                    disabled={saveState === "saving"}
                    className="min-h-tap-target px-gutter-md py-3 rounded-md bg-surface-container-lowest text-primary border-2 border-primary font-label text-label-lg hover:bg-surface-container-low transition-colors cursor-pointer disabled:opacity-60"
                  >
                    Save progress
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => void handleSubmit()}
                  disabled={submitting}
                  className="w-full inline-flex items-center justify-center gap-gutter-sm min-h-tap-target px-gutter-xl py-3 rounded-md bg-accent text-on-accent font-label text-label-lg hover:bg-secondary-container focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary transition-colors duration-state-change cursor-pointer disabled:opacity-60"
                >
                  <span>{submitting ? "Submitting..." : "Submit puzzle"}</span>
                  <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                    check_circle
                  </span>
                </button>

                <div className="flex flex-col gap-1.5 font-body text-body-md">
                  <div className="flex items-center gap-gutter-xs">
                    {saveState === "saving" && (
                      <>
                        <span
                          className="w-3.5 h-3.5 rounded-full border-2 border-primary border-t-transparent animate-spin shrink-0"
                          aria-hidden="true"
                        />
                        <span className="text-on-surface-variant">Saving progress...</span>
                      </>
                    )}
                    {saveState === "saved" && (
                      <>
                        <span className="material-symbols-outlined text-success text-body-lg shrink-0" aria-hidden="true">
                          cloud_done
                        </span>
                        <span className="text-success">Progress saved</span>
                      </>
                    )}
                    {saveState === "error" && (
                      <span className="text-error">{saveError || "Save failed"}</span>
                    )}
                    {saveState === "idle" && (
                      <span className="text-outline">Changes autosave automatically.</span>
                    )}
                  </div>
                  {saveState === "saving" && (
                    <div
                      className="w-full h-1 rounded-full bg-surface-container overflow-hidden"
                      role="progressbar"
                      aria-label="Saving puzzle progress"
                    >
                      <div className="h-full w-2/3 bg-primary rounded-full animate-pulse" />
                    </div>
                  )}
                </div>
              </div>
            </div>
          </section>
        </>
      )}
    </div>
  );
}
