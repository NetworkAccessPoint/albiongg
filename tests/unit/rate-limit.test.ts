import { afterEach, describe, expect, it, vi } from "vitest";
import {
  checkCoachRateLimit,
  getTrackedClientCountForTest,
  readBodyWithLimit,
  resetRateLimitBucketsForTest,
  resolveClientKey,
} from "@/lib/coach/rate-limit";

afterEach(() => {
  resetRateLimitBucketsForTest();
  vi.useRealTimers();
  vi.unstubAllEnvs();
});

describe("resolveClientKey", () => {
  it("ignores X-Forwarded-For when no proxy is trusted", () => {
    expect(resolveClientKey("1.1.1.1", 0)).toBe("shared");
    expect(resolveClientKey("2.2.2.2", 0)).toBe("shared");
    expect(resolveClientKey(null, 1)).toBe("shared");
  });

  it("uses the entry appended by the trusted proxy, not client-supplied ones", () => {
    expect(resolveClientKey("6.6.6.6, 203.0.113.7", 1)).toBe("ip:203.0.113.7");
    expect(resolveClientKey("9.9.9.9, 203.0.113.7", 1)).toBe("ip:203.0.113.7");
    expect(resolveClientKey("6.6.6.6, 203.0.113.7, 10.0.0.1", 2)).toBe(
      "ip:203.0.113.7",
    );
    expect(resolveClientKey("203.0.113.7", 2)).toBe("shared");
  });
});

describe("checkCoachRateLimit", () => {
  it("blocks after the limit and recovers after the window", () => {
    vi.stubEnv("COACH_RATE_LIMIT_MAX_REQUESTS", "2");
    vi.stubEnv("COACH_RATE_LIMIT_WINDOW_MS", "1000");
    vi.useFakeTimers();

    expect(checkCoachRateLimit("a").allowed).toBe(true);
    expect(checkCoachRateLimit("a").allowed).toBe(true);
    const blocked = checkCoachRateLimit("a");
    expect(blocked.allowed).toBe(false);
    expect(blocked.retryAfterSeconds).toBeGreaterThanOrEqual(1);
    expect(checkCoachRateLimit("b").allowed).toBe(true);

    vi.advanceTimersByTime(1001);
    expect(checkCoachRateLimit("a").allowed).toBe(true);
  });

  it("drops buckets of clients that went idle", () => {
    vi.stubEnv("COACH_RATE_LIMIT_WINDOW_MS", "1000");
    vi.useFakeTimers();

    for (let i = 0; i < 50; i += 1) checkCoachRateLimit(`client-${i}`);
    expect(getTrackedClientCountForTest()).toBe(50);

    vi.advanceTimersByTime(1001);
    checkCoachRateLimit("fresh");
    expect(getTrackedClientCountForTest()).toBe(1);
  });
});

describe("readBodyWithLimit", () => {
  function post(body: BodyInit, headers?: Record<string, string>) {
    return new Request("http://localhost/api/coach", {
      method: "POST",
      body,
      headers,
      duplex: "half",
    } as RequestInit);
  }

  it("returns the body when it fits", async () => {
    const result = await readBodyWithLimit(post("한글 본문"), 64);
    expect(result).toEqual({ ok: true, text: "한글 본문" });
  });

  it("rejects by declared Content-Length without reading", async () => {
    const result = await readBodyWithLimit(
      post("x", { "content-length": "999" }),
      64,
    );
    expect(result.ok).toBe(false);
  });

  it("stops reading a stream once it exceeds the limit", async () => {
    let pulled = 0;
    const stream = new ReadableStream<Uint8Array>({
      pull(controller) {
        pulled += 1;
        controller.enqueue(new Uint8Array(40));
        if (pulled > 100) controller.close();
      },
    });
    const result = await readBodyWithLimit(post(stream), 64);
    expect(result.ok).toBe(false);
    expect(pulled).toBeLessThan(10);
  });
});
