import {
  CONTACT_PLAYBOOK_COOLDOWN_SECONDS,
  type MetaUsageTelemetry,
} from "@inboxhog/shared";
import type { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { sendOperationalAlertEmail } from "@/lib/email";
import { MetaApiError } from "@/lib/meta";

type AdminClient = ReturnType<typeof createSupabaseAdminClient>;

const MAX_COOLDOWN_FALLBACK_KEYS = 5_000;
const fallbackCooldownMap = new Map<string, number>();

function isMissingSchemaError(
  err: { code?: string; message?: string } | null | undefined
): boolean {
  if (!err) return false;
  if (
    err.code === "42703" ||
    err.code === "42883" ||
    err.code === "42P01" ||
    err.code === "PGRST202" ||
    err.code === "PGRST204" ||
    err.code === "PGRST205"
  ) {
    return true;
  }
  const msg = (err.message ?? "").toLowerCase();
  return (
    msg.includes("could not find the function") ||
    msg.includes("could not find the table") ||
    (msg.includes("does not exist") &&
      (msg.includes("column") || msg.includes("function") || msg.includes("relation")))
  );
}

function escapeHtml(raw: string): string {
  return raw
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

async function notifyWorkspaceOwner(
  admin: AdminClient,
  params: { workspaceId: string; subject: string; html: string }
): Promise<void> {
  try {
    const ownerRes = await admin
      .from("workspace_members")
      .select("user_id")
      .eq("workspace_id", params.workspaceId)
      .eq("role", "owner")
      .limit(1)
      .maybeSingle();
    if (!ownerRes.data?.user_id) return;
    const userRes = await admin.auth.admin.getUserById(ownerRes.data.user_id);
    const email = userRes.data?.user?.email;
    if (!email) return;

    await sendOperationalAlertEmail({
      to: email,
      subject: params.subject,
      html: params.html,
    });
  } catch {
    // Best-effort alerting only; never break workers or replies.
  }
}

function sanitizeSubjectText(raw: string): string {
  return raw.replace(/[\r\n\t]+/g, " ").trim().slice(0, 80);
}

/**
 * Records Meta `x-app-usage` / `x-business-use-case-usage` telemetry on `social_accounts`.
 * Auto-pauses sending briefly if Meta reports critical saturation (>=95% or regain time > 0),
 * never shortening a longer active policy-block circuit breaker.
 */
export async function recordMetaUsageTelemetry(
  admin: AdminClient,
  params: {
    accountId: string;
    workspaceId: string;
    usage?: MetaUsageTelemetry;
  }
): Promise<void> {
  const usage = params.usage;
  if (!usage || !usage.hasHeader) return;

  const nowIso = new Date().toISOString();
  const patch: Record<string, unknown> = {
    meta_usage_pct: Math.min(100, Math.max(0, Math.round(usage.maxUsagePct))),
    meta_usage_updated_at: nowIso,
  };

  if (usage.shouldPause) {
    const cooldownMins = Math.max(15, usage.estimatedRegainMinutes || 15);
    const candidateUntilMs = Date.now() + cooldownMins * 60 * 1000;
    try {
      const existing = await admin
        .from("social_accounts")
        .select("circuit_breaker_until")
        .eq("id", params.accountId)
        .eq("workspace_id", params.workspaceId)
        .maybeSingle();
      const existingMs = existing.data?.circuit_breaker_until
        ? new Date(existing.data.circuit_breaker_until).getTime()
        : 0;
      if (!Number.isFinite(existingMs) || candidateUntilMs > existingMs) {
        patch.circuit_breaker_until = new Date(candidateUntilMs).toISOString();
        patch.circuit_breaker_reason = `Meta API usage reached critical threshold (${usage.maxUsagePct}%). Auto-throttled to protect account.`;
      }
    } catch {
      // Pre-0007 compatibility.
    }
  }

  try {
    const { error } = await admin
      .from("social_accounts")
      .update(patch)
      .eq("id", params.accountId)
      .eq("workspace_id", params.workspaceId);
    if (error && !isMissingSchemaError(error)) {
      console.error("[meta-compliance] telemetry update failed:", error.message);
    }
  } catch {
    // Best-effort telemetry only.
  }
}

/**
 * Handles Meta API errors with account-protection actions:
 * - `policy_block` (368/2022): trips circuit breaker (default 60 min) + owner alert.
 * - `token_invalid` (190): flags `needs_reconnect = true` + owner alert.
 * - `rate_limit`: elevates `meta_usage_pct` to slow down incoming webhook pacing.
 */
export async function handleMetaComplianceError(
  admin: AdminClient,
  params: {
    workspaceId: string;
    accountId: string;
    handle?: string;
    error: unknown;
  }
): Promise<void> {
  if (!(params.error instanceof MetaApiError)) return;
  const err = params.error;
  const cls = err.classification;

  if (err.usage?.hasHeader) {
    await recordMetaUsageTelemetry(admin, {
      accountId: params.accountId,
      workspaceId: params.workspaceId,
      usage: err.usage,
    });
  }

  const rawHandle = (params.handle || "Instagram account").replace(/^@+/, "");
  const subjectHandle = sanitizeSubjectText(rawHandle);
  const safeHandle = escapeHtml(rawHandle);
  const safeMsg = escapeHtml(err.message.slice(0, 220));

  try {
    if (cls.tripCircuitBreaker) {
      const cooldownMins = Math.max(15, cls.cooldownMinutes || 60);
      const untilIso = new Date(
        Date.now() + cooldownMins * 60 * 1000
      ).toISOString();
      const reason = `Meta policy block detected (code ${err.code ?? "unknown"}). Auto-paused for ${cooldownMins} min to protect your account.`;

      // Check existing state to deduplicate concurrent alerts and never shorten a longer breaker.
      let alreadyOpen = false;
      let existingUntilMs = 0;
      const curRes = await admin
        .from("social_accounts")
        .select("circuit_breaker_until")
        .eq("id", params.accountId)
        .eq("workspace_id", params.workspaceId)
        .maybeSingle();
      if (!curRes.error && curRes.data?.circuit_breaker_until) {
        existingUntilMs = new Date(curRes.data.circuit_breaker_until).getTime();
        alreadyOpen = Number.isFinite(existingUntilMs) && existingUntilMs > Date.now();
      }

      const candidateMs = new Date(untilIso).getTime();
      const nextUntilIso =
        Number.isFinite(existingUntilMs) && existingUntilMs > candidateMs
          ? new Date(existingUntilMs).toISOString()
          : untilIso;

      const upd = await admin
        .from("social_accounts")
        .update({
          circuit_breaker_until: nextUntilIso,
          circuit_breaker_reason: reason,
          last_meta_error_code: err.code ?? null,
        })
        .eq("id", params.accountId)
        .eq("workspace_id", params.workspaceId);

      if (upd.error && !isMissingSchemaError(upd.error)) {
        console.error("[meta-compliance] circuit breaker update failed:", upd.error.message);
      }

      if (!alreadyOpen) {
        await admin.from("audit_logs").insert({
          workspace_id: params.workspaceId,
          action: "account.circuit_breaker_tripped",
          resource_type: "social_account",
          resource_id: params.accountId,
          metadata: {
            error_code: err.code ?? null,
            error_subcode: err.subcode ?? null,
            cooldown_minutes: cooldownMins,
            circuit_breaker_until: nextUntilIso,
          },
        });

        await notifyWorkspaceOwner(admin, {
          workspaceId: params.workspaceId,
          subject: `InboxHog: Sending paused for @${subjectHandle} (Meta safety shield)`,
          html: `<p>InboxHog temporarily paused automated DM sending for <strong>@${safeHandle}</strong> for ${cooldownMins} minutes to protect your account from restrictions.</p><p><strong>Meta error:</strong> ${safeMsg}</p><p>You can review status or manually resume anytime in <strong>Dashboard → Settings → Channels</strong>.</p>`,
        });
      }
      return;
    }

    if (cls.needsReconnect) {
      let alreadyFlagged = false;
      const curRes = await admin
        .from("social_accounts")
        .select("needs_reconnect")
        .eq("id", params.accountId)
        .eq("workspace_id", params.workspaceId)
        .maybeSingle();
      if (!curRes.error && curRes.data?.needs_reconnect === true) {
        alreadyFlagged = true;
      }

      const upd = await admin
        .from("social_accounts")
        .update({
          needs_reconnect: true,
          last_meta_error_code: err.code ?? 190,
        })
        .eq("id", params.accountId)
        .eq("workspace_id", params.workspaceId);

      if (upd.error && !isMissingSchemaError(upd.error)) {
        console.error("[meta-compliance] needs_reconnect update failed:", upd.error.message);
      }

      if (!alreadyFlagged) {
        await admin.from("audit_logs").insert({
          workspace_id: params.workspaceId,
          action: "account.token_invalid",
          resource_type: "social_account",
          resource_id: params.accountId,
          metadata: {
            error_code: err.code ?? null,
            error_subcode: err.subcode ?? null,
          },
        });

        await notifyWorkspaceOwner(admin, {
          workspaceId: params.workspaceId,
          subject: `InboxHog: Reconnect @${subjectHandle} on Instagram`,
          html: `<p>Your Instagram access token for <strong>@${safeHandle}</strong> expired or was revoked.</p><p>Reconnect in one click under <strong>Dashboard → Settings → Channels</strong> to resume Reels publishing and automated DMs.</p>`,
        });
      }
      return;
    }

    if (cls.category === "rate_limit") {
      let currentPct = 0;
      const curRes = await admin
        .from("social_accounts")
        .select("meta_usage_pct")
        .eq("id", params.accountId)
        .eq("workspace_id", params.workspaceId)
        .maybeSingle();
      if (!curRes.error && curRes.data) {
        currentPct = Number(curRes.data.meta_usage_pct ?? 0);
      }

      const upd = await admin
        .from("social_accounts")
        .update({
          meta_usage_pct: Math.max(90, Number.isFinite(currentPct) ? currentPct : 0),
          meta_usage_updated_at: new Date().toISOString(),
          last_meta_error_code: err.code ?? 429,
        })
        .eq("id", params.accountId)
        .eq("workspace_id", params.workspaceId);

      if (upd.error && !isMissingSchemaError(upd.error)) {
        console.error("[meta-compliance] rate limit telemetry failed:", upd.error.message);
      }
    }
  } catch {
    // Best-effort account protection.
  }
}

/**
 * Prevents spamming the same commenter multiple times on the same Reel/Playbook
 * within `cooldownSeconds` (default 10 min). Uses atomic Postgres RPC with bounded
 * in-memory fallback if migration 0007 has not been applied yet.
 */
export async function claimContactPlaybookCooldown(
  admin: AdminClient,
  params: {
    workspaceId: string;
    socialAccountId: string;
    participantExternalId: string;
    scopeKey: string;
    cooldownSeconds?: number;
  }
): Promise<boolean> {
  const cooldownSeconds = Math.min(
    86_400,
    Math.max(1, Math.floor(params.cooldownSeconds ?? CONTACT_PLAYBOOK_COOLDOWN_SECONDS))
  );

  const { data, error } = await admin.rpc("claim_contact_cooldown", {
    p_workspace_id: params.workspaceId,
    p_social_account_id: params.socialAccountId,
    p_participant_external_id: params.participantExternalId,
    p_scope_key: params.scopeKey.slice(0, 160),
    p_cooldown_seconds: cooldownSeconds,
  });

  if (!error) {
    return Boolean(data);
  }

  if (!isMissingSchemaError(error)) {
    console.error("[meta-compliance] cooldown RPC failed:", error.message);
  }

  const key = `${params.socialAccountId}:${params.participantExternalId}:${params.scopeKey.slice(0, 160)}`;
  const nowMs = Date.now();
  const prevMs = fallbackCooldownMap.get(key) ?? 0;
  if (prevMs && nowMs - prevMs < cooldownSeconds * 1000) {
    return false;
  }
  if (!fallbackCooldownMap.has(key) && fallbackCooldownMap.size >= MAX_COOLDOWN_FALLBACK_KEYS) {
    const oldestKey = fallbackCooldownMap.keys().next().value;
    if (oldestKey !== undefined) fallbackCooldownMap.delete(oldestKey);
  }
  fallbackCooldownMap.set(key, nowMs);
  return true;
}
