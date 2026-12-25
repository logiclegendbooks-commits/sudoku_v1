import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { getCurrentProfile } from "@/lib/auth/session";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { checkRateLimit } from "@/lib/rate-limit";
import { isValidGridString, respectsGivenDigits } from "@/lib/sudoku";
import { computeActiveTimerStep } from "@/lib/puzzles/timer";

// Strictly only currentGrid and optional sessionId. Client time values are ignored.
const saveSchema = z.object({
  currentGrid: z.string().length(81).regex(/^[0-9]{81}$/),
  sessionId: z.string().trim().min(8).max(80).optional(),
});

async function handleSave(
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

  try {
    const rl = await checkRateLimit("puzzleSave", profile.id);
    if (!rl.success) {
      return NextResponse.json(
        { error: "Too many save requests. Please wait a moment." },
        { status: 429, headers: { "Retry-After": String(rl.retryAfterSec) } }
      );
    }
  } catch (err) {
    console.error("[save] Rate limiter error:", err);
    return NextResponse.json(
      { error: "Save service temporarily unavailable." },
      { status: 503 }
    );
  }

  let body: unknown;
  try {
    const raw = await request.text();
    body = JSON.parse(raw);
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const parsed = saveSchema.safeParse(body);
  if (!parsed.success || !isValidGridString(parsed.data.currentGrid, true)) {
    return NextResponse.json({ error: "Invalid Sudoku grid." }, { status: 400 });
  }

  const admin = createSupabaseAdminClient();
  const [{ data: puzzle }, { data: existing }] = await Promise.all([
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

  if (existing?.status === "submitted") {
    return NextResponse.json(
      { error: "This puzzle has already been submitted." },
      { status: 409 }
    );
  }

  // Advance active time strictly on the server (bounded to <= 7000 ms, respects active tab lock)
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
  });

  const nowIso = new Date(serverNowMs).toISOString();
  const firstStartedIso = new Date(step.firstStartedMs).toISOString();
  const lastHeartbeatIso =
    step.lastHeartbeatMs !== null ? new Date(step.lastHeartbeatMs).toISOString() : null;

  const { error: upsertErr } = await admin.from("submissions").upsert(
    {
      user_id: profile.id,
      puzzle_number: puzzleNumber,
      current_grid: parsed.data.currentGrid,
      status: "in_progress",
      started_at: existing?.started_at || firstStartedIso,
      first_started_at: firstStartedIso,
      last_saved_at: nowIso,
      last_heartbeat_at: lastHeartbeatIso,
      accumulated_ms: step.accumulatedMs,
      solving_time_ms: step.solvingTimeMs,
      solving_time_seconds: step.solvingTimeSeconds,
      active_session_id: step.activeSessionId,
      active_session_updated_at: nowIso,
      heartbeat_count: step.heartbeatCount,
      ignored_gap_ms: step.ignoredGapMs,
    },
    { onConflict: "user_id,puzzle_number" }
  );

  if (upsertErr) {
    return NextResponse.json({ error: "Could not save progress." }, { status: 500 });
  }

  return NextResponse.json({
    ok: true,
    savedAt: nowIso,
    accumulatedMs: step.accumulatedMs,
    solvingTimeMs: step.solvingTimeMs,
    solvingTimeSeconds: step.solvingTimeSeconds,
    serverNowMs,
  });
}

export async function PUT(
  request: NextRequest,
  context: { params: Promise<{ number: string }> }
) {
  return handleSave(request, context);
}

// POST alias so navigator.sendBeacon can flush autosave when leaving the page
export async function POST(
  request: NextRequest,
  context: { params: Promise<{ number: string }> }
) {
  return handleSave(request, context);
}
