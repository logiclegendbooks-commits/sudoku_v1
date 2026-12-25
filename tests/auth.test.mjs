import test from "node:test";
import assert from "node:assert/strict";
import crypto from "node:crypto";

function generateCode() {
  return String(crypto.randomInt(0, 1_000_000)).padStart(6, "0");
}

function hashCode(email, purpose, code, secret) {
  return crypto
    .createHmac("sha256", secret)
    .update(`${purpose}:${email.trim().toLowerCase()}:${code.trim()}`)
    .digest("hex");
}

function safeNextPath(next, fallback = "/dashboard") {
  if (!next || typeof next !== "string") return fallback;
  const trimmed = next.trim();
  if (!trimmed.startsWith("/") || trimmed.startsWith("//") || trimmed.includes("\\")) {
    return fallback;
  }
  return trimmed;
}

test("6-digit verification code format and HMAC verification", () => {
  const code = generateCode();
  assert.match(code, /^\d{6}$/);

  const secret = "test-secret-key";
  const h1 = hashCode("Player@Example.com", "email_verify", code, secret);
  const h2 = hashCode("player@example.com ", "email_verify", code, secret);
  const h3 = hashCode("player@example.com", "email_verify", "000000", secret);

  assert.equal(h1, h2);
  if (code !== "000000") {
    assert.notEqual(h1, h3);
  }
});

test("safeNextPath blocks open redirects", () => {
  assert.equal(safeNextPath("/dashboard"), "/dashboard");
  assert.equal(safeNextPath("/settings?tab=security"), "/settings?tab=security");
  assert.equal(safeNextPath("https://evil.com"), "/dashboard");
  assert.equal(safeNextPath("//evil.com"), "/dashboard");
  assert.equal(safeNextPath("/\\evil.com"), "/dashboard");
  assert.equal(safeNextPath(null), "/dashboard");
});
