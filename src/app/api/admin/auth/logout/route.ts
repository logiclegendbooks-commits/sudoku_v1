import { NextResponse, type NextRequest } from "next/server";
import {
  clearAdminSessionCookie,
  getCurrentAdmin,
  revokeCurrentAdminSession,
} from "@/lib/admin/session";
import { logAdminAction } from "@/lib/admin/audit";
import { getClientIp } from "@/lib/auth/events";

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  const admin = await getCurrentAdmin();
  if (admin) {
    await logAdminAction({
      adminEmail: admin.email,
      action: "admin_logout",
      ip: getClientIp(request),
    });
  }
  await revokeCurrentAdminSession();

  const response = NextResponse.json(
    { ok: true },
    {
      headers: {
        "X-Robots-Tag": "noindex, nofollow, noarchive",
        "Cache-Control": "no-store",
      },
    }
  );
  clearAdminSessionCookie(response);
  return response;
}
