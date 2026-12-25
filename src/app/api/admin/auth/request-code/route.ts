import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { checkRateLimit } from "@/lib/rate-limit";
import { getClientIp } from "@/lib/auth/events";
import { sendTransactionalEmail } from "@/lib/email/resend";
import {
  ADMIN_LOGIN_CODE_TTL_MINUTES,
  isAllowedAdminEmail,
} from "@/lib/admin/config";
import { generateSixDigitCode, hashAdminValue } from "@/lib/admin/session";

export const dynamic = "force-dynamic";

const schema = z.object({
  email: z.string().trim().toLowerCase().email(),
});

const GENERIC_MSG =
  "If that email is authorized for admin access, a 6-digit sign-in code has been sent.";

const NOINDEX_HEADERS = {
  "X-Robots-Tag": "noindex, nofollow, noarchive",
  "Cache-Control": "no-store",
};

export async function POST(request: NextRequest) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: "Invalid request." },
      { status: 400, headers: NOINDEX_HEADERS }
    );
  }

  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { ok: true, message: GENERIC_MSG },
      { headers: NOINDEX_HEADERS }
    );
  }

  const email = parsed.data.email;
  const ip = getClientIp(request) || "unknown";

  try {
    const [ipLimit, emailLimit] = await Promise.all([
      checkRateLimit("adminRequestCode", `ip:${ip}`),
      checkRateLimit("adminRequestCode", `email:${email}`),
    ]);
    if (!ipLimit.success || !emailLimit.success) {
      return NextResponse.json(
        { error: "Too many attempts. Please wait a few minutes and try again." },
        { status: 429, headers: NOINDEX_HEADERS }
      );
    }
  } catch (err) {
    console.error("[admin/request-code] Rate limiter error:", err);
    return NextResponse.json(
      { error: "Sign-in is temporarily unavailable." },
      { status: 503, headers: NOINDEX_HEADERS }
    );
  }

  // Only issue/send a code if the email is on ADMIN_EMAILS,
  // but ALWAYS return the exact same generic response.
  if (isAllowedAdminEmail(email)) {
    const code = generateSixDigitCode();
    const codeHash = hashAdminValue(`code:${email}:${code}`);
    const expiresAt = new Date(
      Date.now() + ADMIN_LOGIN_CODE_TTL_MINUTES * 60 * 1000
    ).toISOString();

    const admin = createSupabaseAdminClient();
    await admin.from("admin_login_codes").insert({
      email,
      code_hash: codeHash,
      expires_at: expiresAt,
      attempts: 0,
    });

    await sendTransactionalEmail({
      to: email,
      subject: "Your Billionaire by Sudoku admin sign-in code",
      text: `Your 6-digit admin sign-in code is: ${code}\n\nThis code expires in ${ADMIN_LOGIN_CODE_TTL_MINUTES} minutes. If you did not request it, ignore this email.`,
      html: `<p>Your 6-digit admin sign-in code is:</p><p style="font-size:28px;font-weight:bold;letter-spacing:6px;">${code}</p><p>This code expires in ${ADMIN_LOGIN_CODE_TTL_MINUTES} minutes.</p>`,
    });
  }

  return NextResponse.json(
    { ok: true, message: GENERIC_MSG },
    { headers: NOINDEX_HEADERS }
  );
}
