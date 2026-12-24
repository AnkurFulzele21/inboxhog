import { getEnvReadiness } from "@/lib/env";
import { getActiveWorkspaceContext } from "@/lib/supabase/workspace";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import {
  DashboardOverviewClient,
  type OverviewAccount,
  type OverviewLead,
  type OverviewPlaybook,
  type OverviewPost,
} from "@/components/dashboard/DashboardOverviewClient";

export default async function DashboardOverviewPage() {
  const env = getEnvReadiness();
  const { context } = await getActiveWorkspaceContext();

  let inboundCaught = 0;
  let dmsSent = 0;
  let emailsCaptured = 0;
  let hotLeads = 0;
  let pendingDrafts = 0;
  let failedPosts = 0;
  let activePlaybookCount = 0;
  let connectedAccounts: OverviewAccount[] = [];
  let playbooks: OverviewPlaybook[] = [];
  let upcomingPosts: OverviewPost[] = [];
  let recentLeads: OverviewLead[] = [];

  if (context) {
    const supabase = await createSupabaseServerClient();
    const [
      inRes,
      outRes,
      emailRes,
      hotRes,
      draftRes,
      failRes,
      activePbCountRes,
      acctRes,
      pbRes,
      postRes,
      leadRes,
    ] = await Promise.all([
      supabase
        .from("messages")
        .select("id", { count: "exact", head: true })
        .eq("workspace_id", context.workspaceId)
        .eq("direction", "inbound"),
      supabase
        .from("messages")
        .select("id", { count: "exact", head: true })
        .eq("workspace_id", context.workspaceId)
        .eq("direction", "outbound")
        .eq("delivery_state", "sent"),
      supabase
        .from("leads")
        .select("id", { count: "exact", head: true })
        .eq("workspace_id", context.workspaceId)
        .not("email", "is", null),
      supabase
        .from("leads")
        .select("id", { count: "exact", head: true })
        .eq("workspace_id", context.workspaceId)
        .eq("intent", "hot"),
      supabase
        .from("messages")
        .select("id", { count: "exact", head: true })
        .eq("workspace_id", context.workspaceId)
        .eq("delivery_state", "draft_pending"),
      supabase
        .from("scheduled_posts")
        .select("id", { count: "exact", head: true })
        .eq("workspace_id", context.workspaceId)
        .eq("status", "failed"),
      supabase
        .from("playbooks")
        .select("id", { count: "exact", head: true })
        .eq("workspace_id", context.workspaceId)
        .eq("is_active", true),
      supabase
        .from("social_accounts")
        .select("id, handle, token_expires_at")
        .eq("workspace_id", context.workspaceId)
        .eq("is_active", true)
        .order("created_at", { ascending: false }),
      supabase
        .from("playbooks")
        .select("id, name, trigger_type, trigger_keywords, safety_mode, is_active")
        .eq("workspace_id", context.workspaceId)
        .order("created_at", { ascending: false })
        .limit(5),
      supabase
        .from("scheduled_posts")
        .select("id, caption, status, scheduled_for, playbook_id")
        .eq("workspace_id", context.workspaceId)
        .in("status", ["scheduled", "publishing"])
        .gte("scheduled_for", new Date().toISOString())
        .order("scheduled_for", { ascending: true })
        .limit(5),
      supabase
        .from("leads")
        .select("id, ig_handle, full_name, email, intent, created_at")
        .eq("workspace_id", context.workspaceId)
        .order("created_at", { ascending: false })
        .limit(5),
    ]);

    inboundCaught = inRes.count ?? 0;
    dmsSent = outRes.count ?? 0;
    emailsCaptured = emailRes.count ?? 0;
    hotLeads = hotRes.count ?? 0;
    pendingDrafts = draftRes.count ?? 0;
    failedPosts = failRes.count ?? 0;
    activePlaybookCount = activePbCountRes.count ?? 0;
    connectedAccounts = (acctRes.data ?? []) as OverviewAccount[];
    playbooks = (pbRes.data ?? []) as OverviewPlaybook[];
    upcomingPosts = (postRes.data ?? []) as OverviewPost[];
    recentLeads = (leadRes.data ?? []) as OverviewLead[];
  }

  const checklist = [
    { label: "Encryption key (AES-256-GCM)", ready: env.encryptionKey },
    { label: "Supabase Postgres & Auth", ready: env.supabase.ready },
    { label: "Meta Instagram Dev App", ready: env.meta.ready },
    { label: "Upstash QStash queues", ready: env.qstash.ready },
    { label: "Cloudflare R2 storage", ready: env.r2.ready },
    { label: "AI Provider key", ready: env.ai.ready },
    { label: "Dodo Payments billing", ready: env.dodoPayments.ready },
  ];

  return (
    <DashboardOverviewClient
      workspaceName={context?.workspaceName ?? "InboxHog"}
      inboundCaught={inboundCaught}
      dmsSent={dmsSent}
      emailsCaptured={emailsCaptured}
      hotLeads={hotLeads}
      pendingDrafts={pendingDrafts}
      failedPosts={failedPosts}
      activePlaybookCount={activePlaybookCount}
      connectedAccounts={connectedAccounts}
      playbooks={playbooks}
      upcomingPosts={upcomingPosts}
      recentLeads={recentLeads}
      checklist={checklist}
    />
  );
}
