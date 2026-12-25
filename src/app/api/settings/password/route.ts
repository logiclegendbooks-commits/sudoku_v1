import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { getCurrentProfile } from "@/lib/auth/session";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { checkRateLimit } from "@/lib/rate-limit";
import { passwordSchema } from "@/lib/validation/auth";
import { getClientIp, logAuthEvent } from "@/lib/auth/events";

const changePasswordSchema = z
  .object({
    currentPassword: z.string().optional(),
    newPassword: passwordSchema,
    confirmPassword: z.string(),
  })
  .refine((d) => d.newPassword === d.confirmPassword, {
    path: ["confirmPassword"],
    message: "New passwords do not match.",
  });

export async function POST(request: NextRequest) {
  const profile = await getCurrentProfile();
  if (!profile) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const rl = await checkRateLimit("settingsUpdate", profile.id);
  if (!rl.success) {
    return NextResponse.json(
      { error: "Too many attempts. Please wait a few minutes." },
      { status: 429, headers: { "Retry-After": String(rl.retryAfterSec) } }
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
  }

  const parsed = changePasswordSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error: parsed.error.issues[0]?.message || "Please check your password fields.",
        field: parsed.error.issues[0]?.path?.[0] ?? null,
      },
      { status: 400 }
    );
  }

  const supabase = await createSupabaseServerClient();

  if (profile.auth_provider !== "google") {
    if (!parsed.data.currentPassword) {
      return NextResponse.json(
        { error: "Enter your current password.", field: "currentPassword" },
        { status: 400 }
      );
    }

    const { error: checkErr } = await supabase.auth.signInWithPassword({
      email: profile.email,
      password: parsed.data.currentPassword,
    });
    if (checkErr) {
      return NextResponse.json(
        { error: "Your current password is incorrect.", field: "currentPassword" },
        { status: 400 }
      );
    }
  }

  const { error: updErr } = await supabase.auth.updateUser({
    password: parsed.data.newPassword,
  });

  if (updErr) {
    return NextResponse.json(
      { error: "Could not update password. Please try again." },
      { status: 400 }
    );
  }

  await logAuthEvent({
    userId: profile.id,
    eventType: "password_changed",
    ip: getClientIp(request),
    userAgent: request.headers.get("user-agent"),
  });

  return NextResponse.json({ ok: true });
}
