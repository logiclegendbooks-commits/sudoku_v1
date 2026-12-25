import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { requireAdminApi } from "@/lib/admin/session";
import { logAdminAction } from "@/lib/admin/audit";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { getResultsDeclared } from "@/lib/settings/site-flags";
import { getClientIp } from "@/lib/auth/events";

export const dynamic = "force-dynamic";

const schema = z.object({
  status: z.enum(["verified", "disqualified", "pending"]),
  note: z.string().trim().max(500).optional(),
});

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAdminApi(request);
  if (!auth.ok) return auth.response;

  if (await getResultsDeclared()) {
    return NextResponse.json(
      { error: "Results are already declared and locked." },
      { status: 409 }
    );
  }

  const { id } = await context.params;
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid verification payload." }, { status: 400 });
  }

  const db = createSupabaseAdminClient();
  const { data: updated, error } = await db
    .from("result_winners")
    .update({
      verification_status: parsed.data.status,
      verification_note: parsed.data.note || null,
      verified_by: auth.admin.email,
      verified_at: new Date().toISOString(),
    })
    .eq("id", id)
    .select("id, player_email, verification_status")
    .maybeSingle();

  if (error || !updated) {
    return NextResponse.json({ error: "Winner row not found." }, { status: 404 });
  }

  await logAdminAction({
    adminEmail: auth.admin.email,
    action: "winner_verification_updated",
    targetType: "result_winner",
    targetId: id,
    details: {
      playerEmail: updated.player_email,
      status: parsed.data.status,
      note: parsed.data.note || null,
    },
    ip: getClientIp(request),
  });

  return NextResponse.json({ ok: true, status: updated.verification_status });
}
