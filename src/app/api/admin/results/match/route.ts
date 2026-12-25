import { NextResponse, type NextRequest } from "next/server";
import { requireAdminApi } from "@/lib/admin/session";
import { logAdminAction } from "@/lib/admin/audit";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { getResultsDeclared } from "@/lib/settings/site-flags";
import { computeMatchResults, type PlayerMatchInput } from "@/lib/admin/matching";
import { getClientIp } from "@/lib/auth/events";

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  const auth = await requireAdminApi(request);
  if (!auth.ok) return auth.response;

  if (await getResultsDeclared()) {
    return NextResponse.json(
      { error: "Results are already declared and locked." },
      { status: 409 }
    );
  }

  const db = createSupabaseAdminClient();
  const [solutionsRes, subsRes] = await Promise.all([
    db.from("official_solutions").select("puzzle_number, solution_grid"),
    db
      .from("submissions")
      .select("user_id, puzzle_number, current_grid, status")
      .eq("status", "submitted"),
  ]);

  const submittedUserIds = Array.from(
    new Set((subsRes.data || []).map((s) => s.user_id as string))
  );
  const profilesRes =
    submittedUserIds.length > 0
      ? await db
          .from("profiles")
          .select("id, email, full_name, role, book_proof_status")
          .in("id", submittedUserIds)
      : { data: [] };

  const solutionsByNumber = new Map<number, string>();
  for (const s of solutionsRes.data || []) {
    solutionsByNumber.set(s.puzzle_number as number, s.solution_grid as string);
  }

  if (solutionsByNumber.size === 0) {
    return NextResponse.json(
      { error: "No official solutions have been entered yet." },
      { status: 400 }
    );
  }

  const subsByUser = new Map<
    string,
    Array<{ puzzleNumber: number; currentGrid: string; status: string }>
  >();
  for (const sub of subsRes.data || []) {
    const uid = sub.user_id as string;
    const list = subsByUser.get(uid) || [];
    list.push({
      puzzleNumber: sub.puzzle_number as number,
      currentGrid: sub.current_grid as string,
      status: sub.status as string,
    });
    subsByUser.set(uid, list);
  }

  const players: PlayerMatchInput[] = (profilesRes.data || []).map((p) => ({
    userId: p.id as string,
    email: p.email as string,
    fullName: (p.full_name as string) || null,
    role: p.role as string,
    bookProofStatus: p.book_proof_status as string,
    submissions: subsByUser.get(p.id as string) || [],
  }));

  const { winners, totalSubmissionsChecked } = computeMatchResults({
    solutionsByNumber,
    players,
  });

  const { data: run, error: runErr } = await db
    .from("result_runs")
    .insert({
      run_by: auth.admin.email,
      total_solutions_present: solutionsByNumber.size,
      total_submissions_checked: totalSubmissionsChecked,
      total_winners: winners.length,
      status: "draft",
    })
    .select("id")
    .single();

  if (runErr || !run) {
    return NextResponse.json({ error: "Could not save match run." }, { status: 500 });
  }

  if (winners.length > 0) {
    await db.from("result_winners").insert(
      winners.map((w) => ({
        run_id: run.id,
        user_id: w.userId,
        player_email: w.playerEmail,
        player_name: w.playerName,
        role_at_match: w.roleAtMatch,
        matched_puzzles: w.matchedPuzzles,
        matched_count: w.matchedCount,
        grand_prize_eligible: w.grandPrizeEligible,
        per_puzzle_prize_usd: w.perPuzzlePrizeUsd,
        total_prize_usd: w.totalPrizeUsd,
        verification_status: "pending",
      }))
    );
  }

  await logAdminAction({
    adminEmail: auth.admin.email,
    action: "match_run_executed",
    targetType: "result_run",
    targetId: run.id as string,
    details: {
      solutionsCount: solutionsByNumber.size,
      submissionsChecked: totalSubmissionsChecked,
      winnersCount: winners.length,
    },
    ip: getClientIp(request),
  });

  return NextResponse.json({
    ok: true,
    runId: run.id,
    winnersCount: winners.length,
    totalSubmissionsChecked,
  });
}
