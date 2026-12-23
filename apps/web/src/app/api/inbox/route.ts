import { z } from "zod";
import { NextRequest, NextResponse } from "next/server";
import { getActiveWorkspaceContext } from "@/lib/supabase/workspace";
import { createSupabaseServerClient } from "@/lib/supabase/server";

const UuidSchema = z.string().uuid();

export async function GET(request: NextRequest) {
  const { authenticated, context } = await getActiveWorkspaceContext();
  if (!authenticated || !context) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  }

  const params = request.nextUrl.searchParams;
  const filter = params.get("filter")?.trim().toLowerCase() ?? "all";
  const conversationId = params.get("conversationId")?.trim() ?? "";

  const supabase = await createSupabaseServerClient();

  let convQuery = supabase
    .from("conversations")
    .select(
      "id, social_account_id, playbook_id, source_post_id, participant_external_id, participant_handle, participant_avatar_url, ai_paused, last_inbound_at, last_message_preview, unread_count, updated_at"
    )
    .eq("workspace_id", context.workspaceId)
    .order("updated_at", { ascending: false })
    .limit(50);

  if (filter === "unread") {
    convQuery = convQuery.gt("unread_count", 0);
  } else if (filter === "paused") {
    convQuery = convQuery.eq("ai_paused", true);
  }

  const [convRes, draftsRes] = await Promise.all([
    convQuery,
    supabase
      .from("messages")
      .select("conversation_id")
      .eq("workspace_id", context.workspaceId)
      .eq("delivery_state", "draft_pending"),
  ]);

  if (convRes.error) {
    return NextResponse.json(
      { error: "Failed to load conversations." },
      { status: 500 }
    );
  }

  const draftCountsByConversation: Record<string, number> = {};
  for (const row of draftsRes.data ?? []) {
    draftCountsByConversation[row.conversation_id] =
      (draftCountsByConversation[row.conversation_id] ?? 0) + 1;
  }

  let conversations = convRes.data ?? [];
  if (filter === "drafts") {
    conversations = conversations.filter(
      (c) => (draftCountsByConversation[c.id] ?? 0) > 0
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
        { status: 400 }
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
      .limit(200);

    if (msgRes.error) {
      return NextResponse.json(
        { error: "Failed to load messages." },
        { status: 500 }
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

  return NextResponse.json({
    conversations,
    draftCountsByConversation,
    messages,
  });
}
