import net from "node:net";
import { NextRequest, NextResponse } from "next/server";
import { SlidingWindowRateLimiter } from "@inboxhog/shared";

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
    const cfIp = sanitizeIp(request.headers.get("cf-connecting-ip"));
    if (cfIp) return cfIp;
  }

  if (mode === "cloudflare" || mode === "proxy" || mode === "true") {
    const realIp = sanitizeIp(request.headers.get("x-real-ip"));
    if (realIp) return realIp;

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
    limiter = new SlidingWindowRateLimiter(config);
    limiters.set(cacheKey, limiter);
  }
  return limiter;
}

export function enforceRateLimitByKey(
  key: string,
  bucketName: string,
  config: RateLimitConfig
): { ok: true } | { ok: false; retryAfterSec: number; limit: number } {
  const decision = getLimiter(bucketName, config).check(key);
  if (!decision.allowed) {
    return {
      ok: false,
      retryAfterSec: decision.retryAfterSec,
      limit: decision.limit,
    };
  }
  return { ok: true };
}

export function enforceRateLimit(
  request: NextRequest,
  bucketName: string,
  config: RateLimitConfig
): { ok: true } | { ok: false; retryAfterSec: number; limit: number } {
  return enforceRateLimitByKey(getClientIp(request), bucketName, config);
}

export function rateLimitJsonResponse(
  retryAfterSec: number,
  extraHeaders?: Record<string, string>,
  body: Record<string, unknown> = {
    error: "rate_limited",
    error_description: "Too many requests. Please retry shortly.",
  }
): NextResponse {
  return NextResponse.json(body, {
    status: 429,
    headers: {
      ...extraHeaders,
      "Cache-Control": "no-store",
      "Retry-After": String(retryAfterSec),
    },
  });
}
