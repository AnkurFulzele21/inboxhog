import crypto from "node:crypto";
import {
  decryptSecret,
  isWorkspaceMediaKey,
  META_PRIVATE_REPLY_WINDOW_MS,
  META_REPLY_WINDOW_MS,
  PlaybookInputSchema,
  renderPlaybookTemplate,
  validateOutboundDmCompliance,
  type LeadIntent,
} from "@inboxhog/shared";
import type { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { publishQstashJob } from "@/lib/qstash";
import {
  claimAccountDmBudget,
  formatDmBudgetBlockReason,
  getMaxDailyDms,
  getMaxHourlyDms,
  releaseAccountDmBudget,
} from "@/lib/dm-rate-limit";
import {
  handleMetaComplianceError,
  recordMetaUsageTelemetry,
} from "@/lib/meta-compliance-runtime";
import { reserveMonthlyQuota } from "@/lib/usage-quotas";
import {
  MetaApiError,
  replyToInstagramComment,
  sendInstagramDirectMessage,
  sendInstagramPrivateReply,
} from "@/lib/meta";

type AdminClient = ReturnType<typeof createSupabaseAdminClient>;

export async function getDailyStatsForWorkspace(
  admin: AdminClient,
  workspaceId: string
) {
  const sinceIso = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();

  const [
    inboundRes,
    outboundRes,
    pendingDraftsRes,
    hotLeadsRes,
    emailsRes,
    failedPostsRes,
    accountsRes,
  ] = await Promise.all([
    admin
      .from("messages")
      .select("id", { count: "exact", head: true })
      .eq("workspace_id", workspaceId)
      .eq("direction", "inbound")
      .gte("created_at", sinceIso),
    admin
      .from("messages")
      .select("id", { count: "exact", head: true })
      .eq("workspace_id", workspaceId)
      .eq("direction", "outbound")
      .eq("delivery_state", "sent")
      .gte("created_at", sinceIso),
    admin
      .from("messages")
      .select("id", { count: "exact", head: true })
      .eq("workspace_id", workspaceId)
      .eq("delivery_state", "draft_pending"),
    admin
      .from("leads")
      .select("id", { count: "exact", head: true })
      .eq("workspace_id", workspaceId)
      .eq("intent", "hot"),
    admin
      .from("leads")
      .select("id", { count: "exact", head: true })
      .eq("workspace_id", workspaceId)
      .not("email", "is", null),
    admin
      .from("scheduled_posts")
      .select("id", { count: "exact", head: true })
      .eq("workspace_id", workspaceId)
      .eq("status", "failed"),
    admin
      .from("social_accounts")
      .select("id, handle, is_active, daily_dm_count, token_expires_at")
      .eq("workspace_id", workspaceId)
      .eq("is_active", true),
  ]);

  if (
    inboundRes.error ||
    outboundRes.error ||
    pendingDraftsRes.error ||
    hotLeadsRes.error ||
    emailsRes.error ||
    failedPostsRes.error ||
    accountsRes.error
  ) {
    throw new Error("Failed to compute daily workspace metrics.");
  }

  return {
    windowHours: 24,
    inboundCaught: inboundRes.count ?? 0,
    dmsSent: outboundRes.count ?? 0,
    pendingDrafts: pendingDraftsRes.count ?? 0,
    hotLeadsTotal: hotLeadsRes.count ?? 0,
    emailsCapturedTotal: emailsRes.count ?? 0,
    failedPublishes: failedPostsRes.count ?? 0,
    activeAccounts: (accountsRes.data ?? []).map((a) => ({
      id: a.id,
      handle: a.handle,
      dailyDmCount: a.daily_dm_count,
      tokenExpiresAt: a.token_expires_at,
    })),
  };
}

export async function listPlaybooksForWorkspace(
  admin: AdminClient,
  workspaceId: string
) {
  const { data, error } = await admin
    .from("playbooks")
    .select(
      "id, social_account_id, name, trigger_type, trigger_keywords, public_reply_templates, opening_dm_template, ai_closer_goal, approved_links, safety_mode, is_active, flow_config, created_at"
    )
    .eq("workspace_id", workspaceId)
    .order("created_at", { ascending: false })
    .limit(50);

  if (error) {
    const fallback = await admin
      .from("playbooks")
      .select(
        "id, social_account_id, name, trigger_type, trigger_keywords, public_reply_templates, opening_dm_template, ai_closer_goal, approved_links, safety_mode, is_active, created_at"
      )
      .eq("workspace_id", workspaceId)
      .order("created_at", { ascending: false })
      .limit(50);
    if (fallback.error) {
      throw new Error("Failed to load playbooks.");
    }
    return fallback.data ?? [];
  }
  return data ?? [];
}

export async function createOrUpdatePlaybookForWorkspace(
  admin: AdminClient,
  workspaceId: string,
  input: {
    id?: string;
    socialAccountId?: string;
    name?: string;
    triggerType?: "keyword" | "any_comment" | "story_reply" | "dm_inbound";
    triggerKeywords?: string[];
    publicReplyTemplates?: string[];
    openingDmTemplate?: string;
    aiCloserGoal?: string;
    approvedLinks?: Array<{ label: string; url: string }>;
    safetyMode?: "draft_approve" | "auto_send";
  }
): Promise<
  | { ok: true; playbook: Record<string, unknown>; created: boolean }
  | { ok: false; status: 400 | 404 | 500; error: string }
> {
  let socialAccountId = input.socialAccountId?.trim() ?? "";
  if (!socialAccountId) {
    const acct = await admin
      .from("social_accounts")
      .select("id")
      .eq("workspace_id", workspaceId)
      .eq("is_active", true)
      .order("created_at", { ascending: true })
      .limit(1)
      .maybeSingle();

    if (acct.error || !acct.data) {
      return {
        ok: false,
        status: 400,
        error: "No active Instagram account connected in this workspace.",
      };
    }
    socialAccountId = acct.data.id;
  } else {
    const acct = await admin
      .from("social_accounts")
      .select("id")
      .eq("id", socialAccountId)
      .eq("workspace_id", workspaceId)
      .maybeSingle();

    if (acct.error || !acct.data) {
      return {
        ok: false,
        status: 404,
        error: "Instagram account not found in this workspace.",
      };
    }
  }

  const parsed = PlaybookInputSchema.safeParse({
    name: input.name?.trim() || `${input.triggerKeywords?.[0] ?? "Reel"} Playbook`,
    socialAccountId,
    triggerType: input.triggerType ?? "keyword",
    triggerKeywords: input.triggerKeywords ?? [],
    publicReplyTemplates:
      input.publicReplyTemplates && input.publicReplyTemplates.length > 0
        ? input.publicReplyTemplates
        : ["Sent it to your DMs!", "Check your inbox — just dropped it!"],
    openingDmTemplate:
      input.openingDmTemplate?.trim() ||
      `Hey {{handle}}! Here is what you asked for${
        input.approvedLinks?.[0]?.url ? `: ${input.approvedLinks[0].url}` : "."
      } What are you building right now?`,
    aiCloserGoal:
      input.aiCloserGoal?.trim() ||
      "Qualify what the user is building, share approved links only, and ask for their email if interested.",
    approvedLinks: input.approvedLinks ?? [],
    safetyMode: input.safetyMode ?? "draft_approve",
  });

  if (!parsed.success) {
    return {
      ok: false,
      status: 400,
      error: parsed.error.issues[0]?.message || "Invalid playbook payload.",
    };
  }

  const rowPayload = {
    workspace_id: workspaceId,
    social_account_id: parsed.data.socialAccountId,
    name: parsed.data.name,
    trigger_type: parsed.data.triggerType,
    trigger_keywords: parsed.data.triggerKeywords,
    public_reply_templates: parsed.data.publicReplyTemplates,
    opening_dm_template: parsed.data.openingDmTemplate,
    ai_closer_goal: parsed.data.aiCloserGoal,
    approved_links: parsed.data.approvedLinks,
    safety_mode: parsed.data.safetyMode,
    is_active: true,
  };

  if (input.id) {
    const upd = await admin
      .from("playbooks")
      .update(rowPayload)
      .eq("id", input.id)
      .eq("workspace_id", workspaceId)
      .select(
        "id, social_account_id, name, trigger_type, trigger_keywords, public_reply_templates, opening_dm_template, ai_closer_goal, approved_links, safety_mode, is_active, created_at"
      )
      .maybeSingle();

    if (upd.error) {
      return { ok: false, status: 500, error: "Failed to update playbook." };
    }
    if (!upd.data) {
      return { ok: false, status: 404, error: "Playbook not found." };
    }
    return { ok: true, playbook: upd.data, created: false };
  }

  const ins = await admin
    .from("playbooks")
    .insert(rowPayload)
    .select(
      "id, social_account_id, name, trigger_type, trigger_keywords, public_reply_templates, opening_dm_template, ai_closer_goal, approved_links, safety_mode, is_active, created_at"
    )
    .single();

  if (ins.error || !ins.data) {
    return { ok: false, status: 500, error: "Failed to create playbook." };
  }
  return { ok: true, playbook: ins.data, created: true };
}

export async function scheduleReelForWorkspace(
  admin: AdminClient,
  workspaceId: string,
  input: {
    socialAccountId?: string;
    playbookId?: string | null;
    mediaObjectKey: string;
    caption?: string;
    scheduledFor: string;
  },
  canonicalOrigin: string
): Promise<
  | { ok: true; post: Record<string, unknown> }
  | { ok: false; status: 400 | 404 | 429 | 500 | 503; error: string }
> {
  if (
    !isWorkspaceMediaKey(input.mediaObjectKey, workspaceId) ||
    !input.mediaObjectKey.toLowerCase().endsWith(".mp4")
  ) {
    return {
      ok: false,
      status: 400,
      error: "Scheduled Reels require a valid workspace MP4 mediaObjectKey.",
    };
  }

  const scheduledMs = new Date(input.scheduledFor).getTime();
  const minAllowedMs = Date.now() - 5 * 60 * 1000;
  const maxFutureMs = Date.now() + 365 * 24 * 60 * 60 * 1000;
  if (
    !Number.isFinite(scheduledMs) ||
    scheduledMs < minAllowedMs ||
    scheduledMs > maxFutureMs
  ) {
    return {
      ok: false,
      status: 400,
      error: "scheduledFor must be a valid ISO timestamp between now and 365 days ahead.",
    };
  }

  let socialAccountId = input.socialAccountId?.trim() ?? "";
  if (!socialAccountId) {
    const acct = await admin
      .from("social_accounts")
      .select("id")
      .eq("workspace_id", workspaceId)
      .eq("is_active", true)
      .order("created_at", { ascending: true })
      .limit(1)
      .maybeSingle();
    if (acct.error || !acct.data) {
      return {
        ok: false,
        status: 400,
        error: "No active Instagram account connected.",
      };
    }
    socialAccountId = acct.data.id;
  } else {
    const acct = await admin
      .from("social_accounts")
      .select("id")
      .eq("id", socialAccountId)
      .eq("workspace_id", workspaceId)
      .eq("is_active", true)
      .maybeSingle();
    if (acct.error || !acct.data) {
      return {
        ok: false,
        status: 404,
        error: "Active Instagram account not found in this workspace.",
      };
    }
  }

  if (input.playbookId) {
    const pb = await admin
      .from("playbooks")
      .select("id")
      .eq("id", input.playbookId)
      .eq("workspace_id", workspaceId)
      .eq("social_account_id", socialAccountId)
      .maybeSingle();
    if (pb.error || !pb.data) {
      return {
        ok: false,
        status: 404,
        error: "Playbook not found for this Instagram account.",
      };
    }
  }

  const reelQuota = await reserveMonthlyQuota(admin, {
    workspaceId,
    metric: "reels_scheduled",
  });
  if (!reelQuota.allowed) {
    return {
      ok: false,
      status: 429,
      error: `Monthly scheduled Reel limit reached (${reelQuota.limit}/mo on ${reelQuota.plan}).`,
    };
  }

  const ins = await admin
    .from("scheduled_posts")
    .insert({
      workspace_id: workspaceId,
      social_account_id: socialAccountId,
      playbook_id: input.playbookId ?? null,
      media_object_key: input.mediaObjectKey,
      caption: (input.caption ?? "").slice(0, 2200),
      status: "scheduled",
      scheduled_for: new Date(scheduledMs).toISOString(),
    })
    .select(
      "id, social_account_id, playbook_id, media_object_key, caption, status, scheduled_for, created_at"
    )
    .single();

  if (ins.error || !ins.data) {
    return { ok: false, status: 500, error: "Failed to create scheduled post." };
  }

  const delaySeconds = Math.max(0, Math.floor((scheduledMs - Date.now()) / 1000));
  try {
    const qstashRes = await publishQstashJob({
      path: "/api/workers/publish-reel",
      body: {
        postId: ins.data.id,
        stage: "create",
        attempt: 0,
      },
      delaySeconds,
      deduplicationId: `reel-${ins.data.id}-create`,
      retries: 3,
      fallbackOrigin: canonicalOrigin,
    });

    const qstashUpd = await admin
      .from("scheduled_posts")
      .update({ qstash_message_id: qstashRes.messageId })
      .eq("id", ins.data.id)
      .eq("workspace_id", workspaceId);
    if (qstashUpd.error) {
      console.error(
        "[inbox-actions] failed to store qstash_message_id:",
        qstashUpd.error.message
      );
    }

    const auditRes = await admin.from("audit_logs").insert({
      workspace_id: workspaceId,
      action: "reel.scheduled",
      resource_type: "scheduled_post",
      resource_id: ins.data.id,
      metadata: {
        socialAccountId,
        playbookId: input.playbookId ?? null,
        scheduledFor: ins.data.scheduled_for,
        source: "agent_action",
      },
    });
    if (auditRes.error) {
      console.error(
        "[inbox-actions] failed to write reel.scheduled audit log:",
        auditRes.error.message
      );
    }

    return { ok: true, post: ins.data };
  } catch (err) {
    const failUpd = await admin
      .from("scheduled_posts")
      .update({
        status: "failed",
        error_message:
          err instanceof Error ? err.message.slice(0, 200) : "Queue error.",
      })
      .eq("id", ins.data.id)
      .eq("workspace_id", workspaceId);
    if (failUpd.error) {
      console.error(
        "[inbox-actions] failed to mark scheduled post failed:",
        failUpd.error.message
      );
    }
    return {
      ok: false,
      status: 503,
      error: "Post saved, but scheduling failed. Please retry from the calendar.",
    };
  }
}

export async function listInboxForWorkspace(
  admin: AdminClient,
  workspaceId: string,
  options: { status?: string; conversationId?: string } = {}
) {
  const filter = (options.status ?? "all").trim().toLowerCase();
  let query = admin
    .from("conversations")
    .select(
      "id, social_account_id, playbook_id, participant_handle, ai_paused, last_inbound_at, last_message_preview, unread_count, updated_at"
    )
    .eq("workspace_id", workspaceId)
    .order("updated_at", { ascending: false })
    .limit(50);

  if (filter === "paused") {
    query = query.eq("ai_paused", true);
  } else if (filter === "unread") {
    query = query.gt("unread_count", 0);
  }

  const [convRes, draftsRes] = await Promise.all([
    query,
    admin
      .from("messages")
      .select("id, conversation_id, body, created_at, external_message_id")
      .eq("workspace_id", workspaceId)
      .eq("delivery_state", "draft_pending")
      .order("created_at", { ascending: false })
      .limit(100),
  ]);

  if (convRes.error || draftsRes.error) {
    throw new Error("Failed to load inbox conversations.");
  }

  const draftsByConv: Record<
    string,
    Array<{ id: string; body: string; created_at: string; is_comment_draft: boolean }>
  > = {};
  for (const d of draftsRes.data ?? []) {
    if (!draftsByConv[d.conversation_id]) draftsByConv[d.conversation_id] = [];
    draftsByConv[d.conversation_id].push({
      id: d.id,
      body: d.body,
      created_at: d.created_at,
      is_comment_draft: Boolean(d.external_message_id?.startsWith("draft:comment:")),
    });
  }

  let conversations = (convRes.data ?? []).map((c) => ({
    ...c,
    pending_drafts: draftsByConv[c.id] ?? [],
  }));

  if (filter === "pending_drafts" || filter === "drafts") {
    conversations = conversations.filter((c) => c.pending_drafts.length > 0);
  }

  let messages: Array<{
    id: string;
    direction: string;
    delivery_state: string;
    body: string;
    is_ai_generated: boolean;
    created_at: string;
  }> = [];

  if (options.conversationId) {
    const msgRes = await admin
      .from("messages")
      .select("id, direction, delivery_state, body, is_ai_generated, created_at")
      .eq("workspace_id", workspaceId)
      .eq("conversation_id", options.conversationId)
      .order("created_at", { ascending: false })
      .limit(50);

    if (msgRes.error) {
      throw new Error("Failed to load conversation messages.");
    }
    messages = (msgRes.data ?? []).reverse();
  }

  return { conversations, messages };
}

export async function approveOrReplyInInboxForWorkspace(
  admin: AdminClient,
  workspaceId: string,
  actorUserId: string,
  input: { conversationId: string; approve?: boolean; text?: string }
): Promise<
  | { ok: true; message: Record<string, unknown>; mode: "draft_approved" | "manual_reply" }
  | { ok: false; status: 400 | 404 | 409 | 422 | 429 | 500 | 503; error: string }
> {
  const encryptionKey = process.env.TOKEN_ENCRYPTION_KEY?.trim() ?? "";
  if (!/^[0-9a-f]{64}$/i.test(encryptionKey)) {
    return {
      ok: false,
      status: 503,
      error: "TOKEN_ENCRYPTION_KEY is not configured.",
    };
  }

  const convRes = await admin
    .from("conversations")
    .select(
      "id, social_account_id, playbook_id, participant_external_id, participant_handle, last_inbound_at"
    )
    .eq("id", input.conversationId)
    .eq("workspace_id", workspaceId)
    .maybeSingle();

  if (convRes.error || !convRes.data) {
    return { ok: false, status: 404, error: "Conversation not found." };
  }

  const acctRes = await admin
    .from("social_accounts")
    .select("id, external_account_id, handle, access_token_enc, is_active")
    .eq("id", convRes.data.social_account_id)
    .eq("workspace_id", workspaceId)
    .maybeSingle();

  if (acctRes.error || !acctRes.data || !acctRes.data.is_active) {
    return {
      ok: false,
      status: 400,
      error: "Connected Instagram account is inactive or missing.",
    };
  }

  let accessToken: string;
  try {
    accessToken = decryptSecret(acctRes.data.access_token_enc, encryptionKey);
  } catch {
    return {
      ok: false,
      status: 500,
      error: "Unable to decrypt Instagram token.",
    };
  }

  const lastInboundMs = new Date(convRes.data.last_inbound_at).getTime();
  const directWindowOpen =
    Number.isFinite(lastInboundMs) &&
    Date.now() - lastInboundMs < META_REPLY_WINDOW_MS;

  if (input.approve) {
    const draftRes = await admin
      .from("messages")
      .select("id, body, external_message_id, created_at")
      .eq("conversation_id", convRes.data.id)
      .eq("workspace_id", workspaceId)
      .eq("delivery_state", "draft_pending")
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();

    if (draftRes.error || !draftRes.data) {
      return {
        ok: false,
        status: 404,
        error: "No pending AI draft found for this conversation.",
      };
    }

    const draft = draftRes.data;
    const compliance = validateOutboundDmCompliance(input.text?.trim() || draft.body);
    if (!compliance.ok) {
      return { ok: false, status: 400, error: "Draft text cannot be empty." };
    }
    const finalText = compliance.sanitizedText;
    const commentId = draft.external_message_id?.startsWith("draft:comment:")
      ? draft.external_message_id.slice("draft:comment:".length).trim() || null
      : null;

    const anchorMs = commentId
      ? new Date(draft.created_at).getTime()
      : lastInboundMs;
    const windowMs = commentId
      ? META_PRIVATE_REPLY_WINDOW_MS
      : META_REPLY_WINDOW_MS;
    if (!Number.isFinite(anchorMs) || Date.now() - anchorMs >= windowMs) {
      return {
        ok: false,
        status: 409,
        error: commentId
          ? "Meta's 7-day private reply window expired."
          : "Meta's 24-hour customer reply window expired.",
      };
    }

    const claim = await admin
      .from("messages")
      .update({ delivery_state: "queued", body: finalText })
      .eq("id", draft.id)
      .eq("workspace_id", workspaceId)
      .eq("delivery_state", "draft_pending")
      .select("id")
      .maybeSingle();

    if (claim.error || !claim.data) {
      return {
        ok: false,
        status: 409,
        error: "Draft is no longer pending approval.",
      };
    }

  const maxHourly = getMaxHourlyDms();
  const maxDaily = getMaxDailyDms();
  let slotClaimed = false;
  let claimedHourlyResetAt: string | null | undefined;
  let claimedDailyResetAt: string | null | undefined;
  try {
    const slot = await claimAccountDmBudget(admin, acctRes.data.id, {
      maxHourlyDms: maxHourly,
      maxDailyDms: maxDaily,
    });
    if (!slot.claimed) {
      await admin
        .from("messages")
        .update({ delivery_state: "draft_pending" })
        .eq("id", draft.id)
        .eq("workspace_id", workspaceId);
      return {
        ok: false,
        status: slot.reason === "circuit_breaker_open" ? 503 : 429,
        error: formatDmBudgetBlockReason(slot, maxHourly, maxDaily),
      };
    }
    slotClaimed = true;
    claimedHourlyResetAt = slot.hourlyResetAt;
    claimedDailyResetAt = slot.dailyResetAt;
  } catch {
    await admin
      .from("messages")
      .update({ delivery_state: "draft_pending" })
      .eq("id", draft.id)
      .eq("workspace_id", workspaceId);
    return {
      ok: false,
      status: 503,
      error: "Temporary rate-limit store error.",
    };
  }

    const monthlyApprove = await reserveMonthlyQuota(admin, {
      workspaceId,
      metric: "dms_sent",
    });
    if (!monthlyApprove.allowed) {
      await releaseAccountDmBudget(admin, acctRes.data.id, {
        hourlyResetAt: claimedHourlyResetAt,
        dailyResetAt: claimedDailyResetAt,
      });
      await admin
        .from("messages")
        .update({ delivery_state: "draft_pending" })
        .eq("id", draft.id)
        .eq("workspace_id", workspaceId);
      return {
        ok: false,
        status: 429,
        error: `Monthly workspace DM quota reached (${monthlyApprove.limit.toLocaleString()}/mo on ${monthlyApprove.plan}).`,
      };
    }

    try {
      let dmRes: { messageId: string | null; usage?: Parameters<typeof recordMetaUsageTelemetry>[1]["usage"] };
      if (commentId) {
        if (convRes.data.playbook_id) {
          try {
            const already = await admin
              .from("audit_logs")
              .select("id")
              .eq("workspace_id", workspaceId)
              .eq("action", "comment.public_reply_sent")
              .eq("resource_id", draft.id)
              .limit(1)
              .maybeSingle();
            if (!already.error && !already.data) {
              const pbRes = await admin
                .from("playbooks")
                .select("public_reply_templates")
                .eq("id", convRes.data.playbook_id)
                .eq("workspace_id", workspaceId)
                .maybeSingle();
              const templates = Array.isArray(pbRes.data?.public_reply_templates)
                ? (pbRes.data.public_reply_templates as string[]).filter(
                    (t) => typeof t === "string" && t.trim().length > 0
                  )
                : [];
              if (templates.length > 0) {
                const idx = crypto.randomInt(0, templates.length);
                await replyToInstagramComment({
                  commentId,
                  message: renderPlaybookTemplate(templates[idx], {
                    handle:
                      convRes.data.participant_handle !==
                      convRes.data.participant_external_id
                        ? convRes.data.participant_handle
                        : undefined,
                  }),
                  accessToken,
                });
                await admin.from("audit_logs").insert({
                  workspace_id: workspaceId,
                  actor_user_id: actorUserId,
                  action: "comment.public_reply_sent",
                  resource_type: "message",
                  resource_id: draft.id,
                  metadata: { comment_id: commentId },
                });
              }
            }
          } catch {
            // Non-fatal public comment reply.
          }
        }

        try {
          dmRes = await sendInstagramPrivateReply({
            igAccountId: acctRes.data.external_account_id,
            commentId,
            text: finalText,
            accessToken,
          });
        } catch (err) {
          if (
            err instanceof MetaApiError &&
            !err.isRetryable &&
            !err.classification.tripCircuitBreaker &&
            !err.classification.needsReconnect &&
            err.classification.category !== "already_replied" &&
            err.status >= 400 &&
            err.status < 500 &&
            directWindowOpen
          ) {
            dmRes = await sendInstagramDirectMessage({
              igAccountId: acctRes.data.external_account_id,
              recipientId: convRes.data.participant_external_id,
              text: finalText,
              accessToken,
            });
          } else {
            throw err;
          }
        }
      } else {
        dmRes = await sendInstagramDirectMessage({
          igAccountId: acctRes.data.external_account_id,
          recipientId: convRes.data.participant_external_id,
          text: finalText,
          accessToken,
        });
      }

      await recordMetaUsageTelemetry(admin, {
        accountId: acctRes.data.id,
        workspaceId,
        usage: dmRes.usage,
      });

      const upd = await admin
        .from("messages")
        .update({
          body: finalText,
          delivery_state: "sent",
          external_message_id: dmRes.messageId,
          error_message: null,
        })
        .eq("id", draft.id)
        .eq("workspace_id", workspaceId)
        .select("id, conversation_id, direction, delivery_state, body, created_at")
        .single();

      if (upd.error || !upd.data) {
        console.error(
          "[inbox-actions] draft sent on Meta but DB update failed:",
          upd.error?.message
        );
        return {
          ok: false,
          status: 500,
          error: "Draft sent on Instagram, but saving history failed.",
        };
      }

      const convUpd = await admin
        .from("conversations")
        .update({
          unread_count: 0,
          last_message_preview: finalText.slice(0, 200),
        })
        .eq("id", convRes.data.id)
        .eq("workspace_id", workspaceId);
      if (convUpd.error) {
        console.error("[inbox-actions] conv update failed:", convUpd.error.message);
      }

      const auditRes = await admin.from("audit_logs").insert({
        workspace_id: workspaceId,
        actor_user_id: actorUserId,
        action: "agent.draft_approved",
        resource_type: "message",
        resource_id: draft.id,
      });
      if (auditRes.error) {
        console.error("[inbox-actions] audit log failed:", auditRes.error.message);
      }

      return { ok: true, message: upd.data, mode: "draft_approved" };
    } catch (err) {
      await handleMetaComplianceError(admin, {
        workspaceId,
        accountId: acctRes.data.id,
        handle: acctRes.data.handle,
        error: err,
      });
      if (slotClaimed) {
        await releaseAccountDmBudget(admin, acctRes.data.id, {
          hourlyResetAt: claimedHourlyResetAt,
          dailyResetAt: claimedDailyResetAt,
        });
      }
      const revertRes = await admin
        .from("messages")
        .update({ delivery_state: "draft_pending" })
        .eq("id", draft.id)
        .eq("workspace_id", workspaceId);
      if (revertRes.error) {
        console.error("[inbox-actions] draft revert failed:", revertRes.error.message);
      }
      const msg =
        err instanceof MetaApiError
          ? err.message
          : "Failed to deliver approved draft.";
      return {
        ok: false,
        status:
          err instanceof MetaApiError && err.status >= 400 && err.status < 500
            ? 422
            : 503,
        error: msg,
      };
    }
  }

  // Manual text reply (supports both 24h Direct DM and <7d comment Private Reply fallback).
  const manualCompliance = validateOutboundDmCompliance(input.text ?? "");
  if (!manualCompliance.ok) {
    return {
      ok: false,
      status: 400,
      error: "Provide either approve=true or non-empty text.",
    };
  }
  const text = manualCompliance.sanitizedText;

  let eligibleCommentId: string | null = null;
  const [sentRes, draftCommentRes, inboundCommentRes] = await Promise.all([
    admin
      .from("messages")
      .select("id")
      .eq("conversation_id", convRes.data.id)
      .eq("workspace_id", workspaceId)
      .eq("direction", "outbound")
      .eq("delivery_state", "sent")
      .limit(1),
    admin
      .from("messages")
      .select("external_message_id, created_at")
      .eq("conversation_id", convRes.data.id)
      .eq("workspace_id", workspaceId)
      .like("external_message_id", "draft:comment:%")
      .order("created_at", { ascending: false })
      .limit(1),
    admin
      .from("messages")
      .select("external_message_id, created_at")
      .eq("conversation_id", convRes.data.id)
      .eq("workspace_id", workspaceId)
      .eq("direction", "inbound")
      .order("created_at", { ascending: false })
      .limit(5),
  ]);

  if (sentRes.error || draftCommentRes.error || inboundCommentRes.error) {
    return {
      ok: false,
      status: 500,
      error: "Failed to verify thread reply eligibility.",
    };
  }

  if ((sentRes.data?.length ?? 0) === 0) {
    const draftRow = draftCommentRes.data?.[0];
    const draftCommentId = draftRow?.external_message_id
      ?.slice("draft:comment:".length)
      .trim();
    const draftAgeMs = draftRow?.created_at
      ? Date.now() - new Date(draftRow.created_at).getTime()
      : Infinity;
    if (
      draftCommentId &&
      Number.isFinite(draftAgeMs) &&
      draftAgeMs < META_PRIVATE_REPLY_WINDOW_MS
    ) {
      eligibleCommentId = draftCommentId;
    } else {
      const numericComment = (inboundCommentRes.data ?? []).find((row) => {
        const ext = row.external_message_id?.trim() ?? "";
        const ageMs = row.created_at
          ? Date.now() - new Date(row.created_at).getTime()
          : Infinity;
        return (
          /^\d{12,}$/.test(ext) &&
          Number.isFinite(ageMs) &&
          ageMs < META_PRIVATE_REPLY_WINDOW_MS
        );
      });
      if (numericComment?.external_message_id) {
        eligibleCommentId = numericComment.external_message_id.trim();
      }
    }
  }

  if (!directWindowOpen && !eligibleCommentId) {
    return {
      ok: false,
      status: 409,
      error: "Meta's 24-hour customer reply window has expired.",
    };
  }

  const maxHourly = getMaxHourlyDms();
  const maxDaily = getMaxDailyDms();
  let slotClaimed = false;
  let manualHourlyResetAt: string | null | undefined;
  let manualDailyResetAt: string | null | undefined;
  try {
    const slot = await claimAccountDmBudget(admin, acctRes.data.id, {
      maxHourlyDms: maxHourly,
      maxDailyDms: maxDaily,
    });
    if (!slot.claimed) {
      return {
        ok: false,
        status: slot.reason === "circuit_breaker_open" ? 503 : 429,
        error: formatDmBudgetBlockReason(slot, maxHourly, maxDaily),
      };
    }
    slotClaimed = true;
    manualHourlyResetAt = slot.hourlyResetAt;
    manualDailyResetAt = slot.dailyResetAt;
  } catch {
    return {
      ok: false,
      status: 503,
      error: "Temporary rate-limit store error.",
    };
  }

  const monthlyManual = await reserveMonthlyQuota(admin, {
    workspaceId,
    metric: "dms_sent",
  });
  if (!monthlyManual.allowed) {
    await releaseAccountDmBudget(admin, acctRes.data.id, {
      hourlyResetAt: manualHourlyResetAt,
      dailyResetAt: manualDailyResetAt,
    });
    return {
      ok: false,
      status: 429,
      error: `Monthly workspace DM quota reached (${monthlyManual.limit.toLocaleString()}/mo on ${monthlyManual.plan}).`,
    };
  }

  try {
    let dmRes: { messageId: string | null; usage?: Parameters<typeof recordMetaUsageTelemetry>[1]["usage"] };
    if (!directWindowOpen && eligibleCommentId) {
      dmRes = await sendInstagramPrivateReply({
        igAccountId: acctRes.data.external_account_id,
        commentId: eligibleCommentId,
        text,
        accessToken,
      });
    } else {
      try {
        dmRes = await sendInstagramDirectMessage({
          igAccountId: acctRes.data.external_account_id,
          recipientId: convRes.data.participant_external_id,
          text,
          accessToken,
        });
      } catch (directErr) {
        if (
      directErr instanceof MetaApiError &&
      directErr.classification.category === "window_closed" &&
      eligibleCommentId
    ) {
          dmRes = await sendInstagramPrivateReply({
            igAccountId: acctRes.data.external_account_id,
            commentId: eligibleCommentId,
            text,
            accessToken,
          });
        } else {
          throw directErr;
        }
      }
    }

    await recordMetaUsageTelemetry(admin, {
      accountId: acctRes.data.id,
      workspaceId,
      usage: dmRes.usage,
    });

    const ins = await admin
      .from("messages")
      .insert({
        workspace_id: workspaceId,
        conversation_id: convRes.data.id,
        direction: "outbound",
        delivery_state: "sent",
        body: text,
        external_message_id: dmRes.messageId,
        is_ai_generated: false,
        is_echo: false,
      })
      .select("id, conversation_id, direction, delivery_state, body, created_at")
      .single();

    if (ins.error || !ins.data) {
      console.error(
        "[inbox-actions] manual reply sent on Meta but DB insert failed:",
        ins.error?.message
      );
      return {
        ok: false,
        status: 500,
        error: "Message sent on Instagram, but saving history failed.",
      };
    }

    const convUpd = await admin
      .from("conversations")
      .update({
        ai_paused: true,
        unread_count: 0,
        last_message_preview: text.slice(0, 200),
      })
      .eq("id", convRes.data.id)
      .eq("workspace_id", workspaceId);
    if (convUpd.error) {
      console.error("[inbox-actions] conv update failed:", convUpd.error.message);
    }

    const auditRes = await admin.from("audit_logs").insert({
      workspace_id: workspaceId,
      actor_user_id: actorUserId,
      action: "agent.manual_reply",
      resource_type: "conversation",
      resource_id: convRes.data.id,
    });
    if (auditRes.error) {
      console.error("[inbox-actions] audit log failed:", auditRes.error.message);
    }

    return { ok: true, message: ins.data, mode: "manual_reply" };
  } catch (err) {
    await handleMetaComplianceError(admin, {
      workspaceId,
      accountId: acctRes.data.id,
      handle: acctRes.data.handle,
      error: err,
    });
    if (slotClaimed) {
      await releaseAccountDmBudget(admin, acctRes.data.id, {
        hourlyResetAt: manualHourlyResetAt,
        dailyResetAt: manualDailyResetAt,
      });
    }
    const msg =
      err instanceof MetaApiError
        ? err.message
        : "Failed to deliver DM reply.";
    return {
      ok: false,
      status:
        err instanceof MetaApiError && err.status >= 400 && err.status < 500
          ? 422
          : 503,
      error: msg,
    };
  }
}

export async function listLeadsForWorkspace(
  admin: AdminClient,
  workspaceId: string,
  options: { intent?: LeadIntent; search?: string } = {}
) {
  let query = admin
    .from("leads")
    .select("id, ig_handle, full_name, email, intent, notes, source_post_id, created_at, updated_at")
    .eq("workspace_id", workspaceId)
    .order("updated_at", { ascending: false })
    .limit(500);

  if (options.intent) {
    query = query.eq("intent", options.intent);
  }

  const { data, error } = await query;
  if (error) {
    throw new Error("Failed to load leads.");
  }

  const q = (options.search ?? "").trim().toLowerCase();
  if (!q) return data ?? [];

  return (data ?? []).filter(
    (l) =>
      l.ig_handle.toLowerCase().includes(q) ||
      (l.full_name ?? "").toLowerCase().includes(q) ||
      (l.email ?? "").toLowerCase().includes(q) ||
      (l.notes ?? "").toLowerCase().includes(q)
  );
}
