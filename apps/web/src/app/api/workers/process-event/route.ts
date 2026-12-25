import crypto from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import {
  AutomationFlowConfigSchema,
  CONTACT_PLAYBOOK_COOLDOWN_SECONDS,
  decryptSecret,
  detectConsentKeyword,
  extractEmailFallback,
  matchPlaybook,
  META_REPLY_WINDOW_MS,
  normalizeMetaMessageId,
  renderPlaybookTemplate,
  validateOutboundDmCompliance,
  verifyQstashSignature,
  type ApprovedLink,
  type AutomationFlowConfig,
  type AutomationFlowStep,
  type MatchablePlaybook,
  type NormalizedMetaEvent,
} from "@inboxhog/shared";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { getCanonicalAppUrl } from "@/lib/qstash";
import {
  claimAccountDmBudget,
  formatDmBudgetBlockReason,
  getMaxDailyDms,
  getMaxHourlyDms,
  releaseAccountDmBudget,
} from "@/lib/dm-rate-limit";
import {
  claimContactPlaybookCooldown,
  handleMetaComplianceError,
  recordMetaUsageTelemetry,
} from "@/lib/meta-compliance-runtime";
import {
  getInboundExternalMessageId,
  hasRealHandle,
  incrementConversationUnreadAtomic,
  insertMessageIdempotent,
  normalizeEventInboundIso,
  stripLeadingAt,
  upsertConversationSafe,
} from "@/lib/meta-ingest";
import { runAiCloser } from "@/lib/ai-closer";
import {
  recordAiSpend,
  reserveAiCallQuota,
  reserveMonthlyQuota,
} from "@/lib/usage-quotas";
import { upsertLeadFromInteraction } from "@/lib/leads";
import {
  checkInstagramUserFollowsBusiness,
  MetaApiError,
  replyToInstagramComment,
  sendInstagramDirectMessage,
  sendInstagramInteractiveMessage,
  type InstagramTemplateButton,
} from "@/lib/meta";

const MAX_WORKER_BYTES = 1_048_576;

interface WorkerBody {
  webhookEventId?: string;
  event?: NormalizedMetaEvent;
  preIngested?: boolean;
}

interface WebhookProgressPayload {
  daily_slot_claimed?: boolean;
  hourly_reset_at?: string | null;
  daily_reset_at?: string | null;
  public_reply_done?: boolean;
  public_reply_id?: string | null;
  dm_sent?: boolean;
  dm_message_id?: string | null;
  chain_slot_claimed?: boolean;
  chain_hourly_reset_at?: string | null;
  chain_daily_reset_at?: string | null;
  chain_dm_sent?: boolean;
  chain_dm_message_id?: string | null;
  [key: string]: unknown;
}

interface FullPlaybookRow extends MatchablePlaybook {
  aiCloserGoal: string;
  approvedLinks: ApprovedLink[];
  followGateEnabled?: boolean;
  followGateMessage?: string | null;
  flowConfig: AutomationFlowConfig;
}

