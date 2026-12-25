import net from "node:net";
import { NextRequest, NextResponse } from "next/server";
import { buildRateLimitHeaders, SlidingWindowRateLimiter } from "@inboxhog/shared";

const MAX_LIMITER_BUCKETS = 256;
const limiters = new Map<string, SlidingWindowRateLimiter>();

export interface RateLimitConfig {
  windowMs: number;
  maxRequests: number;
  maxTrackedKeys?: number;
}

function sanitizeIp(raw: string | null | undefined): string | null {
  if (!raw) return null;
  const candidate = raw.trim().replace(/^\[|\]$/g, "");
  return net.isIP(candidate) !== 0 ? candidate : null;
}

/**
 * Extracts a client IP while avoiding blind trust of spoofable headers.
 * Set `TRUST_PROXY_HEADERS=cloudflare` behind Cloudflare, or `proxy` (default)
 * behind a trusted reverse proxy that appends to `X-Forwarded-For` / sets `X-Real-IP`.
 * Set `TRUST_PROXY_HEADERS=none` for direct exposed deployments.
 */
export function getClientIp(request: NextRequest): string {
  const mode = (process.env.TRUST_PROXY_HEADERS ?? "proxy").trim().toLowerCase();

  if (mode === "cloudflare") {
    // Strictly trust only cf-connecting-ip behind Cloudflare (never fall back to spoofable headers).
    return sanitizeIp(request.headers.get("cf-connecting-ip")) ?? "unknown";
  }

  if (mode === "proxy" || mode === "true") {
    const xff = request.headers.get("x-forwarded-for");
    if (xff) {
      // Pick the rightmost valid IP added by the nearest trusted proxy hop.
      const parts = xff.split(",").map((p) => p.trim()).filter(Boolean);
      for (let i = parts.length - 1; i >= 0; i--) {
        const ip = sanitizeIp(parts[i]);
        if (ip) return ip;
      }
    }
  }

  return "unknown";
}

function getLimiter(
  bucketName: string,
  config: RateLimitConfig
): SlidingWindowRateLimiter {
  const maxKeys = config.maxTrackedKeys ?? 5_000;
  const cacheKey = `${bucketName}:${config.windowMs}:${config.maxRequests}:${maxKeys}`;
  let limiter = limiters.get(cacheKey);
  if (!limiter) {
    if (limiters.size >= MAX_LIMITER_BUCKETS) {
      const oldestKey = limiters.keys().next().value;
      if (oldestKey !== undefined) limiters.delete(oldestKey);
    }
    limiter = new SlidingWindowRateLimiter(config);
    limiters.set(cacheKey, limiter);
  }
  return limiter;
}

export type EnforcedRateLimit =
  | { ok: true; limit: number; remaining: number; resetEpochSec: number }
  | {
      ok: false;
      retryAfterSec: number;
      limit: number;
      remaining: 0;
      resetEpochSec: number;
    };

export function enforceRateLimitByKey(
  key: string,
  bucketName: string,
  config: RateLimitConfig
): EnforcedRateLimit {
  const decision = getLimiter(bucketName, config).check(key);
  const resetEpochSec =
    Math.floor(Date.now() / 1000) +
    (decision.allowed
      ? Math.max(1, Math.ceil(config.windowMs / 1000))
      : decision.retryAfterSec);

  if (!decision.allowed) {
    return {
      ok: false,
      retryAfterSec: decision.retryAfterSec,
      limit: decision.limit,
      remaining: 0,
      resetEpochSec,
    };
  }
  return {
    ok: true,
    limit: decision.limit,
    remaining: decision.remaining,
    resetEpochSec,
  };
}

export function enforceRateLimit(
  request: NextRequest,
  bucketName: string,
  config: RateLimitConfig
): EnforcedRateLimit {
  return enforceRateLimitByKey(getClientIp(request), bucketName, config);
}

export function withRateLimitHeaders(
  response: NextResponse,
  headers: Record<string, string>
): NextResponse {
  for (const [k, v] of Object.entries(headers)) {
    response.headers.set(k, v);
  }
  return response;
}

export function rateLimitJsonResponse(
  retryAfterSec: number,
  extraHeaders?: Record<string, string>,
  body: Record<string, unknown> = {
    error: "rate_limited",
    error_description: "Too many requests. Please retry shortly.",
  },
  meta?: { limit?: number; resetEpochSec?: number }
): NextResponse {
  const rlHeaders =
    typeof meta?.limit === "number"
      ? buildRateLimitHeaders({
          limit: meta.limit,
          remaining: 0,
          retryAfterSec,
          resetEpochSec: meta.resetEpochSec,
        })
      : { "Retry-After": String(retryAfterSec) };
  return NextResponse.json(body, {
    status: 429,
    headers: {
      ...extraHeaders,
      "Cache-Control": "no-store",
      ...rlHeaders,
    },
  });
}
