"use client";

import { useEffect, useState, useCallback, useMemo, useRef } from "react";
import {
  findGridConflictDetails,
  normalizePastedGridString,
  validateOfficialSolutionAgainstClues,
} from "@/lib/admin/matching";

interface AdminPuzzleRow {
  puzzleNumber: number;
  title: string;
  startingGrid: string;
  solutionGrid: string;
  opensAt: string | null;
  closesAt: string | null;
  configured: boolean;
  hasSolution: boolean;
  bothValid: boolean;
  submissionCount: number;
}

const EMPTY_GRID = "0".repeat(81);

function to81(grid: string): string {
  if (!grid || grid.length !== 81) return EMPTY_GRID;
  return grid.replace(/[^0-9]/g, "0");
}

function countFilled(grid: string): number {
  let count = 0;
  for (let i = 0; i < grid.length; i++) {
    if (grid[i] >= "1" && grid[i] <= "9") count += 1;
  }
  return count;
}

export function PuzzleSetupClient() {
  const [puzzles, setPuzzles] = useState<AdminPuzzleRow[]>([]);
  const [solutionsCount, setSolutionsCount] = useState(0);
  const [bothValidCount, setBothValidCount] = useState(0);
  const [resultsDeclared, setResultsDeclared] = useState(false);

  const [selectedNum, setSelectedNum] = useState(1);
  const [mode, setMode] = useState<"puzzle" | "solution">("puzzle");
  const [selectedCell, setSelectedCell] = useState<number>(0);

  const [title, setTitle] = useState("Puzzle 1");
  const [startingGrid, setStartingGrid] = useState(EMPTY_GRID);
  const [solutionGrid, setSolutionGrid] = useState(EMPTY_GRID);
  const [opensAt, setOpensAt] = useState("");
  const [closesAt, setClosesAt] = useState("");
  const [pasteInput, setPasteInput] = useState("");

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [showConfirmOverwrite, setShowConfirmOverwrite] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [copiedMsg, setCopiedMsg] = useState<string | null>(null);

  // Bulk import state
  const [importFormat, setImportFormat] = useState<"json" | "csv">("json");
  const [importText, setImportText] = useState("");
  const [importResult, setImportResult] = useState<{
    dryRun: boolean;
    validCount?: number;
    errorCount?: number;
    importedCount?: number;
    errors?: Array<{ puzzleNumber: number; error: string }>;
  } | null>(null);

  const initializedRef = useRef(false);

  const hydrateEditorFromRow = useCallback((row: AdminPuzzleRow) => {
    setTitle(row.title);
    const start = to81(row.startingGrid);
    const sol = row.solutionGrid ? to81(row.solutionGrid) : start;
    setStartingGrid(start);
    setSolutionGrid(sol);
    setOpensAt(row.opensAt ? row.opensAt.slice(0, 16) : "");
    setClosesAt(row.closesAt ? row.closesAt.slice(0, 16) : "");
    setPasteInput("");
    setCopiedMsg(null);
    setShowConfirmOverwrite(false);
  }, []);

  const loadPuzzles = useCallback(
    async (keepSelection = true) => {
      try {
        const res = await fetch("/api/admin/puzzles");
        const data = (await res.json()) as {
          puzzles?: AdminPuzzleRow[];
          solutionsCount?: number;
          bothValidCount?: number;
          resultsDeclared?: boolean;
        };
        const list = data.puzzles || [];
        setPuzzles(list);
        setSolutionsCount(data.solutionsCount ?? 0);
        setBothValidCount(data.bothValidCount ?? 0);
        setResultsDeclared(Boolean(data.resultsDeclared));

        if (!initializedRef.current || !keepSelection) {
          const active = list.find((p) => p.puzzleNumber === selectedNum);
          if (active) hydrateEditorFromRow(active);
          initializedRef.current = true;
        }
      } finally {
        setLoading(false);
      }
    },
    [hydrateEditorFromRow, selectedNum]
  );

  useEffect(() => {
    void loadPuzzles(true);
  }, [loadPuzzles]);

  function selectPuzzle(num: number) {
    if (num < 1 || num > 100) return;
    setSelectedNum(num);
    setMsg(null);
    setErr(null);
    const row = puzzles.find((p) => p.puzzleNumber === num);
    if (row) hydrateEditorFromRow(row);
  }

  const activeRow = puzzles.find((p) => p.puzzleNumber === selectedNum);
  const submissionCount = activeRow?.submissionCount ?? 0;

  const activeGrid = mode === "puzzle" ? startingGrid : solutionGrid;
  const filledCount = useMemo(() => countFilled(activeGrid), [activeGrid]);
  const conflicts = useMemo(
    () => findGridConflictDetails(activeGrid),
    [activeGrid]
  );
  const solutionValidation = useMemo(
    () =>
      validateOfficialSolutionAgainstClues({
        startingGrid,
        solutionGrid,
      }),
    [startingGrid, solutionGrid]
  );

  const setCellDigit = useCallback(
    (idx: number, digit: string) => {
      if (resultsDeclared) return;
      setMsg(null);
      setErr(null);

      if (mode === "solution") {
        // Lock printed givens in Official Solution mode
        if (startingGrid[idx] !== "0") return;
        setSolutionGrid((prev) => prev.slice(0, idx) + digit + prev.slice(idx + 1));
      } else {
        // Editing Puzzle grid updates the clue AND keeps solution aligned on that cell
        setStartingGrid((prev) => prev.slice(0, idx) + digit + prev.slice(idx + 1));
        setSolutionGrid((prev) =>
          digit === "0" ? prev : prev.slice(0, idx) + digit + prev.slice(idx + 1)
        );
      }
    },
    [mode, resultsDeclared, startingGrid]
  );

  // Keyboard navigation & digit input when focus is not inside a text input
  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName)
      ) {
        return;
      }

      if (e.key >= "1" && e.key <= "9") {
        e.preventDefault();
        setCellDigit(selectedCell, e.key);
      } else if (e.key === "0" || e.key === "Backspace" || e.key === "Delete") {
        e.preventDefault();
        setCellDigit(selectedCell, "0");
      } else if (e.key === "ArrowUp" && selectedCell >= 9) {
        e.preventDefault();
        setSelectedCell(selectedCell - 9);
      } else if (e.key === "ArrowDown" && selectedCell < 72) {
        e.preventDefault();
        setSelectedCell(selectedCell + 9);
      } else if (e.key === "ArrowLeft" && selectedCell % 9 > 0) {
        e.preventDefault();
        setSelectedCell(selectedCell - 1);
      } else if (e.key === "ArrowRight" && selectedCell % 9 < 8) {
        e.preventDefault();
        setSelectedCell(selectedCell + 1);
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [selectedCell, setCellDigit]);

  function applyPastedString(raw: string) {
    if (resultsDeclared) return;
    const normalized = normalizePastedGridString(raw);
    if (!normalized) {
      setErr(
        "Paste must be exactly 81 characters using digits 1–9, with 0 or . for empty cells."
      );
      return;
    }
    setErr(null);
    setMsg(null);
    if (mode === "puzzle") {
      setStartingGrid(normalized);
      // Mirror givens into solution grid if solution is currently blank or conflicts with new givens
      setSolutionGrid((prev) => {
        const nextArr = prev.split("");
        for (let i = 0; i < 81; i++) {
          if (normalized[i] !== "0") nextArr[i] = normalized[i];
        }
        return nextArr.join("");
      });
    } else {
      // Ensure pasted solution keeps all locked givens
      for (let i = 0; i < 81; i++) {
        if (startingGrid[i] !== "0" && normalized[i] !== startingGrid[i]) {
          setErr(
            `Pasted solution conflicts with locked given digit at Row ${Math.floor(i / 9) + 1}, Column ${(i % 9) + 1}.`
          );
          return;
        }
      }
      setSolutionGrid(normalized);
    }
    setPasteInput("");
    setMsg(
      mode === "puzzle"
        ? "Applied 81-character puzzle grid."
        : "Applied 81-character official solution."
    );
  }

  async function handleCopyGrid() {
    try {
      await navigator.clipboard.writeText(activeGrid);
      setCopiedMsg("Copied 81-character string!");
      setTimeout(() => setCopiedMsg(null), 2500);
    } catch {
      setCopiedMsg("Copy failed — select and copy manually.");
    }
  }

  async function performSave(confirmSubmittedEdit: boolean) {
    setSaving(true);
    setMsg(null);
    setErr(null);
    setShowConfirmOverwrite(false);

    const hasSolutionContent = countFilled(solutionGrid) > 0 && solutionGrid !== startingGrid;
    const sendSolution =
      hasSolutionContent || solutionValidation.ok ? solutionGrid : "";

    try {
      const res = await fetch(`/api/admin/puzzles/${selectedNum}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title,
          startingGrid,
          solutionGrid: sendSolution,
          opensAt: opensAt ? new Date(opensAt).toISOString() : null,
          closesAt: closesAt ? new Date(closesAt).toISOString() : null,
          confirmSubmittedEdit,
        }),
      });
      const data = (await res.json()) as {
        error?: string;
        requiresConfirmation?: boolean;
      };
      if (res.status === 409 && data.requiresConfirmation) {
        setShowConfirmOverwrite(true);
        return;
      }
      if (!res.ok) {
        setErr(data.error || "Could not save puzzle.");
        return;
      }
      setMsg(`Puzzle ${selectedNum} saved.`);
      await loadPuzzles(true);
    } catch {
      setErr("Network error while saving puzzle.");
    } finally {
      setSaving(false);
    }
  }

  function handleSaveClick(e: React.FormEvent) {
    e.preventDefault();
    if (resultsDeclared) return;
    if (submissionCount > 0) {
      setShowConfirmOverwrite(true);
      return;
    }
    void performSave(false);
  }

  async function runImport(dryRun: boolean) {
    setErr(null);
    setMsg(null);
    setImportResult(null);
    const res = await fetch("/api/admin/puzzles/import", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ format: importFormat, rawText: importText, dryRun }),
    });
    const data = await res.json();
    if (!res.ok) {
      setErr(data.error || "Import failed.");
      return;
    }
    setImportResult(data);
    if (!dryRun && data.ok) {
      setMsg(`Imported ${data.importedCount} puzzles/solutions.`);
      await loadPuzzles(true);
    }
  }

  if (loading) {
    return (
      <div className="flex flex-col gap-gutter-lg animate-pulse">
        <div className="h-10 w-64 rounded-md bg-surface-container" />
        <div className="grid grid-cols-12 gap-gutter-lg">
          <div className="col-span-5 h-96 rounded-md bg-surface-container-lowest border border-outline-variant" />
          <div className="col-span-7 h-[560px] rounded-md bg-surface-container-lowest border border-outline-variant" />
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-gutter-lg">
      {/* Header */}
      <header className="flex flex-wrap items-center justify-between gap-gutter-md">
        <div>
          <h1 className="font-headline text-headline-lg text-primary">Puzzle setup</h1>
          <p className="text-body-md text-on-surface-variant">
            Click cells and type 1–9 (0/Delete clears, arrow keys move). Official solutions stay hidden from players.
          </p>
        </div>
        <div className="flex items-center gap-gutter-sm">
          <span className="px-4 py-2 rounded-full bg-gold-container text-on-gold-container font-mono text-sm font-bold">
            {solutionsCount} / 100 solutions
          </span>
          <span className="px-4 py-2 rounded-full bg-success-container text-on-success-container font-mono text-sm font-bold">
            {bothValidCount} / 100 both valid
          </span>
        </div>
      </header>

      {/* Privacy & Lock banners */}
      <div className="bg-gold-container/40 border-2 border-accent rounded-md px-gutter-md py-3 flex items-center gap-gutter-sm">
        <span className="material-symbols-outlined text-title-lg text-on-gold-container shrink-0" aria-hidden="true">
          visibility_off
        </span>
        <p className="font-label text-label-md font-bold text-on-gold-container">
          Official solutions stay hidden from players until results are published. Audit logs store only a short hash, never the full solution.
        </p>
      </div>

      {resultsDeclared && (
        <div
          role="alert"
          className="rounded-md bg-error-container border-2 border-error px-gutter-md py-3 flex items-center gap-gutter-sm text-on-error-container font-bold text-sm"
        >
          <span className="material-symbols-outlined text-title-lg text-error shrink-0" aria-hidden="true">
            lock
          </span>
          <span>Results have been declared. All 100 puzzles and official solutions are permanently locked.</span>
        </div>
      )}

      {submissionCount > 0 && !resultsDeclared && (
        <div
          role="alert"
          className="rounded-md bg-error-container border-2 border-error px-gutter-md py-3 flex items-center gap-gutter-sm text-on-error-container text-sm"
        >
          <span className="material-symbols-outlined text-title-lg text-error shrink-0" aria-hidden="true">
            warning
          </span>
          <span>
            <strong>Warning:</strong> {submissionCount} player(s) have already submitted{" "}
            <strong>Puzzle {selectedNum}</strong>. Changing its clues or solution will affect existing entries and requires confirmation.
          </span>
        </div>
      )}

      {msg && (
        <div className="rounded-md bg-success-container border border-success px-4 py-3 text-sm text-on-success-container">
          {msg}
        </div>
      )}
      {err && (
        <div role="alert" className="rounded-md bg-error-container border border-error px-4 py-3 text-sm text-on-error-container">
          {err}
        </div>
      )}

      <div className="grid grid-cols-12 gap-gutter-lg items-start">
        {/* Left: 1–100 Puzzle Selector with Status Chips */}
        <div className="col-span-4 bg-surface-container-lowest border border-outline-variant rounded-md p-gutter-md flex flex-col gap-gutter-md">
          <div className="flex items-center justify-between">
            <h2 className="font-headline text-title-md text-primary">Select puzzle (1–100)</h2>
            <span className="text-xs font-mono text-outline">#{selectedNum}</span>
          </div>

          <div className="grid grid-cols-5 gap-1.5 max-h-[540px] overflow-y-auto pr-1">
            {puzzles.map((p) => {
              const chipLabel = p.bothValid
                ? "Valid"
                : p.hasSolution
                ? "Sol"
                : p.configured
                ? "Grid"
                : "Empty";

              const tileStyle =
                selectedNum === p.puzzleNumber
                  ? "bg-primary text-on-primary border-primary ring-2 ring-accent"
                  : p.bothValid
                  ? "bg-success-container text-on-success-container border-success"
                  : p.hasSolution
                  ? "bg-surface-container text-primary border-primary"
                  : p.configured
                  ? "bg-gold-container text-on-gold-container border-accent"
                  : "bg-surface-container-low text-outline border-outline-variant";

              return (
                <button
                  key={p.puzzleNumber}
                  type="button"
                  onClick={() => selectPuzzle(p.puzzleNumber)}
                  className={`py-1.5 px-1 rounded-sm border flex flex-col items-center justify-center gap-0.5 cursor-pointer transition-colors ${tileStyle}`}
                >
                  <span className="font-mono text-xs font-bold leading-none">
                    {p.puzzleNumber}
                  </span>
                  <span className="text-[9px] font-bold uppercase tracking-tight leading-none opacity-85">
                    {chipLabel}
                  </span>
                </button>
              );
            })}
          </div>

          <div className="text-xs text-outline flex flex-wrap gap-x-3 gap-y-1 border-t border-outline-variant pt-2">
            <span><strong>Valid:</strong> grid + solution valid</span>
            <span><strong>Sol:</strong> solution entered</span>
            <span><strong>Grid:</strong> grid entered</span>
            <span><strong>Empty:</strong> not set</span>
          </div>
        </div>

        {/* Right: Visual 9x9 Sudoku Grid Editor */}
        <form
          onSubmit={handleSaveClick}
          className="col-span-8 bg-surface-container-lowest border border-outline-variant rounded-md p-gutter-lg flex flex-col gap-gutter-md"
        >
          {/* Top toolbar: Title + Prev/Next */}
          <div className="flex flex-wrap items-center justify-between gap-gutter-sm">
            <h2 className="font-headline text-headline-sm text-primary">
              Puzzle {selectedNum} of 100
              {submissionCount > 0 && (
                <span className="ml-2 text-xs font-bold px-2 py-0.5 rounded-full bg-error-container text-error align-middle">
                  {submissionCount} submitted
                </span>
              )}
            </h2>

            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={selectedNum <= 1}
                onClick={() => selectPuzzle(selectedNum - 1)}
                className="px-3 py-2 rounded-md border border-outline-variant text-sm font-bold hover:bg-surface-container-low disabled:opacity-40 cursor-pointer"
              >
                Previous
              </button>
              <button
                type="button"
                disabled={selectedNum >= 100}
                onClick={() => selectPuzzle(selectedNum + 1)}
                className="px-3 py-2 rounded-md border border-outline-variant text-sm font-bold hover:bg-surface-container-low disabled:opacity-40 cursor-pointer"
              >
                Next
              </button>
            </div>
          </div>

          {/* Mode Toggle + Filled Counter + Validation Status */}
          <div className="flex flex-wrap items-center justify-between gap-gutter-sm border-b border-outline-variant pb-gutter-sm">
            <div className="inline-flex rounded-md border border-outline-variant overflow-hidden">
              <button
                type="button"
                onClick={() => setMode("puzzle")}
                className={`px-4 py-2 text-sm font-bold cursor-pointer ${
                  mode === "puzzle"
                    ? "bg-primary text-on-primary"
                    : "bg-surface-container-lowest text-on-surface hover:bg-surface-container-low"
                }`}
              >
                Puzzle grid
              </button>
              <button
                type="button"
                onClick={() => setMode("solution")}
                className={`px-4 py-2 text-sm font-bold cursor-pointer ${
                  mode === "solution"
                    ? "bg-primary text-on-primary"
                    : "bg-surface-container-lowest text-on-surface hover:bg-surface-container-low"
                }`}
              >
                Official solution
              </button>
            </div>

            <div className="flex items-center gap-3 text-sm font-mono">
              <span className="text-on-surface-variant font-bold">
                {filledCount} / 81 filled
              </span>
              {solutionValidation.ok ? (
                <span className="px-2.5 py-1 rounded-full bg-success-container text-on-success-container font-sans text-xs font-bold">
                  Valid complete Sudoku that keeps the given clues
                </span>
              ) : conflicts.firstMessage ? (
                <span className="px-2.5 py-1 rounded-full bg-error-container text-error font-sans text-xs font-bold">
                  {conflicts.firstMessage}
                </span>
              ) : (
                <span className="px-2.5 py-1 rounded-full bg-gold-container text-on-gold-container font-sans text-xs font-bold">
                  {mode === "puzzle" ? "Editing givens" : "Complete all 81 cells"}
                </span>
              )}
            </div>
          </div>

          {/* 9x9 Visual Grid + Controls */}
          <div className="grid grid-cols-12 gap-gutter-lg items-start">
            <div className="col-span-7 flex flex-col gap-2 items-center">
              <div
                onPaste={(e) => {
                  const text = e.clipboardData.getData("text");
                  if (text && text.replace(/\s+/g, "").length >= 81) {
                    e.preventDefault();
                    applyPastedString(text);
                  }
                }}
                className="w-full max-w-[432px] grid grid-cols-9 border-[3px] border-primary rounded-sm overflow-hidden bg-surface-container-lowest font-mono text-title-md tabular-nums select-none"
                aria-label={`Puzzle ${selectedNum} ${mode === "puzzle" ? "starting grid" : "official solution"} editor`}
              >
                {Array.from({ length: 81 }, (_, idx) => {
                  const row = Math.floor(idx / 9);
                  const col = idx % 9;
                  const value = activeGrid[idx];
                  const isLockedGiven =
                    mode === "solution" && startingGrid[idx] !== "0";
                  const isSelected = selectedCell === idx;
                  const isConflict = conflicts.conflictIndices.has(idx);

                  const rightBorder =
                    col === 2 || col === 5
                      ? "border-r-[3px] border-r-primary"
                      : col < 8
                      ? "border-r border-r-outline-variant"
                      : "";
                  const bottomBorder =
                    row === 2 || row === 5
                      ? "border-b-[3px] border-b-primary"
                      : row < 8
                      ? "border-b border-b-outline-variant"
                      : "";

                  let bgClass = "bg-surface-container-lowest";
                  if (isConflict) bgClass = "bg-error-container text-error";
                  else if (isSelected)
                    bgClass = "bg-gold-container ring-2 ring-inset ring-primary";
                  else if (isLockedGiven) bgClass = "bg-surface-container";

                  const textClass = isConflict
                    ? "text-error font-bold"
                    : mode === "puzzle" || isLockedGiven
                    ? "text-primary font-bold"
                    : "text-on-surface-variant font-semibold";

                  return (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => setSelectedCell(idx)}
                      aria-label={`Row ${row + 1}, Column ${col + 1}${
                        value !== "0" ? `, digit ${value}` : ", empty"
                      }${isLockedGiven ? " (locked given)" : ""}`}
                      className={`aspect-square flex items-center justify-center focus:outline-none cursor-pointer transition-colors ${rightBorder} ${bottomBorder} ${bgClass} ${textClass}`}
                    >
                      {value === "0" ? "" : value}
                    </button>
                  );
                })}
              </div>

              <p className="text-xs text-outline text-center">
                {mode === "solution"
                  ? "Shaded bold cells are locked givens from the Puzzle grid."
                  : "Bold navy digits are printed clues locked in the player grid."}
              </p>
            </div>

            {/* Right controls column */}
            <div className="col-span-5 flex flex-col gap-gutter-md">
              <div className="grid grid-cols-5 gap-1.5">
                {["1", "2", "3", "4", "5", "6", "7", "8", "9"].map((d) => (
                  <button
                    key={d}
                    type="button"
                    disabled={
                      resultsDeclared ||
                      (mode === "solution" && startingGrid[selectedCell] !== "0")
                    }
                    onClick={() => setCellDigit(selectedCell, d)}
                    className="h-10 rounded-sm border border-outline-variant bg-surface-container-low font-mono text-sm font-bold text-primary hover:bg-surface-container disabled:opacity-40 cursor-pointer"
                  >
                    {d}
                  </button>
                ))}
                <button
                  type="button"
                  disabled={
                    resultsDeclared ||
                    (mode === "solution" && startingGrid[selectedCell] !== "0")
                  }
                  onClick={() => setCellDigit(selectedCell, "0")}
                  className="h-10 rounded-sm border border-outline-variant bg-surface-container text-xs font-bold text-on-surface-variant hover:bg-surface-container-high disabled:opacity-40 cursor-pointer"
                >
                  Clr
                </button>
              </div>

              <div className="flex flex-col gap-1.5 border-t border-outline-variant pt-3">
                <label className="text-xs font-bold text-on-surface">
                  Paste 81-char string (0 or . for empty)
                </label>
                <div className="flex gap-1.5">
                  <input
                    type="text"
                    disabled={resultsDeclared}
                    value={pasteInput}
                    onChange={(e) => setPasteInput(e.target.value)}
                    placeholder="530070000..."
                    className="flex-1 min-w-0 px-2.5 py-2 rounded-sm border border-outline-variant font-mono text-xs"
                  />
                  <button
                    type="button"
                    disabled={resultsDeclared || !pasteInput.trim()}
                    onClick={() => applyPastedString(pasteInput)}
                    className="px-3 py-2 rounded-sm bg-primary text-on-primary text-xs font-bold disabled:opacity-40 cursor-pointer"
                  >
                    Apply
                  </button>
                </div>
              </div>

              <div className="flex flex-col gap-1.5">
                <button
                  type="button"
                  onClick={() => void handleCopyGrid()}
                  className="w-full py-2 px-3 rounded-sm border border-primary text-primary text-xs font-bold hover:bg-surface-container-low cursor-pointer"
                >
                  Copy as 81 characters
                </button>
                {copiedMsg && (
                  <span className="text-xs text-success text-center font-bold">
                    {copiedMsg}
                  </span>
                )}
              </div>

              <div className="rounded-sm bg-surface-container-low border border-outline-variant p-2 text-[10px] font-mono break-all text-on-surface-variant">
                {activeGrid}
              </div>
            </div>
          </div>

          {/* Metadata & Dates */}
          <div className="grid grid-cols-3 gap-gutter-md border-t border-outline-variant pt-gutter-md">
            <label className="flex flex-col gap-1">
              <span className="text-xs font-bold">Title</span>
              <input
                type="text"
                disabled={resultsDeclared}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="min-h-tap-target px-3 rounded-md border border-outline-variant text-sm"
              />
            </label>
            <label className="flex flex-col gap-1">
              <span className="text-xs font-bold">Opens at</span>
              <input
                type="datetime-local"
                disabled={resultsDeclared}
                value={opensAt}
                onChange={(e) => setOpensAt(e.target.value)}
                className="min-h-tap-target px-3 rounded-md border border-outline-variant text-sm"
              />
            </label>
            <label className="flex flex-col gap-1">
              <span className="text-xs font-bold">Closes at</span>
              <input
                type="datetime-local"
                disabled={resultsDeclared}
                value={closesAt}
                onChange={(e) => setClosesAt(e.target.value)}
                className="min-h-tap-target px-3 rounded-md border border-outline-variant text-sm"
              />
            </label>
          </div>

          {/* Save bar */}
          <div className="flex items-center justify-between gap-gutter-md pt-gutter-xs">
            <span className="text-xs text-outline">
              {resultsDeclared
                ? "Locked after results declaration."
                : "Changes are validated on the server and recorded in the audit log (short hash only)."}
            </span>
            <button
              type="submit"
              disabled={saving || resultsDeclared}
              className="min-h-tap-target px-8 rounded-md bg-accent text-on-accent font-label text-label-lg hover:bg-secondary-container cursor-pointer disabled:opacity-50"
            >
              {saving ? "Saving..." : `Save Puzzle ${selectedNum}`}
            </button>
          </div>
        </form>
      </div>

      {/* Bulk import with dry-run */}
      <section className="bg-surface-container-lowest border border-outline-variant rounded-md p-gutter-lg flex flex-col gap-gutter-md">
        <div className="flex items-center justify-between">
          <h2 className="font-headline text-headline-sm text-primary">
            Bulk import solutions (CSV or JSON)
          </h2>
          <select
            value={importFormat}
            onChange={(e) => setImportFormat(e.target.value as "json" | "csv")}
            className="px-3 py-2 rounded-md border border-outline-variant text-sm"
          >
            <option value="json">JSON</option>
            <option value="csv">CSV</option>
          </select>
        </div>

        <textarea
          rows={4}
          disabled={resultsDeclared}
          value={importText}
          onChange={(e) => setImportText(e.target.value)}
          placeholder={
            importFormat === "json"
              ? '[{"puzzleNumber":1,"startingGrid":"...81...","solutionGrid":"...81..."}]'
              : "puzzle_number,starting_grid,solution_grid\n1,...81...,...81..."
          }
          className="p-3 rounded-md border border-outline-variant font-mono text-xs"
        />

        <div className="flex items-center gap-gutter-sm">
          <button
            type="button"
            disabled={resultsDeclared}
            onClick={() => void runImport(true)}
            className="min-h-tap-target px-5 rounded-md border-2 border-primary text-primary font-label text-label-md font-bold cursor-pointer disabled:opacity-50"
          >
            Run dry-run check
          </button>
          <button
            type="button"
            disabled={resultsDeclared}
            onClick={() => void runImport(false)}
            className="min-h-tap-target px-5 rounded-md bg-accent text-on-accent font-label text-label-md font-bold cursor-pointer disabled:opacity-50"
          >
            Import validated rows
          </button>
        </div>

        {importResult && (
          <div className="rounded-md bg-surface-container-low border border-outline-variant p-4 text-sm">
            <p>
              Valid rows:{" "}
              <strong>{importResult.validCount ?? importResult.importedCount ?? 0}</strong> ·
              Errors: <strong>{importResult.errorCount ?? 0}</strong>
            </p>
            {importResult.errors && importResult.errors.length > 0 && (
              <ul className="list-disc pl-5 mt-2 text-error">
                {importResult.errors.map((e, i) => (
                  <li key={i}>
                    Puzzle {e.puzzleNumber}: {e.error}
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}
      </section>

      {/* Confirmation modal when editing a puzzle that players already submitted */}
      {showConfirmOverwrite && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-gutter-lg"
        >
          <div className="bg-surface-container-lowest border-2 border-error rounded-md max-w-md w-full p-gutter-lg flex flex-col gap-gutter-md">
            <h3 className="font-headline text-headline-sm text-error">
              Overwrite submitted puzzle?
            </h3>
            <p className="text-sm text-on-surface-variant">
              <strong>{submissionCount} player(s)</strong> have already submitted{" "}
              <strong>Puzzle {selectedNum}</strong>. Saving changes to the clues or official solution may invalidate existing submissions during matching.
            </p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowConfirmOverwrite(false)}
                className="px-4 py-2 rounded-md border border-outline-variant text-sm font-bold cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => void performSave(true)}
                className="px-4 py-2 rounded-md bg-error text-on-error text-sm font-bold cursor-pointer"
              >
                Yes, save changes
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
