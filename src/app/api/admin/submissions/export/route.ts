import { NextResponse, type NextRequest } from "next/server";
import { requireAdminApi } from "@/lib/admin/session";
import { logAdminAction } from "@/lib/admin/audit";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { getClientIp } from "@/lib/auth/events";

export const dynamic = "force-dynamic";

function csvCell(val: unknown): string {
  const str = String(val ?? "");
  return `"${str.replace(/"/g, '""')}"`;
}

export async function GET(request: NextRequest) {
  const auth = await requireAdminApi();
  if (!auth.ok) return auth.response;

  const db = createSupabaseAdminClient();
  const { data: subs } = await db
    .from("submissions")
    .select("user_id, puzzle_number, status, solving_time_seconds, submitted_at, updated_at")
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
    "solving_time_seconds",
    "submitted_at",
    "updated_at",
  ].join(",");

  const body = rows.map((s) => {
    const p = profileMap.get(s.user_id as string);
    return [
      csvCell(p?.email || ""),
      csvCell(p?.full_name || ""),
      csvCell(p?.role || ""),
      csvCell(p?.country_code || ""),
      csvCell(s.puzzle_number),
      csvCell(s.status),
      csvCell(s.solving_time_seconds ?? 0),
      csvCell(s.submitted_at || ""),
      csvCell(s.updated_at || ""),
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
