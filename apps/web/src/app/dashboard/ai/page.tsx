import { getActiveWorkspaceContext } from "@/lib/supabase/workspace";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import {
  InboxHogAiClient,
  type AiGoalItem,
  type AiSkillsConfig,
  type KnowledgeSourceRow,
} from "@/components/dashboard/InboxHogAiClient";

const DEFAULT_GOALS: AiGoalItem[] = [
  {
    id: "share-link",
    title: "Share an approved link",
    description: "Route interested commenters directly to your approved resource URL.",
    enabled: true,
  },
  {
    id: "grow-followers",
    title: "Grow followers",
    description: "Encourage new viewers to follow before sending exclusive assets.",
    enabled: false,
  },
  {
    id: "capture-leads",
    title: "Capture emails & intent",
    description: "Ask warm leads for their best email and sync straight to your CRM.",
    enabled: true,
  },
];

export default async function AiHubPage() {
  const { context } = await getActiveWorkspaceContext();
  let sources: KnowledgeSourceRow[] = [];
  let skills: AiSkillsConfig = {
    aiRepliesEnabled: true,
    aiCommentsEnabled: false,
    discloseAiAssistant: false,
    goals: DEFAULT_GOALS,
  };
  let migrationRequired = false;

  if (context) {
    const supabase = await createSupabaseServerClient();
    const [srcRes, skillRes] = await Promise.all([
      supabase
        .from("ai_knowledge_sources")
        .select("id, source_type, title, content, source_url, is_active, created_at")
        .eq("workspace_id", context.workspaceId)
        .order("created_at", { ascending: false })
        .limit(50),
      supabase
        .from("ai_skills_config")
        .select("ai_replies_enabled, ai_comments_enabled, disclose_ai_assistant, goals")
        .eq("workspace_id", context.workspaceId)
        .maybeSingle(),
    ]);

    if (
      srcRes.error?.code === "42P01" ||
      srcRes.error?.code === "PGRST205" ||
      skillRes.error?.code === "42P01" ||
      skillRes.error?.code === "PGRST205"
    ) {
      migrationRequired = true;
    }
    if (!srcRes.error && srcRes.data) {
      sources = srcRes.data as KnowledgeSourceRow[];
    }
    if (
      skillRes.error &&
      (skillRes.error.code === "42703" || skillRes.error.code === "PGRST204")
    ) {
      const baseSkillRes = await supabase
        .from("ai_skills_config")
        .select("ai_replies_enabled, ai_comments_enabled, goals")
        .eq("workspace_id", context.workspaceId)
        .maybeSingle();
      if (!baseSkillRes.error && baseSkillRes.data) {
        skills = {
          aiRepliesEnabled: baseSkillRes.data.ai_replies_enabled ?? true,
          aiCommentsEnabled: baseSkillRes.data.ai_comments_enabled ?? false,
          discloseAiAssistant: false,
          goals:
            Array.isArray(baseSkillRes.data.goals) && baseSkillRes.data.goals.length > 0
              ? (baseSkillRes.data.goals as AiGoalItem[])
              : DEFAULT_GOALS,
        };
      }
    } else if (!skillRes.error && skillRes.data) {
      skills = {
        aiRepliesEnabled: skillRes.data.ai_replies_enabled ?? true,
        aiCommentsEnabled: skillRes.data.ai_comments_enabled ?? false,
        discloseAiAssistant: skillRes.data.disclose_ai_assistant ?? false,
        goals:
          Array.isArray(skillRes.data.goals) && skillRes.data.goals.length > 0
            ? (skillRes.data.goals as AiGoalItem[])
            : DEFAULT_GOALS,
      };
    }
  }

  return (
    <InboxHogAiClient
      initialSources={sources}
      initialSkills={skills}
      migrationRequired={migrationRequired}
      isAdmin={context?.role === "owner" || context?.role === "admin"}
    />
  );
}
