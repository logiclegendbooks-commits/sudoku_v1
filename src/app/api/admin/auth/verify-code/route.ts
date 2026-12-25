import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { checkRateLimit } from "@/lib/rate-limit";
import { getClientIp } from "@/lib/auth/events";
import {
  ADMIN_LOGIN_MAX_ATTEMPTS,
  isAllowedAdminEmail,
} from "@/lib/admin/config";
import {
  createAdminSession,
  hashAdminValue,
  setAdminSessionCookie,
  timingSafeEqualHex,
} from "@/lib/admin/session";
import { logAdminAction } from "@/lib/admin/audit";

export const dynamic = "force-dynamic";

const schema = z.object({
  email: z.string().trim().toLowerCase().email(),
  code: z.string().trim().regex(/^\d{6}$/),
});

const GENERIC_ERR = "Invalid email or code.";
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
      { error: GENERIC_ERR },
      { status: 400, headers: NOINDEX_HEADERS }
    );
  }

  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: GENERIC_ERR },
      { status: 401, headers: NOINDEX_HEADERS }
    );
  }

  const { email, code } = parsed.data;
  const ip = getClientIp(request) || "unknown";

  try {
    const [ipLimit, emailLimit] = await Promise.all([
      checkRateLimit("adminVerifyCode", `ip:${ip}`),
      checkRateLimit("adminVerifyCode", `email:${email}`),
    ]);
    if (!ipLimit.success || !emailLimit.success) {
      return NextResponse.json(
        { error: "Too many attempts. Please wait a few minutes and try again." },
        { status: 429, headers: NOINDEX_HEADERS }
      );
    }
  } catch (err) {
    console.error("[admin/verify-code] Rate limiter error:", err);
    return NextResponse.json(
      { error: "Sign-in is temporarily unavailable." },
      { status: 503, headers: NOINDEX_HEADERS }
    );
  }

  if (!isAllowedAdminEmail(email)) {
    return NextResponse.json(
      { error: GENERIC_ERR },
      { status: 401, headers: NOINDEX_HEADERS }
    );
  }

  const admin = createSupabaseAdminClient();
  const { data: latest } = await admin
    .from("admin_login_codes")
    .select("id, code_hash, expires_at, attempts, consumed_at")
    .eq("email", email)
    .is("consumed_at", null)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  if (!latest) {
    return NextResponse.json(
      { error: GENERIC_ERR },
      { status: 401, headers: NOINDEX_HEADERS }
    );
  }

  if (
    new Date(latest.expires_at).getTime() <= Date.now() ||
    latest.attempts >= ADMIN_LOGIN_MAX_ATTEMPTS
  ) {
    return NextResponse.json(
      { error: GENERIC_ERR },
      { status: 401, headers: NOINDEX_HEADERS }
    );
  }

  const expectedHash = hashAdminValue(`code:${email}:${code}`);
  if (!timingSafeEqualHex(latest.code_hash, expectedHash)) {
    await admin
      .from("admin_login_codes")
      .update({ attempts: latest.attempts + 1 })
      .eq("id", latest.id);

    return NextResponse.json(
      { error: GENERIC_ERR },
      { status: 401, headers: NOINDEX_HEADERS }
    );
  }

  // Mark code consumed atomically
  const { data: consumed } = await admin
    .from("admin_login_codes")
    .update({ consumed_at: new Date().toISOString() })
    .eq("id", latest.id)
    .is("consumed_at", null)
    .select("id")
    .maybeSingle();

  if (!consumed) {
    return NextResponse.json(
      { error: GENERIC_ERR },
      { status: 401, headers: NOINDEX_HEADERS }
    );
  }

  const { token, expiresAt } = await createAdminSession({
    email,
    ip: getClientIp(request),
    userAgent: request.headers.get("user-agent"),
  });

  await logAdminAction({
    adminEmail: email,
    action: "admin_login",
    targetType: "admin_session",
    ip: getClientIp(request),
    details: { method: "email_otp" },
  });

  const response = NextResponse.json(
    { ok: true, email },
    { headers: NOINDEX_HEADERS }
  );
  setAdminSessionCookie(response, token, expiresAt);
  return response;
}
