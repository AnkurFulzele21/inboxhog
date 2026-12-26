import { getActiveWorkspaceContext } from "@/lib/supabase/workspace";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getSelectedAccountId } from "@/lib/active-account";
import {
  RealtimeInbox,
  type InboxCannedResponse,
  type InboxConversation,
  type InboxLabel,
  type InboxLabelLink,
  type InboxLead,
  type InboxMessage,
  type InboxPlaybookSummary,
} from "@/components/dashboard/RealtimeInbox";

const BASE_CONV_SELECT =
  "id, social_account_id, playbook_id, source_post_id, participant_external_id, participant_handle, ai_paused, last_inbound_at, last_message_preview, unread_count, updated_at";
const FULL_CONV_SELECT = `${BASE_CONV_SELECT}, is_favorite, is_completed, reminder_at, reminder_note`;

export default async function InboxPage() {
  const { context } = await getActiveWorkspaceContext();

  let conversations: InboxConversation[] = [];
  const draftCounts: Record<string, number> = {};
  let initialMessages: InboxMessage[] = [];
  let initialLeads: InboxLead[] = [];
  let initialPlaybooks: InboxPlaybookSummary[] = [];
  let initialCanned: InboxCannedResponse[] = [];
  let initialLabels: InboxLabel[] = [];
  let initialLabelLinks: InboxLabelLink[] = [];
  let migrationRequired = false;

  if (context) {
    const supabase = await createSupabaseServerClient();
    const selectedAccountId = await getSelectedAccountId(context.workspaceId);

    let convFullQuery = supabase
      .from("conversations")
      .select(FULL_CONV_SELECT)
      .eq("workspace_id", context.workspaceId)
      .order("updated_at", { ascending: false })
      .limit(50);
    if (selectedAccountId) {
      convFullQuery = convFullQuery.eq("social_account_id", selectedAccountId);
    }

    const [
      convFullRes,
      draftRes,
      leadsRes,
      pbRes,
      cannedRes,
      labelsRes,
      labelLinksRes,
    ] = await Promise.all([
      convFullQuery,
      supabase
        .from("messages")
        .select("conversation_id")
        .eq("workspace_id", context.workspaceId)
        .eq("delivery_state", "draft_pending"),
      supabase
        .from("leads")
        .select("id, ig_handle, full_name, email, intent, notes")
        .eq("workspace_id", context.workspaceId)
        .order("updated_at", { ascending: false })
        .limit(200),
      supabase
        .from("playbooks")
        .select("id, name, safety_mode")
        .eq("workspace_id", context.workspaceId),
      supabase
        .from("canned_responses")
        .select("id, title, shortcut, body")
        .eq("workspace_id", context.workspaceId)
        .order("created_at", { ascending: false })
        .limit(50),
      supabase
        .from("inbox_labels")
        .select("id, name, color")
        .eq("workspace_id", context.workspaceId)
        .order("name", { ascending: true }),
      supabase
        .from("conversation_label_links")
        .select("conversation_id, label_id")
        .eq("workspace_id", context.workspaceId)
        .limit(5000),
    ]);

    if (
      convFullRes.error &&
      (convFullRes.error.code === "42703" || convFullRes.error.code === "PGRST204")
    ) {
      migrationRequired = true;
      let convBaseQuery = supabase
        .from("conversations")
        .select(BASE_CONV_SELECT)
        .eq("workspace_id", context.workspaceId)
        .order("updated_at", { ascending: false })
        .limit(50);
      if (selectedAccountId) {
        convBaseQuery = convBaseQuery.eq("social_account_id", selectedAccountId);
      }
      const convBaseRes = await convBaseQuery;
      conversations = (convBaseRes.data ?? []) as InboxConversation[];
    } else if (!convFullRes.error) {
      conversations = (convFullRes.data ?? []) as InboxConversation[];
    }

    const allowedConvIds = new Set(conversations.map((c) => c.id));
    const allowedHandles = new Set(
      conversations
        .map((c) => (c.participant_handle ?? "").replace(/^@+/, "").trim().toLowerCase())
        .filter(Boolean)
    );

    initialLeads = selectedAccountId
      ? ((leadsRes.data ?? []) as InboxLead[]).filter((l) =>
          allowedHandles.has((l.ig_handle ?? "").replace(/^@+/, "").trim().toLowerCase())
        )
      : ((leadsRes.data ?? []) as InboxLead[]);
    initialPlaybooks = (pbRes.data ?? []) as InboxPlaybookSummary[];
    if (
      cannedRes.error?.code === "42P01" ||
      cannedRes.error?.code === "PGRST205" ||
      labelsRes.error?.code === "42P01" ||
      labelsRes.error?.code === "PGRST205" ||
      labelLinksRes.error?.code === "42P01" ||
      labelLinksRes.error?.code === "PGRST205"
    ) {
      migrationRequired = true;
    }
    if (!cannedRes.error && cannedRes.data) {
      initialCanned = cannedRes.data as InboxCannedResponse[];
    }
    if (!labelsRes.error && labelsRes.data) {
      initialLabels = labelsRes.data as InboxLabel[];
    }
    if (!labelLinksRes.error && labelLinksRes.data) {
      initialLabelLinks = labelLinksRes.data as InboxLabelLink[];
    }

    for (const row of draftRes.data ?? []) {
      if (selectedAccountId && !allowedConvIds.has(row.conversation_id)) continue;
      draftCounts[row.conversation_id] = (draftCounts[row.conversation_id] ?? 0) + 1;
    }

    // Preload the first thread's messages on the server so Inbox renders full on frame 1.
    const firstId = conversations[0]?.id;
    if (firstId) {
      const msgRes = await supabase
        .from("messages")
        .select(
          "id, conversation_id, direction, delivery_state, body, is_ai_generated, is_echo, external_message_id, error_message, created_at"
        )
        .eq("workspace_id", context.workspaceId)
        .eq("conversation_id", firstId)
        .order("created_at", { ascending: false })
        .limit(200);

      initialMessages = (msgRes.data ?? []).reverse().map((m) => ({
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
  }

  if (!context) {
    return (
      <div className="p-8">
        <div className="rounded-xl border border-[#E4E7EC] bg-white p-10 text-center text-sm text-[#525866]">
          Workspace inbox is still initializing. Please refresh shortly.
        </div>
      </div>
    );
  }

  return (
    <div className="flex h-full flex-col">
      <div className="min-h-0 flex-1">
        <RealtimeInbox
          workspaceId={context.workspaceId}
          initialConversations={conversations}
          initialDraftCounts={draftCounts}
          initialSelectedId={conversations[0]?.id ?? ""}
          initialMessages={initialMessages}
          initialLeads={initialLeads}
          initialPlaybooks={initialPlaybooks}
          initialCanned={initialCanned}
          initialLabels={initialLabels}
          initialLabelLinks={initialLabelLinks}
        />
      </div>
    </div>
  );
}