const DEFAULT_FLOW_CONFIG = AutomationFlowConfigSchema.parse({});
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const TEXT_FOLLOW_CONFIRM_RE = /^(?:i'?m\s+)?(?:following|followed|done|yes|check|unlocked?)$/i;

function buildRewardButtons(pb: FullPlaybookRow): InstagramTemplateButton[] {
  const configured = pb.flowConfig.ctaButtons ?? [];
  if (configured.length > 0) {
    return configured.slice(0, 3).map((b) => ({
      type: "web_url" as const,
      title: b.label.slice(0, 20),
      url: b.url,
    }));
  }
  return pb.approvedLinks.slice(0, 3).map((l) => ({
    type: "web_url" as const,
    title: l.label.slice(0, 20),
    url: l.url,
  }));
}

function buildRewardFallbackText(
  message: string,
  buttons: ReadonlyArray<InstagramTemplateButton>
): string {
  const missing = buttons
    .filter((b): b is { type: "web_url"; title: string; url: string } => b.type === "web_url")
    .filter((b) => {
      const escaped = b.url.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      return !new RegExp(`(?:^|\\s)${escaped}(?:$|\\s|[.,!?)])`).test(message);
    })
    .map((b) => `${b.title}: ${b.url}`);
  if (missing.length === 0) return message;
  return `${message}\n\n${missing.join("\n")}`;
}

function resolveFlowSteps(pb: FullPlaybookRow): AutomationFlowStep[] {
  if (pb.flowConfig.steps && pb.flowConfig.steps.length > 0) {
    return pb.flowConfig.steps.slice(0, 6);
  }
  const steps: AutomationFlowStep[] = [];
  if (pb.flowConfig.confirmBeforeLink) {
    steps.push({
      id: "legacy-confirm",
      type: "button_prompt",
      message: pb.openingDmTemplate,
      buttonLabel: (pb.flowConfig.confirmButtonLabel || "Send me the access").slice(0, 20),
    });
  }
  if (pb.followGateEnabled) {
    steps.push({
      id: "legacy-follow",
      type: "follow_gate",
      message:
        pb.followGateMessage?.trim() ||
        "Tap Follow on our profile so we can unlock your link, then tap I'm following below.",
      visitLabel: (pb.flowConfig.followGateVisitLabel || "Visit Profile").slice(0, 20),
      confirmLabel: (pb.flowConfig.followGateConfirmLabel || "I'm following").slice(0, 20),
      notFollowingMessage:
        pb.flowConfig.followGateNotFollowingMessage ||
        "Oops! Looks like you haven't followed me yet. Tap Visit Profile, hit Follow, then tap I'm following below.",
    });
  }
  const rewardButtons = buildRewardButtons(pb);
  if (rewardButtons.length > 0) {
    steps.push({
      id: "legacy-links",
      type: "link_delivery",
      message: pb.flowConfig.rewardDmMessage?.trim() || pb.openingDmTemplate,
      buttons: rewardButtons
        .filter((b): b is { type: "web_url"; title: string; url: string } => b.type === "web_url")
        .slice(0, 3)
        .map((b) => ({ label: b.title.slice(0, 20), url: b.url })),
    });
  } else if (steps.length === 0) {
    steps.push({
      id: "legacy-open",
      type: "ask_question",
      message: pb.openingDmTemplate,
    });
  }
  return steps;
}

function buildStepMessageSpec(
  step: AutomationFlowStep,
  stepIndex: number,
  pb: FullPlaybookRow,
  accountHandle: string,
  renderHandle?: string,
  isRetryFollow = false
): {
  text: string;
  buttons: InstagramTemplateButton[];
  fallbackText: string;
} {
  const cleanHandle = stripLeadingAt(accountHandle);
  if (step.type === "button_prompt") {
    const text = validateOutboundDmCompliance(
      renderPlaybookTemplate(step.message, { handle: renderHandle })
    ).sanitizedText;
    const buttons: InstagramTemplateButton[] = [
      {
        type: "postback",
        title: (step.buttonLabel || "Send me the access").slice(0, 20),
        payload: `IH_STEP:${pb.id}:${stepIndex + 1}`,
      },
    ];
    const fallbackText =
      validateOutboundDmCompliance(`${text}\n\nReply YES to continue.`).sanitizedText || text;
    return { text, buttons, fallbackText };
  }
  if (step.type === "follow_gate") {
    const raw = isRetryFollow ? step.notFollowingMessage : step.message;
    const text = validateOutboundDmCompliance(
      renderPlaybookTemplate(raw, { handle: renderHandle })
    ).sanitizedText;
    const buttons: InstagramTemplateButton[] = [
      {
        type: "web_url",
        title: (step.visitLabel || "Visit Profile").slice(0, 20),
        url: `https://instagram.com/${encodeURIComponent(cleanHandle)}`,
      },
      {
        type: "postback",
        title: (step.confirmLabel || "I'm following").slice(0, 20),
        payload: `IH_FOLLOW_STEP:${pb.id}:${stepIndex}`,
      },
    ];
    const fallbackText =
      validateOutboundDmCompliance(
        `${text}\n\nFollow @${cleanHandle} at https://instagram.com/${encodeURIComponent(cleanHandle)} and reply FOLLOWED once done.`
      ).sanitizedText || text;
    return { text, buttons, fallbackText };
  }
  if (step.type === "link_delivery") {
    const text = validateOutboundDmCompliance(
      renderPlaybookTemplate(step.message, { handle: renderHandle })
    ).sanitizedText;
    const buttons: InstagramTemplateButton[] = step.buttons.slice(0, 3).map((b) => ({
      type: "web_url" as const,
      title: b.label.slice(0, 20),
      url: b.url,
    }));
    const fallbackText =
      validateOutboundDmCompliance(buildRewardFallbackText(text, buttons)).sanitizedText || text;
    return { text, buttons, fallbackText };
  }
  const text = validateOutboundDmCompliance(
    renderPlaybookTemplate(step.message, { handle: renderHandle })
  ).sanitizedText;
  const label = step.buttonLabel?.trim();
  const buttons: InstagramTemplateButton[] = label
    ? [
        {
          type: "postback",
          title: label.slice(0, 20),
          payload: `IH_STEP:${pb.id}:${stepIndex + 1}`,
        },
      ]
    : [];
  const fallbackText = label
    ? validateOutboundDmCompliance(`${text}\n\nReply YES to continue.`).sanitizedText || text
    : text;
  return { text, buttons, fallbackText };
}

type ParsedPostbackAction =
  | { kind: "run_step"; playbookId: string; stepIndex: number }
  | { kind: "verify_follow_step"; playbookId: string; stepIndex: number }
  | { kind: "verify_follow"; playbookId: string }
  | { kind: "send_reward"; playbookId: string };

const STEP_INDEX_RE = /^\d{1,2}$/;

function parseStepIndex(raw: string): number | null {
  if (!STEP_INDEX_RE.test(raw)) return null;
  const parsed = Number.parseInt(raw, 10);
  if (!Number.isInteger(parsed) || parsed < 0 || parsed > 6) return null;
  return parsed;
}

function parseInteractivePostbackAction(
  event: NormalizedMetaEvent
): ParsedPostbackAction | null {
  const payload = (event.postbackPayload ?? "").trim();
  if (!payload) return null;
  if (payload.startsWith("IH_STEP:")) {
    const rest = payload.slice("IH_STEP:".length).trim();
    const parts = rest.split(":");
    if (parts.length !== 2) return null;
    const [id, rawIdx] = parts;
    const idx = parseStepIndex(rawIdx);
    if (UUID_RE.test(id) && idx !== null) {
      return { kind: "run_step", playbookId: id, stepIndex: idx };
    }
    return null;
  }
  if (payload.startsWith("IH_FOLLOW_STEP:")) {
    const rest = payload.slice("IH_FOLLOW_STEP:".length).trim();
    const parts = rest.split(":");
    if (parts.length !== 2) return null;
    const [id, rawIdx] = parts;
    const idx = parseStepIndex(rawIdx);
    if (UUID_RE.test(id) && idx !== null && idx <= 5) {
      return { kind: "verify_follow_step", playbookId: id, stepIndex: idx };
    }
    return null;
  }
  if (payload.startsWith("IH_VERIFY_FOLLOW:")) {
    const id = payload.slice("IH_VERIFY_FOLLOW:".length).trim();
    if (UUID_RE.test(id)) return { kind: "verify_follow", playbookId: id };
  }
  if (payload.startsWith("IH_SEND_REWARD:")) {
    const id = payload.slice("IH_SEND_REWARD:".length).trim();
    if (UUID_RE.test(id)) return { kind: "send_reward", playbookId: id };
  }
  return null;
}

async function sendChainedAskQuestion(params: {
  admin: ReturnType<typeof createSupabaseAdminClient>;
  account: { id: string; workspace_id: string; external_account_id: string; handle: string };
  convId: string;
  event: NormalizedMetaEvent;
  webhookEventId: string | undefined;
  progress: WebhookProgressPayload;
  spec: { text: string; buttons: InstagramTemplateButton[]; fallbackText: string };
  placeholderExtId: string;
  accessToken: string;
  maxHourlyDms: number;
  maxDailyDms: number;
}): Promise<{ retryable: boolean; sent: boolean }> {
  const { admin, account, convId, event, webhookEventId, progress, spec, placeholderExtId, accessToken } =
    params;
  if (progress.chain_dm_sent || !spec.text) {
    return { retryable: false, sent: Boolean(progress.chain_dm_sent) };
  }

  if (!progress.chain_slot_claimed) {
    const chainSlot = await claimAccountDmBudget(admin, account.id, {
      maxHourlyDms: params.maxHourlyDms,
      maxDailyDms: params.maxDailyDms,
    });
    if (!chainSlot.claimed) {
      await admin.from("audit_logs").insert({
        workspace_id: account.workspace_id,
        action: `dm.blocked_${chainSlot.reason}`,
        resource_type: "social_account",
        resource_id: account.id,
        metadata: { context: "flow_chain_ask_question" },
      });
      return { retryable: false, sent: false };
    }
    const chainMonthly = await reserveMonthlyQuota(admin, {
      workspaceId: account.workspace_id,
      metric: "dms_sent",
    });
    if (!chainMonthly.allowed) {
      await releaseAccountDmBudget(admin, account.id, {
        hourlyResetAt: chainSlot.hourlyResetAt,
        dailyResetAt: chainSlot.dailyResetAt,
      });
      await admin.from("audit_logs").insert({
        workspace_id: account.workspace_id,
        action: "dm.quota_exceeded",
        resource_type: "conversation",
        resource_id: convId,
        metadata: { context: "flow_chain_ask_question" },
      });
      return { retryable: false, sent: false };
    }
    progress.chain_slot_claimed = true;
    progress.chain_hourly_reset_at = chainSlot.hourlyResetAt;
    progress.chain_daily_reset_at = chainSlot.dailyResetAt;
    await saveEventProgress(admin, webhookEventId, progress);
  }

  const placeholderRes = await insertMessageIdempotent(admin, {
    workspace_id: account.workspace_id,
    conversation_id: convId,
    direction: "outbound",
    delivery_state: "queued",
    body: spec.text,
    external_message_id: placeholderExtId,
    is_ai_generated: false,
  });

  try {
    const chainRes = await sendInstagramInteractiveMessage({
      igAccountId: account.external_account_id,
      recipient: { id: event.participantId },
      text: spec.text,
      buttons: spec.buttons,
      fallbackText: spec.fallbackText,
      accessToken,
    });
    progress.chain_dm_sent = true;
    progress.chain_dm_message_id = chainRes.messageId;
    await Promise.allSettled([
      recordMetaUsageTelemetry(admin, {
        accountId: account.id,
        workspaceId: account.workspace_id,
        usage: chainRes.usage,
      }),
      saveEventProgress(admin, webhookEventId, progress),
      placeholderRes.id
        ? admin
            .from("messages")
            .update({
              delivery_state: "sent",
              external_message_id: chainRes.messageId ?? placeholderExtId,
            })
            .eq("id", placeholderRes.id)
            .eq("workspace_id", account.workspace_id)
        : admin
            .from("messages")
            .update({
              delivery_state: "sent",
              external_message_id: chainRes.messageId ?? placeholderExtId,
            })
            .eq("workspace_id", account.workspace_id)
            .eq("conversation_id", convId)
            .eq("external_message_id", placeholderExtId),
    ]);
    return { retryable: false, sent: true };
  } catch (chainErr) {
    await handleMetaComplianceError(admin, {
      workspaceId: account.workspace_id,
      accountId: account.id,
      handle: account.handle,
      error: chainErr,
    });
    if (chainErr instanceof MetaApiError && chainErr.isRetryable) {
      return { retryable: true, sent: false };
    }
    if (progress.chain_slot_claimed && !progress.chain_dm_sent) {
      await releaseAccountDmBudget(admin, account.id, {
        hourlyResetAt: progress.chain_hourly_reset_at,
        dailyResetAt: progress.chain_daily_reset_at,
      });
    }
    const errMsg =
      chainErr instanceof Error ? chainErr.message.slice(0, 240) : "Permanent Meta API failure";
    await admin
      .from("messages")
      .update({ delivery_state: "failed", error_message: errMsg })
      .eq("workspace_id", account.workspace_id)
      .eq("conversation_id", convId)
      .eq("external_message_id", placeholderExtId);
    await admin.from("audit_logs").insert({
      workspace_id: account.workspace_id,
      action: "dm.send_failed",
      resource_type: "conversation",
      resource_id: convId,
      metadata: { context: "flow_chain_ask_question", error: errMsg },
    });
    return { retryable: false, sent: false };
  }
}

function isMissingColumnError(
  err: { code?: string; message?: string } | null | undefined
): boolean {
  if (!err) return false;
  if (err.code === "42703" || err.code === "PGRST204") return true;
  const lower = (err.message ?? "").toLowerCase();
  return lower.includes("does not exist") && lower.includes("column");
}

function isValidNormalizedEvent(ev: unknown): ev is NormalizedMetaEvent {
  if (!ev || typeof ev !== "object") return false;
  const e = ev as Partial<NormalizedMetaEvent>;
  return (
    e.channel === "instagram" &&
    typeof e.externalEventId === "string" &&
    typeof e.igAccountId === "string" &&
    typeof e.participantId === "string" &&
    typeof e.participantHandle === "string" &&
    typeof e.text === "string" &&
    typeof e.isEcho === "boolean" &&
    (e.eventType === "comment" ||
      e.eventType === "story_reply" ||
      e.eventType === "dm_inbound" ||
      e.eventType === "dm_echo")
  );
}

async function markProcessed(
  admin: ReturnType<typeof createSupabaseAdminClient>,
  webhookEventId: string | undefined,
  payloadPatch?: WebhookProgressPayload
) {
  if (!webhookEventId) return;
  const update: Record<string, unknown> = {
    processed_at: new Date().toISOString(),
  };
  if (payloadPatch) {
    update.payload = payloadPatch;
  }
  const { error } = await admin.from("webhook_events").update(update).eq("id", webhookEventId);
  if (error) {
    console.error("[process-event] failed to mark processed:", error.message);
  }
}

async function saveEventProgress(
  admin: ReturnType<typeof createSupabaseAdminClient>,
  webhookEventId: string | undefined,
  payload: WebhookProgressPayload
): Promise<boolean> {
  if (!webhookEventId) return true;
  const { error } = await admin
    .from("webhook_events")
    .update({ payload })
    .eq("id", webhookEventId);
  if (error) {
    console.error("[process-event] failed to persist progress:", error.message);
    return false;
  }
  return true;
}

/**
 * Releases the in-flight webhook_events processing lease when returning a retryable
 * error so QStash's next retry can reclaim immediately instead of stalling/dropping.
 */
async function releaseEventLease(
  admin: ReturnType<typeof createSupabaseAdminClient>,
  webhookEventId: string | null | undefined
): Promise<void> {
  if (!webhookEventId) return;
  try {
    const { error } = await admin
      .from("webhook_events")
      .update({ processing_started_at: null })
      .eq("id", webhookEventId)
      .is("processed_at", null);
    if (error && !isMissingColumnError(error)) {
      console.error("[process-event] failed to release lease:", error.message);
    }
  } catch {
    // Non-fatal best-effort release.
  }
}

export async function POST(request: NextRequest) {
  const startedAt = performance.now();
  const timingHeader = () => ({
    "Server-Timing": `total;dur=${Math.max(0, performance.now() - startedAt).toFixed(1)}`,
  });
  const currentSigningKey = process.env.QSTASH_CURRENT_SIGNING_KEY?.trim() ?? "";
  const nextSigningKey = process.env.QSTASH_NEXT_SIGNING_KEY?.trim() ?? "";
  const encryptionKey = process.env.TOKEN_ENCRYPTION_KEY?.trim() ?? "";

  if (!currentSigningKey || !/^[0-9a-f]{64}$/i.test(encryptionKey)) {
    return NextResponse.json(
      { error: "Worker keys are not configured." },
      { status: 503 }
    );
  }

  const contentLengthHeader = request.headers.get("content-length");
  if (contentLengthHeader) {
    const contentLength = Number(contentLengthHeader);
    if (!Number.isFinite(contentLength) || contentLength > MAX_WORKER_BYTES) {
      return NextResponse.json({ error: "Payload too large." }, { status: 413 });
    }
  }

  const rawBuffer = Buffer.from(await request.arrayBuffer());
  if (rawBuffer.byteLength > MAX_WORKER_BYTES) {
    return NextResponse.json({ error: "Payload too large." }, { status: 413 });
  }

  const rawBody = rawBuffer.toString("utf8");
  const expectedUrl = `${getCanonicalAppUrl(request.nextUrl.origin)}/api/workers/process-event`;
  const verified = verifyQstashSignature({
    signature: request.headers.get("upstash-signature"),
    rawBody,
    expectedUrl,
    currentSigningKey,
    nextSigningKey: nextSigningKey || undefined,
  });

  if (!verified.ok) {
    return NextResponse.json(
      { error: "Invalid QStash signature." },
      { status: 401 }
    );
  }

  let body: WorkerBody;
  try {
    body = JSON.parse(rawBody) as WorkerBody;
  } catch {
    return NextResponse.json({ error: "Malformed JSON." }, { status: 400 });
  }

  if (!isValidNormalizedEvent(body.event)) {
    return NextResponse.json({ error: "Invalid event payload." }, { status: 400 });
  }

  const { webhookEventId, event } = body;
  const preIngested = Boolean(body.preIngested);
  const eventInboundIso = normalizeEventInboundIso(event.timestamp);
  const admin = createSupabaseAdminClient();

  let progress: WebhookProgressPayload = { ...event };

  // Parallel #1: Load idempotency row and Instagram account concurrently.
  const [evRow, acctRes] = await Promise.all([
    webhookEventId
      ? admin
          .from("webhook_events")
          .select("payload, processed_at")
          .eq("id", webhookEventId)
          .maybeSingle()
      : Promise.resolve({ data: null, error: null }),
    admin
      .from("social_accounts")
      .select(
        "id, workspace_id, external_account_id, handle, access_token_enc, is_active"
      )
      .eq("channel", "instagram")
      .eq("external_account_id", event.igAccountId)
      .eq("is_active", true)
      .maybeSingle(),
  ]);

  if (evRow.error || acctRes.error) {
    return NextResponse.json(
      { error: "Database error." },
      { status: 500, headers: timingHeader() }
    );
  }
  if (evRow.data?.processed_at) {
    return NextResponse.json(
      { ok: true, action: "already_processed" },
      { headers: timingHeader() }
    );
  }
  if (webhookEventId && !evRow.data) {
    // Row was rolled back on a publish timeout; fail safe without sending duplicate DMs.
    return NextResponse.json(
      { ok: true, ignored: "event_missing" },
      { headers: timingHeader() }
    );
  }
  if (webhookEventId) {
    // Atomic processing lease via Stage 4 column (gracefully skipped only pre-0008).
    // Hydrate progress from the RETURNING payload so lease takeovers never read stale state.
    const leaseCutoffIso = new Date(Date.now() - 60_000).toISOString();
    const leaseRes = await admin
      .from("webhook_events")
      .update({ processing_started_at: new Date().toISOString() })
      .eq("id", webhookEventId)
      .is("processed_at", null)
      .or(`processing_started_at.is.null,processing_started_at.lt.${leaseCutoffIso}`)
      .select("id, payload");
    if (leaseRes.error) {
      if (!isMissingColumnError(leaseRes.error)) {
        return NextResponse.json(
          { error: "Failed to acquire event processing lease." },
          { status: 500, headers: timingHeader() }
        );
      }
      if (evRow.data?.payload && typeof evRow.data.payload === "object") {
        progress = { ...(evRow.data.payload as WebhookProgressPayload) };
      }
    } else if (!leaseRes.data || leaseRes.data.length === 0) {
      // Return retryable 409 (NOT 200 OK) so QStash retries if the current holder fails.
      return NextResponse.json(
        { ok: false, action: "in_flight_duplicate" },
        { status: 409, headers: { ...timingHeader(), "Retry-After": "5" } }
      );
    } else if (leaseRes.data[0]?.payload && typeof leaseRes.data[0].payload === "object") {
      progress = { ...(leaseRes.data[0].payload as WebhookProgressPayload) };
    }
  } else if (evRow.data?.payload && typeof evRow.data.payload === "object") {
    progress = { ...(evRow.data.payload as WebhookProgressPayload) };
  }

  const account = acctRes.data;
  if (!account) {
    await markProcessed(admin, webhookEventId);
    return NextResponse.json(
      { ignored: "account_not_found" },
      { headers: timingHeader() }
    );
  }

  const preview = event.text.slice(0, 200);

  try {
    // ── Branch 1: Human/mobile echo auto-pauses AI for this conversation ──────
    if (event.eventType === "dm_echo") {
      // Check A: Ignore echoes sent by InboxHog's own Meta App ID.
      const ownAppIds = [
        process.env.META_APP_ID?.trim() ?? "",
        process.env.META_INSTAGRAM_APP_ID?.trim() ?? "",
      ].filter(Boolean);
      if (event.appId && ownAppIds.includes(event.appId)) {
        await markProcessed(admin, webhookEventId);
        return NextResponse.json({ ok: true, action: "ignored_self_app_echo" });
      }

      // Check B: Ignore echoes matching an outbound message InboxHog already stored.
      if (event.externalMessageId) {
        const knownOutbound = await admin
          .from("messages")
          .select("id")
          .eq("workspace_id", account.workspace_id)
          .eq("external_message_id", event.externalMessageId)
          .limit(1)
          .maybeSingle();

        if (knownOutbound.error) {
          throw new Error(`Echo lookup failed: ${knownOutbound.error.message}`);
        }
        if (knownOutbound.data) {
          await markProcessed(admin, webhookEventId);
          return NextResponse.json({
            ok: true,
            action: "ignored_known_outbound_echo",
          });
        }
      }

      // Check C: Unified Login returns `new_ig_dm_item` on send and echoes `ig_dm_item`
      // with `app_id: null`. Match canonical IGMessageID across 180s (including queued),
      // and narrow plain body-text fallback to 30s to avoid hiding human replies like "Thanks!".
      const existingConv = await admin
        .from("conversations")
        .select("id")
        .eq("workspace_id", account.workspace_id)
        .eq("social_account_id", account.id)
        .eq("participant_external_id", event.participantId)
        .maybeSingle();

      if (existingConv.error) {
        throw new Error(`Conversation lookup failed: ${existingConv.error.message}`);
      }

      if (existingConv.data) {
        const sinceIso = new Date(Date.now() - 180_000).toISOString();
        const recentOutbound = await admin
          .from("messages")
          .select("id, external_message_id, body, created_at")
          .eq("workspace_id", account.workspace_id)
          .eq("conversation_id", existingConv.data.id)
          .eq("direction", "outbound")
          .eq("is_echo", false)
          .in("delivery_state", ["sent", "queued"])
          .gte("created_at", sinceIso)
          .order("created_at", { ascending: false })
          .limit(10);

        if (recentOutbound.error) {
          throw new Error(`Recent outbound lookup failed: ${recentOutbound.error.message}`);
        }

        const echoCanonicalId = normalizeMetaMessageId(event.externalMessageId);
        const echoBody = event.text.trim();
        const nowMs = Date.now();
        const matchedOwnOutbound = (recentOutbound.data ?? []).some((row) => {
          if (
            echoCanonicalId &&
            row.external_message_id &&
            normalizeMetaMessageId(row.external_message_id) === echoCanonicalId
          ) {
            return true;
          }
          const ageMs = row.created_at
            ? nowMs - new Date(row.created_at).getTime()
            : Infinity;
          const rowBody = (row.body ?? "").trim();
          if (
            ageMs <= 30_000 &&
            echoBody.length > 0 &&
            rowBody.length > 0 &&
            (rowBody === echoBody ||
              (rowBody.length >= 8 && echoBody.startsWith(rowBody)))
          ) {
            return true;
          }
          return false;
        });

        if (matchedOwnOutbound) {
          await markProcessed(admin, webhookEventId);
          return NextResponse.json({
            ok: true,
            action: "ignored_self_outbound_echo",
          });
        }
      }

      const conv = await upsertConversationSafe(admin, {
        workspaceId: account.workspace_id,
        socialAccountId: account.id,
        event,
        eventInboundIso,
        preview,
        forceAiPaused: true,
        incrementUnread: false,
      });

      await insertMessageIdempotent(admin, {
        workspace_id: account.workspace_id,
        conversation_id: conv.id,
        direction: "outbound",
        delivery_state: "sent",
        body: event.text,
        external_message_id: event.externalMessageId,
        is_ai_generated: false,
        is_echo: true,
      });

      await admin.from("audit_logs").insert({
        workspace_id: account.workspace_id,
        action: "conversation.ai_paused_by_echo",
        resource_type: "conversation",
        resource_id: conv.id,
        metadata: { participant_id: event.participantId },
      });

      await markProcessed(admin, webhookEventId);
      return NextResponse.json({ ok: true, action: "ai_paused" });
    }

    if (
      event.isEcho ||
      (event.eventType === "comment" &&
        stripLeadingAt(event.participantHandle).toLowerCase() ===
          stripLeadingAt(account.handle).toLowerCase())
    ) {
      await markProcessed(admin, webhookEventId);
      return NextResponse.json({ ignored: "self_comment" });
    }

    // ── Branch 2: Inbound comment / story reply / DM ──────────────────────────
    let sourcePostId: string | null = null;
    let boundPlaybookId: string | null = null;

    // Parallel #2: Load bound scheduled post (if mediaId) and active playbooks concurrently.
    const [postRes, pbFullRes] = await Promise.all([
      event.mediaId
        ? admin
            .from("scheduled_posts")
            .select("id, playbook_id")
            .eq("workspace_id", account.workspace_id)
            .eq("social_account_id", account.id)
            .eq("external_media_id", event.mediaId)
            .limit(1)
            .maybeSingle()
        : Promise.resolve({ data: null, error: null }),
      admin
        .from("playbooks")
        .select(
          "id, trigger_type, trigger_keywords, public_reply_templates, opening_dm_template, ai_closer_goal, approved_links, safety_mode, is_active, target_scope, target_media_id, follow_gate_enabled, follow_gate_message, flow_config"
        )
        .eq("workspace_id", account.workspace_id)
        .eq("social_account_id", account.id)
        .eq("is_active", true)
        .order("created_at", { ascending: true }),
    ]);

    if (postRes.data) {
      sourcePostId = postRes.data.id;
      boundPlaybookId = postRes.data.playbook_id;
    }

    let rawPlaybooks: Array<{
      id: string;
      trigger_type: FullPlaybookRow["triggerType"];
      trigger_keywords: string[] | null;
      public_reply_templates: string[] | null;
      opening_dm_template: string;
      ai_closer_goal: string | null;
      approved_links: unknown;
      safety_mode: FullPlaybookRow["safetyMode"];
      is_active: boolean;
      target_scope?: FullPlaybookRow["targetScope"];
      target_media_id?: string | null;
      follow_gate_enabled?: boolean;
      follow_gate_message?: string | null;
      flow_config?: unknown;
    }> = [];

    if (pbFullRes.error && isMissingColumnError(pbFullRes.error)) {
      const pbMidRes = await admin
        .from("playbooks")
        .select(
          "id, trigger_type, trigger_keywords, public_reply_templates, opening_dm_template, ai_closer_goal, approved_links, safety_mode, is_active, target_scope, target_media_id, follow_gate_enabled, follow_gate_message"
        )
        .eq("workspace_id", account.workspace_id)
        .eq("social_account_id", account.id)
        .eq("is_active", true)
        .order("created_at", { ascending: true });
      if (!pbMidRes.error) {
        rawPlaybooks = pbMidRes.data ?? [];
      } else {
        const pbBaseRes = await admin
          .from("playbooks")
          .select(
            "id, trigger_type, trigger_keywords, public_reply_templates, opening_dm_template, ai_closer_goal, approved_links, safety_mode, is_active"
          )
          .eq("workspace_id", account.workspace_id)
          .eq("social_account_id", account.id)
          .eq("is_active", true)
          .order("created_at", { ascending: true });
        if (pbBaseRes.error) {
          return NextResponse.json(
            { error: "Failed to load playbooks." },
            { status: 500 }
          );
        }
        rawPlaybooks = pbBaseRes.data ?? [];
      }
    } else if (pbFullRes.error) {
      return NextResponse.json(
        { error: "Failed to load playbooks." },
        { status: 500 }
      );
    } else {
      rawPlaybooks = pbFullRes.data ?? [];
    }

    const playbooks: FullPlaybookRow[] = rawPlaybooks.map((p) => {
      const parsedFlow = AutomationFlowConfigSchema.safeParse(p.flow_config ?? {});
      return {
        id: p.id,
        triggerType: p.trigger_type,
        triggerKeywords: p.trigger_keywords ?? [],
        publicReplyTemplates: p.public_reply_templates ?? [],
        openingDmTemplate: p.opening_dm_template,
        aiCloserGoal: p.ai_closer_goal ?? "",
        approvedLinks: Array.isArray(p.approved_links)
          ? (p.approved_links as ApprovedLink[])
          : [],
        safetyMode: p.safety_mode,
        isActive: p.is_active,
        targetScope: p.target_scope ?? "any_post",
        targetMediaId: p.target_media_id ?? null,
        followGateEnabled: Boolean(p.follow_gate_enabled),
        followGateMessage: p.follow_gate_message ?? null,
        flowConfig: parsedFlow.success ? parsedFlow.data : DEFAULT_FLOW_CONFIG,
      };
    });

    // Parse IH_* postback BEFORE matchPlaybook so a catch-all dm_inbound playbook
    // never overwrites the active conversation's playbookId on button taps.
    const postbackActionEarly = parseInteractivePostbackAction(event);
    const matched = postbackActionEarly
      ? null
      : (matchPlaybook(event, playbooks, boundPlaybookId) as FullPlaybookRow | null);

    // Check whether this contact sent an actual DM/story message within 24h (comments do NOT open the 24h DM window!)
    let hadOpenDmWindow = false;
    if (event.eventType === "comment" && event.commentId) {
      const priorConv = await admin
        .from("conversations")
        .select("id")
        .eq("workspace_id", account.workspace_id)
        .eq("social_account_id", account.id)
        .eq("participant_external_id", event.participantId)
        .maybeSingle();
      if (!priorConv.error && priorConv.data?.id) {
        const sinceIso = new Date(Date.now() - META_REPLY_WINDOW_MS).toISOString();
        const priorDm = await admin
          .from("messages")
          .select("external_message_id, created_at")
          .eq("workspace_id", account.workspace_id)
          .eq("conversation_id", priorConv.data.id)
          .eq("direction", "inbound")
          .eq("delivery_state", "received")
          .gte("created_at", sinceIso)
          .order("created_at", { ascending: false })
          .limit(10);
        if (!priorDm.error && priorDm.data) {
          // Inbound DMs store raw Meta MIDs (not numeric comment IDs or evt:comment:*)
          hadOpenDmWindow = priorDm.data.some(
            (m) =>
              typeof m.external_message_id === "string" &&
              m.external_message_id.length > 0 &&
              !/^\d{12,}$/.test(m.external_message_id) &&
              !m.external_message_id.startsWith("evt:comment:")
          );
        }
      }
    }

    const conv = await upsertConversationSafe(admin, {
      workspaceId: account.workspace_id,
      socialAccountId: account.id,
      event,
      eventInboundIso,
      preview,
      playbookId: postbackActionEarly?.playbookId ?? matched?.id ?? null,
      sourcePostId,
      incrementUnread: false,
    });

    const currentExtId = getInboundExternalMessageId(event);
    const inboundInsertRes = await insertMessageIdempotent(admin, {
      workspace_id: account.workspace_id,
      conversation_id: conv.id,
      direction: "inbound",
      delivery_state: "received",
      body: event.text,
      external_message_id: currentExtId,
      is_ai_generated: false,
      is_echo: false,
    });
    if (inboundInsertRes.inserted && !preIngested) {
      await incrementConversationUnreadAtomic(admin, {
        conversationId: conv.id,
        workspaceId: account.workspace_id,
      });
    }

    // Respect per-contact opt-out / re-opt-in keywords (STOP / START) BEFORE
    // checking paused state so unsubscribed users can always opt back in.
    const normalizedContactHandle = conv.participantHandle
      .replace(/^@+/, "")
      .trim()
      .toLowerCase();

    // Look up lead by BOTH conversation_id AND ig_handle so a DM-first user
    // who opted out under a numeric ID stays unsubscribed after commenting.
    let existingLeadRow: {
      id: string;
      status?: string | null;
      automations_paused?: boolean | null;
    } | null = null;

    // Parallel #3: Look up lead by BOTH conversation_id AND ig_handle concurrently.
    {
      const [leadByConvRes, leadByHandleRes] = await Promise.all([
        admin
          .from("leads")
          .select("id, status, automations_paused")
          .eq("workspace_id", account.workspace_id)
          .eq("conversation_id", conv.id)
          .limit(1)
          .maybeSingle(),
        normalizedContactHandle
          ? admin
              .from("leads")
              .select("id, status, automations_paused")
              .eq("workspace_id", account.workspace_id)
              .eq("ig_handle", normalizedContactHandle)
              .maybeSingle()
          : Promise.resolve({ data: null, error: null }),
      ]);

      if (
        (leadByConvRes.error && !isMissingColumnError(leadByConvRes.error)) ||
        (leadByHandleRes.error && !isMissingColumnError(leadByHandleRes.error))
      ) {
        await releaseEventLease(admin, webhookEventId);
        return NextResponse.json(
          { error: "Failed to verify contact automation status." },
          { status: 500, headers: timingHeader() }
        );
      }

      if (!leadByConvRes.error && leadByConvRes.data) {
        existingLeadRow = leadByConvRes.data;
      } else if (!leadByHandleRes.error && leadByHandleRes.data) {
        existingLeadRow = leadByHandleRes.data;
      }
    }

    const rawPostbackPayload = (event.postbackPayload ?? "").trim();
    const isInboxHogPostback = /^IH_[A-Z_]+:/i.test(rawPostbackPayload);
    const isInteractivePostback =
      isInboxHogPostback || Boolean(parseInteractivePostbackAction(event));
    if (
      !isInteractivePostback &&
      (event.eventType === "dm_inbound" || event.eventType === "story_reply")
    ) {
      const consent = detectConsentKeyword(event.text);
      if (consent) {
        const isOptOut = consent === "opt_out";
        const wasOptedOut = Boolean(
          existingLeadRow &&
            (existingLeadRow.status === "unsubscribed" ||
              existingLeadRow.automations_paused === true)
        );
        const alreadyInTargetState = isOptOut ? wasOptedOut : !wasOptedOut;

        if (existingLeadRow?.id) {
          const leadUpd = await admin
            .from("leads")
            .update({
              conversation_id: conv.id,
              status: isOptOut ? "unsubscribed" : "subscribed",
              automations_paused: isOptOut,
            })
            .eq("id", existingLeadRow.id)
            .eq("workspace_id", account.workspace_id);
          if (leadUpd.error && !isMissingColumnError(leadUpd.error)) {
            console.error("[process-event] consent lead update failed:", leadUpd.error.message);
          }
        } else if (normalizedContactHandle) {
          const leadUpsert = await admin
            .from("leads")
            .upsert(
              {
                workspace_id: account.workspace_id,
                ig_handle: normalizedContactHandle,
                conversation_id: conv.id,
                source_post_id: conv.sourcePostId,
                status: isOptOut ? "unsubscribed" : "subscribed",
                automations_paused: isOptOut,
              },
              { onConflict: "workspace_id,ig_handle" }
            );
          if (leadUpsert.error && !isMissingColumnError(leadUpsert.error)) {
            console.error("[process-event] consent lead upsert failed:", leadUpsert.error.message);
          }
        }

        // Preserve manual human takeover: START only unpauses threads that were paused by opt-out.
        if (isOptOut) {
          const convUpd = await admin
            .from("conversations")
            .update({ ai_paused: true })
            .eq("id", conv.id)
            .eq("workspace_id", account.workspace_id);
          if (convUpd.error) {
            console.error("[process-event] consent pause update failed:", convUpd.error.message);
          }
        } else if (wasOptedOut) {
          const convUpd = await admin
            .from("conversations")
            .update({ ai_paused: false })
            .eq("id", conv.id)
            .eq("workspace_id", account.workspace_id);
          if (convUpd.error) {
            console.error("[process-event] consent resume update failed:", convUpd.error.message);
          }
        }

        await admin.from("audit_logs").insert({
          workspace_id: account.workspace_id,
          action: isOptOut ? "contact.opted_out" : "contact.opted_in",
          resource_type: "conversation",
          resource_id: conv.id,
          metadata: {
            participant_id: event.participantId,
            keyword: event.text.trim().slice(0, 32),
            already_in_state: alreadyInTargetState,
          },
        });

        const confirmText = isOptOut
          ? "You've been unsubscribed from automated replies. Reply START anytime to re-enable."
          : "Automated replies are back on. Reply STOP anytime to opt out.";

        const eventMs = new Date(eventInboundIso).getTime();
        if (
          !alreadyInTargetState &&
          !progress.dm_sent &&
          Number.isFinite(eventMs) &&
          Date.now() - eventMs < META_REPLY_WINDOW_MS
        ) {
          const budget = await claimAccountDmBudget(admin, account.id, {
            maxHourlyDms: getMaxHourlyDms(),
            maxDailyDms: getMaxDailyDms(),
          });
          if (budget.claimed) {
            try {
              const confirmToken = decryptSecret(account.access_token_enc, encryptionKey);
              const dmRes = await sendInstagramDirectMessage({
                igAccountId: account.external_account_id,
                recipientId: event.participantId,
                text: confirmText,
                accessToken: confirmToken,
              });
              await recordMetaUsageTelemetry(admin, {
                accountId: account.id,
                workspaceId: account.workspace_id,
                usage: dmRes.usage,
              });
              progress.dm_sent = true;
              progress.dm_message_id = dmRes.messageId;
              await saveEventProgress(admin, webhookEventId, progress);
              await insertMessageIdempotent(admin, {
                workspace_id: account.workspace_id,
                conversation_id: conv.id,
                direction: "outbound",
                delivery_state: "sent",
                body: confirmText,
                external_message_id: dmRes.messageId ?? `consent:${event.externalEventId}`,
                is_ai_generated: false,
              });
            } catch (confirmErr) {
              await releaseAccountDmBudget(admin, account.id, {
                hourlyResetAt: budget.hourlyResetAt,
                dailyResetAt: budget.dailyResetAt,
              });
              await handleMetaComplianceError(admin, {
                workspaceId: account.workspace_id,
                accountId: account.id,
                handle: account.handle,
                error: confirmErr,
              });
            }
          }
        }

        await markProcessed(admin, webhookEventId, progress);
        return NextResponse.json({
          ok: true,
          action: isOptOut ? "opted_out" : "opted_in",
        });
      }
    }

    // Respect per-contact pause/unsubscribe state BEFORE mutating leads or firing webhooks
    if (
      existingLeadRow &&
      (existingLeadRow.automations_paused === true ||
        existingLeadRow.status === "unsubscribed")
    ) {
      await markProcessed(admin, webhookEventId);
      return NextResponse.json({
        ok: true,
        action: "contact_automations_paused",
      });
    }

    const fallbackEmail = extractEmailFallback(event.text);
    if (fallbackEmail) {
      await upsertLeadFromInteraction(admin, {
        workspaceId: account.workspace_id,
        igHandle: conv.participantHandle,
        conversationId: conv.id,
        sourcePostId: conv.sourcePostId,
        email: fallbackEmail,
        intent: "warm",
      });
    }

    const activePlaybook =
      matched ??
      (conv.existingPlaybookId
        ? playbooks.find((p) => p.id === conv.existingPlaybookId) ?? null
        : null);

    // Parallel #4: Fetch conversation history and workspace AI config concurrently on inbound DMs.
    const [historyRes, wsRes] =
      event.eventType === "dm_inbound" && activePlaybook
        ? await Promise.all([
            admin
              .from("messages")
              .select("direction, body, external_message_id")
              .eq("workspace_id", account.workspace_id)
              .eq("conversation_id", conv.id)
              .in("delivery_state", ["received", "sent"])
              .order("created_at", { ascending: false })
              .order("id", { ascending: false })
              .limit(12),
            admin
              .from("workspaces")
              .select("byo_llm_provider, byo_llm_key_enc")
              .eq("id", account.workspace_id)
              .maybeSingle(),
          ])
        : [{ data: null, error: null }, { data: null, error: null }];

    if (historyRes.error) {
      await releaseEventLease(admin, webhookEventId);
      return NextResponse.json(
        { error: "Failed to load conversation history." },
        { status: 500, headers: timingHeader() }
      );
    }

    const priorTurns = (historyRes.data ?? [])
      .filter((m) => !currentExtId || m.external_message_id !== currentExtId)
      .slice(0, 10)
      .reverse();

    // ── Interactive Button Postback & Follow-Gate Verification Branch ─────────
    const postbackAction = postbackActionEarly;
    const activeSteps = activePlaybook ? resolveFlowSteps(activePlaybook) : [];
    const lastOutbound = [...priorTurns]
      .reverse()
      .find((m) => m.direction === "outbound");
    const lastOutboundBody = (lastOutbound?.body ?? "").toLowerCase();
    const looksLikeFollowPrompt =
      lastOutboundBody.includes("follow") &&
      (lastOutboundBody.includes("unlock") ||
        lastOutboundBody.includes("visit profile") ||
        lastOutboundBody.includes("i'm following") ||
        lastOutboundBody.includes("reply followed"));
    const fallbackFollowIdx = activeSteps.findIndex((s) => s.type === "follow_gate");
    const isTextFollowConfirm =
      !postbackAction &&
      event.eventType === "dm_inbound" &&
      fallbackFollowIdx >= 0 &&
      looksLikeFollowPrompt &&
      TEXT_FOLLOW_CONFIRM_RE.test(event.text.trim());
    const looksLikeConfirmPrompt =
      lastOutboundBody.includes("reply yes to continue") ||
      lastOutboundBody.includes("reply yes to receive");
    const fallbackPromptIdx = activeSteps.findIndex(
      (s) => s.type === "button_prompt" || (s.type === "ask_question" && Boolean(s.buttonLabel?.trim()))
    );
    const isTextRewardConfirm =
      !postbackAction &&
      !isTextFollowConfirm &&
      event.eventType === "dm_inbound" &&
      fallbackPromptIdx >= 0 &&
      looksLikeConfirmPrompt &&
      /^yes$/i.test(event.text.trim());

    type ResolvedInteractiveTarget = {
      kind: ParsedPostbackAction["kind"];
      stepIndex?: number;
      pb: FullPlaybookRow | null;
    };

    const interactiveTarget: ResolvedInteractiveTarget | null = postbackAction
      ? {
          kind: postbackAction.kind,
          stepIndex:
            postbackAction.kind === "run_step" || postbackAction.kind === "verify_follow_step"
              ? postbackAction.stepIndex
              : undefined,
          pb: playbooks.find((p) => p.id === postbackAction.playbookId) ?? null,
        }
      : isTextFollowConfirm && activePlaybook
        ? {
            kind: "verify_follow_step",
            stepIndex: fallbackFollowIdx,
            pb: activePlaybook,
          }
        : isTextRewardConfirm && activePlaybook
          ? {
              kind: "run_step",
              stepIndex: fallbackPromptIdx + 1,
              pb: activePlaybook,
            }
          : null;

    // Never let stale, malformed, or deactivated IH_* button taps fall through to AI Closer or catch-all DM playbooks.
    if (isInboxHogPostback && !postbackAction) {
      await markProcessed(admin, webhookEventId, progress);
      return NextResponse.json({
        ok: true,
        action: "interactive_invalid_payload",
      });
    }
    if (postbackAction && (!interactiveTarget?.pb || conv.aiPaused)) {
      await markProcessed(admin, webhookEventId, progress);
      return NextResponse.json({
        ok: true,
        action: conv.aiPaused ? "paused" : "interactive_playbook_inactive",
      });
    }

    if (interactiveTarget?.pb && !conv.aiPaused) {
      const targetPb = interactiveTarget.pb;
      const targetSteps = resolveFlowSteps(targetPb);
      const eventMs = new Date(eventInboundIso).getTime();
      if (!Number.isFinite(eventMs) || Date.now() - eventMs >= META_REPLY_WINDOW_MS) {
        await markProcessed(admin, webhookEventId, progress);
        return NextResponse.json({ ok: true, action: "window_expired" });
      }

      let startIdx = 0;
      let isRetryFollow = false;
      if (interactiveTarget.kind === "run_step") {
        startIdx = interactiveTarget.stepIndex ?? 0;
      } else if (interactiveTarget.kind === "verify_follow_step") {
        const candidateIdx = interactiveTarget.stepIndex ?? 0;
        // If steps were reordered after the button was sent, locate the moved follow_gate.
        if (targetSteps[candidateIdx]?.type === "follow_gate") {
          startIdx = candidateIdx;
        } else {
          const movedFollowIdx = targetSteps.findIndex((s) => s.type === "follow_gate");
          startIdx = movedFollowIdx >= 0 ? movedFollowIdx : candidateIdx;
        }
        isRetryFollow = true;
      } else if (interactiveTarget.kind === "verify_follow") {
        const fgIdx = targetSteps.findIndex((s) => s.type === "follow_gate");
        startIdx = fgIdx >= 0 ? fgIdx : 0;
        isRetryFollow = true;
      } else {
        // Legacy IH_SEND_REWARD: skip past any leading button_prompt so follow_gate runs first.
        startIdx = targetSteps[0]?.type === "button_prompt" ? 1 : 0;
      }

      if (startIdx < 0 || startIdx >= targetSteps.length) {
        await markProcessed(admin, webhookEventId, progress);
        return NextResponse.json({ ok: true, action: "interactive_flow_complete" });
      }

      // Per-contact anti-spam cooldown (15s) only on fresh attempts (never block QStash retries!).
      if (!progress.dm_sent && !progress.daily_slot_claimed) {
        const scopeSuffix =
          interactiveTarget.stepIndex !== undefined
            ? `${interactiveTarget.kind}:${interactiveTarget.stepIndex}`
            : interactiveTarget.kind;
        const interactiveCooldownOk = await claimContactPlaybookCooldown(admin, {
          workspaceId: account.workspace_id,
          socialAccountId: account.id,
          participantExternalId: event.participantId,
          scopeKey: `interactive:${targetPb.id}:${scopeSuffix}`,
          cooldownSeconds: 15,
        });
        if (!interactiveCooldownOk) {
          await markProcessed(admin, webhookEventId, progress);
          return NextResponse.json({ ok: true, action: "interactive_cooldown_skipped" });
        }
      }

      let accessToken: string;
      try {
        accessToken = decryptSecret(account.access_token_enc, encryptionKey);
      } catch {
        await markProcessed(admin, webhookEventId, progress);
        return NextResponse.json({ ok: true, action: "token_decrypt_failed" });
      }

      const maxHourlyDms = getMaxHourlyDms();
      const maxDailyDms = getMaxDailyDms();
      if (!progress.dm_sent && !progress.daily_slot_claimed) {
        const slot = await claimAccountDmBudget(admin, account.id, {
          maxHourlyDms,
          maxDailyDms,
        });
        if (!slot.claimed) {
          await admin.from("audit_logs").insert({
            workspace_id: account.workspace_id,
            action: `dm.blocked_${slot.reason}`,
            resource_type: "social_account",
            resource_id: account.id,
            metadata: { context: "interactive_postback", playbook_id: targetPb.id },
          });
          await markProcessed(admin, webhookEventId, progress);
          return NextResponse.json({ ok: true, action: `dm_blocked_${slot.reason}` });
        }
        const monthlyDm = await reserveMonthlyQuota(admin, {
          workspaceId: account.workspace_id,
          metric: "dms_sent",
        });
        if (!monthlyDm.allowed) {
          await releaseAccountDmBudget(admin, account.id, {
            hourlyResetAt: slot.hourlyResetAt,
            dailyResetAt: slot.dailyResetAt,
          });
          await admin.from("audit_logs").insert({
            workspace_id: account.workspace_id,
            action: "dm.quota_exceeded",
            resource_type: "conversation",
            resource_id: conv.id,
            metadata: { context: "interactive_postback", playbook_id: targetPb.id },
          });
          await markProcessed(admin, webhookEventId, progress);
          return NextResponse.json({ ok: true, action: "dm_quota_exceeded" });
        }
        progress.daily_slot_claimed = true;
        progress.hourly_reset_at = slot.hourlyResetAt;
        progress.daily_reset_at = slot.dailyResetAt;
        await saveEventProgress(admin, webhookEventId, progress);
      }

      const renderHandle = hasRealHandle(event)
        ? event.participantHandle
        : hasRealHandle({
              participantId: event.participantId,
              participantHandle: conv.participantHandle,
            } as NormalizedMetaEvent)
          ? conv.participantHandle
          : undefined;

      let outText = "";
      let outButtons: InstagramTemplateButton[] = [];
      let outFallback = "";
      let actionLabel = "interactive_replied";
      let chainedAskSpec: {
        text: string;
        buttons: InstagramTemplateButton[];
        fallbackText: string;
      } | null = null;

      let cursorIdx = startIdx;
      // On QStash retry when primary DM already succeeded, skip re-checking follow status and go straight to chained ask_question.
      if (progress.dm_sent) {
        const lastLinkIdx = targetSteps.findIndex(
          (s, i) => i >= startIdx && s.type === "link_delivery"
        );
        if (
          lastLinkIdx >= 0 &&
          lastLinkIdx + 1 < targetSteps.length &&
          targetSteps[lastLinkIdx + 1].type === "ask_question"
        ) {
          chainedAskSpec = buildStepMessageSpec(
            targetSteps[lastLinkIdx + 1],
            lastLinkIdx + 1,
            targetPb,
            account.handle,
            renderHandle,
            false
          );
        }
      } else {
        for (let hop = 0; hop <= targetSteps.length; hop++) {
          if (cursorIdx >= targetSteps.length) {
            outText = "Thanks for following! How can I help you?";
            outButtons = [];
            outFallback = outText;
            actionLabel = "follow_gate_verified_complete";
            break;
          }
          const currentStep = targetSteps[cursorIdx];
          if (currentStep.type === "follow_gate") {
            const followCheck = await checkInstagramUserFollowsBusiness({
              igScopedUserId: event.participantId,
              accessToken,
            });
            await recordMetaUsageTelemetry(admin, {
              accountId: account.id,
              workspaceId: account.workspace_id,
              usage: followCheck.usage,
            });

            if (followCheck.metaError) {
              await handleMetaComplianceError(admin, {
                workspaceId: account.workspace_id,
                accountId: account.id,
                handle: account.handle,
                error: followCheck.metaError,
              });
              if (
                followCheck.metaError.classification.needsReconnect ||
                followCheck.metaError.classification.tripCircuitBreaker
              ) {
                if (progress.daily_slot_claimed && !progress.dm_sent) {
                  await releaseAccountDmBudget(admin, account.id, {
                    hourlyResetAt: progress.hourly_reset_at,
                    dailyResetAt: progress.daily_reset_at,
                  });
                  progress.daily_slot_claimed = false;
                  progress.hourly_reset_at = null;
                  progress.daily_reset_at = null;
                  await saveEventProgress(admin, webhookEventId, progress);
                }
                await markProcessed(admin, webhookEventId, progress);
                return NextResponse.json({
                  ok: true,
                  action: "follow_check_blocked_by_meta",
                });
              }
            }

            if (followCheck.isFollowing === false) {
              const spec = buildStepMessageSpec(
                currentStep,
                cursorIdx,
                targetPb,
                account.handle,
                renderHandle,
                isRetryFollow
              );
              outText = spec.text;
              outButtons = spec.buttons;
              outFallback = spec.fallbackText;
              actionLabel = "follow_gate_not_following";
              await admin.from("audit_logs").insert({
                workspace_id: account.workspace_id,
                action: "follow_gate.not_following",
                resource_type: "conversation",
                resource_id: conv.id,
                metadata: { playbook_id: targetPb.id, step_index: cursorIdx },
              });
              break;
            }

            if (followCheck.metaError?.isRetryable) {
              if (progress.daily_slot_claimed && !progress.dm_sent) {
                await releaseAccountDmBudget(admin, account.id, {
                  hourlyResetAt: progress.hourly_reset_at,
                  dailyResetAt: progress.daily_reset_at,
                });
                progress.daily_slot_claimed = false;
                progress.hourly_reset_at = null;
                progress.daily_reset_at = null;
                await saveEventProgress(admin, webhookEventId, progress);
              }
              return NextResponse.json(
                { error: "Retryable Meta follow-check failure." },
                { status: 500, headers: timingHeader() }
              );
            }

            await admin.from("audit_logs").insert({
              workspace_id: account.workspace_id,
              action:
                followCheck.isFollowing === true
                  ? "follow_gate.verified"
                  : "follow_gate.unverifiable_fallback",
              resource_type: "conversation",
              resource_id: conv.id,
              metadata: {
                playbook_id: targetPb.id,
                step_index: cursorIdx,
                ...(followCheck.error ? { reason: followCheck.error } : {}),
              },
            });
            isRetryFollow = false;
            cursorIdx += 1;
            continue;
          }

          const spec = buildStepMessageSpec(
            currentStep,
            cursorIdx,
            targetPb,
            account.handle,
            renderHandle,
            false
          );
          outText = spec.text;
          outButtons = spec.buttons;
          outFallback = spec.fallbackText;
          actionLabel =
            currentStep.type === "link_delivery"
              ? "interactive_reward_sent"
              : `interactive_step_${currentStep.type}`;

          // Auto-chain at most 1 follow-up ask_question immediately after link_delivery (max 2 DMs/invocation).
          if (
            currentStep.type === "link_delivery" &&
            cursorIdx + 1 < targetSteps.length &&
            targetSteps[cursorIdx + 1].type === "ask_question"
          ) {
            chainedAskSpec = buildStepMessageSpec(
              targetSteps[cursorIdx + 1],
              cursorIdx + 1,
              targetPb,
              account.handle,
              renderHandle,
              false
            );
          }
          break;
        }
      }

      const pbPlaceholderExtId = `pb:${event.externalEventId}`;
      try {
        if (!progress.dm_sent) {
          const placeholderRes = await insertMessageIdempotent(admin, {
            workspace_id: account.workspace_id,
            conversation_id: conv.id,
            direction: "outbound",
            delivery_state: "queued",
            body: outText,
            external_message_id: pbPlaceholderExtId,
            is_ai_generated: false,
          });
          const dmRes = await sendInstagramInteractiveMessage({
            igAccountId: account.external_account_id,
            recipient: { id: event.participantId },
            text: outText,
            buttons: outButtons,
            fallbackText: outFallback,
            accessToken,
          });
          if (dmRes.fallbackReason) {
            await admin.from("audit_logs").insert({
              workspace_id: account.workspace_id,
              action: "dm.template_fallback",
              resource_type: "conversation",
              resource_id: conv.id,
              metadata: {
                context: "interactive_postback",
                mode: dmRes.mode,
                reason: dmRes.fallbackReason,
              },
            });
          }
          progress.dm_sent = true;
          progress.dm_message_id = dmRes.messageId;
          const [savedProgress] = await Promise.all([
            saveEventProgress(admin, webhookEventId, progress),
            recordMetaUsageTelemetry(admin, {
              accountId: account.id,
              workspaceId: account.workspace_id,
              usage: dmRes.usage,
            }).catch(() => undefined),
            placeholderRes.id
              ? admin
                  .from("messages")
                  .update({
                    delivery_state: "sent",
                    external_message_id: dmRes.messageId ?? pbPlaceholderExtId,
                    ...(dmRes.mode === "plain_text" ? { body: outFallback } : {}),
                  })
                  .eq("id", placeholderRes.id)
                  .eq("workspace_id", account.workspace_id)
              : admin
                  .from("messages")
                  .update({
                    delivery_state: "sent",
                    external_message_id: dmRes.messageId ?? pbPlaceholderExtId,
                    ...(dmRes.mode === "plain_text" ? { body: outFallback } : {}),
                  })
                  .eq("workspace_id", account.workspace_id)
                  .eq("conversation_id", conv.id)
                  .eq("external_message_id", pbPlaceholderExtId),
          ]);
          if (!savedProgress && chainedAskSpec) {
            // Avoid risking a duplicate primary DM if progress persistence failed before chaining.
            chainedAskSpec = null;
          }
        }

        if (chainedAskSpec && !progress.chain_dm_sent) {
          const chainOutcome = await sendChainedAskQuestion({
            admin,
            account,
            convId: conv.id,
            event,
            webhookEventId,
            progress,
            spec: chainedAskSpec,
            placeholderExtId: `pb_chain:${event.externalEventId}`,
            accessToken,
            maxHourlyDms,
            maxDailyDms,
          });
          if (chainOutcome.retryable) {
            await releaseEventLease(admin, webhookEventId);
            return NextResponse.json(
              { error: "Retryable Meta API failure on follow-up question." },
              { status: 500, headers: timingHeader() }
            );
          }
        }

        await markProcessed(admin, webhookEventId, progress);
        return NextResponse.json(
          { ok: true, action: actionLabel },
          { headers: timingHeader() }
        );
      } catch (err) {
        await handleMetaComplianceError(admin, {
          workspaceId: account.workspace_id,
          accountId: account.id,
          handle: account.handle,
          error: err,
        });
        if (err instanceof MetaApiError && err.isRetryable) {
          await releaseEventLease(admin, webhookEventId);
          return NextResponse.json(
            { error: "Retryable Meta API failure." },
            { status: 500, headers: timingHeader() }
          );
        }
        if (progress.daily_slot_claimed && !progress.dm_sent) {
          await releaseAccountDmBudget(admin, account.id, {
            hourlyResetAt: progress.hourly_reset_at,
            dailyResetAt: progress.daily_reset_at,
          });
        }
        const errMsg =
          err instanceof Error ? err.message.slice(0, 240) : "Permanent Meta API failure";
        await admin
          .from("messages")
          .update({ delivery_state: "failed", error_message: errMsg })
          .eq("workspace_id", account.workspace_id)
          .eq("conversation_id", conv.id)
          .eq("external_message_id", pbPlaceholderExtId);
        await admin.from("audit_logs").insert({
          workspace_id: account.workspace_id,
          action: "dm.send_failed",
          resource_type: "conversation",
          resource_id: conv.id,
          metadata: { context: "interactive_postback", error: errMsg },
        });
        await markProcessed(admin, webhookEventId, progress);
        return NextResponse.json({ ok: true, action: "interactive_failed_permanent" });
      }
    }

    const isNewKeywordDmMatch = Boolean(
      matched &&
        matched.triggerType === "dm_inbound" &&
        matched.triggerKeywords.length > 0 &&
        matched.id !== conv.existingPlaybookId
    );
    const isAiFollowUp =
      event.eventType === "dm_inbound" &&
      Boolean(activePlaybook?.aiCloserGoal) &&
      priorTurns.length > 0 &&
      !isNewKeywordDmMatch;

    if (!activePlaybook || conv.aiPaused) {
      await markProcessed(admin, webhookEventId);
      return NextResponse.json(
        {
          ok: true,
          action: conv.aiPaused ? "paused" : "no_playbook",
        },
        { headers: timingHeader() }
      );
    }

    // ── Phase 3 Branch: AI Closer on Follow-Up DMs ────────────────────────────
    if (isAiFollowUp) {
      if (wsRes.error) {
        await releaseEventLease(admin, webhookEventId);
        return NextResponse.json(
          { error: "Failed to verify workspace AI configuration." },
          { status: 500, headers: timingHeader() }
        );
      }

      const isByoAi = Boolean(wsRes.data?.byo_llm_key_enc);
      const aiQuota = await reserveAiCallQuota(admin, {
        workspaceId: account.workspace_id,
        isByo: isByoAi,
      });
      if (!aiQuota.allowed) {
        await admin.from("audit_logs").insert({
          workspace_id: account.workspace_id,
          action: "ai_closer.quota_exceeded",
          resource_type: "conversation",
          resource_id: conv.id,
          metadata: {
            reason: aiQuota.reason ?? "quota_exceeded",
            used: aiQuota.used,
            limit: aiQuota.limit,
            plan: aiQuota.plan,
          },
        });
        await markProcessed(admin, webhookEventId);
        return NextResponse.json({
          ok: true,
          action: "ai_quota_exceeded",
          reason: aiQuota.reason,
        });
      }

      let discloseAiAssistant = false;
      let knowledgeBaseText = "";
      try {
        const [skillsRes, kbRes] = await Promise.all([
          admin
            .from("ai_skills_config")
            .select("disclose_ai_assistant")
            .eq("workspace_id", account.workspace_id)
            .maybeSingle(),
          admin
            .from("ai_knowledge_sources")
            .select("title, content")
            .eq("workspace_id", account.workspace_id)
            .eq("is_active", true)
            .limit(10),
        ]);
        if (!skillsRes.error && skillsRes.data?.disclose_ai_assistant === true) {
          discloseAiAssistant = true;
        }
        if (!kbRes.error && Array.isArray(kbRes.data)) {
          knowledgeBaseText = kbRes.data
            .filter(
              (s): s is { title: string; content: string } =>
                typeof s.content === "string" && s.content.trim().length > 0
            )
            .map((s) => `[${s.title}]: ${s.content.slice(0, 320)}`)
            .join("\n")
            .slice(0, 1800);
        }
      } catch {
        discloseAiAssistant = false;
        knowledgeBaseText = "";
      }

      // Use the actual event timestamp so delayed/replayed webhooks cannot bypass 24h window.
      const aiResult = await runAiCloser({
        aiCloserGoal: activePlaybook.aiCloserGoal,
        knowledgeBaseText: knowledgeBaseText || undefined,
        approvedLinks: activePlaybook.approvedLinks,
        history: priorTurns.map((m) => ({
          direction: m.direction as "inbound" | "outbound",
          body: m.body,
        })),
        latestInboundText: event.text,
        safetyMode: activePlaybook.safetyMode,
        aiPaused: conv.aiPaused,
        lastInboundAt: eventInboundIso,
        discloseAiAssistant,
        byoProvider: wsRes.data?.byo_llm_provider,
        byoKeyEnc: wsRes.data?.byo_llm_key_enc,
      });

      const spendEntries =
        aiResult.attemptedUsages && aiResult.attemptedUsages.length > 0
          ? aiResult.attemptedUsages
          : aiResult.ok
            ? [{ provider: aiResult.provider, usage: aiResult.usage }]
            : [];
      for (const entry of spendEntries) {
        await recordAiSpend(admin, {
          workspaceId: account.workspace_id,
          provider: entry.provider,
          inputTokens: entry.usage.inputTokens,
          outputTokens: entry.usage.outputTokens,
          isByo: isByoAi,
        });
      }

      if (!aiResult.ok) {
        await admin.from("audit_logs").insert({
          workspace_id: account.workspace_id,
          action: "ai_closer.skipped",
          resource_type: "conversation",
          resource_id: conv.id,
          metadata: { reason: aiResult.reason },
        });
        await markProcessed(admin, webhookEventId);
        return NextResponse.json({ ok: true, action: "ai_skipped" });
      }

      const { guardrail, output } = aiResult;

      // Do not trust AI-extracted lead fields/webhooks if the model attempted an unauthorized URL.
      if (
        guardrail.reason !== "unauthorized_url" &&
        (output.extractedEmail || output.extractedName || output.intent === "hot")
      ) {
        await upsertLeadFromInteraction(admin, {
          workspaceId: account.workspace_id,
          igHandle: conv.participantHandle,
          conversationId: conv.id,
          sourcePostId: conv.sourcePostId,
          fullName: output.extractedName,
          email: output.extractedEmail ?? fallbackEmail,
          intent: output.intent,
        });
      }

      if (guardrail.action === "blocked_window_expired") {
        await insertMessageIdempotent(admin, {
          workspace_id: account.workspace_id,
          conversation_id: conv.id,
          direction: "outbound",
          delivery_state: "blocked",
          body: output.replyText,
          external_message_id: `ai:${event.externalEventId}`,
          is_ai_generated: true,
          error_message: "Meta 24-hour messaging window has expired.",
        });
        await admin.from("audit_logs").insert({
          workspace_id: account.workspace_id,
          action: "ai_closer.window_expired",
          resource_type: "conversation",
          resource_id: conv.id,
        });
        await markProcessed(admin, webhookEventId);
        return NextResponse.json({ ok: true, action: "window_expired" });
      }

      if (guardrail.action === "draft_pending") {
        await insertMessageIdempotent(admin, {
          workspace_id: account.workspace_id,
          conversation_id: conv.id,
          direction: "outbound",
          delivery_state: "draft_pending",
          body: output.replyText,
          external_message_id: `ai:${event.externalEventId}`,
          is_ai_generated: true,
          error_message:
            guardrail.reason === "unauthorized_url"
              ? `Blocked unauthorized URL(s): ${(guardrail.unauthorizedUrls ?? []).join(", ")}`
              : null,
        });
        if (guardrail.reason === "unauthorized_url") {
          await admin.from("audit_logs").insert({
            workspace_id: account.workspace_id,
            action: "ai_closer.unauthorized_url_blocked",
            resource_type: "conversation",
            resource_id: conv.id,
            metadata: {
              provider: aiResult.provider,
              unauthorized_urls: guardrail.unauthorizedUrls ?? [],
            },
          });
        }
        if (guardrail.reason === "model_requested_human") {
          await admin
            .from("conversations")
            .update({ ai_paused: true })
            .eq("id", conv.id)
            .eq("workspace_id", account.workspace_id);
          await admin.from("audit_logs").insert({
            workspace_id: account.workspace_id,
            action: "conversation.ai_paused_by_model",
            resource_type: "conversation",
            resource_id: conv.id,
            metadata: { provider: aiResult.provider },
          });
        }
        await markProcessed(admin, webhookEventId);
        return NextResponse.json({
          ok: true,
          action: "ai_draft_pending",
          reason: guardrail.reason,
        });
      }

      // Guardrail approved auto_send — decrypt BEFORE claiming daily DM slot.
      let accessToken: string;
      try {
        accessToken = decryptSecret(account.access_token_enc, encryptionKey);
      } catch {
        await insertMessageIdempotent(admin, {
          workspace_id: account.workspace_id,
          conversation_id: conv.id,
          direction: "outbound",
          delivery_state: "failed",
          body: output.replyText,
          is_ai_generated: true,
          error_message: "Unable to decrypt Instagram token. Please reconnect account.",
        });
        await admin.from("audit_logs").insert({
          workspace_id: account.workspace_id,
          action: "dm.token_decrypt_failed",
          resource_type: "social_account",
          resource_id: account.id,
        });
        await markProcessed(admin, webhookEventId);
        return NextResponse.json({ ok: true, action: "token_decrypt_failed" });
      }

      const aiCompliance = validateOutboundDmCompliance(output.replyText);
      const safeAiText = aiCompliance.sanitizedText;
      if (!aiCompliance.ok) {
        await markProcessed(admin, webhookEventId);
        return NextResponse.json({ ok: true, action: "ai_empty_reply" });
      }

      const maxHourlyDms = getMaxHourlyDms();
      const maxDailyDms = getMaxDailyDms();

      if (!progress.dm_sent && !progress.daily_slot_claimed) {
        const slot = await claimAccountDmBudget(admin, account.id, {
          maxHourlyDms,
          maxDailyDms,
        });
        if (!slot.claimed) {
          const blockMessage = formatDmBudgetBlockReason(
            slot,
            maxHourlyDms,
            maxDailyDms
          );
          const saveAsDraft =
            slot.reason === "circuit_breaker_open" ||
            slot.reason === "hourly_cap";
          await insertMessageIdempotent(admin, {
            workspace_id: account.workspace_id,
            conversation_id: conv.id,
            direction: "outbound",
            delivery_state: saveAsDraft ? "draft_pending" : "blocked",
            body: safeAiText,
            external_message_id: saveAsDraft ? `ai:${event.externalEventId}` : null,
            error_message: blockMessage,
            is_ai_generated: true,
          });
          await admin.from("audit_logs").insert({
            workspace_id: account.workspace_id,
            action: `dm.blocked_${slot.reason}`,
            resource_type: "social_account",
            resource_id: account.id,
            metadata: {
              hourly_dm_count: slot.hourlyCount,
              daily_dm_count: slot.dailyCount,
              max_hourly_dms: maxHourlyDms,
              max_daily_dms: maxDailyDms,
            },
          });
          await markProcessed(admin, webhookEventId);
          return NextResponse.json({ ok: true, action: `dm_blocked_${slot.reason}` });
        }

        const monthlyDm = await reserveMonthlyQuota(admin, {
          workspaceId: account.workspace_id,
          metric: "dms_sent",
        });
        if (!monthlyDm.allowed) {
          await releaseAccountDmBudget(admin, account.id, {
            hourlyResetAt: slot.hourlyResetAt,
            dailyResetAt: slot.dailyResetAt,
          });
          await insertMessageIdempotent(admin, {
            workspace_id: account.workspace_id,
            conversation_id: conv.id,
            direction: "outbound",
            delivery_state: "draft_pending",
            body: safeAiText,
            external_message_id: `ai:${event.externalEventId}`,
            is_ai_generated: true,
            error_message: `Monthly workspace DM quota reached (${monthlyDm.limit.toLocaleString()}/mo) — upgrade plan or send manually.`,
          });
          await admin.from("audit_logs").insert({
            workspace_id: account.workspace_id,
            action: "dm.quota_exceeded",
            resource_type: "conversation",
            resource_id: conv.id,
            metadata: { used: monthlyDm.used, limit: monthlyDm.limit, plan: monthlyDm.plan },
          });
          await markProcessed(admin, webhookEventId);
          return NextResponse.json({ ok: true, action: "dm_quota_exceeded" });
        }

        progress.daily_slot_claimed = true;
        progress.hourly_reset_at = slot.hourlyResetAt;
        progress.daily_reset_at = slot.dailyResetAt;
        await saveEventProgress(admin, webhookEventId, progress);
      }

      const aiPlaceholderExtId = `ai:${event.externalEventId}`;
      try {
        if (!progress.dm_sent) {
          // Insert queued placeholder BEFORE calling Meta so fast 1s dm_echo webhooks
          // match Check C and never falsely pause AI.
          const placeholderRes = await insertMessageIdempotent(admin, {
            workspace_id: account.workspace_id,
            conversation_id: conv.id,
            direction: "outbound",
            delivery_state: "queued",
            body: safeAiText,
            external_message_id: aiPlaceholderExtId,
            is_ai_generated: true,
          });
          const dmRes = await sendInstagramDirectMessage({
            igAccountId: account.external_account_id,
            recipientId: event.participantId,
            text: safeAiText,
            accessToken,
          });
          progress.dm_sent = true;
          progress.dm_message_id = dmRes.messageId;
          await Promise.allSettled([
            recordMetaUsageTelemetry(admin, {
              accountId: account.id,
              workspaceId: account.workspace_id,
              usage: dmRes.usage,
            }),
            saveEventProgress(admin, webhookEventId, progress),
            placeholderRes.id
              ? admin
                  .from("messages")
                  .update({
                    delivery_state: "sent",
                    external_message_id: dmRes.messageId ?? aiPlaceholderExtId,
                  })
                  .eq("id", placeholderRes.id)
              : admin
                  .from("messages")
                  .update({
                    delivery_state: "sent",
                    external_message_id: dmRes.messageId ?? aiPlaceholderExtId,
                  })
                  .eq("conversation_id", conv.id)
                  .eq("external_message_id", aiPlaceholderExtId),
          ]);
        } else {
          await insertMessageIdempotent(admin, {
            workspace_id: account.workspace_id,
            conversation_id: conv.id,
            direction: "outbound",
            delivery_state: "sent",
            body: safeAiText,
            external_message_id: progress.dm_message_id ?? aiPlaceholderExtId,
            is_ai_generated: true,
          });
        }

        await markProcessed(admin, webhookEventId, progress);
        return NextResponse.json(
          { ok: true, action: "ai_replied" },
          { headers: timingHeader() }
        );
      } catch (err) {
        await handleMetaComplianceError(admin, {
          workspaceId: account.workspace_id,
          accountId: account.id,
          handle: account.handle,
          error: err,
        });
        if (err instanceof MetaApiError && err.isRetryable) {
          await releaseEventLease(admin, webhookEventId);
          return NextResponse.json(
            { error: "Retryable Meta API failure." },
            { status: 500, headers: timingHeader() }
          );
        }
        if (progress.daily_slot_claimed && !progress.dm_sent) {
          await releaseAccountDmBudget(admin, account.id, {
            hourlyResetAt: progress.hourly_reset_at,
            dailyResetAt: progress.daily_reset_at,
          });
        }
        const errMsg =
          err instanceof Error ? err.message.slice(0, 240) : "Permanent Meta API failure";
        await admin
          .from("messages")
          .update({ delivery_state: "failed", error_message: errMsg })
          .eq("conversation_id", conv.id)
          .eq("external_message_id", aiPlaceholderExtId);
        await insertMessageIdempotent(admin, {
          workspace_id: account.workspace_id,
          conversation_id: conv.id,
          direction: "outbound",
          delivery_state: "failed",
          body: safeAiText,
          external_message_id: aiPlaceholderExtId,
          is_ai_generated: true,
          error_message: errMsg,
        });
        await admin.from("audit_logs").insert({
          workspace_id: account.workspace_id,
          action: "dm.send_failed",
          resource_type: "conversation",
          resource_id: conv.id,
          metadata: { error: errMsg },
        });
        await markProcessed(admin, webhookEventId, progress);
        return NextResponse.json({ ok: true, action: "ai_failed_permanent" });
      }
    }

    // ── Phase 2 Branch: Opening Template Reply for Comments / Stories / 1st DM ─
    if (!matched) {
      await markProcessed(admin, webhookEventId);
      return NextResponse.json({ ok: true, action: "no_playbook" });
    }

    const renderHandle = hasRealHandle(event) ? event.participantHandle : undefined;
    const openingSteps = resolveFlowSteps(matched);
    const firstStep = openingSteps[0];
    const openingSpec = buildStepMessageSpec(
      firstStep,
      0,
      matched,
      account.handle,
      renderHandle,
      false
    );
    const openingDm = openingSpec.text;
    const outboundButtons = openingSpec.buttons;
    const safeFallbackText = openingSpec.fallbackText || openingDm;
    const openingChainedAsk =
      event.eventType !== "comment" &&
      firstStep.type === "link_delivery" &&
      openingSteps[1]?.type === "ask_question"
        ? buildStepMessageSpec(openingSteps[1], 1, matched, account.handle, renderHandle, false)
        : null;
    if (!openingDm) {
      await markProcessed(admin, webhookEventId);
      return NextResponse.json({ ok: true, action: "empty_opening_dm" });
    }

    if (matched.safetyMode !== "auto_send") {
      await insertMessageIdempotent(admin, {
        workspace_id: account.workspace_id,
        conversation_id: conv.id,
        direction: "outbound",
        delivery_state: "draft_pending",
        body: openingDm,
        external_message_id: `draft:${event.externalEventId}`,
        is_ai_generated: false,
      });
      await markProcessed(admin, webhookEventId);
      return NextResponse.json({ ok: true, action: "draft_pending" });
    }

    let accessToken: string;
    try {
      accessToken = decryptSecret(account.access_token_enc, encryptionKey);
    } catch {
      await insertMessageIdempotent(admin, {
        workspace_id: account.workspace_id,
        conversation_id: conv.id,
        direction: "outbound",
        delivery_state: "failed",
        body: openingDm,
        error_message: "Unable to decrypt Instagram token. Please reconnect account.",
      });
      await admin.from("audit_logs").insert({
        workspace_id: account.workspace_id,
        action: "dm.token_decrypt_failed",
        resource_type: "social_account",
        resource_id: account.id,
      });
      await markProcessed(admin, webhookEventId);
      return NextResponse.json({ ok: true, action: "token_decrypt_failed" });
    }

    const maxHourlyDms = getMaxHourlyDms();
    const maxDailyDms = getMaxDailyDms();

    if (!progress.dm_sent && !progress.daily_slot_claimed) {
      const slot = await claimAccountDmBudget(admin, account.id, {
        maxHourlyDms,
        maxDailyDms,
      });
      if (!slot.claimed) {
        const blockMessage = formatDmBudgetBlockReason(
          slot,
          maxHourlyDms,
          maxDailyDms
        );
        const saveAsDraft =
          slot.reason === "circuit_breaker_open" || slot.reason === "hourly_cap";
        const draftExtId =
          event.eventType === "comment" && event.commentId
            ? `draft:comment:${event.commentId}`
            : `draft:${event.externalEventId}`;
        await insertMessageIdempotent(admin, {
          workspace_id: account.workspace_id,
          conversation_id: conv.id,
          direction: "outbound",
          delivery_state: saveAsDraft ? "draft_pending" : "blocked",
          body: openingDm,
          external_message_id: saveAsDraft ? draftExtId : null,
          error_message: blockMessage,
        });
        await admin.from("audit_logs").insert({
          workspace_id: account.workspace_id,
          action: `dm.blocked_${slot.reason}`,
          resource_type: "social_account",
          resource_id: account.id,
          metadata: {
            hourly_dm_count: slot.hourlyCount,
            daily_dm_count: slot.dailyCount,
            max_hourly_dms: maxHourlyDms,
            max_daily_dms: maxDailyDms,
          },
        });
        await markProcessed(admin, webhookEventId);
        return NextResponse.json({ ok: true, action: `dm_blocked_${slot.reason}` });
      }

      // Check per-contact 10-min cooldown AFTER budget passes so throttled events don't burn it.
      if (event.eventType === "comment" || event.eventType === "story_reply") {
        const cooldownAllowed = await claimContactPlaybookCooldown(admin, {
          workspaceId: account.workspace_id,
          socialAccountId: account.id,
          participantExternalId: event.participantId,
          scopeKey: `playbook:${matched.id}:${event.mediaId ?? "any"}`,
          cooldownSeconds: CONTACT_PLAYBOOK_COOLDOWN_SECONDS,
        });
        if (!cooldownAllowed) {
          await releaseAccountDmBudget(admin, account.id, {
            hourlyResetAt: slot.hourlyResetAt,
            dailyResetAt: slot.dailyResetAt,
          });
          await admin.from("audit_logs").insert({
            workspace_id: account.workspace_id,
            action: "dm.cooldown_skipped",
            resource_type: "conversation",
            resource_id: conv.id,
            metadata: {
              playbook_id: matched.id,
              media_id: event.mediaId ?? null,
              cooldown_seconds: CONTACT_PLAYBOOK_COOLDOWN_SECONDS,
            },
          });
          await markProcessed(admin, webhookEventId);
          return NextResponse.json({ ok: true, action: "contact_cooldown_skipped" });
        }
      }

      const monthlyDm = await reserveMonthlyQuota(admin, {
        workspaceId: account.workspace_id,
        metric: "dms_sent",
      });
      if (!monthlyDm.allowed) {
        await releaseAccountDmBudget(admin, account.id, {
          hourlyResetAt: slot.hourlyResetAt,
          dailyResetAt: slot.dailyResetAt,
        });
        const draftExtId =
          event.eventType === "comment" && event.commentId
            ? `draft:comment:${event.commentId}`
            : `draft:${event.externalEventId}`;
        await insertMessageIdempotent(admin, {
          workspace_id: account.workspace_id,
          conversation_id: conv.id,
          direction: "outbound",
          delivery_state: "draft_pending",
          body: openingDm,
          external_message_id: draftExtId,
          is_ai_generated: false,
          error_message: `Monthly workspace DM quota reached (${monthlyDm.limit.toLocaleString()}/mo) — upgrade plan or send manually.`,
        });
        await admin.from("audit_logs").insert({
          workspace_id: account.workspace_id,
          action: "dm.quota_exceeded",
          resource_type: "conversation",
          resource_id: conv.id,
          metadata: { used: monthlyDm.used, limit: monthlyDm.limit, plan: monthlyDm.plan },
        });
        await markProcessed(admin, webhookEventId);
        return NextResponse.json({ ok: true, action: "dm_quota_exceeded" });
      }

      progress.daily_slot_claimed = true;
      progress.hourly_reset_at = slot.hourlyResetAt;
      progress.daily_reset_at = slot.dailyResetAt;
      await saveEventProgress(admin, webhookEventId, progress);
    }

    try {
      if (
        event.eventType === "comment" &&
        event.commentId &&
        !progress.public_reply_done &&
        matched.publicReplyTemplates.length > 0
      ) {
        const idx = crypto.randomInt(0, matched.publicReplyTemplates.length);
        const publicReplyText = renderPlaybookTemplate(
          matched.publicReplyTemplates[idx],
          { handle: hasRealHandle(event) ? event.participantHandle : undefined }
        );
        try {
          const replyRes = await replyToInstagramComment({
            commentId: event.commentId,
            message: publicReplyText,
            accessToken,
          });
          await recordMetaUsageTelemetry(admin, {
            accountId: account.id,
            workspaceId: account.workspace_id,
            usage: replyRes.usage,
          });
          progress.public_reply_done = true;
          progress.public_reply_id = replyRes.id;
          await saveEventProgress(admin, webhookEventId, progress);
        } catch (commentErr) {
          if (
            commentErr instanceof MetaApiError &&
            (commentErr.isRetryable ||
              commentErr.classification.tripCircuitBreaker ||
              commentErr.classification.needsReconnect)
          ) {
            throw commentErr;
          }
          await handleMetaComplianceError(admin, {
            workspaceId: account.workspace_id,
            accountId: account.id,
            handle: account.handle,
            error: commentErr,
          });
          progress.public_reply_done = true;
          await saveEventProgress(admin, webhookEventId, progress);
          await admin.from("audit_logs").insert({
            workspace_id: account.workspace_id,
            action: "comment.public_reply_failed",
            resource_type: "conversation",
            resource_id: conv.id,
            metadata: {
              comment_id: event.commentId,
              error:
                commentErr instanceof Error
                  ? commentErr.message.slice(0, 200)
                  : "Unknown error",
            },
          });
        }
      }

      const openingPlaceholderExtId = `sent:${event.externalEventId}`;
      if (!progress.dm_sent) {
        // Insert queued placeholder BEFORE calling Meta so fast 1s dm_echo webhooks
        // match Check C and never falsely pause AI.
        const placeholderRes = await insertMessageIdempotent(admin, {
          workspace_id: account.workspace_id,
          conversation_id: conv.id,
          direction: "outbound",
          delivery_state: "queued",
          body: openingDm,
          external_message_id: openingPlaceholderExtId,
          is_ai_generated: false,
        });

        let dmRes: {
          messageId: string | null;
          usage?: Parameters<typeof recordMetaUsageTelemetry>[1]["usage"];
          mode?: "button_template" | "generic_template" | "plain_text";
          fallbackReason?: string;
        };
        if (event.eventType === "comment" && event.commentId) {
          const preferDirectTemplate = hadOpenDmWindow && outboundButtons.length > 0;
          const sendDeadlineMs = Date.now() + 24_000;
          try {
            dmRes = await sendInstagramInteractiveMessage({
              igAccountId: account.external_account_id,
              recipient: { comment_id: event.commentId },
              text: openingDm,
              buttons: outboundButtons,
              fallbackText: safeFallbackText,
              skipPlainFallback: preferDirectTemplate,
              deadlineMs: sendDeadlineMs,
              accessToken,
            });
          } catch (privateReplyErr) {
            if (privateReplyErr instanceof MetaApiError) {
              if (privateReplyErr.classification.category === "already_replied") {
                if (placeholderRes.id) {
                  await admin
                    .from("messages")
                    .delete()
                    .eq("id", placeholderRes.id)
                    .eq("workspace_id", account.workspace_id)
                    .eq("delivery_state", "queued");
                }
                await releaseAccountDmBudget(admin, account.id, {
                  hourlyResetAt: progress.hourly_reset_at,
                  dailyResetAt: progress.daily_reset_at,
                });
                await markProcessed(admin, webhookEventId, progress);
                return NextResponse.json(
                  { ok: true, action: "already_private_replied" },
                  { headers: timingHeader() }
                );
              }
              if (
                privateReplyErr.classification.tripCircuitBreaker ||
                privateReplyErr.classification.needsReconnect ||
                privateReplyErr.classification.category === "window_closed"
              ) {
                throw privateReplyErr;
              }
            }
            if (
              preferDirectTemplate &&
              privateReplyErr instanceof MetaApiError &&
              !privateReplyErr.isRetryable &&
              privateReplyErr.status === 400
            ) {
              try {
                dmRes = await sendInstagramInteractiveMessage({
                  igAccountId: account.external_account_id,
                  recipient: { id: event.participantId },
                  text: openingDm,
                  buttons: outboundButtons,
                  fallbackText: safeFallbackText,
                  deadlineMs: sendDeadlineMs,
                  accessToken,
                });
              } catch (directErr) {
                if (
                  directErr instanceof MetaApiError &&
                  (directErr.classification.tripCircuitBreaker ||
                    directErr.classification.needsReconnect ||
                    directErr.classification.category === "already_replied")
                ) {
                  throw directErr;
                }
                if (directErr instanceof MetaApiError && !directErr.isRetryable && directErr.status === 400) {
                  dmRes = await sendInstagramInteractiveMessage({
                    igAccountId: account.external_account_id,
                    recipient: { comment_id: event.commentId },
                    text: openingDm,
                    buttons: [],
                    fallbackText: safeFallbackText,
                    deadlineMs: sendDeadlineMs,
                    accessToken,
                  });
                  dmRes.fallbackReason = `${directErr.classification.category}:${directErr.code ?? directErr.status}`;
                } else {
                  throw directErr;
                }
              }
            } else {
              throw privateReplyErr;
            }
          }
        } else {
          dmRes = await sendInstagramInteractiveMessage({
            igAccountId: account.external_account_id,
            recipient: { id: event.participantId },
            text: openingDm,
            buttons: outboundButtons,
            fallbackText: safeFallbackText,
            accessToken,
          });
        }

        if (dmRes.fallbackReason) {
          await admin.from("audit_logs").insert({
            workspace_id: account.workspace_id,
            action: "dm.template_fallback",
            resource_type: "conversation",
            resource_id: conv.id,
            metadata: {
              mode: dmRes.mode ?? "plain_text",
              reason: dmRes.fallbackReason,
            },
          });
        }

        progress.dm_sent = true;
        progress.dm_message_id = dmRes.messageId;
        const [openingProgressSaved] = await Promise.all([
          saveEventProgress(admin, webhookEventId, progress),
          recordMetaUsageTelemetry(admin, {
            accountId: account.id,
            workspaceId: account.workspace_id,
            usage: dmRes.usage,
          }).catch(() => undefined),
          placeholderRes.id
            ? admin
                .from("messages")
                .update({
                  delivery_state: "sent",
                  external_message_id: dmRes.messageId ?? openingPlaceholderExtId,
                  ...(dmRes.mode === "plain_text" ? { body: safeFallbackText } : {}),
                })
                .eq("id", placeholderRes.id)
                .eq("workspace_id", account.workspace_id)
            : admin
                .from("messages")
                .update({
                  delivery_state: "sent",
                  external_message_id: dmRes.messageId ?? openingPlaceholderExtId,
                  ...(dmRes.mode === "plain_text" ? { body: safeFallbackText } : {}),
                })
                .eq("workspace_id", account.workspace_id)
                .eq("conversation_id", conv.id)
                .eq("external_message_id", openingPlaceholderExtId),
        ]);
        if (!openingProgressSaved) {
          // Do not chain a 2nd DM if primary persistence failed.
          await markProcessed(admin, webhookEventId, progress);
          return NextResponse.json(
            { ok: true, action: "replied" },
            { headers: timingHeader() }
          );
        }
      } else {
        await insertMessageIdempotent(admin, {
          workspace_id: account.workspace_id,
          conversation_id: conv.id,
          direction: "outbound",
          delivery_state: "sent",
          body: openingDm,
          external_message_id: progress.dm_message_id ?? openingPlaceholderExtId,
          is_ai_generated: false,
        });
      }

      if (openingChainedAsk && !progress.chain_dm_sent) {
        const chainOutcome = await sendChainedAskQuestion({
          admin,
          account,
          convId: conv.id,
          event,
          webhookEventId,
          progress,
          spec: openingChainedAsk,
          placeholderExtId: `chain:${event.externalEventId}`,
          accessToken,
          maxHourlyDms,
          maxDailyDms,
        });
        if (chainOutcome.retryable) {
          await releaseEventLease(admin, webhookEventId);
          return NextResponse.json(
            { error: "Retryable Meta API failure on follow-up question." },
            { status: 500, headers: timingHeader() }
          );
        }
      }

      await markProcessed(admin, webhookEventId, progress);
      return NextResponse.json(
        { ok: true, action: "replied" },
        { headers: timingHeader() }
      );
    } catch (err) {
      await handleMetaComplianceError(admin, {
        workspaceId: account.workspace_id,
        accountId: account.id,
        handle: account.handle,
        error: err,
      });
      if (err instanceof MetaApiError && err.isRetryable) {
        await releaseEventLease(admin, webhookEventId);
        return NextResponse.json(
          { error: "Retryable Meta API failure." },
          { status: 500, headers: timingHeader() }
        );
      }
      if (progress.daily_slot_claimed && !progress.dm_sent) {
        await releaseAccountDmBudget(admin, account.id, {
          hourlyResetAt: progress.hourly_reset_at,
          dailyResetAt: progress.daily_reset_at,
        });
      }

      const errMsg =
        err instanceof Error ? err.message.slice(0, 240) : "Permanent Meta API failure";
      await admin
        .from("messages")
        .update({ delivery_state: "failed", error_message: errMsg })
        .eq("workspace_id", account.workspace_id)
        .eq("conversation_id", conv.id)
        .eq("external_message_id", `sent:${event.externalEventId}`);
      await insertMessageIdempotent(admin, {
        workspace_id: account.workspace_id,
        conversation_id: conv.id,
        direction: "outbound",
        delivery_state: "failed",
        body: openingDm,
        external_message_id: `sent:${event.externalEventId}`,
        error_message: errMsg,
      });
      await admin.from("audit_logs").insert({
        workspace_id: account.workspace_id,
        action: "dm.send_failed",
        resource_type: "conversation",
        resource_id: conv.id,
        metadata: { error: errMsg },
      });
      await markProcessed(admin, webhookEventId, progress);
      return NextResponse.json({ ok: true, action: "failed_permanent" });
    }
  } catch {
    await releaseEventLease(admin, webhookEventId);
    return NextResponse.json(
      { error: "Worker processing error; retrying." },
      { status: 500 }
    );
  }
}
