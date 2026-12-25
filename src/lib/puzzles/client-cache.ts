export interface CachedPuzzlePayload {
  puzzleNumber: number;
  title: string;
  startingGrid: string;
  currentGrid: string;
  status: "not_started" | "in_progress" | "submitted";
  solvingTimeMs: number;
  accumulatedMs: number;
}

const puzzleCache = new Map<number, CachedPuzzlePayload>();
const inFlight = new Set<number>();

export function getCachedPuzzle(puzzleNumber: number): CachedPuzzlePayload | null {
  return puzzleCache.get(puzzleNumber) ?? null;
}

export function setCachedPuzzle(payload: CachedPuzzlePayload): void {
  puzzleCache.set(payload.puzzleNumber, payload);
}

/**
 * Prefetches player-safe puzzle data (never official solutions) in the background
 * so switching Next/Previous feels instant.
 */
export function prefetchPuzzleData(puzzleNumber: number): void {
  if (puzzleNumber < 1 || puzzleNumber > 100) return;
  if (puzzleCache.has(puzzleNumber) || inFlight.has(puzzleNumber)) return;

  inFlight.add(puzzleNumber);
  fetch(`/api/puzzles/${puzzleNumber}`, { cache: "no-store" })
    .then(async (res) => {
      if (!res.ok) return;
      const data = (await res.json()) as Partial<CachedPuzzlePayload>;
      if (
        typeof data.puzzleNumber === "number" &&
        typeof data.startingGrid === "string" &&
        typeof data.currentGrid === "string"
      ) {
        puzzleCache.set(puzzleNumber, {
          puzzleNumber: data.puzzleNumber,
          title: data.title || `Puzzle ${data.puzzleNumber}`,
          startingGrid: data.startingGrid,
          currentGrid: data.currentGrid,
          status:
            data.status === "submitted"
              ? "submitted"
              : data.status === "in_progress"
              ? "in_progress"
              : "not_started",
          solvingTimeMs: data.solvingTimeMs ?? data.accumulatedMs ?? 0,
          accumulatedMs: data.accumulatedMs ?? data.solvingTimeMs ?? 0,
        });
      }
    })
    .catch(() => {
      // Prefetch failures are silent; normal navigation will still fetch.
    })
    .finally(() => {
      inFlight.delete(puzzleNumber);
    });
}
