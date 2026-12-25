import { NextResponse, type NextRequest } from "next/server";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { checkRateLimit } from "@/lib/rate-limit";
import { verifyTurnstileToken } from "@/lib/turnstile";
import { signupSchema } from "@/lib/validation/auth";
import { issueAndSendEmailVerificationCode } from "@/lib/auth/issue-code";
import { getClientIp, logAuthEvent } from "@/lib/auth/events";

async function findAuthUserByEmail(
  admin: ReturnType<typeof createSupabaseAdminClient>,
  email: string
) {
  const normalized = email.trim().toLowerCase();
  let page = 1;
  const perPage = 200;

  while (page <= 10) {
    const { data, error } = await admin.auth.admin.listUsers({ page, perPage });
    if (error || !data?.users?.length) return null;
    const match = data.users.find(
      (u) => (u.email || "").trim().toLowerCase() === normalized
    );
    if (match) return match;
    if (data.users.length < perPage) return null;
    page += 1;
  }
  return null;
}

export async function POST(request: NextRequest) {
  const ip = getClientIp(request);
  const rl = await checkRateLimit("signup", ip);
  if (!rl.success) {
    return NextResponse.json(
      { error: "Too many sign-up attempts. Please wait a few minutes and try again." },
      { status: 429, headers: { "Retry-After": String(rl.retryAfterSec) } }
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
  }

  const parsed = signupSchema.safeParse(body);
  if (!parsed.success) {
    const firstIssue = parsed.error.issues[0];
    return NextResponse.json(
      {
        error: firstIssue?.message || "Please check your sign-up details.",
        field: firstIssue?.path?.[0] ?? null,
      },
      { status: 400 }
    );
  }

  const { name, email, countryCode, password, turnstileToken } = parsed.data;
  const turnstileOk = await verifyTurnstileToken(turnstileToken, ip);
  if (!turnstileOk) {
    return NextResponse.json(
      { error: "Please complete the bot check and try again.", field: "turnstileToken" },
      { status: 400 }
    );
  }

  let admin: ReturnType<typeof createSupabaseAdminClient>;
  try {
    admin = createSupabaseAdminClient();
  } catch (err) {
    console.error("[signup] Supabase admin client init failed:", err);
    return NextResponse.json(
      { error: "Sign-up is temporarily unavailable. Please try again shortly." },
      { status: 500 }
    );
  }

  // 1. Check both public.profiles and auth.users so orphaned auth users are handled cleanly
  const { data: existingProfile } = await admin
    .from("profiles")
    .select("id, email_verified_at")
    .eq("email", email)
    .maybeSingle();

  const existingAuthUser = existingProfile
    ? null
    : await findAuthUserByEmail(admin, email);

  const isAlreadyVerified = Boolean(
    existingProfile?.email_verified_at || existingAuthUser?.email_confirmed_at
  );

  if (isAlreadyVerified) {
    return NextResponse.json(
      {
        error: "An account with this email exists.",
        code: "EMAIL_EXISTS",
        field: "email",
      },
      { status: 409 }
    );
  }

  let userId = existingProfile?.id || existingAuthUser?.id;
  let createdNewAuthUser = false;

  if (!userId) {
    const { data: created, error: createErr } = await admin.auth.admin.createUser({
      email,
      password,
      email_confirm: false,
      user_metadata: {
        full_name: name,
        country_code: countryCode,
      },
    });

    if (createErr || !created.user) {
      const msg = (createErr?.message || "").toLowerCase();
      if (msg.includes("already") || msg.includes("exists") || msg.includes("registered")) {
        // Race condition or unindexed auth user: re-lookup once
        const retryUser = await findAuthUserByEmail(admin, email);
        if (retryUser?.email_confirmed_at) {
          return NextResponse.json(
            {
              error: "An account with this email exists.",
              code: "EMAIL_EXISTS",
              field: "email",
            },
            { status: 409 }
          );
        }
        if (retryUser) {
          userId = retryUser.id;
        } else {
          console.error("[signup] createUser failed:", createErr);
          return NextResponse.json(
            { error: "An account with this email exists.", code: "EMAIL_EXISTS", field: "email" },
            { status: 409 }
          );
        }
      } else {
        console.error("[signup] createUser failed:", createErr);
        return NextResponse.json(
          { error: "We could not create your account right now. Please try again." },
          { status: 400 }
        );
      }
    } else {
      userId = created.user.id;
      createdNewAuthUser = true;
    }
  }

  const rollbackNewUser = async () => {
    if (!createdNewAuthUser || !userId) return;
    try {
      await admin.auth.admin.deleteUser(userId);
    } catch (delErr) {
      console.error("[signup] Failed to roll back new auth user:", delErr);
    }
  };

  if (!createdNewAuthUser && userId) {
    // Unverified account retrying sign-up: refresh password & metadata cleanly
    const { error: updateErr } = await admin.auth.admin.updateUserById(userId, {
      password,
      user_metadata: { full_name: name, country_code: countryCode },
    });
    if (updateErr) {
      console.error("[signup] Failed updating unverified auth user:", updateErr);
    }
  }

  // 2. Ensure profile row exists
  const { error: profileErr } = await admin.from("profiles").upsert(
    {
      id: userId,
      email,
      full_name: name,
      role: "free_player",
      book_proof_status: "not_uploaded",
      country_code: countryCode,
    },
    { onConflict: "id" }
  );

  if (profileErr) {
    console.error("[signup] Profile upsert failed:", profileErr);
    await rollbackNewUser();
    return NextResponse.json(
      { error: "We could not finish creating your account. Please try again." },
      { status: 500 }
    );
  }

  // 3. Issue and send 6-digit verification code
  let resendAvailableInSec = 30;
  let emailWarning: string | undefined;

  try {
    const codeResult = await issueAndSendEmailVerificationCode({
      userId,
      email,
      ip,
    });
    resendAvailableInSec = codeResult.ok
      ? codeResult.resendAvailableInSec
      : codeResult.retryAfterSec;
  } catch (err) {
    const errMsg = err instanceof Error ? err.message : String(err);
    console.error("[signup] Verification code/email failed:", err);

    // If storing the code in DB failed, roll back the newly created account cleanly.
    if (errMsg.startsWith("Failed to store verification code:")) {
      await rollbackNewUser();
      return NextResponse.json(
        { error: "We could not create your verification code. Please try again." },
        { status: 500 }
      );
    }

    // Account + profile + code are valid; let the user proceed to /verify-email and resend.
    emailWarning =
      "We created your account, but could not send the email just now. Use Resend code below to try again.";
    resendAvailableInSec = 0;
  }

  await logAuthEvent({
    userId,
    eventType: createdNewAuthUser ? "signup" : "signup_retry_unverified",
    ip,
    userAgent: request.headers.get("user-agent"),
    metadata: { country_code: countryCode },
  });

  return NextResponse.json(
    {
      ok: true,
      email,
      alreadyRegisteredUnverified: !createdNewAuthUser,
      resendAvailableInSec,
      emailWarning,
    },
    { status: createdNewAuthUser ? 201 : 200 }
  );
}
