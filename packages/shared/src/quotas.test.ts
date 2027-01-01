import { describe, expect, it } from "vitest";
import {
  buildRateLimitHeaders,
  currentUtcDayKey,
  currentUtcMonthKey,
  estimateAiCallCostMicroUsd,
  evaluateUsageThreshold,
  getEffectivePlanQuotas,
  getGlobalDailyPlatformAiCap,
  getPlanQuotas,
  normalizePlanId,
} from "./quotas.js";

describe("quotas", () => {
  it("normalizes plan IDs and returns Option A aligned quota tiers", () => {
    expect(normalizePlanId("PRO")).toBe("pro");
    expect(normalizePlanId("starter")).toBe("starter");
    expect(normalizePlanId("agency")).toBe("agency");
    expect(normalizePlanId("unknown")).toBe("free");
    expect(normalizePlanId(null)).toBe("free");

    expect(getPlanQuotas("free").aiCallsPerMonth).toBe(0);
    expect(getPlanQuotas("free").dmsPerMonth).toBe(0);
    expect(getPlanQuotas("free").apiRequestsPerMonth).toBe(0);
    expect(getPlanQuotas("starter").dmsPerMonth).toBe(5_000);
    expect(getPlanQuotas("starter").reelsPerMonth).toBe(300);
    expect(getPlanQuotas("starter").aiCallsPerMonth).toBe(250);
    expect(getPlanQuotas("starter").apiRequestsPerMonth).toBe(10_000);
    expect(getPlanQuotas("starter").apiRequestsPerMinute).toBe(60);
    expect(getPlanQuotas("pro").dmsPerMonth).toBe(50_000);
    expect(getPlanQuotas("pro").reelsPerMonth).toBe(750);
    expect(getPlanQuotas("pro").apiRequestsPerMinute).toBe(120);
    expect(getPlanQuotas("agency").dmsPerMonth).toBe(200_000);
    expect(getPlanQuotas("agency").maxIgAccounts).toBe(25);

    expect(getEffectivePlanQuotas("pro", true).aiCallsPerMonth).toBe(25);
    expect(getEffectivePlanQuotas("pro", true).dmsPerMonth).toBe(250);
    expect(getEffectivePlanQuotas("starter", true).reelsPerMonth).toBe(5);
    expect(getEffectivePlanQuotas("starter", true).aiCallsPerMonth).toBe(10);
    expect(getEffectivePlanQuotas("starter", true).apiRequestsPerMonth).toBe(200);
    expect(getEffectivePlanQuotas("agency", true)).toMatchObject({
      plan: "agency",
      aiCallsPerMonth: 30,
      dmsPerMonth: 300,
      reelsPerMonth: 5,
      apiRequestsPerMinute: 30,
      apiRequestsPerMonth: 500,
      maxIgAccounts: 3,
      estimatedMonthlyAiCapUsd: 0.3,
    });
    expect(getEffectivePlanQuotas("pro", false).aiCallsPerMonth).toBe(2_500);
  });

  it("clamps global daily platform AI cap", () => {
    expect(getGlobalDailyPlatformAiCap("")).toBe(20_000);
    expect(getGlobalDailyPlatformAiCap("invalid")).toBe(20_000);
    expect(getGlobalDailyPlatformAiCap("5")).toBe(100);
    expect(getGlobalDailyPlatformAiCap("9999999")).toBe(500_000);
    expect(getGlobalDailyPlatformAiCap("5000")).toBe(5_000);
  });

  it("formats UTC month and day keys", () => {
    const fixed = new Date("2026-12-05T23:59:59Z");
    expect(currentUtcMonthKey(fixed)).toBe("2026-12");
    expect(currentUtcDayKey(fixed)).toBe("2026-12-05");
  });

  it("evaluates 80% and 100% thresholds cleanly", () => {
    expect(evaluateUsageThreshold(10, 100)).toEqual({
      pct: 10,
      level: "ok",
      remaining: 90,
    });
    expect(evaluateUsageThreshold(80, 100)).toEqual({
      pct: 80,
      level: "warning_80",
      remaining: 20,
    });
    expect(evaluateUsageThreshold(100, 100)).toEqual({
      pct: 100,
      level: "exceeded_100",
      remaining: 0,
    });
    expect(evaluateUsageThreshold(120, 100)).toEqual({
      pct: 100,
      level: "exceeded_100",
      remaining: 0,
    });
    expect(evaluateUsageThreshold(0, 0).level).toBe("exceeded_100");
  });

  it("estimates AI call cost in non-negative micro-USD", () => {
    expect(estimateAiCallCostMicroUsd("openai", 1_000_000, 1_000_000)).toBe(750_000);
    expect(estimateAiCallCostMicroUsd("gemini", 1_000, 250)).toBe(200);
    expect(estimateAiCallCostMicroUsd("anthropic", -50, 0)).toBe(0);
  });

  it("builds standard rate limit headers", () => {
    expect(
      buildRateLimitHeaders({
        limit: 120,
        remaining: 119,
        retryAfterSec: 0,
        resetEpochSec: 1798100000,
      })
    ).toEqual({
      "X-RateLimit-Limit": "120",
      "X-RateLimit-Remaining": "119",
      "X-RateLimit-Reset": "1798100000",
    });

    expect(
      buildRateLimitHeaders({
        limit: 30,
        remaining: 0,
        retryAfterSec: 12,
      })
    ).toEqual({
      "X-RateLimit-Limit": "30",
      "X-RateLimit-Remaining": "0",
      "Retry-After": "12",
    });
  });
});
