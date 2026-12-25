export const ADMIN_SESSION_COOKIE = "wbs_admin_session";
export const ADMIN_LOGIN_CODE_TTL_MINUTES = 10;
export const ADMIN_LOGIN_MAX_ATTEMPTS = 5;
export const ADMIN_SESSION_TTL_HOURS = 8;

export function getAdminPath(): string | null {
  const raw = (process.env.ADMIN_PATH || "").trim().replace(/^\/+|\/+$/g, "");
  if (!raw || raw.includes("/") || raw === "admin") {
    return null;
  }
  return raw;
}

export function getAllowedAdminEmails(): string[] {
  const raw = process.env.ADMIN_EMAILS || "";
  return raw
    .split(",")
    .map((e) => e.trim().toLowerCase())
    .filter((e) => e.length > 0 && e.includes("@"));
}

export function isAllowedAdminEmail(email: string): boolean {
  const normalized = email.trim().toLowerCase();
  if (!normalized) return false;
  return getAllowedAdminEmails().includes(normalized);
}

export function getAdminSessionSecret(): string {
  const secret = process.env.ADMIN_SESSION_SECRET || "";
  if (secret.length >= 16) return secret;
  if (process.env.NODE_ENV === "production") {
    throw new Error("ADMIN_SESSION_SECRET must be set (32+ hex chars) in production.");
  }
  return "dev-only-admin-session-secret-change-in-production";
}

export function adminHref(adminPath: string, subPath = ""): string {
  const clean = subPath.startsWith("/") ? subPath : subPath ? `/${subPath}` : "";
  return `/admin-portal/${adminPath}${clean}`;
}
