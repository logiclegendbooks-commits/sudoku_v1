import "server-only";
import crypto from "crypto";
import { cache } from "react";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import {
  ADMIN_SESSION_COOKIE,
  ADMIN_SESSION_TTL_HOURS,
  getAdminSessionSecret,
  isAllowedAdminEmail,
} from "./config";

export interface AdminIdentity {
  sessionId: string;
  email: string;
}

export function hashAdminValue(value: string): string {
  return crypto
    .createHmac("sha256", getAdminSessionSecret())
    .update(value)
    .digest("hex");
}

export function timingSafeEqualHex(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  try {
    return crypto.timingSafeEqual(Buffer.from(a, "hex"), Buffer.from(b, "hex"));
  } catch {
    return false;
  }
}

export function generateSixDigitCode(): string {
  const num = crypto.randomInt(0, 1_000_000);
  return String(num).padStart(6, "0");
}

export async function createAdminSession(params: {
  email: string;
  ip: string | null;
  userAgent: string | null;
}): Promise<{ token: string; expiresAt: Date }> {
  const token = crypto.randomBytes(32).toString("hex");
  const tokenHash = hashAdminValue(`session:${token}`);
  const expiresAt = new Date(Date.now() + ADMIN_SESSION_TTL_HOURS * 60 * 60 * 1000);

  const admin = createSupabaseAdminClient();
  const { error } = await admin.from("admin_sessions").insert({
    admin_email: params.email.trim().toLowerCase(),
    token_hash: tokenHash,
    ip_address: params.ip,
    user_agent: params.userAgent,
    expires_at: expiresAt.toISOString(),
  });

  if (error) {
    console.error("[admin/session] Failed creating session:", error);
    throw new Error("Could not create admin session.");
  }

  return { token, expiresAt };
}

export function setAdminSessionCookie(
  response: NextResponse,
  token: string,
  expiresAt: Date
): void {
  response.cookies.set(ADMIN_SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: "strict",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    expires: expiresAt,
  });
}

export function clearAdminSessionCookie(response: NextResponse): void {
  response.cookies.set(ADMIN_SESSION_COOKIE, "", {
    httpOnly: true,
    sameSite: "strict",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 0,
  });
}

export const getCurrentAdmin = cache(async (): Promise<AdminIdentity | null> => {
  const cookieStore = await cookies();
  const rawToken = cookieStore.get(ADMIN_SESSION_COOKIE)?.value;
  if (!rawToken || rawToken.length < 32) return null;

  const tokenHash = hashAdminValue(`session:${rawToken}`);
  const admin = createSupabaseAdminClient();

  const { data } = await admin
    .from("admin_sessions")
    .select("id, admin_email, expires_at, revoked_at")
    .eq("token_hash", tokenHash)
    .maybeSingle();

  if (!data) return null;
  if (data.revoked_at) return null;
  if (new Date(data.expires_at).getTime() <= Date.now()) return null;
  if (!isAllowedAdminEmail(data.admin_email)) return null;

  return {
    sessionId: data.id as string,
    email: data.admin_email as string,
  };
});

export async function requireAdminApi(): Promise<
  | { ok: true; admin: AdminIdentity }
  | { ok: false; response: NextResponse }
> {
  const identity = await getCurrentAdmin();
  if (!identity) {
    return {
      ok: false,
      response: NextResponse.json(
        { error: "Unauthorized" },
        {
          status: 401,
          headers: {
            "X-Robots-Tag": "noindex, nofollow, noarchive",
            "Cache-Control": "no-store",
          },
        }
      ),
    };
  }
  return { ok: true, admin: identity };
}

export async function revokeCurrentAdminSession(): Promise<void> {
  const cookieStore = await cookies();
  const rawToken = cookieStore.get(ADMIN_SESSION_COOKIE)?.value;
  if (!rawToken) return;

  const tokenHash = hashAdminValue(`session:${rawToken}`);
  const admin = createSupabaseAdminClient();
  await admin
    .from("admin_sessions")
    .update({ revoked_at: new Date().toISOString() })
    .eq("token_hash", tokenHash);
}
