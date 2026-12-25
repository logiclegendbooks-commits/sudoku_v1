import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";

const reviewSchema = z.object({
  email: z.string().trim().toLowerCase().email(),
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

/**
 * TEMPORARY DEV-ONLY proof review helper until Phase 4 Admin area is built.
 * Returns 404 whenever NODE_ENV !== 'development'.
 */
export async function POST(request: NextRequest) {
  if (process.env.NODE_ENV !== "development") {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const parsed = reviewSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid payload." },
      { status: 400 }
    );
  }

  const { email, action, rejectedPart, rejectionReason, rejectionNote } = parsed.data;
  if (action === "reject" && (!rejectedPart || !rejectionReason)) {
    return NextResponse.json(
      { error: "Reject requires rejectedPart and rejectionReason." },
      { status: 400 }
    );
  }

  const admin = createSupabaseAdminClient();
  const { data: profile } = await admin
    .from("profiles")
    .select("id, email")
    .eq("email", email)
    .maybeSingle();

  if (!profile) {
    return NextResponse.json({ error: "Player profile not found." }, { status: 404 });
  }

  const nowIso = new Date().toISOString();

  if (action === "approve") {
    await admin
      .from("purchase_proofs")
      .update({
        status: "approved",
        rejected_part: null,
        rejection_reason: null,
        rejection_note: null,
        reviewed_at: nowIso,
      })
      .eq("user_id", profile.id);

    await admin
      .from("profiles")
      .update({
        role: "book_owner",
        book_proof_status: "approved",
      })
      .eq("id", profile.id);

    return NextResponse.json({
      ok: true,
      email,
      status: "approved",
      role: "book_owner",
    });
  }

  await admin
    .from("purchase_proofs")
    .update({
      status: "rejected",
      rejected_part: rejectedPart,
      rejection_reason: rejectionReason,
      rejection_note: rejectionNote || null,
      reviewed_at: nowIso,
    })
    .eq("user_id", profile.id);

  await admin
    .from("profiles")
    .update({
      role: "free_player",
      book_proof_status: "rejected",
    })
    .eq("id", profile.id);

  return NextResponse.json({
    ok: true,
    email,
    status: "rejected",
    rejectedPart,
    rejectionReason,
  });
}
