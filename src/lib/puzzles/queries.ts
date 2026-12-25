import "server-only";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { SITE_CONFIG } from "@/config/site";

export interface PuzzleSummary {
  puzzleNumber: number;
  title: string;
  difficulty: string;
  opensAt: string;
  closesAt: string;
  available: boolean;
  status: "not_started" | "in_progress" | "submitted";
  solvingTimeSeconds: number;
  submittedAt: string | null;
}

export async function getPlayerPuzzleSummaries(userId: string): Promise<PuzzleSummary[]> {
  const admin = createSupabaseAdminClient();

  const [{ data: puzzles }, { data: submissions }] = await Promise.all([
    admin
      .from("puzzles")
      .select("puzzle_number, title, difficulty, opens_at, closes_at")
      .order("puzzle_number", { ascending: true }),
    admin
      .from("submissions")
      .select("puzzle_number, status, solving_time_seconds, submitted_at")
      .eq("user_id", userId),
  ]);

  const puzzleMap = new Map(
    (puzzles ?? []).map((p) => [p.puzzle_number as number, p])
  );
  const subMap = new Map(
    (submissions ?? []).map((s) => [s.puzzle_number as number, s])
  );

  const summaries: PuzzleSummary[] = [];
  for (let num = 1; num <= 100; num++) {
    const p = puzzleMap.get(num);
    const s = subMap.get(num);
    const status =
      s?.status === "submitted"
        ? "submitted"
        : s?.status === "in_progress"
        ? "in_progress"
        : "not_started";

    summaries.push({
      puzzleNumber: num,
      title: p?.title || `Puzzle ${num}`,
      difficulty: p?.difficulty || "standard",
      opensAt: p?.opens_at || `${SITE_CONFIG.launchDateIso}T00:00:00+05:30`,
      closesAt: p?.closes_at || SITE_CONFIG.contestCloseIso,
      available: Boolean(p),
      status,
      solvingTimeSeconds: s?.solving_time_seconds ?? 0,
      submittedAt: s?.submitted_at ?? null,
    });
  }

  return summaries;
}

export async function getPlayerSubmittedCount(userId: string): Promise<number> {
  const admin = createSupabaseAdminClient();
  const { count } = await admin
    .from("submissions")
    .select("id", { count: "exact", head: true })
    .eq("user_id", userId)
    .eq("status", "submitted");
  return count ?? 0;
}

export async function getPlayerPuzzleDetail(userId: string, puzzleNumber: number) {
  const admin = createSupabaseAdminClient();

  const [{ data: puzzle }, { data: submission }] = await Promise.all([
    admin
      .from("puzzles")
      .select("puzzle_number, title, starting_grid, difficulty, opens_at, closes_at")
      .eq("puzzle_number", puzzleNumber)
      .maybeSingle(),
    admin
      .from("submissions")
      .select(
        "current_grid, status, started_at, first_started_at, last_saved_at, submitted_at, solving_time_seconds, solving_time_ms, accumulated_ms"
      )
      .eq("user_id", userId)
      .eq("puzzle_number", puzzleNumber)
      .maybeSingle(),
  ]);

  if (!puzzle) return null;

  const legacyMs = ((submission?.solving_time_seconds as number) ?? 0) * 1000;
  const accumulatedMs =
    typeof submission?.accumulated_ms === "number" && submission.accumulated_ms > 0
      ? submission.accumulated_ms
      : legacyMs;
  const solvingTimeMs =
    typeof submission?.solving_time_ms === "number" && submission.solving_time_ms > 0
      ? submission.solving_time_ms
      : accumulatedMs;

  return {
    puzzleNumber: puzzle.puzzle_number as number,
    title: (puzzle.title as string) || `Puzzle ${puzzle.puzzle_number}`,
    difficulty: (puzzle.difficulty as string) || "standard",
    startingGrid: puzzle.starting_grid as string,
    opensAt: puzzle.opens_at as string,
    closesAt: puzzle.closes_at as string,
    currentGrid: (submission?.current_grid as string) || (puzzle.starting_grid as string),
    status:
      submission?.status === "submitted"
        ? ("submitted" as const)
        : submission?.status === "in_progress"
        ? ("in_progress" as const)
        : ("not_started" as const),
    startedAt: (submission?.started_at as string) ?? null,
    firstStartedAt: (submission?.first_started_at as string) ?? (submission?.started_at as string) ?? null,
    lastSavedAt: (submission?.last_saved_at as string) ?? null,
    submittedAt: (submission?.submitted_at as string) ?? null,
    solvingTimeSeconds: Math.floor(solvingTimeMs / 1000),
    solvingTimeMs,
    accumulatedMs,
  };
}
