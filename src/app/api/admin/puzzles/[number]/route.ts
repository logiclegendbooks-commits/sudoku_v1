import crypto from "crypto";
import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { requireAdminApi } from "@/lib/admin/session";
import { logAdminAction } from "@/lib/admin/audit";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { getResultsDeclared } from "@/lib/settings/site-flags";
import { validateOfficialSolutionAgainstClues } from "@/lib/admin/matching";
import { isValidGridString } from "@/lib/sudoku";
import { getClientIp } from "@/lib/auth/events";

export const dynamic = "force-dynamic";

function shortSolutionHash(solutionGrid: string): string {
  return crypto.createHash("sha256").update(solutionGrid).digest("hex").slice(0, 12);
}

const updateSchema = z.object({
  title: z.string().trim().min(1).max(120).optional(),
  startingGrid: z.string().trim(),
  solutionGrid: z.string().trim().optional(),
  opensAt: z.string().trim().nullable().optional(),
  closesAt: z.string().trim().nullable().optional(),
  confirmSubmittedEdit: z.boolean().optional(),
});

export async function PUT(
  request: NextRequest,
  context: { params: Promise<{ number: string }> }
) {
  const auth = await requireAdminApi(request);
  if (!auth.ok) return auth.response;

  // Hard lock: no edits allowed after results are declared
  if (await getResultsDeclared()) {
    return NextResponse.json(
      { error: "Results have been declared. Puzzles and official solutions are locked." },
      { status: 409 }
    );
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

  const parsed = updateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid puzzle payload." },
      { status: 400 }
    );
  }

  const {
    title,
    startingGrid,
    solutionGrid,
    opensAt,
    closesAt,
    confirmSubmittedEdit,
  } = parsed.data;

  if (!isValidGridString(startingGrid, true)) {
    return NextResponse.json(
      { error: "Starting grid must be exactly 81 digits (0 for empty, 1–9 for clues)." },
      { status: 400 }
    );
  }

  const hasSolution = Boolean(solutionGrid && solutionGrid.length > 0);
  if (hasSolution) {
    const check = validateOfficialSolutionAgainstClues({
      startingGrid,
      solutionGrid: solutionGrid!,
    });
    if (!check.ok) {
      return NextResponse.json({ error: check.error }, { status: 400 });
    }
  }

  const db = createSupabaseAdminClient();
  const { count: submissionCount } = await db
    .from("submissions")
    .select("id", { count: "exact", head: true })
    .eq("puzzle_number", puzzleNumber)
    .eq("status", "submitted");

  if ((submissionCount ?? 0) > 0 && !confirmSubmittedEdit) {
    return NextResponse.json(
      {
        error: `${submissionCount} player(s) have already submitted Puzzle ${puzzleNumber}. Please confirm before saving changes.`,
        requiresConfirmation: true,
        submissionCount: submissionCount ?? 0,
      },
      { status: 409 }
    );
  }

  const { error: pErr } = await db.from("puzzles").upsert(
    {
      puzzle_number: puzzleNumber,
      title: title || `Puzzle ${puzzleNumber}`,
      starting_grid: startingGrid,
      opens_at: opensAt || new Date("2026-12-23T00:00:00+05:30").toISOString(),
      closes_at: closesAt || new Date("2027-06-01T23:59:00+05:30").toISOString(),
    },
    { onConflict: "puzzle_number" }
  );

  if (pErr) {
    console.error("[admin/puzzles] Puzzle upsert failed:", pErr);
    return NextResponse.json({ error: "Could not save puzzle." }, { status: 500 });
  }

  let solutionHash: string | null = null;
  if (hasSolution) {
    solutionHash = shortSolutionHash(solutionGrid!);
    const { error: sErr } = await db.from("official_solutions").upsert(
      {
        puzzle_number: puzzleNumber,
        solution_grid: solutionGrid!,
      },
      { onConflict: "puzzle_number" }
    );
    if (sErr) {
      console.error("[admin/puzzles] Solution upsert failed:", sErr);
      return NextResponse.json({ error: "Could not save official solution." }, { status: 500 });
    }
  }

  // Never log the full official solution in the audit log — store only a short SHA-256 hash.
  await logAdminAction({
    adminEmail: auth.admin.email,
    action: "puzzle_updated",
    targetType: "puzzle",
    targetId: String(puzzleNumber),
    details: {
      hasSolution,
      solutionHash,
      gridHash: shortSolutionHash(startingGrid),
      submissionCountAtEdit: submissionCount ?? 0,
    },
    ip: getClientIp(request),
  });

  return NextResponse.json({
    ok: true,
    puzzleNumber,
    solutionHash,
    submissionCount: submissionCount ?? 0,
  });
}
