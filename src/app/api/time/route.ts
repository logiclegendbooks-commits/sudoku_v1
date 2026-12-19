import { NextResponse } from "next/server";
import { SITE_CONFIG } from "@/config/site";

export const dynamic = "force-dynamic";

export async function GET() {
  const serverNowMs = Date.now();
  const contestCloseAtMs = Date.parse(SITE_CONFIG.contestCloseIso);

  return NextResponse.json(
    {
      serverNowMs,
      contestCloseAtMs,
      contestCloseIso: SITE_CONFIG.contestCloseIso,
    },
    {
      headers: {
        "Cache-Control": "no-store, no-cache, must-revalidate",
      },
    }
  );
}
