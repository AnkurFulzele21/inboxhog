import { describe, expect, it } from "vitest";
import { SlidingWindowRateLimiter } from "./rate-limit.js";

describe("SlidingWindowRateLimiter", () => {
  it("allows requests within the limit and blocks excess with retryAfterSec", () => {
    const limiter = new SlidingWindowRateLimiter({
      windowMs: 60_000,
      maxRequests: 3,
    });

    const t0 = 1_000_000;
    expect(limiter.check("ip-1", t0)).toEqual({
      allowed: true,
      remaining: 2,
      retryAfterSec: 0,
      limit: 3,
    });
    expect(limiter.check("ip-1", t0 + 1_000).remaining).toBe(1);
    expect(limiter.check("ip-1", t0 + 2_000).remaining).toBe(0);

    const blocked = limiter.check("ip-1", t0 + 10_000);
    expect(blocked.allowed).toBe(false);
    expect(blocked.remaining).toBe(0);
    expect(blocked.retryAfterSec).toBe(50);

    // Unrelated key is unaffected.
    expect(limiter.check("ip-2", t0 + 10_000).allowed).toBe(true);
  });

  it("expires old requests as the sliding window advances", () => {
    const limiter = new SlidingWindowRateLimiter({
      windowMs: 10_000,
      maxRequests: 2,
    });

    const t0 = 500_000;
    expect(limiter.check("k", t0).allowed).toBe(true);
    expect(limiter.check("k", t0 + 4_000).allowed).toBe(true);
    expect(limiter.check("k", t0 + 5_000).allowed).toBe(false);

    // After first timestamp leaves the window, one slot frees up.
    const freed = limiter.check("k", t0 + 10_001);
    expect(freed.allowed).toBe(true);
    expect(freed.remaining).toBe(0);
  });

  it("evicts expired and oldest buckets when maxTrackedKeys is reached", () => {
    const limiter = new SlidingWindowRateLimiter({
      windowMs: 10_000,
      maxRequests: 5,
      maxTrackedKeys: 3,
    });

    const t0 = 2_000_000;
    limiter.check("a", t0);
    limiter.check("b", t0 + 1_000);
    limiter.check("c", t0 + 2_000);
    expect(limiter.size).toBe(3);

    // Still active: adding "d" evicts oldest ("a") so size stays bounded.
    limiter.check("d", t0 + 3_000);
    expect(limiter.size).toBe(3);

    // After expiry, expired keys are cleared before inserting new ones.
    limiter.check("e", t0 + 20_000);
    expect(limiter.size).toBe(1);
  });

  it("validates constructor bounds and guards against NTP clock rollbacks", () => {
    expect(
      () => new SlidingWindowRateLimiter({ windowMs: 0, maxRequests: 1 })
    ).toThrow();
    expect(
      () =>
        new SlidingWindowRateLimiter({
          windowMs: 1_000,
          maxRequests: 1,
          maxTrackedKeys: 0,
        })
    ).toThrow();

    const limiter = new SlidingWindowRateLimiter({
      windowMs: 10_000,
      maxRequests: 1,
    });
    limiter.check("k", 2_000_000);
    // Simulated clock rollback earlier than previous hit discards future entry cleanly.
    expect(limiter.check("k", 1_999_000).allowed).toBe(true);
  });

  it("enforces exact cap under a 100-request concurrent burst", async () => {
    const limiter = new SlidingWindowRateLimiter({
      windowMs: 60_000,
      maxRequests: 20,
    });
    const now = 3_000_000;
    const results = await Promise.all(
      Array.from({ length: 100 }, () => Promise.resolve(limiter.check("burst-ws", now)))
    );
    const allowed = results.filter((r) => r.allowed).length;
    const blocked = results.filter((r) => !r.allowed).length;
    expect(allowed).toBe(20);
    expect(blocked).toBe(80);
  });
});
