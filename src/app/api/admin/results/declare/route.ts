import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { requireAdminApi } from "@/lib/admin/session";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";

export const dynamic = "force-dynamic";

const CONFIRM_PHRASE = "DECLARE RESULTS";

const schema = z.object({
  runId: z.string().uuid(),
  confirmationText: z.string().trim(),
});

export async function POST(request: NextRequest) {
  const auth = await requireAdminApi(request);
  if (!auth.ok) return auth.response;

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

  // Atomic single-transaction declaration via Postgres RPC:
  // Checks lock, not-already-declared, run exists, all 100 solutions entered,
  // zero pending winners, sets results_declared=true, marks run declared, logs audit row.
  const db = createSupabaseAdminClient();
  const { data, error } = await db.rpc("declare_contest_results", {
    p_run_id: parsed.data.runId,
    p_admin_email: auth.admin.email,
  });

  if (error) {
    const msg = error.message || "Could not declare results.";
    if (msg.includes("ALREADY_DECLARED")) {
      return NextResponse.json(
        { error: "Results have already been declared." },
        { status: 409 }
      );
    }
    if (msg.includes("RUN_NOT_FOUND")) {
      return NextResponse.json({ error: "Match run not found." }, { status: 404 });
    }
    if (msg.includes("INCOMPLETE_SOLUTIONS") || msg.includes("PENDING_WINNERS")) {
      return NextResponse.json(
        { error: msg.replace(/^[A-Z_]+:\s*/, "") },
        { status: 400 }
      );
    }
    console.error("[admin/results/declare] RPC error:", error);
    return NextResponse.json(
      { error: "Could not declare results." },
      { status: 500 }
    );
  }

  return NextResponse.json({
    ok: true,
    declaredAt: (data as { declaredAt?: string } | null)?.declaredAt || new Date().toISOString(),
  });
}
