export interface SlidingWindowRateLimiterOptions {
  /** Rolling window duration in milliseconds. */
  windowMs: number;
  /** Maximum number of allowed requests per key within `windowMs`. */
  maxRequests: number;
  /** Hard upper bound on tracked keys to prevent unbounded memory growth. */
  maxTrackedKeys?: number;
}

export interface RateLimitDecision {
  allowed: boolean;
  remaining: number;
  retryAfterSec: number;
  limit: number;
}

/**
 * Bounded in-memory sliding-window rate limiter suitable for single-instance
 * self-hosted deployments and serverless warm-instance burst protection.
 */
export class SlidingWindowRateLimiter {
  private readonly windowMs: number;
  private readonly maxRequests: number;
  private readonly maxTrackedKeys: number;
  private readonly buckets = new Map<string, number[]>();

  constructor(options: SlidingWindowRateLimiterOptions) {
    if (!Number.isFinite(options.windowMs) || options.windowMs <= 0) {
      throw new Error("windowMs must be a positive number.");
    }
    if (!Number.isInteger(options.maxRequests) || options.maxRequests <= 0) {
      throw new Error("maxRequests must be a positive integer.");
    }
    const maxTrackedKeys = options.maxTrackedKeys ?? 5_000;
    if (!Number.isInteger(maxTrackedKeys) || maxTrackedKeys <= 0) {
      throw new Error("maxTrackedKeys must be a positive integer.");
    }
    this.windowMs = options.windowMs;
    this.maxRequests = options.maxRequests;
    this.maxTrackedKeys = maxTrackedKeys;
  }

  check(key: string, now = Date.now()): RateLimitDecision {
    const normalizedKey = key.trim().slice(0, 128) || "unknown";
    const cutoff = now - this.windowMs;
    const maxRetrySec = Math.max(1, Math.ceil(this.windowMs / 1000));

    if (
      this.buckets.size >= this.maxTrackedKeys &&
      !this.buckets.has(normalizedKey)
    ) {
      this.evict(cutoff);
    }

    const existing = this.buckets.get(normalizedKey);
    // Discard expired and future timestamps (guards against NTP clock rollbacks).
    const hits = existing
      ? existing.filter((ts) => ts > cutoff && ts <= now)
      : [];

    // Refresh LRU order so freshly active/blocked keys are never evicted before stale ones.
    if (this.buckets.has(normalizedKey)) {
      this.buckets.delete(normalizedKey);
    }

    if (hits.length >= this.maxRequests) {
      const oldest = hits[0] ?? now;
      const retryAfterSec = Math.min(
        maxRetrySec,
        Math.max(1, Math.ceil((oldest + this.windowMs - now) / 1000))
      );
      this.buckets.set(normalizedKey, hits);
      return {
        allowed: false,
        remaining: 0,
        retryAfterSec,
        limit: this.maxRequests,
      };
    }

    hits.push(now);
    this.buckets.set(normalizedKey, hits);
    return {
      allowed: true,
      remaining: Math.max(0, this.maxRequests - hits.length),
      retryAfterSec: 0,
      limit: this.maxRequests,
    };
  }

  get size(): number {
    return this.buckets.size;
  }

  private evict(cutoff: number): void {
    // Bounded scan to avoid O(N*M) event-loop stalls under spoofed-key churn.
    let scanned = 0;
    const scanCap = 250;
    for (const [k, times] of this.buckets) {
      scanned += 1;
      const lastTs = times[times.length - 1] ?? 0;
      if (lastTs <= cutoff) {
        this.buckets.delete(k);
      }
      if (scanned >= scanCap) break;
    }
    while (this.buckets.size >= this.maxTrackedKeys) {
      const oldestKey = this.buckets.keys().next().value;
      if (oldestKey === undefined) break;
      this.buckets.delete(oldestKey);
    }
  }
}
