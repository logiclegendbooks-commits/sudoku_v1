import { NextResponse } from "next/server";
import { requireAdminApi } from "@/lib/admin/session";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { getResultsDeclared } from "@/lib/settings/site-flags";
import { validateOfficialSolutionAgainstClues } from "@/lib/admin/matching";

export const dynamic = "force-dynamic";

export async function GET() {
  const auth = await requireAdminApi();
  if (!auth.ok) return auth.response;

  const db = createSupabaseAdminClient();
  const [puzzlesRes, solutionsRes, submittedRes, resultsDeclared] =
    await Promise.all([
      db
        .from("puzzles")
        .select("puzzle_number, title, starting_grid, opens_at, closes_at")
        .order("puzzle_number", { ascending: true }),
      db
        .from("official_solutions")
        .select("puzzle_number, solution_grid")
        .order("puzzle_number", { ascending: true }),
      db
        .from("submissions")
        .select("puzzle_number")
        .eq("status", "submitted"),
      getResultsDeclared(),
    ]);

  const puzzleMap = new Map(
    (puzzlesRes.data || []).map((r) => [r.puzzle_number as number, r])
  );
  const solutionMap = new Map(
    (solutionsRes.data || []).map((s) => [
      s.puzzle_number as number,
      s.solution_grid as string,
    ])
  );
  const submissionCountMap = new Map<number, number>();
  for (const row of submittedRes.data || []) {
    const num = row.puzzle_number as number;
    submissionCountMap.set(num, (submissionCountMap.get(num) ?? 0) + 1);
  }

  const items = Array.from({ length: 100 }, (_, i) => {
    const num = i + 1;
    const p = puzzleMap.get(num);
    const startingGrid = (p?.starting_grid as string) || "";
    const solutionGrid = solutionMap.get(num) || "";
    const hasGrid = startingGrid.length === 81 && /[1-9]/.test(startingGrid);
    const hasSolution = solutionGrid.length === 81;
    const bothValid =
      hasGrid &&
      hasSolution &&
      validateOfficialSolutionAgainstClues({ startingGrid, solutionGrid }).ok;

    return {
      puzzleNumber: num,
      title: (p?.title as string) || `Puzzle ${num}`,
      startingGrid,
      solutionGrid,
      opensAt: (p?.opens_at as string) || null,
      closesAt: (p?.closes_at as string) || null,
      configured: hasGrid,
      hasSolution,
      bothValid,
      submissionCount: submissionCountMap.get(num) ?? 0,
    };
  });

  return NextResponse.json(
    {
      puzzles: items,
      solutionsCount: solutionMap.size,
      bothValidCount: items.filter((i) => i.bothValid).length,
      resultsDeclared,
    },
    {
      headers: {
        "X-Robots-Tag": "noindex, nofollow, noarchive",
        "Cache-Control": "no-store",
      },
    }
  );
}
