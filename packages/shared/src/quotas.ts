export type PlanId = "free" | "starter" | "pro" | "agency";

export type QuotaMetric =
  | "ai_calls"
  | "byo_ai_calls"
  | "dms_sent"
  | "reels_scheduled"
  | "api_requests";

export interface PlanQuotaLimits {
  plan: PlanId;
  aiCallsPerMonth: number;
  dmsPerMonth: number;
  reelsPerMonth: number;
  apiRequestsPerMinute: number;
  apiRequestsPerMonth: number;
  maxIgAccounts: number;
  estimatedMonthlyAiCapUsd: number;
}

/**
 * Option 1 paywall quotas aligned 1:1 with pricing-card.tsx:
 * - "free" is unpaid/expired and has ZERO cloud execution quotas.
 * - "starter" includes core DM automations, Reel scheduling, Remote MCP, CLI, & 250 AI replies/mo.
 * - "pro" scales volume + unlocks REST API keys & n8n/Make/Zapier webhooks.
 * - "agency" adds 25 IG accounts, 200K DMs/mo, 10K AI replies/mo, & BYO AI keys.
 */
export const PLAN_QUOTAS: Readonly<Record<PlanId, PlanQuotaLimits>> = {
  free: {
    plan: "free",
    aiCallsPerMonth: 0,
    dmsPerMonth: 0,
    reelsPerMonth: 0,
    apiRequestsPerMinute: 0,
    apiRequestsPerMonth: 0,
    maxIgAccounts: 0,
    estimatedMonthlyAiCapUsd: 0,
  },
  starter: {
    plan: "starter",
    aiCallsPerMonth: 250,
    dmsPerMonth: 5_000,
    reelsPerMonth: 300,
    apiRequestsPerMinute: 60,
    apiRequestsPerMonth: 10_000,
    maxIgAccounts: 1,
    estimatedMonthlyAiCapUsd: 1.0,
  },
  pro: {
    plan: "pro",
    aiCallsPerMonth: 2_500,
    dmsPerMonth: 50_000,
    reelsPerMonth: 750,
    apiRequestsPerMinute: 120,
    apiRequestsPerMonth: 150_000,
    maxIgAccounts: 5,
    estimatedMonthlyAiCapUsd: 10.0,
  },
  agency: {
    plan: "agency",
    aiCallsPerMonth: 10_000,
    dmsPerMonth: 200_000,
    reelsPerMonth: 2_500,
    apiRequestsPerMinute: 300,
    apiRequestsPerMonth: 600_000,
    maxIgAccounts: 25,
    estimatedMonthlyAiCapUsd: 35.0,
  },
};

/**
 * Abuse-proof caps for one-time no-card 7-day trials.
 * Keeps worst-case platform AI exposure < $0.05 per trial account.
 */
export const TRIAL_QUOTAS: Readonly<
  Record<"starter" | "pro" | "agency", PlanQuotaLimits>
> = {
  starter: {
    plan: "starter",
    aiCallsPerMonth: 10,
    dmsPerMonth: 150,
    reelsPerMonth: 5,
    apiRequestsPerMinute: 20,
    apiRequestsPerMonth: 200,
    maxIgAccounts: 1,
    estimatedMonthlyAiCapUsd: 0.05,
  },
  pro: {
    plan: "pro",
    aiCallsPerMonth: 25,
    dmsPerMonth: 250,
    reelsPerMonth: 5,
    apiRequestsPerMinute: 30,
    apiRequestsPerMonth: 500,
    maxIgAccounts: 1,
    estimatedMonthlyAiCapUsd: 0.25,
  },
  agency: {
    plan: "agency",
    aiCallsPerMonth: 30,
    dmsPerMonth: 300,
    reelsPerMonth: 5,
    apiRequestsPerMinute: 30,
    apiRequestsPerMonth: 500,
    maxIgAccounts: 3,
    estimatedMonthlyAiCapUsd: 0.3,
  },
};

export function normalizePlanId(raw: string | null | undefined): PlanId {
  const cleaned = (raw ?? "").trim().toLowerCase();
  if (cleaned === "starter" || cleaned === "pro" || cleaned === "agency") {
    return cleaned;
  }
  return "free";
}

export function getPlanQuotas(plan: string | null | undefined): PlanQuotaLimits {
  return PLAN_QUOTAS[normalizePlanId(plan)];
}

