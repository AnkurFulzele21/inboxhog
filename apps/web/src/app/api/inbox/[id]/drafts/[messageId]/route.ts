import crypto from "node:crypto";
import { z } from "zod";
import { NextRequest, NextResponse } from "next/server";
import {
  decryptSecret,
  META_PRIVATE_REPLY_WINDOW_MS,
  META_REPLY_WINDOW_MS,
  renderPlaybookTemplate,
  validateOutboundDmCompliance,
} from "@inboxhog/shared";
import { getActiveWorkspaceContext } from "@/lib/supabase/workspace";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { getCanonicalAppUrl } from "@/lib/qstash";
import { isAllowedMutationOrigin, readBoundedJson } from "@/lib/http-security";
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
import { enforceRateLimit, rateLimitJsonResponse } from "@/lib/rate-limit";

const UuidSchema = z.string().uuid();
const DraftActionSchema = z.object({
  action: z.enum(["approve", "dismiss"]),
  editedText: z.string().trim().min(1).max(1000).optional(),
});

export async function POST(
  request: NextRequest,
  ctx: { params: Promise<{ id: string; messageId: string }> }
) {
  const rl = enforceRateLimit(request, "inbox:drafts:action", {
    windowMs: 60_000,
    maxRequests: 60,
  });
  if (!rl.ok) return rateLimitJsonResponse(rl.retryAfterSec);

  const canonicalOrigin = getCanonicalAppUrl(request.nextUrl.origin);
  if (!isAllowedMutationOrigin(request, canonicalOrigin)) {
    return NextResponse.json(
      { error: "Cross-origin request denied." },
      { status: 403 }
    );
  }

  const { authenticated, context } = await getActiveWorkspaceContext();
  if (!authenticated || !context) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  }

  const { id, messageId } = await ctx.params;
  if (
    !UuidSchema.safeParse(id).success ||
    !UuidSchema.safeParse(messageId).success
  ) {
    return NextResponse.json({ error: "Invalid ID." }, { status: 400 });
  }

  const body = await readBoundedJson(request, 8_192);
  if (!body.ok) {
    return NextResponse.json({ error: body.error }, { status: body.status });
  }

  const parsed = DraftActionSchema.safeParse(body.data);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid draft action payload." },
      { status: 400 }
    );
  }

  const admin = createSupabaseAdminClient();
  const msgRes = await admin
    .from("messages")
    .select(
      "id, conversation_id, workspace_id, body, delivery_state, external_message_id, created_at"
    )
    .eq("id", messageId)
    .eq("conversation_id", id)
    .eq("workspace_id", context.workspaceId)
    .maybeSingle();

  if (msgRes.error || !msgRes.data) {
    return NextResponse.json({ error: "Draft not found." }, { status: 404 });
  }
  if (msgRes.data.delivery_state !== "draft_pending") {
    return NextResponse.json(
      { error: "This message is no longer pending approval." },
      { status: 409 }
    );
  }

  if (parsed.data.action === "dismiss") {
    const upd = await admin
      .from("messages")
      .update({
        delivery_state: "blocked",
        error_message: "Dismissed by operator.",
      })
      .eq("id", messageId)
      .eq("conversation_id", id)
      .eq("workspace_id", context.workspaceId)
      .eq("delivery_state", "draft_pending")
      .select(
        "id, conversation_id, direction, delivery_state, body, is_ai_generated, is_echo, error_message, created_at"
      )
      .maybeSingle();

    if (upd.error) {
      return NextResponse.json(
        { error: "Failed to dismiss draft." },
        { status: 500 }
      );
    }
    if (!upd.data) {
      return NextResponse.json(
        { error: "This message is no longer pending approval." },
        { status: 409 }
      );
    }

    await admin.from("audit_logs").insert({
      workspace_id: context.workspaceId,
      actor_user_id: context.userId,
      action: "inbox.draft_dismissed",
      resource_type: "message",
      resource_id: messageId,
    });

    return NextResponse.json({ message: upd.data });
  }

  // Approve & Send
  const finalText = parsed.data.editedText?.trim() || msgRes.data.body;
  const encryptionKey = process.env.TOKEN_ENCRYPTION_KEY?.trim() ?? "";
  if (!/^[0-9a-f]{64}$/i.test(encryptionKey)) {
    return NextResponse.json(
      { error: "TOKEN_ENCRYPTION_KEY is not configured." },
      { status: 503 }
    );
  }

  const convRes = await admin
    .from("conversations")
    .select(
      "id, social_account_id, participant_external_id, participant_handle, playbook_id, last_inbound_at"
    )
    .eq("id", id)
    .eq("workspace_id", context.workspaceId)
    .maybeSingle();

  if (convRes.error || !convRes.data) {
    return NextResponse.json(
      { error: "Conversation not found." },
      { status: 404 }
    );
  }

  const commentId = msgRes.data.external_message_id?.startsWith("draft:comment:")
    ? msgRes.data.external_message_id.slice("draft:comment:".length).trim() || null
    : null;
  const replyWindowMs = commentId
    ? META_PRIVATE_REPLY_WINDOW_MS
    : META_REPLY_WINDOW_MS;

  const lastInboundMs = new Date(convRes.data.last_inbound_at).getTime();
  const draftCreatedMs = new Date(msgRes.data.created_at).getTime();
  const windowAnchorMs = commentId ? draftCreatedMs : lastInboundMs;
  if (
    !Number.isFinite(windowAnchorMs) ||
    Date.now() - windowAnchorMs >= replyWindowMs
  ) {
    return NextResponse.json(
      {
        error: commentId
          ? "Meta's 7-day private reply window for this comment has expired."
          : "Meta's 24-hour customer reply window has expired.",
      },
      { status: 409 }
    );
  }

  const acctRes = await admin
    .from("social_accounts")
    .select("id, external_account_id, handle, access_token_enc, is_active")
    .eq("id", convRes.data.social_account_id)
    .eq("workspace_id", context.workspaceId)
    .maybeSingle();

  if (acctRes.error || !acctRes.data || !acctRes.data.is_active) {
    return NextResponse.json(
      { error: "Connected Instagram account is inactive or missing." },
      { status: 400 }
    );
  }

  let accessToken: string;
  try {
    accessToken = decryptSecret(acctRes.data.access_token_enc, encryptionKey);
  } catch {
    return NextResponse.json(
      { error: "Unable to decrypt Instagram token." },
      { status: 500 }
    );
  }

  const compliance = validateOutboundDmCompliance(finalText);
  if (!compliance.ok) {
    return NextResponse.json(
      { error: "Draft text cannot be empty." },
      { status: 400 }
    );
  }
  const safeFinalText = compliance.sanitizedText;

  // Atomically claim the draft row BEFORE sending to Meta (prevents duplicate sends).
  const claim = await admin
    .from("messages")
    .update({ delivery_state: "queued", body: safeFinalText })
    .eq("id", messageId)
    .eq("conversation_id", id)
    .eq("workspace_id", context.workspaceId)
    .eq("delivery_state", "draft_pending")
    .select("id")
    .maybeSingle();

  if (claim.error || !claim.data) {
    return NextResponse.json(
      { error: "This message is no longer pending approval." },
      { status: 409 }
    );
  }

  const maxHourly = getMaxHourlyDms();
  const maxDaily = getMaxDailyDms();
  let slotClaimed = false;
  let slotHourlyResetAt: string | null = null;
  let slotDailyResetAt: string | null = null;
  try {
    const slot = await claimAccountDmBudget(admin, acctRes.data.id, {
      maxHourlyDms: maxHourly,
      maxDailyDms: maxDaily,
    });
    if (!slot.claimed) {
      await admin
        .from("messages")
        .update({ delivery_state: "draft_pending" })
        .eq("id", messageId)
        .eq("workspace_id", context.workspaceId);
      return NextResponse.json(
        { error: formatDmBudgetBlockReason(slot, maxHourly, maxDaily) },
        { status: slot.reason === "circuit_breaker_open" ? 503 : 429 }
      );
    }
    slotClaimed = true;
    slotHourlyResetAt = slot.hourlyResetAt;
    slotDailyResetAt = slot.dailyResetAt;
  } catch (slotErr) {
    await admin
      .from("messages")
      .update({ delivery_state: "draft_pending" })
      .eq("id", messageId)
      .eq("workspace_id", context.workspaceId);
    console.error(
      "[draft-approve] DM budget claim failed:",
      slotErr instanceof Error ? slotErr.message : "unknown"
    );
    return NextResponse.json(
      { error: "Temporary rate-limit store error. Please retry." },
      { status: 503 }
    );
  }

  const monthlyApprove = await reserveMonthlyQuota(admin, {
    workspaceId: context.workspaceId,
    metric: "dms_sent",
  });
  if (!monthlyApprove.allowed) {
    await releaseAccountDmBudget(admin, acctRes.data.id, {
      hourlyResetAt: slotHourlyResetAt,
      dailyResetAt: slotDailyResetAt,
    });
    await admin
      .from("messages")
      .update({ delivery_state: "draft_pending" })
      .eq("id", messageId)
      .eq("workspace_id", context.workspaceId);
    return NextResponse.json(
      {
        error: `Monthly workspace DM quota reached (${monthlyApprove.limit.toLocaleString()}/mo on ${monthlyApprove.plan}).`,
      },
      { status: 429 }
    );
  }

  try {
    let dmRes: { messageId: string | null; usage?: Parameters<typeof recordMetaUsageTelemetry>[1]["usage"] };
    if (commentId) {
      // Best-effort public reply to the comment (deduped across retries via audit_logs).
      if (convRes.data.playbook_id) {
        try {
          const alreadyReplied = await admin
            .from("audit_logs")
            .select("id")
            .eq("workspace_id", context.workspaceId)
            .eq("action", "comment.public_reply_sent")
            .eq("resource_id", messageId)
            .limit(1)
            .maybeSingle();

          if (!alreadyReplied.error && !alreadyReplied.data) {
            const pbRes = await admin
              .from("playbooks")
              .select("public_reply_templates")
              .eq("id", convRes.data.playbook_id)
              .eq("workspace_id", context.workspaceId)
              .maybeSingle();
            const templates = Array.isArray(pbRes.data?.public_reply_templates)
              ? (pbRes.data.public_reply_templates as string[]).filter(
                  (t) => typeof t === "string" && t.trim().length > 0
                )
              : [];
            if (templates.length > 0) {
              const idx = crypto.randomInt(0, templates.length);
              const rawHandle = (convRes.data.participant_handle ?? "").trim();
              const handle =
                rawHandle && rawHandle !== convRes.data.participant_external_id
                  ? rawHandle
                  : undefined;
              const publicReplyText = renderPlaybookTemplate(templates[idx], {
                handle,
              });
              await replyToInstagramComment({
                commentId,
                message: publicReplyText,
                accessToken,
              });
              await admin.from("audit_logs").insert({
                workspace_id: context.workspaceId,
                actor_user_id: context.userId,
                action: "comment.public_reply_sent",
                resource_type: "message",
                resource_id: messageId,
                metadata: { comment_id: commentId },
              });
            }
          }
        } catch (publicReplyErr) {
          console.error(
            "[draft-approve] public comment reply skipped:",
            publicReplyErr instanceof Error ? publicReplyErr.message : "unknown"
          );
        }
      }

      try {
        dmRes = await sendInstagramPrivateReply({
          igAccountId: acctRes.data.external_account_id,
          commentId,
          text: safeFinalText,
          accessToken,
        });
      } catch (privateReplyErr) {
        if (
          privateReplyErr instanceof MetaApiError &&
          privateReplyErr.classification.category === "already_replied"
        ) {
          await releaseAccountDmBudget(admin, acctRes.data.id, {
            hourlyResetAt: slotHourlyResetAt,
            dailyResetAt: slotDailyResetAt,
          });
          await admin
            .from("messages")
            .update({ delivery_state: "sent", error_message: "Already replied on Instagram." })
            .eq("id", messageId)
            .eq("workspace_id", context.workspaceId);
          return NextResponse.json(
            { error: "This comment already received a private reply on Instagram." },
            { status: 409 }
          );
        }
        if (
          privateReplyErr instanceof MetaApiError &&
          !privateReplyErr.isRetryable &&
          !privateReplyErr.classification.tripCircuitBreaker &&
          !privateReplyErr.classification.needsReconnect &&
          privateReplyErr.classification.category !== "window_closed" &&
          privateReplyErr.status >= 400 &&
          privateReplyErr.status < 500 &&
          Number.isFinite(lastInboundMs) &&
          Date.now() - lastInboundMs < META_REPLY_WINDOW_MS
        ) {
          console.error(
            "[draft-approve] private reply failed, falling back to direct DM:",
            privateReplyErr.message
          );
          dmRes = await sendInstagramDirectMessage({
            igAccountId: acctRes.data.external_account_id,
            recipientId: convRes.data.participant_external_id,
            text: safeFinalText,
            accessToken,
          });
        } else {
          throw privateReplyErr;
        }
      }
    } else {
      dmRes = await sendInstagramDirectMessage({
        igAccountId: acctRes.data.external_account_id,
        recipientId: convRes.data.participant_external_id,
        text: safeFinalText,
        accessToken,
      });
    }

    await recordMetaUsageTelemetry(admin, {
      accountId: acctRes.data.id,
      workspaceId: context.workspaceId,
      usage: dmRes.usage,
    });

    const upd = await admin
      .from("messages")
      .update({
        body: safeFinalText,
        delivery_state: "sent",
        external_message_id: dmRes.messageId,
        error_message: null,
      })
      .eq("id", messageId)
      .eq("workspace_id", context.workspaceId)
      .select(
        "id, conversation_id, direction, delivery_state, body, is_ai_generated, is_echo, error_message, created_at"
      )
      .single();

    if (upd.error || !upd.data) {
      return NextResponse.json(
        { error: "Sent on Instagram, but failed to update draft record." },
        { status: 500 }
      );
    }

    const convUpd = await admin
      .from("conversations")
      .update({
        unread_count: 0,
        last_message_preview: safeFinalText.slice(0, 200),
      })
      .eq("id", id)
      .eq("workspace_id", context.workspaceId);

    if (convUpd.error) {
      console.error("[draft-approve] conversation update failed:", convUpd.error.message);
    }

    await admin.from("audit_logs").insert({
      workspace_id: context.workspaceId,
      actor_user_id: context.userId,
      action: "inbox.draft_approved",
      resource_type: "message",
      resource_id: messageId,
      metadata: { edited: Boolean(parsed.data.editedText) },
    });

    return NextResponse.json({ message: upd.data });
  } catch (err) {
    await handleMetaComplianceError(admin, {
      workspaceId: context.workspaceId,
      accountId: acctRes.data.id,
      handle: acctRes.data.handle,
      error: err,
    });
    if (slotClaimed) {
      await releaseAccountDmBudget(admin, acctRes.data.id, {
        hourlyResetAt: slotHourlyResetAt,
        dailyResetAt: slotDailyResetAt,
      });
    }
    // Revert back to draft_pending on Meta delivery error so operator can retry.
    await admin
      .from("messages")
      .update({ delivery_state: "draft_pending" })
      .eq("id", messageId)
      .eq("workspace_id", context.workspaceId);

    const msg =
      err instanceof MetaApiError
        ? err.message
        : "Failed to deliver approved draft to Instagram.";
    console.error("[draft-approve] Meta delivery failed:", msg);
    const status =
      err instanceof MetaApiError && err.status >= 400 && err.status < 500
        ? 422
        : 503;
    return NextResponse.json({ error: msg }, { status });
  }
}
