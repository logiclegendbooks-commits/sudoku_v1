import { NextResponse, type NextRequest } from "next/server";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { checkRateLimit } from "@/lib/rate-limit";
import { forgotPasswordSchema } from "@/lib/validation/auth";
import { sendTransactionalEmail } from "@/lib/email/resend";
import { buildPasswordResetEmail } from "@/lib/email/templates";
import { getClientIp, logAuthEvent } from "@/lib/auth/events";

export async function POST(request: NextRequest) {
  const ip = getClientIp(request);

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
  }

  const parsed = forgotPasswordSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Enter a valid email address." },
      { status: 400 }
    );
  }

  const { email } = parsed.data;
  const rl = await checkRateLimit("forgotPassword", `${ip}:${email}`);
  if (!rl.success) {
    return NextResponse.json(
      { error: "Too many reset requests. Please wait a few minutes and try again." },
      { status: 429, headers: { "Retry-After": String(rl.retryAfterSec) } }
    );
  }

  const admin = createSupabaseAdminClient();
  const { data: profile } = await admin
    .from("profiles")
    .select("id")
    .eq("email", email)
    .maybeSingle();

  if (!profile) {
    return NextResponse.json(
      {
        error:
          "We could not find an account with this email. Check the spelling or sign up.",
      },
      { status: 404 }
    );
  }

  const { data: linkData, error: linkErr } = await admin.auth.admin.generateLink({
    type: "recovery",
    email,
  });

  if (linkErr || !linkData?.properties?.hashed_token) {
    return NextResponse.json(
      { error: "Could not generate a password reset link. Please try again." },
      { status: 500 }
    );
  }

  const baseUrl =
    process.env.NEXT_PUBLIC_SITE_URL || request.nextUrl.origin;
  const resetUrl = `${baseUrl}/reset-password?token_hash=${encodeURIComponent(
    linkData.properties.hashed_token
  )}&type=recovery`;

  const emailContent = buildPasswordResetEmail(resetUrl);
  await sendTransactionalEmail({
    to: email,
    ...emailContent,
  });

  await logAuthEvent({
    userId: profile.id,
    eventType: "password_reset_requested",
    ip,
    userAgent: request.headers.get("user-agent"),
  });

  return NextResponse.json({ ok: true });
}
