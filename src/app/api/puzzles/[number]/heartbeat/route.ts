import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { getCurrentProfile } from "@/lib/auth/session";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { checkRateLimit } from "@/lib/rate-limit";
import { computeActiveTimerStep } from "@/lib/puzzles/timer";

export const dynamic = "force-dynamic";

// Strictly only sessionId and event are accepted. Any client time value is ignored.
const heartbeatSchema = z.object({
  sessionId: z.string().trim().min(8).max(80),
  event: z.enum(["claim", "heartbeat", "pause"]),
});

async function parseJsonOrBeacon(request: NextRequest): Promise<unknown> {
  const raw = await request.text();
  if (!raw) return null;
  try {
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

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

  try {
    const rl = await checkRateLimit("puzzleHeartbeat", profile.id);
    if (!rl.success) {
      return NextResponse.json(
        { error: "Too many heartbeat requests." },
        { status: 429, headers: { "Retry-After": String(rl.retryAfterSec) } }
      );
    }
  } catch (err) {
    console.error("[heartbeat] Rate limiter error:", err);
    return NextResponse.json(
      { error: "Timer service temporarily unavailable." },
      { status: 503 }
    );
  }

  const body = await parseJsonOrBeacon(request);
  const parsed = heartbeatSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid heartbeat payload." }, { status: 400 });
  }

  const { sessionId, event } = parsed.data;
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
        "id, current_grid, status, started_at, first_started_at, last_heartbeat_at, accumulated_ms, solving_time_ms, solving_time_seconds, active_session_id, heartbeat_count, ignored_gap_ms"
      )
      .eq("user_id", profile.id)
      .eq("puzzle_number", puzzleNumber)
      .maybeSingle(),
  ]);

  if (!puzzle) {
    return NextResponse.json({ error: "Puzzle not available yet." }, { status: 404 });
  }

  const serverNowMs = Date.now();
  const legacyMs = ((existing?.solving_time_seconds as number) ?? 0) * 1000;
  const currentAccumulatedMs =
    typeof existing?.accumulated_ms === "number" && existing.accumulated_ms > 0
      ? existing.accumulated_ms
      : legacyMs;
  const currentStatus =
    existing?.status === "submitted"
      ? "submitted"
      : existing?.status === "in_progress"
      ? "in_progress"
      : "not_started";

  const step = computeActiveTimerStep({
    state: {
      status: currentStatus,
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
    event,
    sessionId,
    serverNowMs,
  });

  if (step.isFrozen) {
    return NextResponse.json(
      {
        ok: true,
        accepted: false,
        isFrozen: true,
        accumulatedMs: step.accumulatedMs,
        solvingTimeMs: step.solvingTimeMs,
        serverNowMs,
      },
      { headers: { "Cache-Control": "no-store" } }
    );
  }

  // Only write when this tab was accepted (never let a stale background tab overwrite active state)
  if (step.accepted) {
    const nowIso = new Date(serverNowMs).toISOString();
    const firstStartedIso = new Date(step.firstStartedMs).toISOString();
    const lastHeartbeatIso =
      step.lastHeartbeatMs !== null
        ? new Date(step.lastHeartbeatMs).toISOString()
        : null;

    if (existing?.id) {
      await admin
        .from("submissions")
        .update({
          accumulated_ms: step.accumulatedMs,
          solving_time_ms: step.solvingTimeMs,
          solving_time_seconds: step.solvingTimeSeconds,
          last_heartbeat_at: lastHeartbeatIso,
          first_started_at: firstStartedIso,
          active_session_id: step.activeSessionId,
          active_session_updated_at: nowIso,
          heartbeat_count: step.heartbeatCount,
          ignored_gap_ms: step.ignoredGapMs,
        })
        .eq("id", existing.id)
        .eq("status", "in_progress");
    } else {
      await admin.from("submissions").upsert(
        {
          user_id: profile.id,
          puzzle_number: puzzleNumber,
          current_grid: puzzle.starting_grid,
          status: "in_progress",
          started_at: firstStartedIso,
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
    }
  }

  return NextResponse.json(
    {
      ok: true,
      accepted: step.accepted,
      isFrozen: false,
      accumulatedMs: step.accumulatedMs,
      solvingTimeMs: step.solvingTimeMs,
      serverNowMs,
    },
    { headers: { "Cache-Control": "no-store" } }
  );
}
