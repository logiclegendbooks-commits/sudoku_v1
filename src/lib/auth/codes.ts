import crypto from "node:crypto";

const CODE_SECRET = process.env.AUTH_CODE_SECRET || "dev-only-fallback-secret-change-in-prod";

export function generateSixDigitCode(): string {
  const num = crypto.randomInt(0, 1_000_000);
  return String(num).padStart(6, "0");
}

export function hashVerificationCode(
  email: string,
  purpose: "email_verify" | "admin_login",
  code: string
): string {
  const normalized = email.trim().toLowerCase();
  return crypto
    .createHmac("sha256", CODE_SECRET)
    .update(`${purpose}:${normalized}:${code.trim()}`)
    .digest("hex");
}

export function verifyCodeHash(expectedHex: string, actualHex: string): boolean {
  const a = Buffer.from(expectedHex, "hex");
  const b = Buffer.from(actualHex, "hex");
  if (a.length === 0 || a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

export function hashClientIp(ip: string): string {
  return crypto
    .createHmac("sha256", CODE_SECRET)
    .update(`ip:${ip}`)
    .digest("hex")
    .slice(0, 32);
}
