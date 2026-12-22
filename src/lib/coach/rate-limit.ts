import { getServerEnv } from "@/lib/env";

interface RateBucket {
  timestamps: number[];
}

const buckets = new Map<string, RateBucket>();
let lastSweepAt = 0;

/** Upper bound on tracked client keys, so the map cannot grow without limit. */
const MAX_TRACKED_CLIENTS = 10_000;

export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  retryAfterSeconds: number;
}

/**
 * Resolves the rate-limit key for a request.
 *
 * `X-Forwarded-For` is client-controlled unless a proxy we operate appended to
 * it, so it is only read when `trustedProxyHops` says how many such proxies sit
 * in front of the app. The client address is then the entry that the outermost
 * trusted proxy appended (counted from the right); anything to its left was
 * supplied by the client and is ignored. With no trusted proxy every request
 * shares one bucket.
 */
export function resolveClientKey(
  forwardedForHeader: string | null,
  trustedProxyHops: number,
): string {
  if (trustedProxyHops <= 0 || !forwardedForHeader) {
    return "shared";
  }
  const entries = forwardedForHeader
    .split(",")
    .map((entry) => entry.trim())
    .filter((entry) => entry.length > 0);
  const candidate = entries[entries.length - trustedProxyHops];
  return candidate ? `ip:${candidate.slice(0, 64)}` : "shared";
}

function sweepExpiredBuckets(now: number, windowMs: number): void {
  if (now - lastSweepAt < windowMs && buckets.size < MAX_TRACKED_CLIENTS) {
    return;
  }
  lastSweepAt = now;
  const windowStart = now - windowMs;
  for (const [key, bucket] of buckets) {
    const newest = bucket.timestamps[bucket.timestamps.length - 1];
    if (newest === undefined || newest <= windowStart) {
      buckets.delete(key);
    }
  }
  // Still over the cap after expiry: evict the oldest-inserted keys.
  for (const key of buckets.keys()) {
    if (buckets.size < MAX_TRACKED_CLIENTS) break;
    buckets.delete(key);
  }
}

export function checkCoachRateLimit(clientKey: string): RateLimitResult {
  const env = getServerEnv();
  const now = Date.now();
  const windowStart = now - env.COACH_RATE_LIMIT_WINDOW_MS;

  sweepExpiredBuckets(now, env.COACH_RATE_LIMIT_WINDOW_MS);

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

export type LimitedBodyResult =
  | { ok: true; text: string }
  | { ok: false; reason: "too_large" };

/**
 * Reads a request body but stops as soon as it exceeds `maxBytes`, instead of
 * buffering an arbitrarily large payload before checking its size.
 */
export async function readBodyWithLimit(
  request: Request,
  maxBytes: number,
): Promise<LimitedBodyResult> {
  const declaredLength = Number(request.headers.get("content-length"));
  if (Number.isFinite(declaredLength) && declaredLength > maxBytes) {
    return { ok: false, reason: "too_large" };
  }
  if (!request.body) {
    return { ok: true, text: "" };
  }

  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let received = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    received += value.byteLength;
    if (received > maxBytes) {
      await reader.cancel();
      return { ok: false, reason: "too_large" };
    }
    chunks.push(value);
  }

  return { ok: true, text: Buffer.concat(chunks).toString("utf8") };
}

export function getTrackedClientCountForTest(): number {
  return buckets.size;
}

export function resetRateLimitBucketsForTest(): void {
  buckets.clear();
  lastSweepAt = 0;
}
