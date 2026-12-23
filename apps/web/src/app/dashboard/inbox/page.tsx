import { getActiveWorkspaceContext } from "@/lib/supabase/workspace";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import {
  RealtimeInbox,
  type InboxConversation,
} from "@/components/dashboard/RealtimeInbox";

export default async function InboxPage() {
  const { context } = await getActiveWorkspaceContext();

  let conversations: InboxConversation[] = [];
  const draftCounts: Record<string, number> = {};

  if (context) {
    const supabase = await createSupabaseServerClient();
    const [convRes, draftRes] = await Promise.all([
      supabase
        .from("conversations")
        .select(
          "id, social_account_id, playbook_id, source_post_id, participant_external_id, participant_handle, ai_paused, last_inbound_at, last_message_preview, unread_count, updated_at"
        )
        .eq("workspace_id", context.workspaceId)
        .order("updated_at", { ascending: false })
        .limit(50),
      supabase
        .from("messages")
        .select("conversation_id")
        .eq("workspace_id", context.workspaceId)
        .eq("delivery_state", "draft_pending"),
    ]);

    conversations = (convRes.data ?? []) as InboxConversation[];
    for (const row of draftRes.data ?? []) {
      draftCounts[row.conversation_id] = (draftCounts[row.conversation_id] ?? 0) + 1;
    }
  }

  return (
    <div>
      <p className="font-mono text-xs uppercase tracking-[0.12em] text-[#60A5FA]">
        Phase 4 · Realtime 3-Pane Inbox
      </p>
      <h1 className="font-display mt-2 text-3xl font-medium tracking-[-0.03em] text-white">
        Inbox
      </h1>
      <p className="mt-1.5 max-w-2xl text-sm text-[#94A3B8]">
        Live Instagram DM threads powered by Supabase Realtime, 24-hour Meta reply timers, Draft &amp; Approve banner, and automatic AI pause on human reply.
      </p>

      <div className="mt-6">
        {context ? (
          <RealtimeInbox
            workspaceId={context.workspaceId}
            initialConversations={conversations}
            initialDraftCounts={draftCounts}
          />
        ) : (
          <div className="rounded-2xl border border-white/10 bg-[#121620] p-10 text-center text-sm text-[#94A3B8]">
            Workspace setup pending migration.
          </div>
        )}
      </div>
    </div>
  );
}
