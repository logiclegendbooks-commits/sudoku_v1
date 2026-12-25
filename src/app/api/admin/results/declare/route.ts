import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { requireAdminApi } from "@/lib/admin/session";
import { logAdminAction } from "@/lib/admin/audit";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { getResultsDeclared } from "@/lib/settings/site-flags";
import { getClientIp } from "@/lib/auth/events";

export const dynamic = "force-dynamic";

const CONFIRM_PHRASE = "DECLARE RESULTS";

const schema = z.object({
  runId: z.string().uuid(),
  confirmationText: z.string().trim(),
});

export async function POST(request: NextRequest) {
  const auth = await requireAdminApi();
  if (!auth.ok) return auth.response;

  if (await getResultsDeclared()) {
    return NextResponse.json(
      { error: "Results have already been declared." },
      { status: 409 }
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const parsed = schema.safeParse(body);
  if (!parsed.success || parsed.data.confirmationText !== CONFIRM_PHRASE) {
    return NextResponse.json(
      { error: `Type "${CONFIRM_PHRASE}" exactly to confirm.` },
      { status: 400 }
    );
  }

  const db = createSupabaseAdminClient();
  const { data: run } = await db
    .from("result_runs")
    .select("id, total_solutions_present")
    .eq("id", parsed.data.runId)
    .maybeSingle();

  if (!run) {
    return NextResponse.json({ error: "Match run not found." }, { status: 404 });
  }

  const nowIso = new Date().toISOString();

  // Irreversible declaration: lock photos & mark run declared.
  // Emails and player Results page are handled in a later phase.
  await Promise.all([
    db.from("site_settings").upsert(
      [
        { key: "results_declared", value: true },
        { key: "results_declared_at", value: nowIso },
        { key: "results_declared_by", value: auth.admin.email },
      ],
      { onConflict: "key" }
    ),
    db
      .from("result_runs")
      .update({ status: "declared" })
      .eq("id", run.id),
  ]);

  await logAdminAction({
    adminEmail: auth.admin.email,
    action: "results_declared",
    targetType: "result_run",
    targetId: run.id as string,
    details: { declaredAt: nowIso, note: "Irreversible declaration; photos locked" },
    ip: getClientIp(request),
  });

  return NextResponse.json({ ok: true, declaredAt: nowIso });
}
