import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { getCurrentProfile } from "@/lib/auth/session";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import {
  findGridConflicts,
  isValidGridString,
  respectsGivenDigits,
} from "@/lib/sudoku";

const submitSchema = z.object({
  currentGrid: z.string().length(81).regex(/^[1-9]{81}$/),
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
        .select("id, status, started_at, solving_time_seconds")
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

  const now = Date.now();
  if (Date.parse(puzzle.closes_at) <= now) {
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

  const nowIso = new Date(now).toISOString();
  const startedAtIso = existing?.started_at || nowIso;
  const solvingTimeSeconds = Math.max(
    existing?.solving_time_seconds ?? 0,
    Math.floor((now - Date.parse(startedAtIso)) / 1000)
  );

  const { error: upsertErr } = await admin.from("submissions").upsert(
    {
      user_id: profile.id,
      puzzle_number: puzzleNumber,
      current_grid: parsed.data.currentGrid,
      status: "submitted",
      started_at: startedAtIso,
      last_saved_at: nowIso,
      submitted_at: nowIso,
      solving_time_seconds: solvingTimeSeconds,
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
    solvingTimeSeconds,
  });
}
