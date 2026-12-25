import "server-only";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";

export interface AuditLogEntry {
  id: string;
  admin_email: string;
  action: string;
  target_type: string | null;
  target_id: string | null;
  details: Record<string, unknown>;
  ip_address: string | null;
  created_at: string;
}

export async function logAdminAction(params: {
  adminEmail: string;
  action: string;
  targetType?: string | null;
  targetId?: string | null;
  details?: Record<string, unknown>;
  ip?: string | null;
}): Promise<void> {
  const admin = createSupabaseAdminClient();
  const { error } = await admin.from("admin_audit_log").insert({
    admin_email: params.adminEmail.toLowerCase(),
    action: params.action,
    target_type: params.targetType ?? null,
    target_id: params.targetId ?? null,
    details: params.details ?? {},
    ip_address: params.ip ?? null,
  });

  if (error) {
    console.error("[admin/audit] Failed recording audit log:", error);
  }
}

export async function listAuditLogs(params?: {
  action?: string;
  adminEmail?: string;
  limit?: number;
}): Promise<AuditLogEntry[]> {
  const admin = createSupabaseAdminClient();
  let query = admin
    .from("admin_audit_log")
    .select("id, admin_email, action, target_type, target_id, details, ip_address, created_at")
    .order("created_at", { ascending: false })
    .limit(Math.min(500, Math.max(1, params?.limit ?? 150)));

  if (params?.action && params.action !== "all") {
    query = query.eq("action", params.action);
  }
  if (params?.adminEmail) {
    query = query.ilike("admin_email", `%${params.adminEmail.trim()}%`);
  }

  const { data, error } = await query;
  if (error || !data) {
    console.error("[admin/audit] Failed listing logs:", error);
    return [];
  }
  return data as AuditLogEntry[];
}
