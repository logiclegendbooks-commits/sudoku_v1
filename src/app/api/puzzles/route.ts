import { NextResponse } from "next/server";
import { getCurrentProfile } from "@/lib/auth/session";
import { getPlayerPuzzleSummaries } from "@/lib/puzzles/queries";

export const dynamic = "force-dynamic";

export async function GET() {
  const profile = await getCurrentProfile();
  if (!profile) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const summaries = await getPlayerPuzzleSummaries(profile.id);
  return NextResponse.json({ puzzles: summaries });
}
