import crypto from "crypto";
import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { requireAdminApi } from "@/lib/admin/session";
import { logAdminAction } from "@/lib/admin/audit";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { getResultsDeclared } from "@/lib/settings/site-flags";
import {
  parseSolutionsImport,
  validateOfficialSolutionAgainstClues,
} from "@/lib/admin/matching";
import { isValidGridString } from "@/lib/sudoku";
import { getClientIp } from "@/lib/auth/events";

export const dynamic = "force-dynamic";

function shortHash(value: string): string {
  return crypto.createHash("sha256").update(value).digest("hex").slice(0, 12);
}

const schema = z.object({
  format: z.enum(["json", "csv"]),
  rawText: z.string().min(1),
  dryRun: z.boolean().default(true),
});

export async function POST(request: NextRequest) {
  const auth = await requireAdminApi(request);
  if (!auth.ok) return auth.response;

  if (await getResultsDeclared()) {
    return NextResponse.json(
      { error: "Results have been declared. Bulk imports are locked." },
      { status: 409 }
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid import request." }, { status: 400 });
  }

  const parsedRows = parseSolutionsImport(parsed.data.rawText, parsed.data.format);
  if (!parsedRows.ok) {
    return NextResponse.json({ error: parsedRows.error }, { status: 400 });
  }

  const db = createSupabaseAdminClient();
  const { data: existingPuzzles } = await db
    .from("puzzles")
    .select("puzzle_number, starting_grid");
  const existingMap = new Map(
    (existingPuzzles || []).map((p) => [p.puzzle_number as number, p.starting_grid as string])
  );

  const errors: Array<{ puzzleNumber: number; error: string }> = [];
  const validRows: typeof parsedRows.rows = [];

  for (const row of parsedRows.rows) {
    const startGrid = row.startingGrid || existingMap.get(row.puzzleNumber) || "";
    if (!startGrid) {
      errors.push({
        puzzleNumber: row.puzzleNumber,
        error: "Missing starting_grid (not found in DB or import row).",
      });
      continue;
    }
    if (!isValidGridString(startGrid, true)) {
      errors.push({
        puzzleNumber: row.puzzleNumber,
        error: "Invalid starting_grid format (must be 81 digits 0–9).",
      });
      continue;
    }
    const check = validateOfficialSolutionAgainstClues({
      startingGrid: startGrid,
      solutionGrid: row.solutionGrid,
    });
    if (!check.ok) {
      errors.push({ puzzleNumber: row.puzzleNumber, error: check.error });
      continue;
    }
    validRows.push({ ...row, startingGrid: startGrid });
  }

  if (parsed.data.dryRun || errors.length > 0) {
    return NextResponse.json({
      dryRun: true,
      validCount: validRows.length,
      errorCount: errors.length,
      errors,
    });
  }

  const defaultOpen = new Date("2026-12-23T00:00:00+05:30").toISOString();
  const defaultClose = new Date("2027-06-01T23:59:00+05:30").toISOString();

  // Batch upserts in parallel (2 DB round trips instead of up to 200 sequential ones)
  const puzzlePayload = validRows.map((row) => ({
    puzzle_number: row.puzzleNumber,
    title: row.title || `Puzzle ${row.puzzleNumber}`,
    starting_grid: row.startingGrid!,
    opens_at: row.opensAt || defaultOpen,
    closes_at: row.closesAt || defaultClose,
  }));
  const solutionPayload = validRows.map((row) => ({
    puzzle_number: row.puzzleNumber,
    solution_grid: row.solutionGrid,
  }));

  const [pRes, sRes] = await Promise.all([
    db.from("puzzles").upsert(puzzlePayload, { onConflict: "puzzle_number" }),
    db
      .from("official_solutions")
      .upsert(solutionPayload, { onConflict: "puzzle_number" }),
  ]);

  if (pRes.error || sRes.error) {
    console.error("[admin/puzzles/import] Batch upsert error:", pRes.error || sRes.error);
    return NextResponse.json({ error: "Could not import validated rows." }, { status: 500 });
  }

  // Store only short hashes — never full solutions — in the audit log
  await logAdminAction({
    adminEmail: auth.admin.email,
    action: "solutions_imported",
    targetType: "puzzle_import",
    details: {
      format: parsed.data.format,
      importedCount: validRows.length,
      puzzleNumbers: validRows.map((r) => r.puzzleNumber),
      solutionBatchHash: shortHash(
        validRows.map((r) => `${r.puzzleNumber}:${r.solutionGrid}`).join("|")
      ),
    },
    ip: getClientIp(request),
  });

  return NextResponse.json({
    ok: true,
    dryRun: false,
    importedCount: validRows.length,
  });
}
