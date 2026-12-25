import { describe, expect, it } from "vitest";
import {
  hasFeatureAccess,
  isCloudBillingEnforced,
  isNoCardTrialEnabled,
  isOwnerBypassEmail,
  minimumPlanForFeature,
  resolveWorkspaceEntitlement,
} from "./entitlements.js";

const CLOUD_ENV = {
  INBOXHOG_SELF_HOSTED: "",
  INBOXHOG_CLOUD_MODE: "true",
  OWNER_BYPASS_EMAILS: "founder@inboxhog.com, admin@inboxhog.com",
};

describe("entitlements", () => {
  it("blocks unpaid default free subscriptions in cloud mode", () => {
    const ent = resolveWorkspaceEntitlement(
      { plan: "free", status: "active", provider: "dodo_payments" },
      { email: "user@example.com", env: CLOUD_ENV }
    );
    expect(ent.hasActiveAccess).toBe(false);
    expect(ent.effectivePlan).toBe("free");
    expect(ent.isTrialing).toBe(false);
    expect(ent.trialUsed).toBe(false);
    expect(ent.cloudBillingEnforced).toBe(true);
  });

  it("allows active no-card 7-day trial until expiry, then locks on Day 8", () => {
    const nowMs = Date.parse("2026-12-25T12:00:00Z");
    const active = resolveWorkspaceEntitlement(
      {
        plan: "pro",
        status: "trialing",
        provider: "inboxhog_trial",
        cancel_at_period_end: true,
        current_period_end: "2027-01-01T12:00:00Z",
        external_subscription_id: "trial_once:ws-123",
      },
      { email: "trial@example.com", nowMs, env: CLOUD_ENV }
    );
    expect(active.hasActiveAccess).toBe(true);
    expect(active.effectivePlan).toBe("pro");
    expect(active.isTrialing).toBe(true);
    expect(active.isNoCardTrial).toBe(true);
    expect(active.trialUsed).toBe(true);

    const expired = resolveWorkspaceEntitlement(
      {
        plan: "pro",
        status: "trialing",
        provider: "inboxhog_trial",
        cancel_at_period_end: true,
        current_period_end: "2026-12-25T11:59:59Z",
        external_subscription_id: "trial_once:ws-123",
      },
      { email: "trial@example.com", nowMs, env: CLOUD_ENV }
    );
    expect(expired.hasActiveAccess).toBe(false);
    expect(expired.effectivePlan).toBe("free");
    expect(expired.status).toBe("expired");
    expect(expired.trialUsed).toBe(true);
    expect(expired.isNoCardTrial).toBe(false);
  });

  it("marks paid cancelled-at-period-end subscriptions expired once past period end", () => {
    const nowMs = Date.parse("2026-12-25T12:00:00Z");
    const ent = resolveWorkspaceEntitlement(
      {
        plan: "starter",
        status: "active",
        provider: "dodo_payments",
        cancel_at_period_end: true,
        current_period_end: "2026-12-24T00:00:00Z",
        external_subscription_id: "sub_abc",
      },
      { email: "paid@example.com", nowMs, env: CLOUD_ENV }
    );
    expect(ent.hasActiveAccess).toBe(false);
    expect(ent.status).toBe("expired");
    expect(ent.effectivePlan).toBe("free");
  });

  it("unlocks Agency on self-hosted mode and owner bypass emails", () => {
    expect(isCloudBillingEnforced({ INBOXHOG_SELF_HOSTED: "true" })).toBe(false);
    expect(isCloudBillingEnforced({ INBOXHOG_CLOUD_MODE: "false" })).toBe(false);
    expect(isCloudBillingEnforced({})).toBe(true);

    const selfHosted = resolveWorkspaceEntitlement(null, {
      email: "anyone@selfhost.dev",
      env: { INBOXHOG_SELF_HOSTED: "true" },
    });
    expect(selfHosted.hasActiveAccess).toBe(true);
    expect(selfHosted.effectivePlan).toBe("agency");
    expect(selfHosted.isBypassed).toBe(true);
    expect(selfHosted.cloudBillingEnforced).toBe(false);

    expect(isOwnerBypassEmail("Founder@InboxHog.com", CLOUD_ENV)).toBe(true);
    const owner = resolveWorkspaceEntitlement(
      { plan: "free", status: "active" },
      { email: "founder@inboxhog.com", env: CLOUD_ENV }
    );
    expect(owner.hasActiveAccess).toBe(true);
    expect(owner.effectivePlan).toBe("agency");
    expect(owner.isBypassed).toBe(true);
  });

  it("enforces Option 1 plan feature gates", () => {
    expect(hasFeatureAccess("free", "dashboard_access")).toBe(false);
    expect(hasFeatureAccess("free", "mcp_server")).toBe(false);
    expect(hasFeatureAccess("free", "static_api_keys")).toBe(false);

    expect(hasFeatureAccess("starter", "dashboard_access")).toBe(true);
    expect(hasFeatureAccess("starter", "dm_automations")).toBe(true);
    expect(hasFeatureAccess("starter", "reel_scheduler")).toBe(true);
    expect(hasFeatureAccess("starter", "ai_closer")).toBe(true);
    expect(hasFeatureAccess("starter", "mcp_server")).toBe(true);
    expect(hasFeatureAccess("starter", "cli_and_api")).toBe(true);
    expect(hasFeatureAccess("starter", "static_api_keys")).toBe(false);
    expect(hasFeatureAccess("starter", "outbound_webhooks")).toBe(false);
    expect(hasFeatureAccess("starter", "byo_llm_key")).toBe(false);

    expect(hasFeatureAccess("pro", "ai_closer")).toBe(true);
    expect(hasFeatureAccess("pro", "mcp_server")).toBe(true);
    expect(hasFeatureAccess("pro", "cli_and_api")).toBe(true);
    expect(hasFeatureAccess("pro", "static_api_keys")).toBe(true);
    expect(hasFeatureAccess("pro", "outbound_webhooks")).toBe(true);
    expect(hasFeatureAccess("pro", "byo_llm_key")).toBe(false);

    expect(hasFeatureAccess("agency", "byo_llm_key")).toBe(true);

    expect(minimumPlanForFeature("dm_automations")).toBe("starter");
    expect(minimumPlanForFeature("mcp_server")).toBe("starter");
    expect(minimumPlanForFeature("cli_and_api")).toBe("starter");
    expect(minimumPlanForFeature("static_api_keys")).toBe("pro");
    expect(minimumPlanForFeature("outbound_webhooks")).toBe("pro");
    expect(minimumPlanForFeature("byo_llm_key")).toBe("agency");
  });

  it("defaults no-card trial toggle to enabled unless explicitly false", () => {
    expect(isNoCardTrialEnabled({})).toBe(true);
    expect(isNoCardTrialEnabled({ ENABLE_NO_CARD_TRIAL: "true" })).toBe(true);
    expect(isNoCardTrialEnabled({ ENABLE_NO_CARD_TRIAL: "false" })).toBe(false);
  });
});
