import type { PlanId } from "./quotas.js";

export type PlanFeature =
  | "dashboard_access"
  | "dm_automations"
  | "reel_scheduler"
  | "ai_closer"
  | "mcp_server"
  | "cli_and_api"
  | "static_api_keys"
  | "outbound_webhooks"
  | "byo_llm_key";

export interface SubscriptionRecordInput {
  plan?: string | null;
  status?: string | null;
  provider?: string | null;
  cancel_at_period_end?: boolean | null;
  current_period_end?: string | null;
  external_subscription_id?: string | null;
}

export interface WorkspaceEntitlement {
  effectivePlan: PlanId;
  rawPlan: PlanId;
  status: string;
  provider: string;
  hasActiveAccess: boolean;
  isTrialing: boolean;
  isNoCardTrial: boolean;
  trialUsed: boolean;
  trialEndsAt: string | null;
  isBypassed: boolean;
  cloudBillingEnforced: boolean;
}

export const TRIAL_ONCE_PREFIX = "trial_once:";
export const TRIAL_DURATION_DAYS = 7;

type EnvMap = Record<string, string | undefined>;

function readEnv(env?: EnvMap): EnvMap {
  if (env) return env;
  if (typeof process !== "undefined" && process.env) return process.env;
  return {};
}

function normalizeRawPlan(raw: string | null | undefined): PlanId {
  const cleaned = (raw ?? "").trim().toLowerCase();
  if (cleaned === "starter" || cleaned === "pro" || cleaned === "agency") {
    return cleaned;
  }
  return "free";
}

/**
 * Returns true when InboxHog Cloud paywall/billing should be enforced.
 * Self-hosted AGPL deployments can set INBOXHOG_SELF_HOSTED=true
 * (or INBOXHOG_CLOUD_MODE=false) to unlock all features on their own infra.
 */
export function isCloudBillingEnforced(env?: EnvMap): boolean {
  const e = readEnv(env);
  if ((e.INBOXHOG_SELF_HOSTED ?? "").trim().toLowerCase() === "true") {
    return false;
  }
  if ((e.INBOXHOG_CLOUD_MODE ?? "").trim().toLowerCase() === "false") {
    return false;
  }
  return true;
}

/**
 * Comma-separated founder/operator email allowlist for internal testing.
 */
export function isOwnerBypassEmail(
  email: string | null | undefined,
  env?: EnvMap
): boolean {
  const normalized = (email ?? "").trim().toLowerCase();
  if (!normalized) return false;
  const rawList = (readEnv(env).OWNER_BYPASS_EMAILS ?? "").trim();
  if (!rawList) return false;
  return rawList
    .split(",")
    .map((entry) => entry.trim().toLowerCase())
    .filter(Boolean)
    .includes(normalized);
}

/**
 * No-card 7-day trial defaults to enabled so new signups can test immediately
 * even before payment gateway approval. Set ENABLE_NO_CARD_TRIAL=false to
 * require card/UPI checkout upfront.
 */
export function isNoCardTrialEnabled(env?: EnvMap): boolean {
  const raw = (readEnv(env).ENABLE_NO_CARD_TRIAL ?? "").trim().toLowerCase();
  return raw !== "false";
}

