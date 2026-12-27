import { NextResponse } from "next/server";
import {
  buildRateLimitHeaders,
  currentUtcDayKey,
  currentUtcMonthKey,
  estimateAiCallCostMicroUsd,
  featureLabel,
  getEffectivePlanQuotas,
  getGlobalDailyPlatformAiCap,
  hasFeatureAccess,
  isCloudBillingEnforced,
  isOwnerBypassEmail,
  minimumPlanForFeature,
  resolveWorkspaceEntitlement,
  type PlanFeature,
  type PlanId,
  type PlanQuotaLimits,
  type QuotaMetric,
  type WorkspaceEntitlement,
} from "@inboxhog/shared";
import type { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { enforceRateLimitByKey } from "@/lib/rate-limit";
import { sendOperationalAlertEmail } from "@/lib/email";

type AdminClient = ReturnType<typeof createSupabaseAdminClient>;

export interface WorkspaceUsageSnapshot {
  plan: PlanId;
  monthKey: string;
  hasByoKey: boolean;
  isTrialing: boolean;
  migrationRequired: boolean;
  limits: PlanQuotaLimits;
  used: {
    aiCalls: number;
    byoAiCalls: number;
    aiEstimatedCostUsd: number;
    dmsSent: number;
    reelsScheduled: number;
    apiRequests: number;
  };
}

// In-memory safety brakes used ONLY if migration 0006 RPCs aren't applied yet,
// so runaway bills remain capped even before running the SQL migration.
const fallbackMonthlyCounters = new Map<string, number>();
const fallbackGlobalDaily = new Map<string, number>();

function bumpFallbackCounter(map: Map<string, number>, key: string, limit: number): {
  allowed: boolean;
  used: number;
} {
  if (map.size > 5_000) {
    const oldest = map.keys().next().value;
    if (oldest !== undefined) map.delete(oldest);
  }
  const current = map.get(key) ?? 0;
  if (limit > 0 && current + 1 > limit) {
    return { allowed: false, used: current };
  }
  const next = current + 1;
  map.set(key, next);
  return { allowed: true, used: next };
}

function isMissingRpcOrTableError(
  err: { code?: string; message?: string } | null | undefined
): boolean {
  if (!err) return false;
  if (
    err.code === "42P01" ||
    err.code === "42883" ||
    err.code === "PGRST202" ||
    err.code === "PGRST205"
  ) {
    return true;
  }
  const msg = (err.message ?? "").toLowerCase();
  return (
    msg.includes("does not exist") ||
    msg.includes("could not find the function") ||
    msg.includes("could not find the table")
  );
}

async function resolveOwnerEmailForBypass(
  admin: AdminClient,
  workspaceId: string
): Promise<string | null> {
  if (!(process.env.OWNER_BYPASS_EMAILS ?? "").trim()) return null;
  try {
    const owner = await admin
      .from("workspace_members")
      .select("user_id")
      .eq("workspace_id", workspaceId)
      .eq("role", "owner")
      .limit(1)
      .maybeSingle();
    if (!owner.data?.user_id) return null;
    const userRes = await admin.auth.admin.getUserById(owner.data.user_id);
    return userRes.data?.user?.email ?? null;
  } catch {
    return null;
  }
}

export async function resolveWorkspaceEntitlementAdmin(
  admin: AdminClient,
  workspaceId: string,
  emailHint?: string | null
): Promise<WorkspaceEntitlement> {
  if (!isCloudBillingEnforced()) {
    return resolveWorkspaceEntitlement(null, { email: emailHint ?? null });
  }

  try {
    const [{ data }, ownerEmail] = await Promise.all([
      admin
        .from("subscriptions")
        .select(
          "plan, status, provider, cancel_at_period_end, current_period_end, external_subscription_id"
        )
        .eq("workspace_id", workspaceId)
        .maybeSingle(),
      isOwnerBypassEmail(emailHint)
        ? Promise.resolve(emailHint ?? null)
        : resolveOwnerEmailForBypass(admin, workspaceId),
    ]);

    return resolveWorkspaceEntitlement(data, { email: ownerEmail });
  } catch {
    return resolveWorkspaceEntitlement(null, { email: emailHint ?? null });
  }
}

export async function requireWorkspaceAccessResponse(
  admin: AdminClient,
  workspaceId: string,
  feature: PlanFeature,
  emailHint?: string | null,
  extraHeaders?: Record<string, string>
): Promise<NextResponse | null> {
  const ent = await resolveWorkspaceEntitlementAdmin(admin, workspaceId, emailHint);
  if (hasFeatureAccess(ent.effectivePlan, feature)) {
    return null;
  }
  const requiredPlan = minimumPlanForFeature(feature);
  const label = featureLabel(feature);
  const planTitle = requiredPlan.charAt(0).toUpperCase() + requiredPlan.slice(1);
  return NextResponse.json(
    {
      error: "plan_upgrade_required",
      error_description: `${label} requires an active InboxHog ${planTitle} plan or higher. Activate a plan at /subscribe?plan=${requiredPlan}`,
      required_plan: requiredPlan,
      current_plan: ent.effectivePlan,
      upgrade_url: `/subscribe?plan=${requiredPlan}`,
    },
    {
      status: 402,
      headers: {
        ...extraHeaders,
        "Cache-Control": "no-store",
      },
    }
  );
}

async function notifyThresholdOwner(
  admin: AdminClient,
  params: {
    workspaceId: string;
    metricLabel: string;
    level: "80%" | "100%";
    used: number;
    limit: number;
  }
): Promise<void> {
  try {
    const owner = await admin
      .from("workspace_members")
      .select("user_id")
      .eq("workspace_id", params.workspaceId)
      .eq("role", "owner")
      .limit(1)
      .maybeSingle();
    if (!owner.data?.user_id) return;
    const userRes = await admin.auth.admin.getUserById(owner.data.user_id);
    const email = userRes.data?.user?.email;
    if (!email) return;

    const safeMetric = params.metricLabel.replace(/[\r\n&<>"']/g, " ");
    await sendOperationalAlertEmail({
      to: email,
      subject: `InboxHog: You reached ${params.level} of your monthly ${safeMetric} quota`,
      html: `<p>Your workspace has used <strong>${params.used.toLocaleString()} / ${params.limit.toLocaleString()}</strong> (${params.level}) of your monthly <strong>${safeMetric}</strong> quota.</p><p>Upgrade your plan or connect a BYO AI key in <strong>Dashboard → Billing</strong> to avoid interruptions.</p>`,
    });
  } catch {
    // Alerts are strictly best-effort and must never break workers.
  }
}

export async function getWorkspacePlanAndUsage(
  admin: AdminClient,
  workspaceId: string
): Promise<WorkspaceUsageSnapshot> {
  const monthKey = currentUtcMonthKey();
  const [ent, wsRes, usageRes] = await Promise.all([
    resolveWorkspaceEntitlementAdmin(admin, workspaceId),
    admin
      .from("workspaces")
      .select("byo_llm_key_enc")
      .eq("id", workspaceId)
      .maybeSingle(),
    admin
      .from("workspace_usage_monthly")
      .select(
        "ai_calls_count, byo_ai_calls_count, ai_estimated_cost_microusd, dms_sent_count, reels_scheduled_count, api_requests_count"
      )
      .eq("workspace_id", workspaceId)
      .eq("month_key", monthKey)
      .maybeSingle(),
  ]);

  const migrationRequired = isMissingRpcOrTableError(usageRes.error);
  const row = !usageRes.error ? usageRes.data : null;
  const microUsd = Number(row?.ai_estimated_cost_microusd ?? 0);

  return {
    plan: ent.effectivePlan,
    monthKey,
    hasByoKey: Boolean(wsRes.data?.byo_llm_key_enc),
    isTrialing: ent.isTrialing,
    migrationRequired,
    limits: getEffectivePlanQuotas(ent.effectivePlan, ent.isNoCardTrial),
    used: {
      aiCalls: row?.ai_calls_count ?? 0,
      byoAiCalls: row?.byo_ai_calls_count ?? 0,
      aiEstimatedCostUsd: Number.isFinite(microUsd) ? microUsd / 1_000_000 : 0,
      dmsSent: row?.dms_sent_count ?? 0,
      reelsScheduled: row?.reels_scheduled_count ?? 0,
      apiRequests: row?.api_requests_count ?? 0,
    },
  };
}

export async function reserveMonthlyQuota(
  admin: AdminClient,
  params: {
    workspaceId: string;
    metric: Exclude<QuotaMetric, "ai_calls" | "byo_ai_calls">;
    planHint?: PlanId;
  }
): Promise<{
  allowed: boolean;
  used: number;
  limit: number;
  remaining: number;
  plan: PlanId;
}> {
  const ent = await resolveWorkspaceEntitlementAdmin(admin, params.workspaceId);
  const plan = ent.effectivePlan;
  const quotas = getEffectivePlanQuotas(plan, ent.isNoCardTrial);
  const monthKey = currentUtcMonthKey();
  const limit =
    params.metric === "dms_sent"
      ? quotas.dmsPerMonth
      : params.metric === "reels_scheduled"
        ? quotas.reelsPerMonth
        : quotas.apiRequestsPerMonth;

  // Fail closed when unpaid, expired, or plan does not include this capability.
  if (limit <= 0) {
    return { allowed: false, used: 0, limit: 0, remaining: 0, plan };
  }

  const { data, error } = await admin.rpc("consume_workspace_quota", {
    p_workspace_id: params.workspaceId,
    p_month_key: monthKey,
    p_metric: params.metric,
    p_limit: limit,
    p_amount: 1,
  });

  if (error) {
    if (isMissingRpcOrTableError(error)) {
      const fb = bumpFallbackCounter(
        fallbackMonthlyCounters,
        `${params.workspaceId}:${monthKey}:${params.metric}`,
        limit
      );
      return {
        allowed: fb.allowed,
        used: fb.used,
        limit,
        remaining: Math.max(0, limit - fb.used),
        plan,
      };
    }
    return { allowed: false, used: limit, limit, remaining: 0, plan };
  }

  const row = Array.isArray(data) ? data[0] : data;
  const allowed = Boolean(row?.allowed);
  const used = Number(row?.used ?? 0);

  if (params.metric === "dms_sent" && (row?.crossed_80 || row?.crossed_100)) {
    void notifyThresholdOwner(admin, {
      workspaceId: params.workspaceId,
      metricLabel: "DM sends",
      level: row.crossed_100 ? "100%" : "80%",
      used,
      limit,
    });
  }

  return {
    allowed,
    used,
    limit,
    remaining: Math.max(0, limit - used),
    plan,
  };
}

export async function reserveAiCallQuota(
  admin: AdminClient,
  params: { workspaceId: string; isByo: boolean }
): Promise<{
  allowed: boolean;
  reason?:
    | "plan_upgrade_required"
    | "workspace_ai_quota_exceeded"
    | "global_daily_ai_cap_exceeded"
    | "quota_error";
  used: number;
  limit: number;
  plan: PlanId;
}> {
  const ent = await resolveWorkspaceEntitlementAdmin(admin, params.workspaceId);
  const plan = ent.effectivePlan;
  const quotas = getEffectivePlanQuotas(plan, ent.isNoCardTrial);
  const monthKey = currentUtcMonthKey();
  const dayKey = currentUtcDayKey();

  // Strict Option A feature gate: Free and Starter CANNOT invoke AI Closer (platform or BYO).
  if (!hasFeatureAccess(plan, "ai_closer")) {
    return {
      allowed: false,
      reason: "plan_upgrade_required",
      used: 0,
      limit: 0,
      plan,
    };
  }

  // BYO key users (Agency) pay their own LLM provider; still record usage count.
  if (params.isByo) {
    if (!hasFeatureAccess(plan, "byo_llm_key")) {
      return {
        allowed: false,
        reason: "plan_upgrade_required",
        used: 0,
        limit: 0,
        plan,
      };
    }
    const { data, error } = await admin.rpc("consume_workspace_quota", {
      p_workspace_id: params.workspaceId,
      p_month_key: monthKey,
      p_metric: "byo_ai_calls",
      p_limit: 0,
      p_amount: 1,
    });
    if (error && !isMissingRpcOrTableError(error)) {
      return { allowed: true, used: 0, limit: 0, plan };
    }
    const row = Array.isArray(data) ? data[0] : data;
    return { allowed: true, used: Number(row?.used ?? 0), limit: 0, plan };
  }

  const wsLimit = quotas.aiCallsPerMonth;
  if (wsLimit <= 0) {
    return {
      allowed: false,
      reason: "plan_upgrade_required",
      used: 0,
      limit: 0,
      plan,
    };
  }

  const globalCap = getGlobalDailyPlatformAiCap();

  // 1) Check per-workspace monthly AI call quota FIRST so an exhausted workspace
  //    can never drain the shared global daily platform cap.
  const wsRes = await admin.rpc("consume_workspace_quota", {
    p_workspace_id: params.workspaceId,
    p_month_key: monthKey,
    p_metric: "ai_calls",
    p_limit: wsLimit,
    p_amount: 1,
  });

  let used = 0;
  if (wsRes.error) {
    if (isMissingRpcOrTableError(wsRes.error)) {
      const fb = bumpFallbackCounter(
        fallbackMonthlyCounters,
        `${params.workspaceId}:${monthKey}:ai_calls`,
        wsLimit
      );
      used = fb.used;
      if (!fb.allowed) {
        return {
          allowed: false,
          reason: "workspace_ai_quota_exceeded",
          used: fb.used,
          limit: wsLimit,
          plan,
        };
      }
    } else {
      return {
        allowed: false,
        reason: "quota_error",
        used: wsLimit,
        limit: wsLimit,
        plan,
      };
    }
  } else {
    const row = Array.isArray(wsRes.data) ? wsRes.data[0] : wsRes.data;
    used = Number(row?.used ?? 0);
    if (row?.crossed_80 || row?.crossed_100) {
      void notifyThresholdOwner(admin, {
        workspaceId: params.workspaceId,
        metricLabel: "AI Closer calls",
        level: row.crossed_100 ? "100%" : "80%",
        used,
        limit: wsLimit,
      });
    }
    if (!row?.allowed) {
      return {
        allowed: false,
        reason: "workspace_ai_quota_exceeded",
        used,
        limit: wsLimit,
        plan,
      };
    }
  }

  // 2) Only after workspace slot is approved, consume global daily platform cap.
  const globalRes = await admin.rpc("consume_platform_ai_slot", {
    p_day_key: dayKey,
    p_daily_limit: globalCap,
  });
  if (globalRes.error) {
    if (isMissingRpcOrTableError(globalRes.error)) {
      const fb = bumpFallbackCounter(fallbackGlobalDaily, dayKey, globalCap);
      if (!fb.allowed) {
        return {
          allowed: false,
          reason: "global_daily_ai_cap_exceeded",
          used: fb.used,
          limit: globalCap,
          plan,
        };
      }
    } else {
      return {
        allowed: false,
        reason: "quota_error",
        used: 0,
        limit: wsLimit,
        plan,
      };
    }
  } else {
    const gRow = Array.isArray(globalRes.data) ? globalRes.data[0] : globalRes.data;
    if (!gRow?.allowed) {
      return {
        allowed: false,
        reason: "global_daily_ai_cap_exceeded",
        used: Number(gRow?.used ?? globalCap),
        limit: globalCap,
        plan,
      };
    }
  }

  return { allowed: true, used, limit: wsLimit, plan };
}

export async function recordAiSpend(
  admin: AdminClient,
  params: {
    workspaceId: string;
    provider: "openai" | "anthropic" | "gemini";
    inputTokens: number;
    outputTokens: number;
    isByo: boolean;
  }
): Promise<void> {
  try {
    const costMicroUsd = estimateAiCallCostMicroUsd(
      params.provider,
      params.inputTokens,
      params.outputTokens
    );
    if (costMicroUsd <= 0) return;
    await admin.rpc("record_workspace_ai_cost", {
      p_workspace_id: params.workspaceId,
      p_month_key: currentUtcMonthKey(),
      p_day_key: currentUtcDayKey(),
      p_cost_microusd: costMicroUsd,
      p_is_byo: params.isByo,
    });
  } catch {
    // Best-effort accounting never breaks live replies.
  }
}

export async function enforceWorkspaceApiQuota(
  admin: AdminClient,
  workspaceId: string,
  extraHeaders?: Record<string, string>,
  opts?: { requiredFeature?: PlanFeature; authMethod?: "oauth" | "api_key" }
): Promise<
  | { ok: true; headers: Record<string, string>; plan: PlanId }
  | { ok: false; response: NextResponse }
> {
  const requiredFeature: PlanFeature = opts?.requiredFeature ?? "cli_and_api";
  const ent = await resolveWorkspaceEntitlementAdmin(admin, workspaceId);

  const checkFeature: PlanFeature | null = !hasFeatureAccess(
    ent.effectivePlan,
    requiredFeature
  )
    ? requiredFeature
    : opts?.authMethod === "api_key" &&
        !hasFeatureAccess(ent.effectivePlan, "static_api_keys")
      ? "static_api_keys"
      : null;

  if (checkFeature) {
    const requiredPlan = minimumPlanForFeature(checkFeature);
    const label = featureLabel(checkFeature);
    const planPhrase =
      requiredPlan === "starter"
        ? "Starter, Pro, or Agency"
        : requiredPlan === "pro"
          ? "Pro or Agency"
          : "Agency";
    return {
      ok: false,
      response: NextResponse.json(
        {
          error: "plan_upgrade_required",
          error_description: `${label} requires an active InboxHog ${planPhrase} subscription. Activate a plan at https://inboxhog.com/subscribe?plan=${requiredPlan}`,
          required_plan: requiredPlan,
          current_plan: ent.effectivePlan,
          upgrade_url: `/subscribe?plan=${requiredPlan}`,
        },
        {
          status: 402,
          headers: {
            ...extraHeaders,
            "Cache-Control": "no-store",
          },
        }
      ),
    };
  }

  const plan = ent.effectivePlan;
  const quotas = getEffectivePlanQuotas(plan, ent.isNoCardTrial);

  const rpm = enforceRateLimitByKey(
    `api:ws:${workspaceId}`,
    `api:v1:ws:${plan}${ent.isNoCardTrial ? ":trial" : ""}`,
    { windowMs: 60_000, maxRequests: Math.max(1, quotas.apiRequestsPerMinute) }
  );
  if (!rpm.ok) {
    return {
      ok: false,
      response: NextResponse.json(
        {
          error: "rate_limited",
          error_description: `Plan limit of ${quotas.apiRequestsPerMinute} API requests/minute exceeded.`,
        },
        {
          status: 429,
          headers: {
            ...extraHeaders,
            "Cache-Control": "no-store",
            ...buildRateLimitHeaders({
              limit: rpm.limit,
              remaining: 0,
              retryAfterSec: rpm.retryAfterSec,
              resetEpochSec: rpm.resetEpochSec,
            }),
          },
        }
      ),
    };
  }

  const monthly = await reserveMonthlyQuota(admin, {
    workspaceId,
    metric: "api_requests",
    planHint: plan,
  });
  if (!monthly.allowed) {
    const monthlyRetrySec = 3600;
    return {
      ok: false,
      response: NextResponse.json(
        {
          error: "monthly_quota_exceeded",
          error_description: `Monthly API quota (${monthly.limit.toLocaleString()} requests) reached for your ${plan} plan.`,
        },
        {
          status: 429,
          headers: {
            ...extraHeaders,
            "Cache-Control": "no-store",
            ...buildRateLimitHeaders({
              limit: monthly.limit,
              remaining: 0,
              retryAfterSec: monthlyRetrySec,
              resetEpochSec: Math.floor(Date.now() / 1000) + monthlyRetrySec,
            }),
          },
        }
      ),
    };
  }

  return {
    ok: true,
    plan,
    headers: buildRateLimitHeaders({
      limit: rpm.limit,
      remaining: rpm.remaining,
      retryAfterSec: 0,
      resetEpochSec: rpm.resetEpochSec,
    }),
  };
}
