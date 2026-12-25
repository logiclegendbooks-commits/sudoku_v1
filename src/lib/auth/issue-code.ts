import "server-only";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import {
  generateSixDigitCode,
  hashClientIp,
  hashVerificationCode,
} from "@/lib/auth/codes";
import { sendTransactionalEmail } from "@/lib/email/resend";
import { buildVerificationCodeEmail } from "@/lib/email/templates";

const CODE_TTL_MS = 10 * 60 * 1000; // 10 minutes
const RESEND_COOLDOWN_MS = 30 * 1000; // 30 seconds

export async function issueAndSendEmailVerificationCode(params: {
  userId: string;
  email: string;
  ip: string;
}): Promise<{ ok: true; resendAvailableInSec: number } | { ok: false; retryAfterSec: number }> {
  const admin = createSupabaseAdminClient();
  const normalizedEmail = params.email.trim().toLowerCase();
  const now = Date.now();

  // Enforce 30-second server-side resend cooldown
  const { data: latest } = await admin
    .from("verification_codes")
    .select("resend_available_at")
    .eq("email", normalizedEmail)
    .eq("purpose", "email_verify")
    .is("consumed_at", null)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  if (latest?.resend_available_at) {
    const availMs = Date.parse(latest.resend_available_at);
    if (availMs > now) {
      return {
        ok: false,
        retryAfterSec: Math.max(1, Math.ceil((availMs - now) / 1000)),
      };
    }
  }

  // Invalidate any prior unconsumed codes for this email/purpose
  await admin
    .from("verification_codes")
    .update({ consumed_at: new Date(now).toISOString() })
    .eq("email", normalizedEmail)
    .eq("purpose", "email_verify")
    .is("consumed_at", null);

  const code = generateSixDigitCode();
  const codeHash = hashVerificationCode(normalizedEmail, "email_verify", code);

  const { error: insertErr } = await admin.from("verification_codes").insert({
    user_id: params.userId,
    email: normalizedEmail,
    purpose: "email_verify",
    code_hash: codeHash,
    expires_at: new Date(now + CODE_TTL_MS).toISOString(),
    resend_available_at: new Date(now + RESEND_COOLDOWN_MS).toISOString(),
    request_ip_hash: hashClientIp(params.ip),
  });

  if (insertErr) {
    throw new Error(`Failed to store verification code: ${insertErr.message}`);
  }

  const emailContent = buildVerificationCodeEmail(code);
  await sendTransactionalEmail({
    to: normalizedEmail,
    ...emailContent,
  });

  return { ok: true, resendAvailableInSec: 30 };
}
