import { getActiveWorkspaceContext } from "@/lib/supabase/workspace";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getSelectedAccountId } from "@/lib/active-account";
import {
  DashboardOverviewClient,
  type OverviewAccount,
  type OverviewDailyPoint,
  type OverviewLead,
  type OverviewPlaybook,
  type OverviewPost,
} from "@/components/dashboard/DashboardOverviewClient";

const DAY_MS = 24 * 60 * 60 * 1000;

function toDayKey(date: Date): string {
  return date.toISOString().slice(0, 10);
}

export default async function DashboardOverviewPage() {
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
  let hasLoadError = false;

  const nowMs = Date.now();
  const dailySeries: OverviewDailyPoint[] = [];
  const dailyMap = new Map<string, OverviewDailyPoint>();
  for (let i = 59; i >= 0; i--) {
    const key = toDayKey(new Date(nowMs - i * DAY_MS));
    const entry: OverviewDailyPoint = {
      date: key,
      inbound: 0,
      dmsSent: 0,
      emails: 0,
      hotLeads: 0,
    };
    dailySeries.push(entry);
    dailyMap.set(key, entry);
  }

  const last14Keys = dailySeries.slice(-14).map((d) => d.date);
  const last14Index = new Map(last14Keys.map((k, i) => [k, i]));
  const accountActivity: Record<string, number[]> = {};
  const playbookCounts: Record<string, number> = {};

  if (context) {
    const supabase = await createSupabaseServerClient();
    const selectedAccountId = await getSelectedAccountId(context.workspaceId);
    const sixtyDaysAgoIso = new Date(nowMs - 60 * DAY_MS).toISOString();

    let convScopeQuery = supabase
      .from("conversations")
      .select("id, playbook_id, social_account_id, participant_handle")
      .eq("workspace_id", context.workspaceId)
      .order("updated_at", { ascending: false })
      .limit(2000);
    if (selectedAccountId) {
      convScopeQuery = convScopeQuery.eq("social_account_id", selectedAccountId);
    }

    let postScopeQuery = supabase
      .from("scheduled_posts")
      .select("id")
      .eq("workspace_id", context.workspaceId)
      .limit(2000);
    if (selectedAccountId) {
      postScopeQuery = postScopeQuery.eq("social_account_id", selectedAccountId);
    }

    const [
      acctRes,
      pbRes,
      postRes,
      convsRes,
      postScopeRes,
      activePbCountRes,
      failRes,
      messages60dRes,
      leads60dRes,
    ] = await Promise.all([
      selectedAccountId
        ? supabase
            .from("social_accounts")
            .select("id, handle, token_expires_at, is_hidden")
            .eq("workspace_id", context.workspaceId)
            .eq("is_active", true)
            .eq("id", selectedAccountId)
            .order("created_at", { ascending: false })
        : supabase
            .from("social_accounts")
            .select("id, handle, token_expires_at, is_hidden")
            .eq("workspace_id", context.workspaceId)
            .eq("is_active", true)
            .order("created_at", { ascending: false }),
      selectedAccountId
        ? supabase
            .from("playbooks")
            .select("id, name, trigger_type, trigger_keywords, safety_mode, is_active")
            .eq("workspace_id", context.workspaceId)
            .eq("social_account_id", selectedAccountId)
            .order("created_at", { ascending: false })
            .limit(6)
        : supabase
            .from("playbooks")
            .select("id, name, trigger_type, trigger_keywords, safety_mode, is_active")
            .eq("workspace_id", context.workspaceId)
            .order("created_at", { ascending: false })
            .limit(6),
      selectedAccountId
        ? supabase
            .from("scheduled_posts")
            .select("id, caption, status, scheduled_for, playbook_id")
            .eq("workspace_id", context.workspaceId)
            .eq("social_account_id", selectedAccountId)
            .in("status", ["scheduled", "publishing"])
            .gte("scheduled_for", new Date(nowMs).toISOString())
            .order("scheduled_for", { ascending: true })
            .limit(5)
        : supabase
            .from("scheduled_posts")
            .select("id, caption, status, scheduled_for, playbook_id")
            .eq("workspace_id", context.workspaceId)
            .in("status", ["scheduled", "publishing"])
            .gte("scheduled_for", new Date(nowMs).toISOString())
            .order("scheduled_for", { ascending: true })
            .limit(5),
      convScopeQuery,
      selectedAccountId ? postScopeQuery : Promise.resolve({ data: [], error: null }),
      selectedAccountId
        ? supabase
            .from("playbooks")
            .select("id", { count: "exact", head: true })
            .eq("workspace_id", context.workspaceId)
            .eq("social_account_id", selectedAccountId)
            .eq("is_active", true)
        : supabase
            .from("playbooks")
            .select("id", { count: "exact", head: true })
            .eq("workspace_id", context.workspaceId)
            .eq("is_active", true),
      selectedAccountId
        ? supabase
            .from("scheduled_posts")
            .select("id", { count: "exact", head: true })
            .eq("workspace_id", context.workspaceId)
            .eq("social_account_id", selectedAccountId)
            .eq("status", "failed")
        : supabase
            .from("scheduled_posts")
            .select("id", { count: "exact", head: true })
            .eq("workspace_id", context.workspaceId)
            .eq("status", "failed"),
      supabase
        .from("messages")
        .select("direction, delivery_state, created_at, conversation_id")
        .eq("workspace_id", context.workspaceId)
        .gte("created_at", sixtyDaysAgoIso)
        .order("created_at", { ascending: false })
        .limit(5000),
      supabase
        .from("leads")
        .select("id, ig_handle, email, intent, created_at, conversation_id, source_post_id")
        .eq("workspace_id", context.workspaceId)
        .order("created_at", { ascending: false })
        .limit(2000),
    ]);

    const queryErrors = [
      failRes.error,
      activePbCountRes.error,
      pbRes.error,
      postRes.error,
      messages60dRes.error,
      leads60dRes.error,
      convsRes.error,
    ].filter(Boolean);
    if (queryErrors.length > 0) {
      hasLoadError = true;
      console.error("[dashboard] overview query errors:", queryErrors.map((e) => e?.code ?? "unknown"));
    }

    if (acctRes.error) {
      const baseQuery = supabase
        .from("social_accounts")
        .select("id, handle, token_expires_at")
        .eq("workspace_id", context.workspaceId)
        .eq("is_active", true)
        .order("created_at", { ascending: false });
      const baseAcctRes = selectedAccountId
        ? await baseQuery.eq("id", selectedAccountId)
        : await baseQuery;
      if (baseAcctRes.error) {
        hasLoadError = true;
        console.error("[dashboard] social_accounts fallback error:", baseAcctRes.error.code ?? "unknown");
      } else {
        connectedAccounts = (baseAcctRes.data ?? []) as OverviewAccount[];
      }
    } else {
      connectedAccounts = ((acctRes.data ?? []) as Array<OverviewAccount & { is_hidden?: boolean }>)
        .filter((a) => !a.is_hidden)
        .map(({ id, handle, token_expires_at }) => ({ id, handle, token_expires_at }));
    }

    const allowedConvIds = new Set<string>();
    const allowedHandles = new Set<string>();
    const allowedPostIds = new Set<string>();
    const convToAccount = new Map<string, string>();
    for (const conv of convsRes.data ?? []) {
      if (conv.id) {
        allowedConvIds.add(conv.id);
        if (conv.social_account_id) {
          convToAccount.set(conv.id, conv.social_account_id);
        }
      }
      if (conv.participant_handle) {
        allowedHandles.add(conv.participant_handle.replace(/^@+/, "").trim().toLowerCase());
      }
      if (conv.playbook_id) {
        playbookCounts[conv.playbook_id] =
          (playbookCounts[conv.playbook_id] ?? 0) + 1;
      }
    }
    for (const p of postScopeRes.data ?? []) {
      if (p.id) allowedPostIds.add(p.id);
    }

    const filteredMessages = selectedAccountId
      ? (messages60dRes.data ?? []).filter(
          (m) => Boolean(m.conversation_id) && allowedConvIds.has(m.conversation_id!)
        )
      : (messages60dRes.data ?? []);

    const filteredLeads = selectedAccountId
      ? (leads60dRes.data ?? []).filter((l) => {
          const h = (l.ig_handle ?? "").replace(/^@+/, "").trim().toLowerCase();
          return (
            (l.conversation_id && allowedConvIds.has(l.conversation_id)) ||
            (l.source_post_id && allowedPostIds.has(l.source_post_id)) ||
            (h && allowedHandles.has(h))
          );
        })
      : (leads60dRes.data ?? []);

    // All-time counts when unfiltered; scoped counts when filtered to a single account
    if (!selectedAccountId) {
      const [inRes, outRes, emailRes, hotRes, draftRes] = await Promise.all([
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
          .not("email", "is", null)
          .neq("email", ""),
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
      ]);
      inboundCaught = inRes.count ?? 0;
      dmsSent = outRes.count ?? 0;
      emailsCaptured = emailRes.count ?? 0;
      hotLeads = hotRes.count ?? 0;
      pendingDrafts = draftRes.count ?? 0;
    } else {
      inboundCaught = filteredMessages.filter((m) => m.direction === "inbound").length;
      dmsSent = filteredMessages.filter(
        (m) => m.direction === "outbound" && m.delivery_state === "sent"
      ).length;
      pendingDrafts = filteredMessages.filter(
        (m) => m.delivery_state === "draft_pending"
      ).length;
      emailsCaptured = filteredLeads.filter((l) => Boolean(l.email?.trim())).length;
      hotLeads = filteredLeads.filter((l) => l.intent === "hot").length;
    }

    failedPosts = failRes.count ?? 0;
    activePlaybookCount = activePbCountRes.count ?? 0;
    playbooks = (pbRes.data ?? []) as OverviewPlaybook[];
    upcomingPosts = (postRes.data ?? []) as OverviewPost[];
    recentLeads = filteredLeads.slice(0, 6).map((l) => ({
      id: l.id,
      ig_handle: l.ig_handle,
      email: l.email,
      intent: l.intent,
      created_at: l.created_at,
    })) as OverviewLead[];

    for (const acct of connectedAccounts) {
      accountActivity[acct.id] = new Array<number>(14).fill(0);
    }

    for (const msg of filteredMessages) {
      const parsed = new Date(msg.created_at);
      if (Number.isNaN(parsed.getTime())) continue;
      const key = toDayKey(parsed);
      const bucket = dailyMap.get(key);
      if (!bucket) continue;

      if (msg.direction === "inbound") {
        bucket.inbound += 1;
      } else if (msg.direction === "outbound" && msg.delivery_state === "sent") {
        bucket.dmsSent += 1;
        const acctId = msg.conversation_id
          ? convToAccount.get(msg.conversation_id)
          : undefined;
        const dayIdx = last14Index.get(key);
        if (acctId && dayIdx !== undefined && accountActivity[acctId]) {
          accountActivity[acctId][dayIdx] += 1;
        }
      }
    }

    for (const lead of filteredLeads) {
      const parsed = new Date(lead.created_at);
      if (Number.isNaN(parsed.getTime())) continue;
      const bucket = dailyMap.get(toDayKey(parsed));
      if (!bucket) continue;

      if (lead.email && lead.email.trim()) {
        bucket.emails += 1;
      }
      if (lead.intent === "hot") {
        bucket.hotLeads += 1;
      }
    }
  }

  const greetingName =
    context?.workspaceName?.trim() ||
    context?.userFullName?.trim().split(/\s+/)[0] ||
    "InboxHog";

  return (
    <DashboardOverviewClient
      greetingName={greetingName}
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
      dailySeries={dailySeries}
      accountActivity={accountActivity}
      playbookCounts={playbookCounts}
      loadError={hasLoadError}
    />
  );
}
