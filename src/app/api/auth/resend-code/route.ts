import { NextResponse, type NextRequest } from "next/server";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { checkRateLimit } from "@/lib/rate-limit";
import { resendCodeSchema } from "@/lib/validation/auth";
import { issueAndSendEmailVerificationCode } from "@/lib/auth/issue-code";
import { getClientIp } from "@/lib/auth/events";

export async function POST(request: NextRequest) {
  const ip = getClientIp(request);

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
  }

  const parsed = resendCodeSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Valid email is required." }, { status: 400 });
  }

  const { email } = parsed.data;
  const rl = await checkRateLimit("resendCode", `${ip}:${email}`);
  if (!rl.success) {
    return NextResponse.json(
      { error: "Too many resend requests. Please wait a few minutes." },
      { status: 429, headers: { "Retry-After": String(rl.retryAfterSec) } }
    );
  }

  const admin = createSupabaseAdminClient();
  const { data: profile } = await admin
    .from("profiles")
    .select("id, email_verified_at")
    .eq("email", email)
    .maybeSingle();

  if (!profile) {
    return NextResponse.json(
      { error: "Account not found. Please sign up first." },
      { status: 404 }
    );
  }

  if (profile.email_verified_at) {
    return NextResponse.json(
      { error: "This email is already verified. You can log in." },
      { status: 400 }
    );
  }

  const result = await issueAndSendEmailVerificationCode({
    userId: profile.id,
    email,
    ip,
  });

  if (!result.ok) {
    return NextResponse.json(
      {
        error: `Please wait ${result.retryAfterSec}s before requesting a new code.`,
        retryAfterSec: result.retryAfterSec,
      },
      { status: 429, headers: { "Retry-After": String(result.retryAfterSec) } }
    );
  }

  return NextResponse.json({ ok: true, resendAvailableInSec: 30 });
}
