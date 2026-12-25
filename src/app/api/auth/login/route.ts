import { NextResponse, type NextRequest } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { checkRateLimit } from "@/lib/rate-limit";
import { loginSchema } from "@/lib/validation/auth";
import { getClientIp, logAuthEvent } from "@/lib/auth/events";
import { issueAndSendEmailVerificationCode } from "@/lib/auth/issue-code";

export async function POST(request: NextRequest) {
  const ip = getClientIp(request);

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
  }

  const parsed = loginSchema.safeParse(body);
  if (!parsed.success) {
    const firstIssue = parsed.error.issues[0];
    return NextResponse.json(
      { error: firstIssue?.message || "Enter your email and password." },
      { status: 400 }
    );
  }

  const { email, password } = parsed.data;
  const rl = await checkRateLimit("login", `${ip}:${email}`);
  if (!rl.success) {
    return NextResponse.json(
      { error: "Too many login attempts. Please wait a few minutes and try again." },
      { status: 429, headers: { "Retry-After": String(rl.retryAfterSec) } }
    );
  }

  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.auth.signInWithPassword({
    email,
    password,
  });

  if (error || !data.user) {
    await logAuthEvent({
      eventType: "login_failed",
      ip,
      userAgent: request.headers.get("user-agent"),
      metadata: { email },
    });
    return NextResponse.json(
      { error: "Email or password is incorrect." },
      { status: 401 }
    );
  }

  if (!data.user.email_confirmed_at) {
    await supabase.auth.signOut();
    await issueAndSendEmailVerificationCode({
      userId: data.user.id,
      email,
      ip,
    }).catch(() => {});

    return NextResponse.json(
      {
        requiresVerification: true,
        email,
        error: "Please verify your email with the 6-digit code we sent you.",
      },
      { status: 403 }
    );
  }

  const admin = createSupabaseAdminClient();
  const { data: profile } = await admin
    .from("profiles")
    .select("role")
    .eq("id", data.user.id)
    .maybeSingle();

  await logAuthEvent({
    userId: data.user.id,
    eventType: "login",
    ip,
    userAgent: request.headers.get("user-agent"),
    metadata: { role: profile?.role ?? "free_player" },
  });

  return NextResponse.json({
    ok: true,
    role: profile?.role ?? "free_player",
  });
}
