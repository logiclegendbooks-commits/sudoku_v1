function isValidGridStringLocal(grid: string, allowZeros: boolean): boolean {
  if (typeof grid !== "string" || grid.length !== 81) return false;
  return allowZeros ? /^[0-9]{81}$/.test(grid) : /^[1-9]{81}$/.test(grid);
}

function isSolvedGridValidLocal(grid: string): boolean {
  if (!isValidGridStringLocal(grid, false)) return false;
  const checkGroup = (indices: number[]) => {
    const seen = new Set<string>();
    for (const idx of indices) {
      const ch = grid[idx];
      if (seen.has(ch)) return false;
      seen.add(ch);
    }
    return true;
  };
  for (let r = 0; r < 9; r++) {
    const idxs: number[] = [];
    for (let c = 0; c < 9; c++) idxs.push(r * 9 + c);
    if (!checkGroup(idxs)) return false;
  }
  for (let c = 0; c < 9; c++) {
    const idxs: number[] = [];
    for (let r = 0; r < 9; r++) idxs.push(r * 9 + c);
    if (!checkGroup(idxs)) return false;
  }
  for (let br = 0; br < 3; br++) {
    for (let bc = 0; bc < 3; bc++) {
      const idxs: number[] = [];
      for (let r = 0; r < 3; r++) {
        for (let c = 0; c < 3; c++) idxs.push((br * 3 + r) * 9 + (bc * 3 + c));
      }
      if (!checkGroup(idxs)) return false;
    }
  }
  return true;
}

function respectsGivenDigitsLocal(startingGrid: string, currentGrid: string): boolean {
  for (let i = 0; i < 81; i++) {
    if (startingGrid[i] !== "0" && startingGrid[i] !== currentGrid[i]) {
      return false;
    }
  }
  return true;
}

export function normalizePastedGridString(raw: string): string | null {
  const cleaned = raw.replace(/\s+/g, "").replace(/\./g, "0");
  if (!/^[0-9]{81}$/.test(cleaned)) {
    return null;
  }
  return cleaned;
}

export function findGridConflictDetails(grid: string): {
  firstMessage: string | null;
  conflictIndices: Set<number>;
} {
  const conflictIndices = new Set<number>();
  let firstMessage: string | null = null;

  const recordGroup = (indices: number[], label: string) => {
    const seen = new Map<string, number[]>();
    for (const idx of indices) {
      const ch = grid[idx];
      if (!ch || ch === "0") continue;
      const list = seen.get(ch) ?? [];
      list.push(idx);
      seen.set(ch, list);
    }
    for (const [digit, posList] of seen.entries()) {
      if (posList.length > 1) {
        posList.forEach((p) => conflictIndices.add(p));
        if (!firstMessage) {
          const countWord = posList.length === 2 ? "two" : String(posList.length);
          firstMessage = `${label} has ${countWord} ${digit}s`;
        }
      }
    }
  };

  for (let r = 0; r < 9; r++) {
    const idxs: number[] = [];
    for (let c = 0; c < 9; c++) idxs.push(r * 9 + c);
    recordGroup(idxs, `Row ${r + 1}`);
  }
  for (let c = 0; c < 9; c++) {
    const idxs: number[] = [];
    for (let r = 0; r < 9; r++) idxs.push(r * 9 + c);
    recordGroup(idxs, `Column ${c + 1}`);
  }
  for (let br = 0; br < 3; br++) {
    for (let bc = 0; bc < 3; bc++) {
      const idxs: number[] = [];
      for (let r = 0; r < 3; r++) {
        for (let c = 0; c < 3; c++) idxs.push((br * 3 + r) * 9 + (bc * 3 + c));
      }
      recordGroup(idxs, `Box ${br * 3 + bc + 1}`);
    }
  }

  return { firstMessage, conflictIndices };
}

export const GRAND_PRIZE_USD = 1_000_000_000;
export const BOOK_OWNER_PER_PUZZLE_USD = 1_000;

export function validateOfficialSolutionAgainstClues(params: {
  startingGrid: string;
  solutionGrid: string;
}): { ok: true } | { ok: false; error: string } {
  const { startingGrid, solutionGrid } = params;

  if (!isValidGridStringLocal(startingGrid, true)) {
    return {
      ok: false,
      error: "Starting grid must be exactly 81 digits (0 for empty, 1–9 for clues).",
    };
  }
  if (!isSolvedGridValidLocal(solutionGrid)) {
    return {
      ok: false,
      error: "Official solution must be a complete, valid 9x9 Sudoku (digits 1–9, no duplicates).",
    };
  }
  if (!respectsGivenDigitsLocal(startingGrid, solutionGrid)) {
    return {
      ok: false,
      error: "Official solution does not match the given clues in the starting grid.",
    };
  }
  return { ok: true };
}

export interface SolutionImportRow {
  puzzleNumber: number;
  title?: string;
  startingGrid?: string;
  solutionGrid: string;
  opensAt?: string;
  closesAt?: string;
}