export function getEffectivePlanQuotas(
  plan: PlanId,
  isNoCardTrial = false
): PlanQuotaLimits {
  if (
    isNoCardTrial &&
    (plan === "starter" || plan === "pro" || plan === "agency")
  ) {
    return TRIAL_QUOTAS[plan];
  }
  return PLAN_QUOTAS[plan];
}

/**
 * Global safety brake for platform-billed AI calls per UTC day.
 * Prevents sudden runaway bills across all workspaces combined.
 */
export function getGlobalDailyPlatformAiCap(envVal?: string): number {
  const raw = envVal ?? (typeof process !== "undefined" ? process.env.GLOBAL_DAILY_AI_CALL_CAP : undefined);
  const parsed = Number(raw);
  if (!Number.isFinite(parsed) || parsed <= 0) {
    return 20_000;
  }
  return Math.min(500_000, Math.max(100, Math.floor(parsed)));
}

export function currentUtcMonthKey(now = new Date()): string {
  const y = now.getUTCFullYear();
  const m = String(now.getUTCMonth() + 1).padStart(2, "0");
  return `${y}-${m}`;
}

export function currentUtcDayKey(now = new Date()): string {
  const m = currentUtcMonthKey(now);
  const d = String(now.getUTCDate()).padStart(2, "0");
  return `${m}-${d}`;
}

export function evaluateUsageThreshold(
  used: number,
  limit: number
): { pct: number; level: "ok" | "warning_80" | "exceeded_100"; remaining: number } {
  const safeUsed = Number.isFinite(used) && used > 0 ? Math.floor(used) : 0;
  const safeLimit = Number.isFinite(limit) && limit > 0 ? Math.floor(limit) : 0;
  if (safeLimit === 0) {
    return { pct: 100, level: "exceeded_100", remaining: 0 };
  }
  const pct = Math.min(100, Math.round((safeUsed / safeLimit) * 100));
  const remaining = Math.max(0, safeLimit - safeUsed);
  const level =
    safeUsed >= safeLimit
      ? "exceeded_100"
      : safeUsed / safeLimit >= 0.8
        ? "warning_80"
        : "ok";
  return { pct, level, remaining };
}

// Conservative per-1M-token USD pricing for fast small closer models.
// Stored as integer micro-USD (1 USD = 1_000_000 micro-USD).
const MODEL_PRICING_MICROUSD_PER_1M: Record<
  "openai" | "anthropic" | "gemini",
  { input: number; output: number }
> = {
  openai: { input: 150_000, output: 600_000 }, // gpt-4o-mini class ($0.15 / $0.60 per 1M)
  anthropic: { input: 800_000, output: 4_000_000 }, // haiku class ($0.80 / $4.00 per 1M)
  gemini: { input: 100_000, output: 400_000 }, // flash-lite class ($0.10 / $0.40 per 1M)
};

export function estimateAiCallCostMicroUsd(
  provider: "openai" | "anthropic" | "gemini",
  inputTokens: number,
  outputTokens: number
): number {
  const rates = MODEL_PRICING_MICROUSD_PER_1M[provider];
  const inTok = Number.isFinite(inputTokens) && inputTokens > 0 ? inputTokens : 0;
  const outTok = Number.isFinite(outputTokens) && outputTokens > 0 ? outputTokens : 0;
  const micro = (inTok * rates.input + outTok * rates.output) / 1_000_000;
  return Math.max(0, Math.ceil(micro));
}

export function buildRateLimitHeaders(decision: {
  limit: number;
  remaining: number;
  retryAfterSec: number;
  resetEpochSec?: number;
}): Record<string, string> {
  const headers: Record<string, string> = {
    "X-RateLimit-Limit": String(Math.max(0, Math.floor(decision.limit))),
    "X-RateLimit-Remaining": String(Math.max(0, Math.floor(decision.remaining))),
  };
  if (
    typeof decision.resetEpochSec === "number" &&
    Number.isFinite(decision.resetEpochSec) &&
    decision.resetEpochSec > 0
  ) {
    headers["X-RateLimit-Reset"] = String(Math.floor(decision.resetEpochSec));
  }
  if (decision.retryAfterSec > 0) {
    headers["Retry-After"] = String(Math.max(1, Math.ceil(decision.retryAfterSec)));
  }
  return headers;
}
