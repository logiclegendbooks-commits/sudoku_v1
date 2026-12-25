import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { getCurrentProfile } from "@/lib/auth/session";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import {
  findGridConflicts,
  isValidGridString,
  respectsGivenDigits,
} from "@/lib/sudoku";
import { computeActiveTimerStep } from "@/lib/puzzles/timer";

// Strictly only currentGrid and optional sessionId. Client time values are ignored.
const submitSchema = z.object({
  currentGrid: z.string().length(81).regex(/^[1-9]{81}$/),
  sessionId: z.string().trim().min(8).max(80).optional(),
});

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ number: string }> }
) {
  const profile = await getCurrentProfile();
  if (!profile) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { number } = await context.params;
  const puzzleNumber = Number(number);
  if (!Number.isInteger(puzzleNumber) || puzzleNumber < 1 || puzzleNumber > 100) {
    return NextResponse.json({ error: "Invalid puzzle number." }, { status: 400 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const parsed = submitSchema.safeParse(body);
  if (!parsed.success || !isValidGridString(parsed.data.currentGrid, false)) {
    return NextResponse.json(
      { error: "Please fill in all 81 cells before submitting." },
      { status: 400 }
    );
  }

  const admin = createSupabaseAdminClient();
  const [{ data: puzzle }, { data: existing }, { data: official }] =
    await Promise.all([
      admin
        .from("puzzles")
        .select("puzzle_number, starting_grid, closes_at")
        .eq("puzzle_number", puzzleNumber)
        .maybeSingle(),
      admin
        .from("submissions")
        .select(
          "id, status, started_at, first_started_at, last_heartbeat_at, accumulated_ms, solving_time_ms, solving_time_seconds, active_session_id, heartbeat_count, ignored_gap_ms"
        )
        .eq("user_id", profile.id)
        .eq("puzzle_number", puzzleNumber)
        .maybeSingle(),
      // Server-only check against official_solutions (NEVER returned to the player!)
      admin
        .from("official_solutions")
        .select("solution_grid")
        .eq("puzzle_number", puzzleNumber)
        .maybeSingle(),
    ]);

  if (!puzzle) {
    return NextResponse.json({ error: "Puzzle not available yet." }, { status: 404 });
  }

  const serverNowMs = Date.now();
  if (Date.parse(puzzle.closes_at) <= serverNowMs) {
    return NextResponse.json({ error: "Submissions are closed." }, { status: 403 });
  }

  if (!respectsGivenDigits(puzzle.starting_grid, parsed.data.currentGrid)) {
    return NextResponse.json(
      { error: "Starting puzzle digits cannot be modified." },
      { status: 400 }
    );
  }

  const conflict = findGridConflicts(parsed.data.currentGrid);
  if (conflict.firstMessage) {
    return NextResponse.json(
      { error: `Please fix the rule check first: ${conflict.firstMessage}` },
      { status: 400 }
    );
  }

  if (existing?.status === "submitted") {
    return NextResponse.json(
      { error: "This puzzle has already been submitted." },
      { status: 409 }
    );
  }

  const isExactMatch = official?.solution_grid
    ? parsed.data.currentGrid === official.solution_grid
    : null;

  // Add the final bounded active interval and freeze solving_time_ms permanently
  const legacyMs = ((existing?.solving_time_seconds as number) ?? 0) * 1000;
  const currentAccumulatedMs =
    typeof existing?.accumulated_ms === "number" && existing.accumulated_ms > 0
      ? existing.accumulated_ms
      : legacyMs;

  const step = computeActiveTimerStep({
    state: {
      status: existing?.status === "in_progress" ? "in_progress" : "not_started",
      accumulatedMs: currentAccumulatedMs,
      lastHeartbeatMs: existing?.last_heartbeat_at
        ? Date.parse(existing.last_heartbeat_at as string)
        : null,
      firstStartedMs: existing?.first_started_at
        ? Date.parse(existing.first_started_at as string)
        : existing?.started_at
        ? Date.parse(existing.started_at as string)
        : null,
      activeSessionId: (existing?.active_session_id as string) ?? null,
      heartbeatCount: (existing?.heartbeat_count as number) ?? 0,
      ignoredGapMs: (existing?.ignored_gap_ms as number) ?? 0,
    },
    event: "heartbeat",
    sessionId: parsed.data.sessionId ?? null,
    serverNowMs,
    freeze: true,
  });

  const nowIso = new Date(serverNowMs).toISOString();
  const firstStartedIso = new Date(step.firstStartedMs).toISOString();
  const wallClockMs = Math.max(0, serverNowMs - step.firstStartedMs);

  const { error: upsertErr } = await admin.from("submissions").upsert(
    {
      user_id: profile.id,
      puzzle_number: puzzleNumber,
      current_grid: parsed.data.currentGrid,
      status: "submitted",
      started_at: existing?.started_at || firstStartedIso,
      first_started_at: firstStartedIso,
      last_saved_at: nowIso,
      last_heartbeat_at: null,
      submitted_at: nowIso,
      accumulated_ms: step.accumulatedMs,
      solving_time_ms: step.solvingTimeMs,
      solving_time_seconds: step.solvingTimeSeconds,
      wall_clock_ms: wallClockMs,
      heartbeat_count: step.heartbeatCount,
      ignored_gap_ms: step.ignoredGapMs,
      active_session_id: null,
      active_session_updated_at: nowIso,
      is_exact_match: isExactMatch,
    },
    { onConflict: "user_id,puzzle_number" }
  );

  if (upsertErr) {
    return NextResponse.json({ error: "Could not submit puzzle." }, { status: 500 });
  }

  // Intentionally do NOT include isExactMatch or solution_grid in the response!
  return NextResponse.json({
    ok: true,
    status: "submitted",
    submittedAt: nowIso,
    solvingTimeMs: step.solvingTimeMs,
    solvingTimeSeconds: step.solvingTimeSeconds,
  });
}
