import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { getCurrentProfile } from "@/lib/auth/session";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { isValidGridString, respectsGivenDigits } from "@/lib/sudoku";

const saveSchema = z.object({
  currentGrid: z.string().length(81).regex(/^[0-9]{81}$/),
});

export async function PUT(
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
      .select("id, status, started_at, solving_time_seconds")
      .eq("user_id", profile.id)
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

  if (existing?.status === "submitted") {
    return NextResponse.json(
      { error: "This puzzle has already been submitted." },
      { status: 409 }
    );
  }

  const nowIso = new Date(now).toISOString();
  const startedAtIso = existing?.started_at || nowIso;
  // Server-authoritative solving time (seconds elapsed since player started this puzzle)
  const serverElapsedSeconds = Math.max(
    existing?.solving_time_seconds ?? 0,
    Math.floor((now - Date.parse(startedAtIso)) / 1000)
  );

  const { error: upsertErr } = await admin.from("submissions").upsert(
    {
      user_id: profile.id,
      puzzle_number: puzzleNumber,
      current_grid: parsed.data.currentGrid,
      status: "in_progress",
      started_at: startedAtIso,
      last_saved_at: nowIso,
      solving_time_seconds: serverElapsedSeconds,
    },
    { onConflict: "user_id,puzzle_number" }
  );

  if (upsertErr) {
    return NextResponse.json({ error: "Could not save progress." }, { status: 500 });
  }

  return NextResponse.json({
    ok: true,
    savedAt: nowIso,
    solvingTimeSeconds: serverElapsedSeconds,
  });
}
