import crypto from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import {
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
import { runAiCloser } from "@/lib/ai-closer";
import {
  recordAiSpend,
  reserveAiCallQuota,
  reserveMonthlyQuota,
} from "@/lib/usage-quotas";
import { upsertLeadFromInteraction } from "@/lib/leads";
import {
  MetaApiError,
  replyToInstagramComment,
  sendInstagramDirectMessage,
  sendInstagramPrivateReply,
} from "@/lib/meta";

const MAX_WORKER_BYTES = 1_048_576;

interface WorkerBody {
  webhookEventId?: string;
  event?: NormalizedMetaEvent;
}

interface WebhookProgressPayload {
  daily_slot_claimed?: boolean;
  hourly_reset_at?: string | null;
  daily_reset_at?: string | null;
  public_reply_done?: boolean;
  public_reply_id?: string | null;
  dm_sent?: boolean;
  dm_message_id?: string | null;
  [key: string]: unknown;
}

interface FullPlaybookRow extends MatchablePlaybook {
  aiCloserGoal: string;
  approvedLinks: ApprovedLink[];
  followGateEnabled?: boolean;
  followGateMessage?: string | null;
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

function hasRealHandle(event: NormalizedMetaEvent): boolean {
  const h = event.participantHandle.trim();
  return Boolean(h && h !== event.participantId);
}

function normalizeEventInboundIso(timestamp: number): string {
  if (!Number.isFinite(timestamp) || timestamp <= 0) {
    return new Date().toISOString();
  }
  // Meta sends `entry.time` in seconds (~1e9) and `messaging[].timestamp` in ms (~1e12).
  const ms = timestamp < 10_000_000_000 ? timestamp * 1000 : timestamp;
  return new Date(ms).toISOString();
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
  await admin.from("webhook_events").update(update).eq("id", webhookEventId);
}

async function saveEventProgress(
  admin: ReturnType<typeof createSupabaseAdminClient>,
  webhookEventId: string | undefined,
  payload: WebhookProgressPayload
) {
  if (!webhookEventId) return;
  const { error } = await admin
    .from("webhook_events")
    .update({ payload })
    .eq("id", webhookEventId);
  if (error) {
    console.error("[process-event] failed to persist progress:", error.message);
  }
}

async function insertMessageIdempotent(
  admin: ReturnType<typeof createSupabaseAdminClient>,
  row: {
    workspace_id: string;
    conversation_id: string;
    direction: "inbound" | "outbound";
    delivery_state: "received" | "draft_pending" | "queued" | "sent" | "failed" | "blocked";
    body: string;
    external_message_id?: string | null;
    is_ai_generated?: boolean;
    is_echo?: boolean;
    error_message?: string | null;
  }
) {
  const res = await admin.from("messages").insert({
    workspace_id: row.workspace_id,
    conversation_id: row.conversation_id,
    direction: row.direction,
    delivery_state: row.delivery_state,
    body: row.body,
    external_message_id: row.external_message_id ?? null,
    is_ai_generated: row.is_ai_generated ?? false,
    is_echo: row.is_echo ?? false,
    error_message: row.error_message ?? null,
  });
  if (res.error && res.error.code !== "23505") {
    throw new Error(`Message insert failed: ${res.error.message}`);
  }
}

async function upsertConversationSafe(
  admin: ReturnType<typeof createSupabaseAdminClient>,
  params: {
    workspaceId: string;
    socialAccountId: string;
    event: NormalizedMetaEvent;
    eventInboundIso: string;
    preview: string;
    playbookId?: string | null;
    sourcePostId?: string | null;
    forceAiPaused?: boolean;
    incrementUnread?: boolean;
  }
): Promise<{
  id: string;
  aiPaused: boolean;
  existingPlaybookId: string | null;
  sourcePostId: string | null;
  participantHandle: string;
  lastInboundAt: string;
}> {
  const existing = await admin
    .from("conversations")
    .select(
      "id, ai_paused, playbook_id, source_post_id, participant_handle, unread_count, last_inbound_at"
    )
    .eq("workspace_id", params.workspaceId)
    .eq("social_account_id", params.socialAccountId)
    .eq("participant_external_id", params.event.participantId)
    .maybeSingle();

  if (existing.error) {
    throw new Error(`Conversation lookup failed: ${existing.error.message}`);
  }

  const updateHandle = hasRealHandle(params.event)
    ? params.event.participantHandle.trim()
    : undefined;

  if (existing.data) {
    const storedMs = new Date(existing.data.last_inbound_at).getTime();
    const eventMs = new Date(params.eventInboundIso).getTime();
    const nextInboundIso =
      Number.isFinite(eventMs) && (!Number.isFinite(storedMs) || eventMs > storedMs)
        ? params.eventInboundIso
        : existing.data.last_inbound_at;

    const updPayload: Record<string, unknown> = {
      last_message_preview: params.preview,
      ...(params.forceAiPaused ? { ai_paused: true } : {}),
      ...(params.forceAiPaused ? {} : { last_inbound_at: nextInboundIso }),
      ...(updateHandle ? { participant_handle: updateHandle } : {}),
      ...(params.playbookId ? { playbook_id: params.playbookId } : {}),
      ...(params.sourcePostId ? { source_post_id: params.sourcePostId } : {}),
      ...(params.incrementUnread
        ? { unread_count: (existing.data.unread_count ?? 0) + 1 }
        : {}),
    };

    const upd = await admin
      .from("conversations")
      .update(updPayload)
      .eq("id", existing.data.id)
      .eq("workspace_id", params.workspaceId);

    if (upd.error) {
      throw new Error(`Conversation update failed: ${upd.error.message}`);
    }

    return {
      id: existing.data.id,
      aiPaused: params.forceAiPaused ? true : existing.data.ai_paused,
      existingPlaybookId: existing.data.playbook_id ?? null,
      sourcePostId: params.sourcePostId ?? existing.data.source_post_id ?? null,
      participantHandle: updateHandle ?? existing.data.participant_handle,
      lastInboundAt: params.forceAiPaused
        ? existing.data.last_inbound_at
        : nextInboundIso,
    };
  }

  const inserted = await admin
    .from("conversations")
    .insert({
      workspace_id: params.workspaceId,
      social_account_id: params.socialAccountId,
      playbook_id: params.playbookId ?? null,
      source_post_id: params.sourcePostId ?? null,
      participant_external_id: params.event.participantId,
      participant_handle: updateHandle ?? params.event.participantId,
      ai_paused: Boolean(params.forceAiPaused),
      last_inbound_at: params.eventInboundIso,
      last_message_preview: params.preview,
      unread_count: params.incrementUnread ? 1 : 0,
    })
    .select("id, ai_paused, playbook_id, source_post_id, participant_handle, last_inbound_at")
    .single();

  if (inserted.error) {
    if (inserted.error.code === "23505") {
      return upsertConversationSafe(admin, params);
    }
    throw new Error(`Conversation insert failed: ${inserted.error.message}`);
  }

  return {
    id: inserted.data.id,
    aiPaused: inserted.data.ai_paused,
    existingPlaybookId: inserted.data.playbook_id ?? null,
    sourcePostId: inserted.data.source_post_id ?? null,
    participantHandle: inserted.data.participant_handle,
    lastInboundAt: inserted.data.last_inbound_at,
  };
}

export async function POST(request: NextRequest) {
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
  const eventInboundIso = normalizeEventInboundIso(event.timestamp);
  const admin = createSupabaseAdminClient();

  let progress: WebhookProgressPayload = { ...event };
  if (webhookEventId) {
    const evRow = await admin
      .from("webhook_events")
      .select("payload, processed_at")
      .eq("id", webhookEventId)
      .maybeSingle();

    if (evRow.error) {
      return NextResponse.json({ error: "Database error." }, { status: 500 });
    }
    if (evRow.data?.processed_at) {
      return NextResponse.json({ ok: true, action: "already_processed" });
    }
    if (evRow.data?.payload && typeof evRow.data.payload === "object") {
      progress = { ...(evRow.data.payload as WebhookProgressPayload) };
    }
  }

  const acctRes = await admin
    .from("social_accounts")
    .select(
      "id, workspace_id, external_account_id, handle, access_token_enc, is_active"
    )
    .eq("channel", "instagram")
    .eq("external_account_id", event.igAccountId)
    .eq("is_active", true)
    .maybeSingle();

  if (acctRes.error) {
    return NextResponse.json({ error: "Database error." }, { status: 500 });
  }
  const account = acctRes.data;
  if (!account) {
    await markProcessed(admin, webhookEventId);
    return NextResponse.json({ ignored: "account_not_found" });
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
          if (
            ageMs <= 30_000 &&
            echoBody.length > 0 &&
            (row.body ?? "").trim() === echoBody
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
        event.participantHandle.trim().toLowerCase() ===
          account.handle.trim().toLowerCase())
    ) {
      await markProcessed(admin, webhookEventId);
      return NextResponse.json({ ignored: "self_comment" });
    }

    // ── Branch 2: Inbound comment / story reply / DM ──────────────────────────
    let sourcePostId: string | null = null;
    let boundPlaybookId: string | null = null;

    if (event.mediaId) {
      const postRes = await admin
        .from("scheduled_posts")
        .select("id, playbook_id")
        .eq("workspace_id", account.workspace_id)
        .eq("social_account_id", account.id)
        .eq("external_media_id", event.mediaId)
        .limit(1)
        .maybeSingle();

      if (postRes.data) {
        sourcePostId = postRes.data.id;
        boundPlaybookId = postRes.data.playbook_id;
      }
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
    }> = [];

    const pbFullRes = await admin
      .from("playbooks")
      .select(
        "id, trigger_type, trigger_keywords, public_reply_templates, opening_dm_template, ai_closer_goal, approved_links, safety_mode, is_active, target_scope, target_media_id, follow_gate_enabled, follow_gate_message"
      )
      .eq("workspace_id", account.workspace_id)
      .eq("social_account_id", account.id)
      .eq("is_active", true)
      .order("created_at", { ascending: true });

    if (pbFullRes.error && isMissingColumnError(pbFullRes.error)) {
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
    } else if (pbFullRes.error) {
      return NextResponse.json(
        { error: "Failed to load playbooks." },
        { status: 500 }
      );
    } else {
      rawPlaybooks = pbFullRes.data ?? [];
    }

    const playbooks: FullPlaybookRow[] = rawPlaybooks.map((p) => ({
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
    }));

    const matched = matchPlaybook(
      event,
      playbooks,
      boundPlaybookId
    ) as FullPlaybookRow | null;

    const conv = await upsertConversationSafe(admin, {
      workspaceId: account.workspace_id,
      socialAccountId: account.id,
      event,
      eventInboundIso,
      preview,
      playbookId: matched?.id ?? null,
      sourcePostId,
      incrementUnread: true,
    });

    const currentExtId = event.externalMessageId || event.commentId;
    await insertMessageIdempotent(admin, {
      workspace_id: account.workspace_id,
      conversation_id: conv.id,
      direction: "inbound",
      delivery_state: "received",
      body: event.text,
      external_message_id: currentExtId,
      is_ai_generated: false,
      is_echo: false,
    });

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

    {
      const leadRes = await admin
        .from("leads")
        .select("id, status, automations_paused")
        .eq("workspace_id", account.workspace_id)
        .eq("conversation_id", conv.id)
        .limit(1)
        .maybeSingle();

      if (leadRes.error && !isMissingColumnError(leadRes.error)) {
        return NextResponse.json(
          { error: "Failed to verify contact automation status." },
          { status: 500 }
        );
      }

      if (!leadRes.error && leadRes.data) {
        existingLeadRow = leadRes.data;
      } else if (normalizedContactHandle) {
        const byHandleRes = await admin
          .from("leads")
          .select("id, status, automations_paused")
          .eq("workspace_id", account.workspace_id)
          .eq("ig_handle", normalizedContactHandle)
          .maybeSingle();
        if (byHandleRes.error && !isMissingColumnError(byHandleRes.error)) {
          return NextResponse.json(
            { error: "Failed to verify contact automation status." },
            { status: 500 }
          );
        }
        if (!byHandleRes.error && byHandleRes.data) {
          existingLeadRow = byHandleRes.data;
        }
      }
    }

    if (event.eventType === "dm_inbound" || event.eventType === "story_reply") {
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

    const historyRes =
      event.eventType === "dm_inbound" && activePlaybook
        ? await admin
            .from("messages")
            .select("direction, body, external_message_id")
            .eq("workspace_id", account.workspace_id)
            .eq("conversation_id", conv.id)
            .in("delivery_state", ["received", "sent"])
            .order("created_at", { ascending: false })
            .order("id", { ascending: false })
            .limit(12)
        : { data: null, error: null };

    if (historyRes.error) {
      return NextResponse.json(
        { error: "Failed to load conversation history." },
        { status: 500 }
      );
    }

    const priorTurns = (historyRes.data ?? [])
      .filter((m) => !currentExtId || m.external_message_id !== currentExtId)
      .slice(0, 10)
      .reverse();

    const isAiFollowUp =
      event.eventType === "dm_inbound" &&
      Boolean(activePlaybook?.aiCloserGoal) &&
      priorTurns.length > 0;

    if (!activePlaybook || conv.aiPaused) {
      await markProcessed(admin, webhookEventId);
      return NextResponse.json({
        ok: true,
        action: conv.aiPaused ? "paused" : "no_playbook",
      });
    }

    // ── Phase 3 Branch: AI Closer on Follow-Up DMs ────────────────────────────
    if (isAiFollowUp) {
      const wsRes = await admin
        .from("workspaces")
        .select("byo_llm_provider, byo_llm_key_enc")
        .eq("id", account.workspace_id)
        .maybeSingle();

      if (wsRes.error) {
        return NextResponse.json(
          { error: "Failed to verify workspace AI configuration." },
          { status: 500 }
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

      // Use the actual event timestamp so delayed/replayed webhooks cannot bypass 24h window.
      const aiResult = await runAiCloser({
        aiCloserGoal: activePlaybook.aiCloserGoal,
        approvedLinks: activePlaybook.approvedLinks,
        history: priorTurns.map((m) => ({
          direction: m.direction as "inbound" | "outbound",
          body: m.body,
        })),
        latestInboundText: event.text,
        safetyMode: activePlaybook.safetyMode,
        aiPaused: conv.aiPaused,
        lastInboundAt: eventInboundIso,
        byoProvider: wsRes.data?.byo_llm_provider,
        byoKeyEnc: wsRes.data?.byo_llm_key_enc,
      });

      if (aiResult.ok) {
        await recordAiSpend(admin, {
          workspaceId: account.workspace_id,
          provider: aiResult.provider,
          inputTokens: aiResult.usage.inputTokens,
          outputTokens: aiResult.usage.outputTokens,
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

      try {
        if (!progress.dm_sent) {
          const dmRes = await sendInstagramDirectMessage({
            igAccountId: account.external_account_id,
            recipientId: event.participantId,
            text: safeAiText,
            accessToken,
          });
          await recordMetaUsageTelemetry(admin, {
            accountId: account.id,
            workspaceId: account.workspace_id,
            usage: dmRes.usage,
          });
          progress.dm_sent = true;
          progress.dm_message_id = dmRes.messageId;
          await saveEventProgress(admin, webhookEventId, progress);
        }

        await insertMessageIdempotent(admin, {
          workspace_id: account.workspace_id,
          conversation_id: conv.id,
          direction: "outbound",
          delivery_state: "sent",
          body: safeAiText,
          external_message_id: progress.dm_message_id ?? `ai:${event.externalEventId}`,
          is_ai_generated: true,
        });

        await markProcessed(admin, webhookEventId, progress);
        return NextResponse.json({ ok: true, action: "ai_replied" });
      } catch (err) {
        await handleMetaComplianceError(admin, {
          workspaceId: account.workspace_id,
          accountId: account.id,
          handle: account.handle,
          error: err,
        });
        if (err instanceof MetaApiError && err.isRetryable) {
          return NextResponse.json(
            { error: "Retryable Meta API failure." },
            { status: 500 }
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
        await insertMessageIdempotent(admin, {
          workspace_id: account.workspace_id,
          conversation_id: conv.id,
          direction: "outbound",
          delivery_state: "failed",
          body: safeAiText,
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

    const openingCompliance = validateOutboundDmCompliance(
      renderPlaybookTemplate(matched.openingDmTemplate, {
        handle: hasRealHandle(event) ? event.participantHandle : undefined,
      })
    );
    const openingDm = openingCompliance.sanitizedText;
    if (!openingCompliance.ok) {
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

      if (!progress.dm_sent) {
        let dmRes: { messageId: string | null; usage?: Parameters<typeof recordMetaUsageTelemetry>[1]["usage"] };
        if (event.eventType === "comment" && event.commentId) {
          try {
            dmRes = await sendInstagramPrivateReply({
              igAccountId: account.external_account_id,
              commentId: event.commentId,
              text: openingDm,
              accessToken,
            });
          } catch (privateReplyErr) {
            if (privateReplyErr instanceof MetaApiError) {
              if (privateReplyErr.classification.category === "already_replied") {
                await releaseAccountDmBudget(admin, account.id, {
                  hourlyResetAt: progress.hourly_reset_at,
                  dailyResetAt: progress.daily_reset_at,
                });
                await markProcessed(admin, webhookEventId, progress);
                return NextResponse.json({ ok: true, action: "already_private_replied" });
              }
              if (
                privateReplyErr.classification.tripCircuitBreaker ||
                privateReplyErr.classification.needsReconnect ||
                privateReplyErr.classification.category === "window_closed"
              ) {
                throw privateReplyErr;
              }
            }
            const priorDmWindowOpen =
              event.eventType !== "comment" &&
              Number.isFinite(new Date(conv.lastInboundAt).getTime()) &&
              Date.now() - new Date(conv.lastInboundAt).getTime() < META_REPLY_WINDOW_MS;
            if (
              priorDmWindowOpen &&
              privateReplyErr instanceof MetaApiError &&
              !privateReplyErr.isRetryable &&
              privateReplyErr.status >= 400 &&
              privateReplyErr.status < 500
            ) {
              console.error(
                "[process-event] private reply failed, falling back to direct DM:",
                privateReplyErr.message
              );
              dmRes = await sendInstagramDirectMessage({
                igAccountId: account.external_account_id,
                recipientId: event.participantId,
                text: openingDm,
                accessToken,
              });
            } else {
              throw privateReplyErr;
            }
          }
        } else {
          dmRes = await sendInstagramDirectMessage({
            igAccountId: account.external_account_id,
            recipientId: event.participantId,
            text: openingDm,
            accessToken,
          });
        }

        await recordMetaUsageTelemetry(admin, {
          accountId: account.id,
          workspaceId: account.workspace_id,
          usage: dmRes.usage,
        });
        progress.dm_sent = true;
        progress.dm_message_id = dmRes.messageId;
        await saveEventProgress(admin, webhookEventId, progress);
      }

      await insertMessageIdempotent(admin, {
        workspace_id: account.workspace_id,
        conversation_id: conv.id,
        direction: "outbound",
        delivery_state: "sent",
        body: openingDm,
        external_message_id: progress.dm_message_id ?? `sent:${event.externalEventId}`,
        is_ai_generated: false,
      });

      await markProcessed(admin, webhookEventId, progress);
      return NextResponse.json({ ok: true, action: "replied" });
    } catch (err) {
      await handleMetaComplianceError(admin, {
        workspaceId: account.workspace_id,
        accountId: account.id,
        handle: account.handle,
        error: err,
      });
      if (err instanceof MetaApiError && err.isRetryable) {
        return NextResponse.json(
          { error: "Retryable Meta API failure." },
          { status: 500 }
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
      await insertMessageIdempotent(admin, {
        workspace_id: account.workspace_id,
        conversation_id: conv.id,
        direction: "outbound",
        delivery_state: "failed",
        body: openingDm,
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
    return NextResponse.json(
      { error: "Worker processing error; retrying." },
      { status: 500 }
    );
  }
}
