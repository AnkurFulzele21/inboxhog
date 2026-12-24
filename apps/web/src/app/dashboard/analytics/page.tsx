import { getActiveWorkspaceContext } from "@/lib/supabase/workspace";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import {
  AnalyticsDashboardClient,
  type AnalyticsLeadRow,
  type AnalyticsMessageRow,
  type AnalyticsPlaybookRow,
} from "@/components/dashboard/AnalyticsDashboardClient";

export default async function AnalyticsPage() {
  const { context } = await getActiveWorkspaceContext();
  let messages: AnalyticsMessageRow[] = [];
  let leads: AnalyticsLeadRow[] = [];
  let playbooks: AnalyticsPlaybookRow[] = [];

  if (context) {
    const supabase = await createSupabaseServerClient();
    const ninetyDaysAgo = new Date(Date.now() - 90 * 24 * 60 * 60 * 1000).toISOString();

    const [msgRes, leadRes, pbRes, convRes] = await Promise.all([
      supabase
        .from("messages")
        .select("direction, delivery_state, created_at")
        .eq("workspace_id", context.workspaceId)
        .gte("created_at", ninetyDaysAgo)
        .order("created_at", { ascending: false })
        .limit(5000),
      supabase
        .from("leads")
        .select("intent, email, created_at")
        .eq("workspace_id", context.workspaceId)
        .gte("created_at", ninetyDaysAgo)
        .order("created_at", { ascending: false })
        .limit(2000),
      supabase
        .from("playbooks")
        .select("id, name, is_active, safety_mode")
        .eq("workspace_id", context.workspaceId)
        .order("created_at", { ascending: false }),
      supabase
        .from("conversations")
        .select("playbook_id, created_at")
        .eq("workspace_id", context.workspaceId)
        .not("playbook_id", "is", null)
        .gte("created_at", ninetyDaysAgo)
        .order("created_at", { ascending: false })
        .limit(5000),
    ]);

    messages = (msgRes.data ?? []) as AnalyticsMessageRow[];
    leads = (leadRes.data ?? []).map((l) => ({
      intent: l.intent as "hot" | "warm" | "cold",
      hasEmail: Boolean(l.email && l.email.trim()),
      created_at: l.created_at,
    }));

    const convCounts: Record<string, number> = {};
    for (const c of convRes.data ?? []) {
      if (c.playbook_id) {
        convCounts[c.playbook_id] = (convCounts[c.playbook_id] ?? 0) + 1;
      }
    }

    playbooks = (pbRes.data ?? []).map((pb) => ({
      id: pb.id,
      name: pb.name,
      is_active: pb.is_active,
      safety_mode: pb.safety_mode,
      conversations: convCounts[pb.id] ?? 0,
    }));
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-[clamp(1.7rem,2.8vw,2.15rem)] font-semibold tracking-[-0.03em] text-[#0B0D12]">
          Growth{" "}
          <span className="font-editorial-serif font-normal italic text-[#1D4ED8]">
            analytics
          </span>
        </h1>
        <p className="mt-1 max-w-2xl text-sm text-[#525866]">
          Track inbound Instagram engagement, delivered DMs, captured emails, and automation conversions — exportable anytime.
        </p>
      </div>

      <AnalyticsDashboardClient
        messages={messages}
        leads={leads}
        playbooks={playbooks}
      />
    </div>
  );
}
