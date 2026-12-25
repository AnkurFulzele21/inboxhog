import { z } from "zod";
import { NextRequest, NextResponse } from "next/server";
import {
  decryptSecret,
  META_PRIVATE_REPLY_WINDOW_MS,
  META_REPLY_WINDOW_MS,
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
import {
  requireWorkspaceAccessResponse,
  reserveMonthlyQuota,
} from "@/lib/usage-quotas";
import {
  MetaApiError,
  sendInstagramDirectMessage,
  sendInstagramPrivateReply,
} from "@/lib/meta";
import { enforceRateLimit, rateLimitJsonResponse } from "@/lib/rate-limit";

const UuidSchema = z.string().uuid();
const ReplySchema = z.object({
  text: z.string().trim().min(1).max(1000),
});

export async function POST(
  request: NextRequest,
  ctx: { params: Promise<{ id: string }> }
) {
  const rl = enforceRateLimit(request, "inbox:reply", {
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

  const { id } = await ctx.params;
  if (!UuidSchema.safeParse(id).success) {
    return NextResponse.json(
      { error: "Invalid conversation ID." },
      { status: 400 }
    );
  }

  const body = await readBoundedJson(request, 8_192);
  if (!body.ok) {
    return NextResponse.json({ error: body.error }, { status: body.status });
  }

  const parsed = ReplySchema.safeParse(body.data);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Reply text must be between 1 and 1000 characters." },
      { status: 400 }
    );
  }

  const encryptionKey = process.env.TOKEN_ENCRYPTION_KEY?.trim() ?? "";
  if (!/^[0-9a-f]{64}$/i.test(encryptionKey)) {
    return NextResponse.json(
      { error: "TOKEN_ENCRYPTION_KEY is not configured." },
      { status: 503 }
    );
  }

  const admin = createSupabaseAdminClient();
  const entitlementErr = await requireWorkspaceAccessResponse(
    admin,
    context.workspaceId,
    "dm_automations",
    context.email
  );
  if (entitlementErr) return entitlementErr;

  const convRes = await admin
    .from("conversations")
    .select(
      "id, workspace_id, social_account_id, participant_external_id, last_inbound_at"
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

  const lastInboundMs = new Date(convRes.data.last_inbound_at).getTime();
  const directWindowOpen =
    Number.isFinite(lastInboundMs) &&
    Date.now() - lastInboundMs < META_REPLY_WINDOW_MS;

  // Check if an eligible (< 7d) unreplied comment exists for Private Reply fallback.
  let eligibleCommentId: string | null = null;
  const [sentRes, draftRes, inboundCommentRes] = await Promise.all([
    admin
      .from("messages")
      .select("id")
      .eq("conversation_id", convRes.data.id)
      .eq("workspace_id", context.workspaceId)
      .eq("direction", "outbound")
      .eq("delivery_state", "sent")
      .limit(1),
    admin
      .from("messages")
      .select("external_message_id, created_at")
      .eq("conversation_id", convRes.data.id)
      .eq("workspace_id", context.workspaceId)
      .like("external_message_id", "draft:comment:%")
      .order("created_at", { ascending: false })
      .limit(1),
    admin
      .from("messages")
      .select("external_message_id, created_at")
      .eq("conversation_id", convRes.data.id)
      .eq("workspace_id", context.workspaceId)
      .eq("direction", "inbound")
      .order("created_at", { ascending: false })
      .limit(5),
  ]);

  if (sentRes.error || draftRes.error || inboundCommentRes.error) {
    return NextResponse.json(
      { error: "Failed to verify thread reply eligibility." },
      { status: 500 }
    );
  }

  if ((sentRes.data?.length ?? 0) === 0) {
    const draftRow = draftRes.data?.[0];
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
    return NextResponse.json(
      {
        error:
          "Meta's 24-hour customer reply window has expired for this thread.",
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
      { error: "Unable to decrypt Instagram token. Please reconnect account." },
      { status: 500 }
    );
  }

  const replyCompliance = validateOutboundDmCompliance(parsed.data.text);
  if (!replyCompliance.ok) {
    return NextResponse.json(
      { error: "Reply text cannot be empty." },
      { status: 400 }
    );
  }
  const replyText = replyCompliance.sanitizedText;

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
      return NextResponse.json(
        { error: formatDmBudgetBlockReason(slot, maxHourly, maxDaily) },
        { status: slot.reason === "circuit_breaker_open" ? 503 : 429 }
      );
    }
    slotClaimed = true;
    slotHourlyResetAt = slot.hourlyResetAt;
    slotDailyResetAt = slot.dailyResetAt;
  } catch (slotErr) {
    console.error(
      "[inbox-reply] DM budget claim failed:",
      slotErr instanceof Error ? slotErr.message : "unknown"
    );
    return NextResponse.json(
      { error: "Temporary rate-limit store error. Please retry." },
      { status: 503 }
    );
  }

  const monthlyManual = await reserveMonthlyQuota(admin, {
    workspaceId: context.workspaceId,
    metric: "dms_sent",
  });
  if (!monthlyManual.allowed) {
    await releaseAccountDmBudget(admin, acctRes.data.id, {
      hourlyResetAt: slotHourlyResetAt,
      dailyResetAt: slotDailyResetAt,
    });
    return NextResponse.json(
      {
        error: `Monthly workspace DM quota reached (${monthlyManual.limit.toLocaleString()}/mo on ${monthlyManual.plan}).`,
      },
      { status: 429 }
    );
  }

  try {
    let dmRes: { messageId: string | null; usage?: Parameters<typeof recordMetaUsageTelemetry>[1]["usage"] };
    if (!directWindowOpen && eligibleCommentId) {
      dmRes = await sendInstagramPrivateReply({
        igAccountId: acctRes.data.external_account_id,
        commentId: eligibleCommentId,
        text: replyText,
        accessToken,
      });
    } else {
      try {
        dmRes = await sendInstagramDirectMessage({
          igAccountId: acctRes.data.external_account_id,
          recipientId: convRes.data.participant_external_id,
          text: replyText,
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
            text: replyText,
            accessToken,
          });
        } else {
          throw directErr;
        }
      }
    }

    await recordMetaUsageTelemetry(admin, {
      accountId: acctRes.data.id,
      workspaceId: context.workspaceId,
      usage: dmRes.usage,
    });

    const msgInsert = await admin
      .from("messages")
      .insert({
        workspace_id: context.workspaceId,
        conversation_id: convRes.data.id,
        direction: "outbound",
        delivery_state: "sent",
        body: replyText,
        external_message_id: dmRes.messageId,
        is_ai_generated: false,
        is_echo: false,
      })
      .select(
        "id, conversation_id, direction, delivery_state, body, is_ai_generated, is_echo, error_message, created_at"
      )
      .single();

    if (msgInsert.error || !msgInsert.data) {
      return NextResponse.json(
        { error: "Message sent, but saving history failed." },
        { status: 500 }
      );
    }

    // Manual operator reply automatically pauses AI for this conversation.
    const convUpd = await admin
      .from("conversations")
      .update({
        ai_paused: true,
        unread_count: 0,
        last_message_preview: replyText.slice(0, 200),
      })
      .eq("id", convRes.data.id)
      .eq("workspace_id", context.workspaceId);

    const auditRes = await admin.from("audit_logs").insert({
      workspace_id: context.workspaceId,
      actor_user_id: context.userId,
      action: "inbox.manual_reply",
      resource_type: "conversation",
      resource_id: convRes.data.id,
    });
    if (auditRes.error) {
      console.error("[inbox-reply] audit log error:", auditRes.error.message);
    }

    return NextResponse.json({
      message: msgInsert.data,
      aiPaused: convUpd.error ? undefined : true,
    });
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
    const msg =
      err instanceof MetaApiError
        ? err.message
        : "Failed to deliver reply to Instagram.";
    console.error("[inbox-reply] Meta delivery failed:", msg);
    const status =
      err instanceof MetaApiError && err.status >= 400 && err.status < 500
        ? 422
        : 503;
    return NextResponse.json({ error: msg }, { status });
  }
}
