import "server-only";
import type { NextRequest } from "next/server";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { hashClientIp } from "@/lib/auth/codes";

export function getClientIp(request: NextRequest | Request): string {
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) {
    return forwarded.split(",")[0]?.trim() || "unknown";
  }
  return request.headers.get("x-real-ip") || "unknown";
}

export async function logAuthEvent(params: {
  userId?: string | null;
  eventType: string;
  ip?: string;
  userAgent?: string | null;
  metadata?: Record<string, unknown>;
}) {
  try {
    const admin = createSupabaseAdminClient();
    await admin.from("auth_events").insert({
      user_id: params.userId ?? null,
      event_type: params.eventType,
      ip_hash: params.ip ? hashClientIp(params.ip) : null,
      user_agent: params.userAgent ? params.userAgent.slice(0, 255) : null,
      metadata: params.metadata ?? {},
    });
  } catch {
    // Non-blocking audit log
  }
}
