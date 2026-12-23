import type { LeadIntent } from "@inboxhog/shared";
import type { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { dispatchWorkspaceWebhook } from "@/lib/outbound-webhook";

const INTENT_RANK: Record<LeadIntent, number> = {
  cold: 0,
  warm: 1,
  hot: 2,
};

export interface UpsertLeadParams {
  workspaceId: string;
  igHandle: string;
  conversationId?: string | null;
  sourcePostId?: string | null;
  fullName?: string | null;
  email?: string | null;
  intent: LeadIntent;
}

/**
 * Auto-upserts a Lead row from an inbound interaction or AI extraction.
 * Preserves existing `source_post_id` and upgrades `intent` monotonically
 * (`cold` < `warm` < `hot`), firing signed outgoing webhooks on new email
 * captures (`lead.captured`) or upgrades to `hot` (`lead.hot`).
 */
export async function upsertLeadFromInteraction(
  admin: ReturnType<typeof createSupabaseAdminClient>,
  params: UpsertLeadParams
): Promise<{ id: string | null; capturedEmail: boolean; becameHot: boolean }> {
  const normalizedHandle = params.igHandle.replace(/^@+/, "").trim().toLowerCase();
  if (!normalizedHandle) {
    return { id: null, capturedEmail: false, becameHot: false };
  }

  const existingRes = await admin
    .from("leads")
    .select("id, source_post_id, conversation_id, full_name, email, intent")
    .eq("workspace_id", params.workspaceId)
    .eq("ig_handle", normalizedHandle)
    .maybeSingle();

  if (existingRes.error) {
    return { id: null, capturedEmail: false, becameHot: false };
  }

  const incomingEmail = params.email?.trim().toLowerCase() || null;
  const incomingName = params.fullName?.trim() || null;

  if (existingRes.data) {
    const prev = existingRes.data;
    const prevIntent = (prev.intent as LeadIntent) || "warm";
    const nextIntent =
      INTENT_RANK[params.intent] > INTENT_RANK[prevIntent]
        ? params.intent
        : prevIntent;
    const capturedEmail = Boolean(incomingEmail && !prev.email);
    const becameHot = prevIntent !== "hot" && nextIntent === "hot";

    const upd = await admin
      .from("leads")
      .update({
        source_post_id: prev.source_post_id ?? params.sourcePostId ?? null,
        conversation_id: prev.conversation_id ?? params.conversationId ?? null,
        full_name: prev.full_name || incomingName,
        email: prev.email || incomingEmail,
        intent: nextIntent,
      })
      .eq("id", prev.id)
      .eq("workspace_id", params.workspaceId);

    if (upd.error) {
      return { id: prev.id, capturedEmail: false, becameHot: false };
    }

    const payload = {
      id: prev.id,
      ig_handle: normalizedHandle,
      full_name: prev.full_name || incomingName,
      email: prev.email || incomingEmail,
      intent: nextIntent,
      source_post_id: prev.source_post_id ?? params.sourcePostId ?? null,
    };

    if (capturedEmail) {
      await dispatchWorkspaceWebhook(admin, {
        workspaceId: params.workspaceId,
        event: "lead.captured",
        payload,
      });
    }
    if (becameHot) {
      await dispatchWorkspaceWebhook(admin, {
        workspaceId: params.workspaceId,
        event: "lead.hot",
        payload,
      });
    }

    return { id: prev.id, capturedEmail, becameHot };
  }

  const insertRes = await admin
    .from("leads")
    .insert({
      workspace_id: params.workspaceId,
      ig_handle: normalizedHandle,
      conversation_id: params.conversationId ?? null,
      source_post_id: params.sourcePostId ?? null,
      full_name: incomingName,
      email: incomingEmail,
      intent: params.intent,
    })
    .select("id")
    .single();

  if (insertRes.error || !insertRes.data) {
    if (insertRes.error?.code === "23505") {
      // Retry as update so concurrent inserts never drop email or hot intent webhooks.
      return upsertLeadFromInteraction(admin, params);
    }
    return { id: null, capturedEmail: false, becameHot: false };
  }

  const capturedEmail = Boolean(incomingEmail);
  const becameHot = params.intent === "hot";
  const payload = {
    id: insertRes.data.id,
    ig_handle: normalizedHandle,
    full_name: incomingName,
    email: incomingEmail,
    intent: params.intent,
    source_post_id: params.sourcePostId ?? null,
  };

  if (capturedEmail) {
    await dispatchWorkspaceWebhook(admin, {
      workspaceId: params.workspaceId,
      event: "lead.captured",
      payload,
    });
  }
  if (becameHot) {
    await dispatchWorkspaceWebhook(admin, {
      workspaceId: params.workspaceId,
      event: "lead.hot",
      payload,
    });
  }

  return { id: insertRes.data.id, capturedEmail, becameHot };
}
