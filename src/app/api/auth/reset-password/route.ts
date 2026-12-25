import { NextResponse, type NextRequest } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { checkRateLimit } from "@/lib/rate-limit";
import { resetPasswordSchema } from "@/lib/validation/auth";
import { getClientIp, logAuthEvent } from "@/lib/auth/events";

export async function POST(request: NextRequest) {
  const ip = getClientIp(request);
  const rl = await checkRateLimit("resetPassword", ip);
  if (!rl.success) {
    return NextResponse.json(
      { error: "Too many attempts. Please wait a few minutes and try again." },
      { status: 429, headers: { "Retry-After": String(rl.retryAfterSec) } }
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
  }

  const parsed = resetPasswordSchema.safeParse(body);
  if (!parsed.success) {
    const firstIssue = parsed.error.issues[0];
    return NextResponse.json(
      {
        error: firstIssue?.message || "Please check your new password.",
        code: "VALIDATION_ERROR",
        field: firstIssue?.path?.[0] ?? null,
      },
      { status: 400 }
    );
  }

  const { tokenHash, password } = parsed.data;
  const supabase = await createSupabaseServerClient();

  const { data: verifyData, error: verifyErr } = await supabase.auth.verifyOtp({
    token_hash: tokenHash,
    type: "recovery",
  });

  if (verifyErr || !verifyData.user) {
    return NextResponse.json(
      {
        error: "This password reset link has expired or already been used.",
        code: "EXPIRED",
      },
      { status: 400 }
    );
  }

  const { error: updateErr } = await supabase.auth.updateUser({ password });
  if (updateErr) {
    return NextResponse.json(
      {
        error: updateErr.message || "Could not update password.",
        code: "UPDATE_FAILED",
      },
      { status: 400 }
    );
  }

  await supabase.auth.signOut();

  await logAuthEvent({
    userId: verifyData.user.id,
    eventType: "password_reset_completed",
    ip,
    userAgent: request.headers.get("user-agent"),
  });

  return NextResponse.json({ ok: true });
}
