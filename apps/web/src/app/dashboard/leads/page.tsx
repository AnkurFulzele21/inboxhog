import { getActiveWorkspaceContext } from "@/lib/supabase/workspace";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import {
  LeadsCrmClient,
  type ContactTagRow,
  type LeadRow,
  type LeadTagLinkRow,
} from "@/components/dashboard/LeadsCrmClient";

const BASE_SELECT =
  "id, ig_handle, full_name, email, intent, notes, source_post_id, created_at";
const FULL_SELECT = `${BASE_SELECT}, status, automations_paused`;

export default async function LeadsPage() {
  const { context } = await getActiveWorkspaceContext();
  let leads: LeadRow[] = [];
  let tags: ContactTagRow[] = [];
  let tagLinks: LeadTagLinkRow[] = [];
  let migrationRequired = false;

  if (context) {
    const supabase = await createSupabaseServerClient();
    const [fullRes, tagsRes, linksRes] = await Promise.all([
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
    ]);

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
      leads = ((baseRes.data ?? []) as Array<Omit<LeadRow, "status" | "automations_paused">>).map(
        (l) => ({
          ...l,
          status: "subscribed",
          automations_paused: false,
        })
      );
    } else if (!fullRes.error) {
      leads = (fullRes.data ?? []) as LeadRow[];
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
