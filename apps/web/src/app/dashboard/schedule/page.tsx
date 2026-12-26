import { getActiveWorkspaceContext } from "@/lib/supabase/workspace";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getSelectedAccountId } from "@/lib/active-account";
import { getEnvReadiness } from "@/lib/env";
import {
  SchedulePlaybookStudio,
  type StudioAccount,
  type StudioFolder,
  type StudioPlaybook,
  type StudioPost,
  type StudioTemplate,
} from "@/components/dashboard/SchedulePlaybookStudio";
import type { StudioSequence } from "@/components/dashboard/SequencesManagerTab";

const BASE_PB_SELECT =
  "id, social_account_id, name, trigger_type, trigger_keywords, public_reply_templates, opening_dm_template, ai_closer_goal, approved_links, safety_mode, is_active";
const MID_PB_SELECT = `${BASE_PB_SELECT}, folder_id, target_scope, target_media_id, follow_gate_enabled, follow_gate_message`;
const FULL_PB_SELECT = `${MID_PB_SELECT}, flow_config`;

export default async function SchedulePage(props: {
  searchParams: Promise<{
    tab?: string;
    newAutomation?: string;
    goal?: string;
    scope?: string;
    mediaId?: string;
    label?: string;
    accountId?: string;
  }>;
}) {
  const params = await props.searchParams;
  const rawTab = params.tab;
  const initialTab =
    rawTab === "calendar" || rawTab === "feed" || rawTab === "sequences"
      ? rawTab
      : "playbooks";

  const quickGoal: "send-link" | "ai-leads" | "link-and-ai" | null =
    params.goal === "send-link" ||
    params.goal === "ai-leads" ||
    params.goal === "link-and-ai"
      ? params.goal
      : null;
  const quickScope: "specific_post" | "any_post" | "next_post" =
    params.scope === "specific_post" ||
    params.scope === "any_post" ||
    params.scope === "next_post"
      ? params.scope
      : "any_post";
  const initialQuickStart =
    params.newAutomation === "1" && quickGoal
      ? {
          goal: quickGoal,
          scope: quickScope,
          accountId: typeof params.accountId === "string" ? params.accountId : "",
          mediaId: typeof params.mediaId === "string" ? params.mediaId : "",
          label: typeof params.label === "string" ? params.label : "",
        }
      : null;

  const { context } = await getActiveWorkspaceContext();
  const env = getEnvReadiness();

  let accounts: StudioAccount[] = [];
  let playbooks: StudioPlaybook[] = [];
  let posts: StudioPost[] = [];
  let folders: StudioFolder[] = [];
  let sequences: StudioSequence[] = [];
  let templates: StudioTemplate[] = [];
  let migrationRequired = false;

  if (context) {
    const supabase = await createSupabaseServerClient();
    const selectedAccountId = await getSelectedAccountId(context.workspaceId);

    let pbFullQuery = supabase
      .from("playbooks")
      .select(FULL_PB_SELECT)
      .eq("workspace_id", context.workspaceId)
      .order("created_at", { ascending: false });
    let postQuery = supabase
      .from("scheduled_posts")
      .select(
        "id, social_account_id, playbook_id, caption, status, scheduled_for, external_media_id, error_message, cover_object_key, publish_options"
      )
      .eq("workspace_id", context.workspaceId)
      .order("scheduled_for", { ascending: false })
      .limit(100);
    let seqQuery = supabase
      .from("automation_sequences")
      .select("id, social_account_id, name, is_active, steps, updated_at")
      .eq("workspace_id", context.workspaceId)
      .order("updated_at", { ascending: false })
      .limit(50);

    if (selectedAccountId) {
      pbFullQuery = pbFullQuery.eq("social_account_id", selectedAccountId);
      postQuery = postQuery.eq("social_account_id", selectedAccountId);
      seqQuery = seqQuery.eq("social_account_id", selectedAccountId);
    }

    const [acctRes, pbFullRes, postRes, folderRes, seqRes, tplRes] =
      await Promise.all([
        supabase
          .from("social_accounts")
          .select("id, handle, is_active")
          .eq("workspace_id", context.workspaceId)
          .eq("is_active", true)
          .order("created_at", { ascending: false }),
        pbFullQuery,
        postQuery,
        supabase
          .from("automation_folders")
          .select("id, name, created_at")
          .eq("workspace_id", context.workspaceId)
          .order("created_at", { ascending: false })
          .limit(50),
        seqQuery,
        supabase
          .from("user_templates")
          .select("id, name, description, share_slug, created_at")
          .eq("workspace_id", context.workspaceId)
          .order("created_at", { ascending: false })
          .limit(50),
      ]);

    const rawAccounts = (acctRes.data ?? []) as StudioAccount[];
    accounts = selectedAccountId
      ? [...rawAccounts].sort(
          (a, b) => Number(b.id === selectedAccountId) - Number(a.id === selectedAccountId)
        )
      : rawAccounts;
    if (
      postRes.error &&
      (postRes.error.code === "42703" || postRes.error.code === "PGRST204")
    ) {
      let basePostQuery = supabase
        .from("scheduled_posts")
        .select(
          "id, social_account_id, playbook_id, caption, status, scheduled_for, external_media_id, error_message"
        )
        .eq("workspace_id", context.workspaceId)
        .order("scheduled_for", { ascending: false })
        .limit(100);
      if (selectedAccountId) {
        basePostQuery = basePostQuery.eq("social_account_id", selectedAccountId);
      }
      const basePostRes = await basePostQuery;
      posts = (basePostRes.data ?? []) as StudioPost[];
    } else if (!postRes.error) {
      posts = (postRes.data ?? []) as StudioPost[];
    }

    if (
      pbFullRes.error &&
      (pbFullRes.error.code === "42703" || pbFullRes.error.code === "PGRST204")
    ) {
      migrationRequired = true;
      let pbMidQuery = supabase
        .from("playbooks")
        .select(MID_PB_SELECT)
        .eq("workspace_id", context.workspaceId)
        .order("created_at", { ascending: false });
      if (selectedAccountId) {
        pbMidQuery = pbMidQuery.eq("social_account_id", selectedAccountId);
      }
      const pbMidRes = await pbMidQuery;
      if (!pbMidRes.error) {
        playbooks = (pbMidRes.data ?? []) as StudioPlaybook[];
      } else {
        let pbBaseQuery = supabase
          .from("playbooks")
          .select(BASE_PB_SELECT)
          .eq("workspace_id", context.workspaceId)
          .order("created_at", { ascending: false });
        if (selectedAccountId) {
          pbBaseQuery = pbBaseQuery.eq("social_account_id", selectedAccountId);
        }
        const pbBaseRes = await pbBaseQuery;
        playbooks = (pbBaseRes.data ?? []) as StudioPlaybook[];
      }
    } else if (!pbFullRes.error) {
      playbooks = (pbFullRes.data ?? []) as StudioPlaybook[];
    }

    if (
      folderRes.error?.code === "42P01" ||
      folderRes.error?.code === "PGRST205" ||
      seqRes.error?.code === "42P01" ||
      seqRes.error?.code === "PGRST205" ||
      tplRes.error?.code === "42P01" ||
      tplRes.error?.code === "PGRST205"
    ) {
      migrationRequired = true;
    }

    if (!folderRes.error && folderRes.data) {
      folders = folderRes.data as StudioFolder[];
    }
    if (!seqRes.error && seqRes.data) {
      sequences = seqRes.data as StudioSequence[];
    }
    if (!tplRes.error && tplRes.data) {
      templates = tplRes.data as StudioTemplate[];
    }
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h1 className="font-display text-[clamp(1.6rem,2.4vw,2rem)] font-semibold tracking-[-0.03em] text-[#0B0D12]">
          Automations{" "}
          <span className="font-editorial-serif font-normal italic text-[#1D4ED8]">
            studio
          </span>
        </h1>
      </div>

      <SchedulePlaybookStudio
        initialAccounts={accounts}
        initialPlaybooks={playbooks}
        initialPosts={posts}
        initialFolders={folders}
        initialSequences={sequences}
        initialTemplates={templates}
        migrationRequired={migrationRequired}
        r2Ready={env.r2.ready}
        initialTab={initialTab}
        initialQuickStart={initialQuickStart}
      />
    </div>
  );
}
