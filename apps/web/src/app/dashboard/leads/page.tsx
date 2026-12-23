import { getActiveWorkspaceContext } from "@/lib/supabase/workspace";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import {
  LeadsCrmClient,
  type LeadRow,
} from "@/components/dashboard/LeadsCrmClient";

export default async function LeadsPage() {
  const { context } = await getActiveWorkspaceContext();
  let leads: LeadRow[] = [];

  if (context) {
    const supabase = await createSupabaseServerClient();
    const { data } = await supabase
      .from("leads")
      .select("id, ig_handle, full_name, email, intent, notes, source_post_id, created_at")
      .eq("workspace_id", context.workspaceId)
      .order("created_at", { ascending: false })
      .limit(200);
    leads = (data ?? []) as LeadRow[];
  }

  return (
    <div>
      <p className="font-mono text-xs uppercase tracking-[0.12em] text-[#60A5FA]">
        Phase 4 · Leads CRM
      </p>
      <h1 className="font-display mt-2 text-3xl font-medium tracking-[-0.03em] text-white">
        Leads
      </h1>
      <p className="mt-1.5 max-w-2xl text-sm text-[#94A3B8]">
        Every captured handle, email, name, intent score (Hot / Warm / Cold), source Reel, and formula-safe CSV/JSON export.
      </p>

      <div className="mt-6">
        <LeadsCrmClient initialLeads={leads} />
      </div>
    </div>
  );
}
