import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { requireAdminApi } from "@/lib/admin/session";
import { logAdminAction } from "@/lib/admin/audit";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { getClientIp } from "@/lib/auth/events";

export const dynamic = "force-dynamic";

const reviewSchema = z.object({
  action: z.enum(["approve", "reject"]),
  rejectedPart: z.enum(["order_id", "order_screenshot", "book_photo"]).optional(),
  rejectionReason: z
    .enum([
      "unreadable_image",
      "order_id_mismatch",
      "not_official_book",
      "book_photo_unclear",
      "other",
    ])
    .optional(),
  rejectionNote: z.string().trim().max(500).optional(),
});

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAdminApi(request);
  if (!auth.ok) return auth.response;

  const { id } = await context.params;
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const parsed = reviewSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid review payload." },
      { status: 400 }
    );
  }

  const { action, rejectedPart, rejectionReason, rejectionNote } = parsed.data;
  if (action === "reject" && (!rejectedPart || !rejectionReason)) {
    return NextResponse.json(
      { error: "Rejection requires a rejected part and a reason." },
      { status: 400 }
    );
  }

  const db = createSupabaseAdminClient();
  const { data: proof } = await db
    .from("purchase_proofs")
    .select("id, user_id, order_id, status, updated_at")
    .eq("id", id)
    .maybeSingle();

  if (!proof) {
    return NextResponse.json({ error: "Proof record not found." }, { status: 404 });
  }

  const nowIso = new Date().toISOString();

  if (action === "approve") {
    const { data: updated, error: updErr } = await db
      .from("purchase_proofs")
      .update({
        status: "approved",
        rejected_part: null,
        rejection_reason: null,
        rejection_note: null,
        reviewed_at: nowIso,
      })
      .eq("id", proof.id)
      .eq("status", proof.status)
      .eq("updated_at", proof.updated_at)
      .select("id")
      .maybeSingle();

    if (updErr) {
      return NextResponse.json({ error: "Could not approve proof." }, { status: 500 });
    }
    if (!updated) {
      return NextResponse.json(
        { error: "This proof was modified by another action. Please refresh and try again." },
        { status: 409 }
      );
    }

    await db
      .from("profiles")
      .update({
        role: "book_owner",
        book_proof_status: "approved",
      })
      .eq("id", proof.user_id);

    await logAdminAction({
      adminEmail: auth.admin.email,
      action: "proof_approved",
      targetType: "purchase_proof",
      targetId: proof.id as string,
      details: { userId: proof.user_id, orderId: proof.order_id },
      ip: getClientIp(request),
    });

    return NextResponse.json({ ok: true, status: "approved" });
  }

  const { data: rejected, error: rejErr } = await db
    .from("purchase_proofs")
    .update({
      status: "rejected",
      rejected_part: rejectedPart,
      rejection_reason: rejectionReason,
      rejection_note: rejectionNote || null,
      reviewed_at: nowIso,
    })
    .eq("id", proof.id)
    .eq("status", proof.status)
    .eq("updated_at", proof.updated_at)
    .select("id")
    .maybeSingle();

  if (rejErr) {
    return NextResponse.json({ error: "Could not reject proof." }, { status: 500 });
  }
  if (!rejected) {
    return NextResponse.json(
      { error: "This proof was modified by another action. Please refresh and try again." },
      { status: 409 }
    );
  }

  await db
    .from("profiles")
    .update({
      role: "free_player",
      book_proof_status: "rejected",
    })
    .eq("id", proof.user_id);

  await logAdminAction({
    adminEmail: auth.admin.email,
    action: "proof_rejected",
    targetType: "purchase_proof",
    targetId: proof.id as string,
    details: {
      userId: proof.user_id,
      orderId: proof.order_id,
      rejectedPart,
      rejectionReason,
      rejectionNote: rejectionNote || null,
    },
    ip: getClientIp(request),
  });

  return NextResponse.json({ ok: true, status: "rejected" });
}
