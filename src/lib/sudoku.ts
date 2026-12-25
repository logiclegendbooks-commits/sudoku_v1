export interface GridConflict {
  message: string;
  indices: number[];
}

export function isValidGridString(grid: string, allowZeros = true): boolean {
  if (typeof grid !== "string" || grid.length !== 81) return false;
  return allowZeros ? /^[0-9]{81}$/.test(grid) : /^[1-9]{81}$/.test(grid);
}

/**
 * Ensures every non-zero given digit from `startingGrid` is unchanged in `currentGrid`.
 */
export function respectsGivenDigits(startingGrid: string, currentGrid: string): boolean {
  if (!isValidGridString(startingGrid, true) || !isValidGridString(currentGrid, true)) {
    return false;
  }
  for (let i = 0; i < 81; i++) {
    if (startingGrid[i] !== "0" && startingGrid[i] !== currentGrid[i]) {
      return false;
    }
  }
  return true;
}

/**
 * Returns the first duplicate-digit rule conflict (row, column, or 3x3 box)
 * plus all conflicting cell indices so the UI can highlight them in red.
 */
export function findGridConflicts(grid: string): {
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

  // Rows
  for (let r = 0; r < 9; r++) {
    const idxs: number[] = [];
    for (let c = 0; c < 9; c++) idxs.push(r * 9 + c);
    recordGroup(idxs, `Row ${r + 1}`);
  }

  // Columns
  for (let c = 0; c < 9; c++) {
    const idxs: number[] = [];
    for (let r = 0; r < 9; r++) idxs.push(r * 9 + c);
    recordGroup(idxs, `Column ${c + 1}`);
  }

  // 3x3 Boxes
  for (let br = 0; br < 3; br++) {
    for (let bc = 0; bc < 3; bc++) {
      const idxs: number[] = [];
      for (let r = 0; r < 3; r++) {
        for (let c = 0; c < 3; c++) {
          idxs.push((br * 3 + r) * 9 + (bc * 3 + c));
        }
      }
      recordGroup(idxs, `Box ${br * 3 + bc + 1}`);
    }
  }

  return { firstMessage, conflictIndices };
}

export function countDigits(grid: string): Record<string, number> {
  const counts: Record<string, number> = {
    "1": 0,
    "2": 0,
    "3": 0,
    "4": 0,
    "5": 0,
    "6": 0,
    "7": 0,
    "8": 0,
    "9": 0,
  };
  for (let i = 0; i < grid.length; i++) {
    const ch = grid[i];
    if (ch >= "1" && ch <= "9") {
      counts[ch] += 1;
    }
  }
  return counts;
}

export function isSolvedGridValid(grid: string): boolean {
  if (!isValidGridString(grid, false)) return false;
  return findGridConflicts(grid).firstMessage === null;
}

export function formatDuration(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const hrs = Math.floor(safe / 3600);
  const mins = Math.floor((safe % 3600) / 60);
  const secs = safe % 60;
  if (hrs > 0) {
    return `${hrs}:${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
  }
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}
