import { NextResponse, type NextRequest } from "next/server";
import { requireAdminApi } from "@/lib/admin/session";
import { logAdminAction } from "@/lib/admin/audit";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { getClientIp } from "@/lib/auth/events";

export const dynamic = "force-dynamic";

function csvSafeCell(val: unknown): string {
  const raw = String(val ?? "");
  // Neutralize spreadsheet formula injection (=, +, -, @, tab, CR)
  const neutralized = /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
  return `"${neutralized.replace(/"/g, '""')}"`;
}

export async function GET(request: NextRequest) {
  const auth = await requireAdminApi(request);
  if (!auth.ok) return auth.response;

  const db = createSupabaseAdminClient();
  const { data: subs } = await db
    .from("submissions")
    .select(
      "user_id, puzzle_number, status, solving_time_ms, solving_time_seconds, wall_clock_ms, heartbeat_count, ignored_gap_ms, submitted_at, updated_at"
    )
    .order("puzzle_number", { ascending: true })
    .limit(5000);

  const rows = subs || [];
  const userIds = Array.from(new Set(rows.map((s) => s.user_id as string)));
  const { data: profiles } = await db
    .from("profiles")
    .select("id, email, full_name, role, country_code")
    .in("id", userIds.length > 0 ? userIds : ["00000000-0000-0000-0000-000000000000"]);

  const profileMap = new Map((profiles || []).map((p) => [p.id as string, p]));

  const header = [
    "player_email",
    "player_name",
    "role",
    "country_code",
    "puzzle_number",
    "status",
    "solving_time_ms",
    "wall_clock_ms",
    "heartbeat_count",
    "ignored_gap_ms",
    "submitted_at",
    "updated_at",
  ].join(",");

  const body = rows.map((s) => {
    const p = profileMap.get(s.user_id as string);
    const activeMs =
      typeof s.solving_time_ms === "number" && s.solving_time_ms > 0
        ? s.solving_time_ms
        : ((s.solving_time_seconds as number) ?? 0) * 1000;
    return [
      csvSafeCell(p?.email || ""),
      csvSafeCell(p?.full_name || ""),
      csvSafeCell(p?.role || ""),
      csvSafeCell(p?.country_code || ""),
      csvSafeCell(s.puzzle_number),
      csvSafeCell(s.status),
      csvSafeCell(activeMs),
      csvSafeCell(s.wall_clock_ms ?? ""),
      csvSafeCell(s.heartbeat_count ?? 0),
      csvSafeCell(s.ignored_gap_ms ?? 0),
      csvSafeCell(s.submitted_at || ""),
      csvSafeCell(s.updated_at || ""),
    ].join(",");
  });

  await logAdminAction({
    adminEmail: auth.admin.email,
    action: "submissions_exported_csv",
    targetType: "submissions",
    details: { rowCount: rows.length },
    ip: getClientIp(request),
  });

  return new NextResponse([header, ...body].join("\n"), {
    status: 200,
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": 'attachment; filename="submissions-export.csv"',
      "X-Robots-Tag": "noindex, nofollow, noarchive",
      "Cache-Control": "no-store",
    },
  });
}
