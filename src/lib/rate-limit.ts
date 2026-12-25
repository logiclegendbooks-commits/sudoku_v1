import "server-only";
import { Ratelimit } from "@upstash/ratelimit";
import { Redis } from "@upstash/redis";

type LimitAction =
  | "signup"
  | "login"
  | "verifyCode"
  | "resendCode"
  | "forgotPassword"
  | "resetPassword"
  | "proofUpload"
  | "puzzlePhotoUpload"
  | "puzzleHeartbeat"
  | "puzzleSave"
  | "settingsUpdate"
  | "deleteAccount"
  | "adminRequestCode"
  | "adminVerifyCode"
  | "adminAction";

const ACTION_CONFIG: Record<LimitAction, { requests: number; windowMs: number; windowLabel: `${number} s` | `${number} m` }> = {
  signup: { requests: 5, windowMs: 15 * 60 * 1000, windowLabel: "15 m" },
  login: { requests: 10, windowMs: 15 * 60 * 1000, windowLabel: "15 m" },
  verifyCode: { requests: 10, windowMs: 10 * 60 * 1000, windowLabel: "10 m" },
  resendCode: { requests: 5, windowMs: 10 * 60 * 1000, windowLabel: "10 m" },
  forgotPassword: { requests: 5, windowMs: 15 * 60 * 1000, windowLabel: "15 m" },
  resetPassword: { requests: 5, windowMs: 15 * 60 * 1000, windowLabel: "15 m" },
  proofUpload: { requests: 10, windowMs: 15 * 60 * 1000, windowLabel: "15 m" },
  puzzlePhotoUpload: { requests: 30, windowMs: 15 * 60 * 1000, windowLabel: "15 m" },
  puzzleHeartbeat: { requests: 240, windowMs: 15 * 60 * 1000, windowLabel: "15 m" },
  puzzleSave: { requests: 120, windowMs: 15 * 60 * 1000, windowLabel: "15 m" },
  settingsUpdate: { requests: 20, windowMs: 15 * 60 * 1000, windowLabel: "15 m" },
  deleteAccount: { requests: 3, windowMs: 15 * 60 * 1000, windowLabel: "15 m" },
  adminRequestCode: { requests: 5, windowMs: 15 * 60 * 1000, windowLabel: "15 m" },
  adminVerifyCode: { requests: 10, windowMs: 15 * 60 * 1000, windowLabel: "15 m" },
  adminAction: { requests: 120, windowMs: 15 * 60 * 1000, windowLabel: "15 m" },
};

const redisUrl = process.env.UPSTASH_REDIS_REST_URL;
const redisToken = process.env.UPSTASH_REDIS_REST_TOKEN;

const redis =
  redisUrl && redisToken
    ? new Redis({ url: redisUrl, token: redisToken })
    : null;

const limiters = new Map<LimitAction, Ratelimit>();
const memoryBuckets = new Map<string, number[]>();

function getUpstashLimiter(action: LimitAction): Ratelimit | null {
  if (!redis) return null;
  const existing = limiters.get(action);
  if (existing) return existing;

  const cfg = ACTION_CONFIG[action];
  const limiter = new Ratelimit({
    redis,
    limiter: Ratelimit.slidingWindow(cfg.requests, cfg.windowLabel),
    prefix: `wbs:rl:${action}`,
  });
  limiters.set(action, limiter);
  return limiter;
}

export async function checkRateLimit(
  action: LimitAction,
  identifier: string
): Promise<{ success: boolean; retryAfterSec: number }> {
  const upstash = getUpstashLimiter(action);
  if (upstash) {
    const res = await upstash.limit(identifier);
    const retryAfterSec = res.success
      ? 0
      : Math.max(1, Math.ceil((res.reset - Date.now()) / 1000));
    return { success: res.success, retryAfterSec };
  }

  if (process.env.NODE_ENV === "production") {
    throw new Error(
      "Rate limiting is not configured for production. Set UPSTASH_REDIS_REST_URL and UPSTASH_REDIS_REST_TOKEN."
    );
  }

  // In-memory sliding window fallback for local development only
  const cfg = ACTION_CONFIG[action];
  const key = `${action}:${identifier}`;
  const now = Date.now();
  const cutoff = now - cfg.windowMs;
  const timestamps = (memoryBuckets.get(key) ?? []).filter((t) => t > cutoff);

  if (timestamps.length >= cfg.requests) {
    const oldest = timestamps[0] ?? now;
    const retryAfterSec = Math.max(1, Math.ceil((oldest + cfg.windowMs - now) / 1000));
    memoryBuckets.set(key, timestamps);
    return { success: false, retryAfterSec };
  }

  timestamps.push(now);
  memoryBuckets.set(key, timestamps);
  return { success: true, retryAfterSec: 0 };
}