export function resolveWorkspaceEntitlement(
  sub: SubscriptionRecordInput | null | undefined,
  opts?: {
    email?: string | null;
    nowMs?: number;
    env?: EnvMap;
  }
): WorkspaceEntitlement {
  const env = readEnv(opts?.env);
  const nowMs = opts?.nowMs ?? Date.now();
  const cloudBillingEnforced = isCloudBillingEnforced(env);

  const rawPlan = normalizeRawPlan(sub?.plan);
  const rawStatus = (sub?.status ?? "").trim().toLowerCase() || "inactive";
  const provider = (sub?.provider ?? "").trim().toLowerCase() || "none";
  const extSubId = (sub?.external_subscription_id ?? "").trim();
  const periodEndIso =
    typeof sub?.current_period_end === "string" && sub.current_period_end.trim()
      ? sub.current_period_end.trim()
      : null;

  const trialUsed =
    provider === "inboxhog_trial" ||
    extSubId.startsWith(TRIAL_ONCE_PREFIX) ||
    extSubId.length > 0 ||
    rawStatus === "trialing" ||
    rawStatus === "cancelled" ||
    rawStatus === "expired";

  // Self-hosted instances and explicit founder bypass emails unlock Agency features.
  if (!cloudBillingEnforced || isOwnerBypassEmail(opts?.email, env)) {
    return {
      effectivePlan: "agency",
      rawPlan,
      status: rawStatus === "inactive" ? "active" : rawStatus,
      provider: cloudBillingEnforced ? provider : "self_hosted",
      hasActiveAccess: true,
      isTrialing: false,
      isNoCardTrial: false,
      trialUsed,
      trialEndsAt: null,
      isBypassed: true,
      cloudBillingEnforced,
    };
  }

  const isStatusActiveOrTrial =
    rawStatus === "active" || rawStatus === "trialing";
  const isNoCardTrial =
    provider === "inboxhog_trial" && rawStatus === "trialing";

  if (rawPlan === "free" || !isStatusActiveOrTrial) {
    return {
      effectivePlan: "free",
      rawPlan,
      status: rawStatus === "active" && rawPlan === "free" ? "inactive" : rawStatus,
      provider,
      hasActiveAccess: false,
      isTrialing: false,
      isNoCardTrial: false,
      trialUsed,
      trialEndsAt: rawStatus === "expired" ? periodEndIso : null,
      isBypassed: false,
      cloudBillingEnforced,
    };
  }

  // Enforce hard expiry for trials and cancelled-at-period-end subscriptions.
  if (
    periodEndIso &&
    (rawStatus === "trialing" || sub?.cancel_at_period_end === true)
  ) {
    const endMs = Date.parse(periodEndIso);
    if (Number.isFinite(endMs) && endMs <= nowMs) {
      return {
        effectivePlan: "free",
        rawPlan,
        status: "expired",
        provider,
        hasActiveAccess: false,
        isTrialing: false,
        isNoCardTrial: false,
        trialUsed: true,
        trialEndsAt: periodEndIso,
        isBypassed: false,
        cloudBillingEnforced,
      };
    }
  }

  return {
    effectivePlan: rawPlan,
    rawPlan,
    status: rawStatus,
    provider,
    hasActiveAccess: true,
    isTrialing: rawStatus === "trialing",
    isNoCardTrial,
    trialUsed,
    trialEndsAt: rawStatus === "trialing" ? periodEndIso : null,
    isBypassed: false,
    cloudBillingEnforced,
  };
}

export function minimumPlanForFeature(
  feature: PlanFeature
): "starter" | "pro" | "agency" {
  switch (feature) {
    case "dashboard_access":
    case "dm_automations":
    case "reel_scheduler":
    case "ai_closer":
    case "mcp_server":
    case "cli_and_api":
      return "starter";
    case "static_api_keys":
    case "outbound_webhooks":
      return "pro";
    case "byo_llm_key":
      return "agency";
  }
}

export function hasFeatureAccess(plan: PlanId, feature: PlanFeature): boolean {
  if (plan === "agency") return true;
  if (plan === "pro") {
    return feature !== "byo_llm_key";
  }
  if (plan === "starter") {
    return (
      feature === "dashboard_access" ||
      feature === "dm_automations" ||
      feature === "reel_scheduler" ||
      feature === "ai_closer" ||
      feature === "mcp_server" ||
      feature === "cli_and_api"
    );
  }
  return false;
}

export function featureLabel(feature: PlanFeature): string {
  switch (feature) {
    case "dashboard_access":
      return "Dashboard access";
    case "dm_automations":
      return "Instagram DM automations";
    case "reel_scheduler":
      return "Reel scheduler";
    case "ai_closer":
      return "AI Closer";
    case "mcp_server":
      return "Remote MCP Server";
    case "cli_and_api":
      return "CLI & API access";
    case "static_api_keys":
      return "REST API keys";
    case "outbound_webhooks":
      return "Outbound webhooks";
    case "byo_llm_key":
      return "BYO LLM API key";
  }
}
