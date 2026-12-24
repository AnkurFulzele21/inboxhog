import { z } from "zod";
import { NextRequest, NextResponse } from "next/server";
import { getActiveWorkspaceContext } from "@/lib/supabase/workspace";
import { createSupabaseServerClient } from "@/lib/supabase/server";

const UuidSchema = z.string().uuid();

const NO_STORE = { "Cache-Control": "no-store" };

function timingHeaders(startedAt: number): Record<string, string> {
  const dur = Math.max(0, performance.now() - startedAt).toFixed(1);
  return { ...NO_STORE, "Server-Timing": `total;dur=${dur}` };
}

const BASE_CONV_SELECT =
  "id, social_account_id, playbook_id, source_post_id, participant_external_id, participant_handle, participant_avatar_url, ai_paused, last_inbound_at, last_message_preview, unread_count, updated_at";
const FULL_CONV_SELECT = `${BASE_CONV_SELECT}, is_favorite, is_completed, reminder_at, reminder_note`;

export async function GET(request: NextRequest) {
  const startedAt = performance.now();
  const { authenticated, context } = await getActiveWorkspaceContext();
  if (!authenticated || !context) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 401, headers: NO_STORE });
  }

  const params = request.nextUrl.searchParams;
  const filter = params.get("filter")?.trim().toLowerCase() ?? "all";
  const conversationId = params.get("conversationId")?.trim() ?? "";
  const messagesOnly = params.get("messagesOnly") === "1";

  const supabase = await createSupabaseServerClient();

  // Fast path for 1-RTT thread switching inside RealtimeInbox.
  if (messagesOnly && !conversationId) {
    return NextResponse.json(
      { error: "conversationId is required when messagesOnly=1." },
      { status: 400, headers: NO_STORE }
    );
  }
  if (messagesOnly && conversationId) {
    if (!UuidSchema.safeParse(conversationId).success) {
      return NextResponse.json(
        { error: "Invalid conversationId." },
        { status: 400, headers: NO_STORE }
      );
    }
    const msgRes = await supabase
      .from("messages")
      .select(
        "id, conversation_id, direction, delivery_state, body, external_message_id, is_ai_generated, is_echo, error_message, created_at"
      )
      .eq("workspace_id", context.workspaceId)
      .eq("conversation_id", conversationId)
      .order("created_at", { ascending: false })
      .order("id", { ascending: false })
      .limit(200);

    if (msgRes.error) {
      return NextResponse.json(
        { error: "Failed to load messages." },
        { status: 500, headers: NO_STORE }
      );
    }
    const fastMessages = (msgRes.data ?? []).reverse().map((m) => ({
      id: m.id,
      conversation_id: m.conversation_id,
      direction: m.direction,
      delivery_state: m.delivery_state,
      body: m.body,
      is_ai_generated: m.is_ai_generated,
      is_echo: m.is_echo,
      is_comment_draft: Boolean(
        m.external_message_id?.startsWith("draft:comment:")
      ),
      error_message: m.error_message,
      created_at: m.created_at,
    }));
    return NextResponse.json(
      { messages: fastMessages },
      { status: 200, headers: timingHeaders(startedAt) }
    );
  }

  const buildConvQuery = (cols: string) => {
    let q = supabase
      .from("conversations")
      .select(cols)
      .eq("workspace_id", context.workspaceId)
      .order("updated_at", { ascending: false })
      .limit(50);
    if (filter === "unread") q = q.gt("unread_count", 0);
    else if (filter === "paused") q = q.eq("ai_paused", true);
    return q;
  };

  const [convFullRes, draftsRes] = await Promise.all([
    buildConvQuery(FULL_CONV_SELECT),
    supabase
      .from("messages")
      .select("conversation_id")
      .eq("workspace_id", context.workspaceId)
      .eq("delivery_state", "draft_pending"),
  ]);

  let rawConvs: Array<Record<string, unknown>> = [];
  if (
    convFullRes.error &&
    (convFullRes.error.code === "42703" || convFullRes.error.code === "PGRST204")
  ) {
    const convBaseRes = await buildConvQuery(BASE_CONV_SELECT);
    if (convBaseRes.error) {
      return NextResponse.json(
        { error: "Failed to load conversations." },
        { status: 500, headers: NO_STORE }
      );
    }
    rawConvs = (convBaseRes.data ?? []) as unknown as Array<Record<string, unknown>>;
  } else if (convFullRes.error) {
    return NextResponse.json(
      { error: "Failed to load conversations." },
      { status: 500, headers: NO_STORE }
    );
  } else {
    rawConvs = (convFullRes.data ?? []) as unknown as Array<Record<string, unknown>>;
  }

  const draftCountsByConversation: Record<string, number> = {};
  for (const row of draftsRes.data ?? []) {
    draftCountsByConversation[row.conversation_id] =
      (draftCountsByConversation[row.conversation_id] ?? 0) + 1;
  }

  let conversations = rawConvs;
  if (filter === "drafts") {
    conversations = conversations.filter(
      (c) => (draftCountsByConversation[String(c.id)] ?? 0) > 0
    );
  }

  let messages: Array<{
    id: string;
    conversation_id: string;
    direction: string;
    delivery_state: string;
    body: string;
    is_ai_generated: boolean;
    is_echo: boolean;
    is_comment_draft: boolean;
    error_message: string | null;
    created_at: string;
  }> = [];

  if (conversationId) {
    if (!UuidSchema.safeParse(conversationId).success) {
      return NextResponse.json(
        { error: "Invalid conversationId." },
        { status: 400, headers: NO_STORE }
      );
    }

    const msgRes = await supabase
      .from("messages")
      .select(
        "id, conversation_id, direction, delivery_state, body, external_message_id, is_ai_generated, is_echo, error_message, created_at"
      )
      .eq("workspace_id", context.workspaceId)
      .eq("conversation_id", conversationId)
      .order("created_at", { ascending: false })
      .order("id", { ascending: false })
      .limit(200);

    if (msgRes.error) {
      return NextResponse.json(
        { error: "Failed to load messages." },
        { status: 500, headers: NO_STORE }
      );
    }
    messages = (msgRes.data ?? []).reverse().map((m) => ({
      id: m.id,
      conversation_id: m.conversation_id,
      direction: m.direction,
      delivery_state: m.delivery_state,
      body: m.body,
      is_ai_generated: m.is_ai_generated,
      is_echo: m.is_echo,
      is_comment_draft: Boolean(
        m.external_message_id?.startsWith("draft:comment:")
      ),
      error_message: m.error_message,
      created_at: m.created_at,
    }));
  }

  return NextResponse.json(
    {
      conversations,
      draftCountsByConversation,
      messages,
    },
    { status: 200, headers: timingHeaders(startedAt) }
  );
}
