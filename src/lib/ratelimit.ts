import { createHash } from "node:crypto";
import { incrementBucket, purgeOldBuckets } from "@/repositories/apikey.repository";

export interface RateLimitResult {
  allowed: boolean;
  limit: number;
  remaining: number;
  /** Unix seconds when the window resets. */
  resetAt: number;
  retryAfterSeconds: number;
}

/**
 * Fixed-window rate limit stored in PostgreSQL, so it holds across serverless instances.
 * Fine for MVP traffic; swap for Redis/Upstash if you need sub-millisecond checks at scale.
 */
export async function rateLimit(opts: { key: string; limit: number; windowSeconds: number; now?: number }): Promise<RateLimitResult> {
  const now = opts.now ?? Date.now();
  const windowMs = opts.windowSeconds * 1000;
  const start = Math.floor(now / windowMs) * windowMs;
  const count = await incrementBucket(opts.key, new Date(start));
  if (Math.random() < 0.01) void purgeOldBuckets(new Date(now - 86_400_000)).catch(() => undefined);
  const resetAt = Math.ceil((start + windowMs) / 1000);
  return {
    allowed: count <= opts.limit,
    limit: opts.limit,
    remaining: Math.max(0, opts.limit - count),
    resetAt,
    retryAfterSeconds: Math.max(1, resetAt - Math.floor(now / 1000)),
  };
}

/**
 * Pseudonymous visitor key for rate limiting: a salted daily hash of the IP address. The IP itself
 * is never stored, and the hash changes every day, so it cannot be used to follow anyone.
 */
export function clientKey(headers: Headers, now = new Date()): string {
  const ip = headers.get("x-forwarded-for")?.split(",")[0]?.trim() || headers.get("x-real-ip") || "unknown";
  const day = now.toISOString().slice(0, 10);
  return createHash("sha256").update(`${process.env.AUTH_SECRET ?? "dev"}:${day}:${ip}`).digest("hex").slice(0, 16);
}