export function parseSolutionsImport(
  rawText: string,
  format: "json" | "csv"
): { ok: true; rows: SolutionImportRow[] } | { ok: false; error: string } {
  const trimmed = rawText.trim();
  if (!trimmed) {
    return { ok: false, error: "Import payload is empty." };
  }

  if (format === "json") {
    let parsed: unknown;
    try {
      parsed = JSON.parse(trimmed);
    } catch {
      return { ok: false, error: "Invalid JSON syntax." };
    }
    if (!Array.isArray(parsed)) {
      return { ok: false, error: "JSON import must be an array of puzzle objects." };
    }
    const rows: SolutionImportRow[] = [];
    for (let i = 0; i < parsed.length; i++) {
      const item = parsed[i] as Record<string, unknown>;
      const puzzleNumber = Number(item.puzzleNumber ?? item.puzzle_number ?? item.number);
      const solutionGrid = String(item.solutionGrid ?? item.solution_grid ?? item.solution ?? "").trim();
      if (!Number.isInteger(puzzleNumber) || puzzleNumber < 1 || puzzleNumber > 100) {
        return {
          ok: false,
          error: `Row ${i + 1}: puzzleNumber must be an integer between 1 and 100.`,
        };
      }
      rows.push({
        puzzleNumber,
        title: typeof item.title === "string" ? item.title.trim() : undefined,
        startingGrid:
          typeof (item.startingGrid ?? item.starting_grid) === "string"
            ? String(item.startingGrid ?? item.starting_grid).trim()
            : undefined,
        solutionGrid,
        opensAt:
          typeof (item.opensAt ?? item.opens_at) === "string"
            ? String(item.opensAt ?? item.opens_at).trim()
            : undefined,
        closesAt:
          typeof (item.closesAt ?? item.closes_at) === "string"
            ? String(item.closesAt ?? item.closes_at).trim()
            : undefined,
      });
    }
    return { ok: true, rows };
  }

  // CSV parser: expects header with puzzle_number,solution_grid (optional: starting_grid,title,opens_at,closes_at)
  const lines = trimmed
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length > 0);
  if (lines.length < 2) {
    return { ok: false, error: "CSV must include a header row and at least one data row." };
  }
  const headers = lines[0].split(",").map((h) => h.trim().toLowerCase());
  const numIdx = headers.findIndex((h) => ["puzzle_number", "puzzlenumber", "number"].includes(h));
  const solIdx = headers.findIndex((h) => ["solution_grid", "solutiongrid", "solution"].includes(h));
  const startIdx = headers.findIndex((h) => ["starting_grid", "startinggrid"].includes(h));
  const titleIdx = headers.findIndex((h) => h === "title");
  const openIdx = headers.findIndex((h) => ["opens_at", "opensat"].includes(h));
  const closeIdx = headers.findIndex((h) => ["closes_at", "closesat"].includes(h));

  if (numIdx === -1 || solIdx === -1) {
    return {
      ok: false,
      error: "CSV header must contain 'puzzle_number' and 'solution_grid' columns.",
    };
  }

  const rows: SolutionImportRow[] = [];
  for (let i = 1; i < lines.length; i++) {
    const cols = lines[i].split(",").map((c) => c.trim().replace(/^"|"$/g, ""));
    const puzzleNumber = Number(cols[numIdx]);
    if (!Number.isInteger(puzzleNumber) || puzzleNumber < 1 || puzzleNumber > 100) {
      return {
        ok: false,
        error: `CSV line ${i + 1}: puzzle_number must be an integer between 1 and 100.`,
      };
    }
    rows.push({
      puzzleNumber,
      solutionGrid: cols[solIdx] ?? "",
      startingGrid: startIdx !== -1 ? cols[startIdx] : undefined,
      title: titleIdx !== -1 ? cols[titleIdx] : undefined,
      opensAt: openIdx !== -1 ? cols[openIdx] : undefined,
      closesAt: closeIdx !== -1 ? cols[closeIdx] : undefined,
    });
  }
  return { ok: true, rows };
}

export interface PlayerMatchInput {
  userId: string;
  email: string;
  fullName: string | null;
  role: string;
  bookProofStatus: string;
  submissions: Array<{ puzzleNumber: number; currentGrid: string; status: string }>;
}

export interface ComputedWinnerRow {
  userId: string;
  playerEmail: string;
  playerName: string | null;
  roleAtMatch: string;
  matchedPuzzles: number[];
  matchedCount: number;
  grandPrizeEligible: boolean;
  perPuzzlePrizeUsd: number;
  totalPrizeUsd: number;
}

export function computeMatchResults(params: {
  solutionsByNumber: Map<number, string>;
  players: PlayerMatchInput[];
}): { winners: ComputedWinnerRow[]; totalSubmissionsChecked: number } {
  const winners: ComputedWinnerRow[] = [];
  let totalSubmissionsChecked = 0;

  for (const player of params.players) {
    const matched: number[] = [];
    for (const sub of player.submissions) {
      if (sub.status !== "submitted") continue;
      totalSubmissionsChecked += 1;
      const official = params.solutionsByNumber.get(sub.puzzleNumber);
      if (official && sub.currentGrid === official) {
        matched.push(sub.puzzleNumber);
      }
    }

    if (matched.length === 0) continue;
    matched.sort((a, b) => a - b);

    const isApprovedBookOwner =
      player.role === "book_owner" && player.bookProofStatus === "approved";
    const grandPrizeEligible = matched.length === 100;
    const perPuzzlePrizeUsd = isApprovedBookOwner
      ? matched.length * BOOK_OWNER_PER_PUZZLE_USD
      : 0;
    const totalPrizeUsd =
      perPuzzlePrizeUsd + (grandPrizeEligible ? GRAND_PRIZE_USD : 0);

    // Free players only appear in winners list if eligible for the $1B grand prize (all 100 matched).
    // Book owners appear if they matched at least 1 puzzle.
    if (grandPrizeEligible || isApprovedBookOwner) {
      winners.push({
        userId: player.userId,
        playerEmail: player.email,
        playerName: player.fullName,
        roleAtMatch: isApprovedBookOwner ? "book_owner" : "free_player",
        matchedPuzzles: matched,
        matchedCount: matched.length,
        grandPrizeEligible,
        perPuzzlePrizeUsd,
        totalPrizeUsd,
      });
    }
  }

  winners.sort(
    (a, b) =>
      b.totalPrizeUsd - a.totalPrizeUsd || b.matchedCount - a.matchedCount
  );

  return { winners, totalSubmissionsChecked };
}
