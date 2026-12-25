import { NextResponse, type NextRequest } from "next/server";
import { requireAdminApi } from "@/lib/admin/session";
import { listAuditLogs } from "@/lib/admin/audit";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const auth = await requireAdminApi();
  if (!auth.ok) return auth.response;

  const action = request.nextUrl.searchParams.get("action") || undefined;
  const adminEmail = request.nextUrl.searchParams.get("adminEmail") || undefined;
  const logs = await listAuditLogs({ action, adminEmail, limit: 200 });

  return NextResponse.json(
    { logs },
    {
      headers: {
        "X-Robots-Tag": "noindex, nofollow, noarchive",
        "Cache-Control": "no-store",
      },
    }
  );
}
