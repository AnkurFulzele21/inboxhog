import { getActiveWorkspaceContext } from "@/lib/supabase/workspace";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getSelectedAccountId } from "@/lib/active-account";
import {
  LeadsCrmClient,
  type ContactTagRow,
  type LeadRow,
  type LeadTagLinkRow,
} from "@/components/dashboard/LeadsCrmClient";

const BASE_SELECT =
  "id, ig_handle, full_name, email, intent, notes, source_post_id, created_at";
const FULL_SELECT = `${BASE_SELECT}, status, automations_paused, conversation_id`;

export default async function LeadsPage() {
  const { context } = await getActiveWorkspaceContext();
  let leads: LeadRow[] = [];
  let tags: ContactTagRow[] = [];
  let tagLinks: LeadTagLinkRow[] = [];
  let migrationRequired = false;

  if (context) {
    const supabase = await createSupabaseServerClient();
    const selectedAccountId = await getSelectedAccountId(context.workspaceId);
    const [fullRes, tagsRes, linksRes, convScopeRes, postScopeRes] = await Promise.all([
      supabase
        .from("leads")
        .select(FULL_SELECT)
        .eq("workspace_id", context.workspaceId)
        .order("created_at", { ascending: false })
        .limit(200),
      supabase
        .from("contact_tags")
        .select("id, name, color")
        .eq("workspace_id", context.workspaceId)
        .order("name", { ascending: true }),
      supabase
        .from("lead_tag_links")
        .select("lead_id, tag_id")
        .eq("workspace_id", context.workspaceId)
        .limit(5000),
      selectedAccountId
        ? supabase
            .from("conversations")
            .select("id, participant_handle")
            .eq("workspace_id", context.workspaceId)
            .eq("social_account_id", selectedAccountId)
            .limit(2000)
        : Promise.resolve({ data: [], error: null }),
      selectedAccountId
        ? supabase
            .from("scheduled_posts")
            .select("id")
            .eq("workspace_id", context.workspaceId)
            .eq("social_account_id", selectedAccountId)
            .limit(2000)
        : Promise.resolve({ data: [], error: null }),
    ]);

    let rawLeads: Array<LeadRow & { conversation_id?: string | null }> = [];
    if (
      fullRes.error &&
      (fullRes.error.code === "42703" || fullRes.error.code === "PGRST204")
    ) {
      migrationRequired = true;
      const baseRes = await supabase
        .from("leads")
        .select(BASE_SELECT)
        .eq("workspace_id", context.workspaceId)
        .order("created_at", { ascending: false })
        .limit(200);
      rawLeads = ((baseRes.data ?? []) as Array<Omit<LeadRow, "status" | "automations_paused">>).map(
        (l) => ({
          ...l,
          status: "subscribed",
          automations_paused: false,
        })
      );
    } else if (!fullRes.error) {
      rawLeads = (fullRes.data ?? []) as Array<LeadRow & { conversation_id?: string | null }>;
    }

    if (selectedAccountId) {
      const convIds = new Set((convScopeRes.data ?? []).map((c) => c.id));
      const handles = new Set(
        (convScopeRes.data ?? [])
          .map((c) => (c.participant_handle ?? "").replace(/^@+/, "").trim().toLowerCase())
          .filter(Boolean)
      );
      const postIds = new Set((postScopeRes.data ?? []).map((p) => p.id));
      leads = rawLeads
        .filter((l) => {
          const h = (l.ig_handle ?? "").replace(/^@+/, "").trim().toLowerCase();
          return (
            (l.conversation_id && convIds.has(l.conversation_id)) ||
            (l.source_post_id && postIds.has(l.source_post_id)) ||
            (h && handles.has(h))
          );
        })
        .map(({ conversation_id: _cid, ...rest }) => rest);
    } else {
      leads = rawLeads.map(({ conversation_id: _cid, ...rest }) => rest);
    }

    if (
      tagsRes.error?.code === "42P01" ||
      tagsRes.error?.code === "PGRST205" ||
      linksRes.error?.code === "42P01" ||
      linksRes.error?.code === "PGRST205"
    ) {
      migrationRequired = true;
    } else {
      tags = (tagsRes.data ?? []) as ContactTagRow[];
      tagLinks = (linksRes.data ?? []) as LeadTagLinkRow[];
    }
  }

  return (
    <div className="space-y-5">
      <h1 className="font-display text-[clamp(1.6rem,2.4vw,2rem)] font-semibold tracking-[-0.03em] text-[#0B0D12]">
        Contacts{" "}
        <span className="font-editorial-serif font-normal italic text-[#1D4ED8]">
          CRM
        </span>
      </h1>

      <LeadsCrmClient
        initialLeads={leads}
        initialTags={tags}
        initialTagLinks={tagLinks}
        migrationRequired={migrationRequired}
      />
    </div>
  );
}
