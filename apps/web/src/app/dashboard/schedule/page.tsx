import { getActiveWorkspaceContext } from "@/lib/supabase/workspace";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getEnvReadiness } from "@/lib/env";
import {
  SchedulePlaybookStudio,
  type StudioAccount,
  type StudioPlaybook,
  type StudioPost,
} from "@/components/dashboard/SchedulePlaybookStudio";

export default async function SchedulePage() {
  const { context } = await getActiveWorkspaceContext();
  const env = getEnvReadiness();

  let accounts: StudioAccount[] = [];
  let playbooks: StudioPlaybook[] = [];
  let posts: StudioPost[] = [];

  if (context) {
    const supabase = await createSupabaseServerClient();
    const [acctRes, pbRes, postRes] = await Promise.all([
      supabase
        .from("social_accounts")
        .select("id, handle, is_active")
        .eq("workspace_id", context.workspaceId)
        .eq("is_active", true)
        .order("created_at", { ascending: false }),
      supabase
        .from("playbooks")
        .select(
          "id, social_account_id, name, trigger_type, trigger_keywords, public_reply_templates, opening_dm_template, ai_closer_goal, approved_links, safety_mode, is_active"
        )
        .eq("workspace_id", context.workspaceId)
        .order("created_at", { ascending: false }),
      supabase
        .from("scheduled_posts")
        .select(
          "id, social_account_id, playbook_id, caption, status, scheduled_for, external_media_id, error_message"
        )
        .eq("workspace_id", context.workspaceId)
        .order("scheduled_for", { ascending: false })
        .limit(30),
    ]);

    accounts = (acctRes.data ?? []) as StudioAccount[];
    playbooks = (pbRes.data ?? []) as StudioPlaybook[];
    posts = (postRes.data ?? []) as StudioPost[];
  }

  return (
    <div>
      <p className="font-mono text-xs uppercase tracking-[0.12em] text-[#60A5FA]">
        Phase 4 · Unified Reel Studio
      </p>
      <h1 className="font-display mt-2 text-3xl font-medium tracking-[-0.03em] text-white">
        Schedule + Playbook
      </h1>
      <p className="mt-1.5 max-w-2xl text-sm text-[#94A3B8]">
        Upload MP4 Reels straight to Cloudflare R2 and attach a simple 3-field Playbook — no flowchart canvas required.
      </p>

      <div className="mt-8">
        <SchedulePlaybookStudio
          initialAccounts={accounts}
          initialPlaybooks={playbooks}
          initialPosts={posts}
          r2Ready={env.r2.ready}
        />
      </div>
    </div>
  );
}
