import { NextResponse, type NextRequest } from "next/server";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { checkRateLimit } from "@/lib/rate-limit";
import { verifyEmailSchema } from "@/lib/validation/auth";
import { hashVerificationCode, verifyCodeHash } from "@/lib/auth/codes";
import { getClientIp, logAuthEvent } from "@/lib/auth/events";

const MAX_ATTEMPTS = 5;

export async function POST(request: NextRequest) {
  const ip = getClientIp(request);

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
  }

  const parsed = verifyEmailSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error: parsed.error.issues[0]?.message || "Enter the 6-digit code.",
        code: "INVALID_FORMAT",
      },
      { status: 400 }
    );
  }

  const { email, code } = parsed.data;
  const rl = await checkRateLimit("verifyCode", `${ip}:${email}`);
  if (!rl.success) {
    return NextResponse.json(
      {
        error: "Too many verification attempts. Please wait a few minutes.",
        code: "RATE_LIMITED",
      },
      { status: 429, headers: { "Retry-After": String(rl.retryAfterSec) } }
    );
  }

  const admin = createSupabaseAdminClient();
  const { data: record, error: lookupErr } = await admin
    .from("verification_codes")
    .select("id, user_id, code_hash, expires_at, attempts")
    .eq("email", email)
    .eq("purpose", "email_verify")
    .is("consumed_at", null)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  if (lookupErr || !record) {
    return NextResponse.json(
      {
        error: "This verification code has expired or is invalid. Request a new code.",
        code: "EXPIRED",
      },
      { status: 400 }
    );
  }

  if (Date.parse(record.expires_at) <= Date.now() || record.attempts >= MAX_ATTEMPTS) {
    await admin
      .from("verification_codes")
      .update({ consumed_at: new Date().toISOString() })
      .eq("id", record.id);

    return NextResponse.json(
      {
        error: "This verification code has expired. Request a new code below.",
        code: "EXPIRED",
      },
      { status: 400 }
    );
  }

  const candidateHash = hashVerificationCode(email, "email_verify", code);
  const matches = verifyCodeHash(record.code_hash, candidateHash);

  if (!matches) {
    await admin
      .from("verification_codes")
      .update({ attempts: record.attempts + 1 })
      .eq("id", record.id);

    return NextResponse.json(
      {
        error: "That code does not match. Check your email and try again.",
        code: "INVALID_CODE",
      },
      { status: 400 }
    );
  }

  const nowIso = new Date().toISOString();

  await admin
    .from("verification_codes")
    .update({ consumed_at: nowIso })
    .eq("id", record.id);

  if (record.user_id) {
    await admin.auth.admin.updateUserById(record.user_id, {
      email_confirm: true,
    });
    await admin
      .from("profiles")
      .update({ email_verified_at: nowIso })
      .eq("id", record.user_id);
  }

  await logAuthEvent({
    userId: record.user_id,
    eventType: "email_verified",
    ip,
    userAgent: request.headers.get("user-agent"),
  });

  return NextResponse.json({ ok: true });
}
