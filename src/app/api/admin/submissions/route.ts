import { NextResponse, type NextRequest } from "next/server";
import { requireAdminApi } from "@/lib/admin/session";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { SITE_CONFIG } from "@/config/site";
import { evaluateTimingIntegrity } from "@/lib/puzzles/timer";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const auth = await requireAdminApi(request);
  if (!auth.ok) return auth.response;

  const q = (request.nextUrl.searchParams.get("q") || "").trim().toLowerCase();
  const statusFilter = request.nextUrl.searchParams.get("status") || "all";
  const puzzleFilter = Number(request.nextUrl.searchParams.get("puzzle") || "0");

  const db = createSupabaseAdminClient();
  let query = db
    .from("submissions")
    .select(
      "id, user_id, puzzle_number, status, solving_time_seconds, solving_time_ms, wall_clock_ms, heartbeat_count, ignored_gap_ms, submitted_at, updated_at"
    )
    .order("updated_at", { ascending: false })
    .limit(500);

  if (["submitted", "in_progress"].includes(statusFilter)) {
    query = query.eq("status", statusFilter);
  }
  if (Number.isInteger(puzzleFilter) && puzzleFilter >= 1 && puzzleFilter <= 100) {
    query = query.eq("puzzle_number", puzzleFilter);
  }

  const { data: rows } = await query;
  const subs = rows || [];
  const userIds = Array.from(new Set(subs.map((s) => s.user_id as string)));

  const { data: profiles } = await db
    .from("profiles")
    .select("id, email, full_name, role, country_code")
    .in("id", userIds.length > 0 ? userIds : ["00000000-0000-0000-0000-000000000000"]);

  const profileMap = new Map((profiles || []).map((p) => [p.id as string, p]));

  const items = subs
    .map((s) => {
      const p = profileMap.get(s.user_id as string);
      const solvingTimeMs =
        typeof s.solving_time_ms === "number" && s.solving_time_ms > 0
          ? s.solving_time_ms
          : ((s.solving_time_seconds as number) ?? 0) * 1000;
      const wallClockMs =
        typeof s.wall_clock_ms === "number" ? s.wall_clock_ms : null;
      const heartbeatCount = (s.heartbeat_count as number) ?? 0;
      const ignoredGapMs = (s.ignored_gap_ms as number) ?? 0;

      const timingCheck = evaluateTimingIntegrity({
        status: s.status as string,
        solvingTimeMs,
        wallClockMs,
        heartbeatCount,
        ignoredGapMs,
        minReasonableSolveMs: SITE_CONFIG.minReasonableSolveMs,
        timingGapMinIgnoredMs: SITE_CONFIG.timingGapMinIgnoredMs,
        timingGapRatioThreshold: SITE_CONFIG.timingGapRatioThreshold,
      });

      return {
        id: s.id,
        userId: s.user_id,
        playerEmail: (p?.email as string) || "Unknown",
        playerName: (p?.full_name as string) || "",
        role: (p?.role as string) || "free_player",
        countryCode: (p?.country_code as string) || "",
        puzzleNumber: s.puzzle_number as number,
        status: s.status as string,
        solvingTimeSeconds: Math.floor(solvingTimeMs / 1000),
        solvingTimeMs,
        wallClockMs,
        heartbeatCount,
        ignoredGapMs,
        timingCheck,
        submittedAt: (s.submitted_at as string) || null,
        updatedAt: (s.updated_at as string) || null,
      };
    })
    .filter((item) => {
      if (!q) return true;
      return (
        item.playerEmail.toLowerCase().includes(q) ||
        item.playerName.toLowerCase().includes(q) ||
        String(item.puzzleNumber) === q
      );
    });

  return NextResponse.json(
    { submissions: items },
    {
      headers: {
        "X-Robots-Tag": "noindex, nofollow, noarchive",
        "Cache-Control": "no-store",
      },
    }
  );
}
