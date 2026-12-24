import type { NormalizedMetaEvent } from "@inboxhog/shared";
import type { createSupabaseAdminClient } from "@/lib/supabase/admin";

type AdminClient = ReturnType<typeof createSupabaseAdminClient>;

export function stripLeadingAt(raw: string): string {
  return raw.replace(/^@+/, "").trim();
}

export function hasRealHandle(event: NormalizedMetaEvent): boolean {
  const h = stripLeadingAt(event.participantHandle);
  return Boolean(h && h !== event.participantId);
}

export function normalizeEventInboundIso(timestamp: number): string {
  if (!Number.isFinite(timestamp) || timestamp <= 0) {
    return new Date().toISOString();
  }
  // Meta sends `entry.time` in seconds (~1e9) and `messaging[].timestamp` in ms (~1e12).
  const ms = timestamp < 10_000_000_000 ? timestamp * 1000 : timestamp;
  return new Date(ms).toISOString();
}

export function getInboundExternalMessageId(event: NormalizedMetaEvent): string {
  return (
    event.externalMessageId?.trim() ||
    event.commentId?.trim() ||
    `evt:${event.externalEventId}`
  );
}

/**
 * Inserts a message idempotently (unique index on conversation_id + external_message_id).
 * Returns `{ inserted: true, id }` when newly created, `{ inserted: false, id: null }` on duplicate.
 */
export async function insertMessageIdempotent(
  admin: AdminClient,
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
): Promise<{ inserted: boolean; id: string | null }> {
  const res = await admin
    .from("messages")
    .insert({
      workspace_id: row.workspace_id,
      conversation_id: row.conversation_id,
      direction: row.direction,
      delivery_state: row.delivery_state,
      body: row.body,
      external_message_id: row.external_message_id ?? null,
      is_ai_generated: row.is_ai_generated ?? false,
      is_echo: row.is_echo ?? false,
      error_message: row.error_message ?? null,
    })
    .select("id")
    .single();

  if (res.error) {
    if (res.error.code === "23505") {
      return { inserted: false, id: null };
    }
    throw new Error(`Message insert failed: ${res.error.message}`);
  }
  return { inserted: true, id: res.data?.id ?? null };
}

/**
 * Atomically increments `conversations.unread_count` via Stage 4 RPC (with fallback
 * to single-row update if 0008 is not yet applied). Never throws.
 */
export async function incrementConversationUnreadAtomic(
  admin: AdminClient,
  params: { conversationId: string; workspaceId: string }
): Promise<void> {
  try {
    const rpcRes = await admin.rpc("increment_conversation_unread", {
      p_conversation_id: params.conversationId,
      p_workspace_id: params.workspaceId,
    });
    if (!rpcRes.error) return;

    const msg = (rpcRes.error.message ?? "").toLowerCase();
    const isMissingFn =
      rpcRes.error.code === "42883" ||
      rpcRes.error.code === "PGRST202" ||
      msg.includes("could not find the function") ||
      msg.includes("does not exist");
    if (!isMissingFn) {
      console.error("[meta-ingest] unread RPC failed:", rpcRes.error.message);
      return;
    }

    const rowRes = await admin
      .from("conversations")
      .select("unread_count")
      .eq("id", params.conversationId)
      .eq("workspace_id", params.workspaceId)
      .maybeSingle();
    if (!rowRes.error && rowRes.data) {
      await admin
        .from("conversations")
        .update({ unread_count: (rowRes.data.unread_count ?? 0) + 1 })
        .eq("id", params.conversationId)
        .eq("workspace_id", params.workspaceId);
    }
  } catch (err) {
    console.error(
      "[meta-ingest] unread increment failed:",
      err instanceof Error ? err.message : "unknown"
    );
  }
}

export async function upsertConversationSafe(
  admin: AdminClient,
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
  },
  attempt = 0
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
    ? stripLeadingAt(params.event.participantHandle)
    : undefined;

  if (existing.data) {
    const storedMs = new Date(existing.data.last_inbound_at).getTime();
    const eventMs = new Date(params.eventInboundIso).getTime();
    const isNewerOrEqual =
      Number.isFinite(eventMs) && (!Number.isFinite(storedMs) || eventMs >= storedMs);
    const nextInboundIso = isNewerOrEqual
      ? params.eventInboundIso
      : existing.data.last_inbound_at;

    const updPayload: Record<string, unknown> = {
      ...(isNewerOrEqual || params.forceAiPaused
        ? { last_message_preview: params.preview }
        : {}),
      ...(params.forceAiPaused ? { ai_paused: true } : {}),
      ...(params.forceAiPaused ? {} : { last_inbound_at: nextInboundIso }),
      ...(updateHandle ? { participant_handle: updateHandle } : {}),
      ...(params.playbookId ? { playbook_id: params.playbookId } : {}),
      ...(params.sourcePostId ? { source_post_id: params.sourcePostId } : {}),
    };

    if (Object.keys(updPayload).length > 0) {
      const upd = await admin
        .from("conversations")
        .update(updPayload)
        .eq("id", existing.data.id)
        .eq("workspace_id", params.workspaceId);

      if (upd.error) {
        throw new Error(`Conversation update failed: ${upd.error.message}`);
      }
    }

    if (params.incrementUnread) {
      await incrementConversationUnreadAtomic(admin, {
        conversationId: existing.data.id,
        workspaceId: params.workspaceId,
      });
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
    if (inserted.error.code === "23505" && attempt < 2) {
      return upsertConversationSafe(admin, params, attempt + 1);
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

/**
 * Best-effort immediate inbound ingestion inside the Meta webhook gate so the
 * creator's Dashboard Inbox receives new comments/DMs via Supabase Realtime
 * in <400ms instead of waiting for QStash human-pacing jitter.
 *
 * Inserts the inbound message first and increments unread_count ONLY when the
 * message row is newly inserted — preventing double-increments and retry inflation.
 */
export async function preIngestInboundEvent(
  admin: AdminClient,
  params: {
    account: {
      id: string;
      workspace_id: string;
      handle: string;
    };
    event: NormalizedMetaEvent;
  }
): Promise<{ conversationId: string } | null> {
  const { account, event } = params;
  if (event.eventType === "dm_echo" || event.isEcho) {
    return null;
  }
  if (
    event.eventType === "comment" &&
    stripLeadingAt(event.participantHandle).toLowerCase() ===
      stripLeadingAt(account.handle).toLowerCase()
  ) {
    return null;
  }

  try {
    const conv = await upsertConversationSafe(admin, {
      workspaceId: account.workspace_id,
      socialAccountId: account.id,
      event,
      eventInboundIso: normalizeEventInboundIso(event.timestamp),
      preview: event.text.slice(0, 200),
      incrementUnread: false,
    });

    const msgRes = await insertMessageIdempotent(admin, {
      workspace_id: account.workspace_id,
      conversation_id: conv.id,
      direction: "inbound",
      delivery_state: "received",
      body: event.text,
      external_message_id: getInboundExternalMessageId(event),
      is_ai_generated: false,
      is_echo: false,
    });

    if (msgRes.inserted) {
      await incrementConversationUnreadAtomic(admin, {
        conversationId: conv.id,
        workspaceId: account.workspace_id,
      });
    }

    return { conversationId: conv.id };
  } catch (err) {
    console.error(
      "[meta-ingest] preIngestInboundEvent failed:",
      err instanceof Error ? err.message : "unknown"
    );
    return null;
  }
}
