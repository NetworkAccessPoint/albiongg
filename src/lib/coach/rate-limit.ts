import { getServerEnv } from "@/lib/env";

interface RateBucket {
  timestamps: number[];
}

const buckets = new Map<string, RateBucket>();
let nextSweep = 0;

export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  retryAfterSeconds: number;
}

export function checkCoachRateLimit(clientKey: string): RateLimitResult {
  const env = getServerEnv();
  const now = Date.now();
  const windowStart = now - env.COACH_RATE_LIMIT_WINDOW_MS;

  if (now >= nextSweep) {
    for (const [key, entry] of buckets) {
      if (entry.timestamps[entry.timestamps.length - 1] <= windowStart) buckets.delete(key);
    }
    nextSweep = now + env.COACH_RATE_LIMIT_WINDOW_MS;
  }
  const bucket = buckets.get(clientKey) ?? { timestamps: [] };
  bucket.timestamps = bucket.timestamps.filter((ts) => ts > windowStart);

  if (bucket.timestamps.length >= env.COACH_RATE_LIMIT_MAX_REQUESTS) {
    const oldest = bucket.timestamps[0] ?? now;
    const retryAfterSeconds = Math.max(
      1,
      Math.ceil((oldest + env.COACH_RATE_LIMIT_WINDOW_MS - now) / 1000),
    );
    buckets.set(clientKey, bucket);
    return {
      allowed: false,
      remaining: 0,
      retryAfterSeconds,
    };
  }

  bucket.timestamps.push(now);
  buckets.set(clientKey, bucket);

  return {
    allowed: true,
    remaining: Math.max(
      0,
      env.COACH_RATE_LIMIT_MAX_REQUESTS - bucket.timestamps.length,
    ),
    retryAfterSeconds: 0,
  };
}

export function resetRateLimitBucketsForTest(): void {
  buckets.clear();
}
