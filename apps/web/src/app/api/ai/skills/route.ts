import { z } from "zod";
import { NextRequest, NextResponse } from "next/server";
import { getActiveWorkspaceContext } from "@/lib/supabase/workspace";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getCanonicalAppUrl } from "@/lib/qstash";
import { isAllowedMutationOrigin, readBoundedJson } from "@/lib/http-security";

const NO_STORE = { "Cache-Control": "no-store" };

const GoalSchema = z.object({
  id: z.string().trim().min(1).max(60),
  title: z.string().trim().min(1).max(80),
  description: z.string().trim().max(240),
  enabled: z.boolean(),
});

const SkillsPatchSchema = z.object({
  aiRepliesEnabled: z.boolean().optional(),
  aiCommentsEnabled: z.boolean().optional(),
  discloseAiAssistant: z.boolean().optional(),
  goals: z.array(GoalSchema).max(12).optional(),
});

const DEFAULT_GOALS = [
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

function isMissingTable(err: { code?: string; message?: string } | null | undefined): boolean {
  if (!err) return false;
  if (err.code === "42P01" || err.code === "PGRST205") return true;
  const lower = (err.message ?? "").toLowerCase();
  return lower.includes("does not exist") || lower.includes("could not find the table");
}

function isMissingColumn(err: { code?: string; message?: string } | null | undefined): boolean {
  if (!err) return false;
  if (err.code === "42703" || err.code === "PGRST204") return true;
  const lower = (err.message ?? "").toLowerCase();
  return lower.includes("disclose_ai_assistant") && lower.includes("does not exist");
}

export async function GET() {
  const { authenticated, context } = await getActiveWorkspaceContext();
  if (!authenticated || !context) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 401, headers: NO_STORE });
  }

  const supabase = await createSupabaseServerClient();
  const res = await supabase
    .from("ai_skills_config")
    .select("ai_replies_enabled, ai_comments_enabled, disclose_ai_assistant, goals")
    .eq("workspace_id", context.workspaceId)
    .maybeSingle();

  if (res.error) {
    if (isMissingColumn(res.error)) {
      const baseRes = await supabase
        .from("ai_skills_config")
        .select("ai_replies_enabled, ai_comments_enabled, goals")
        .eq("workspace_id", context.workspaceId)
        .maybeSingle();
      if (!baseRes.error) {
        const rawGoals =
          Array.isArray(baseRes.data?.goals) && baseRes.data.goals.length > 0
            ? baseRes.data.goals
            : DEFAULT_GOALS;
        return NextResponse.json(
          {
            config: {
              aiRepliesEnabled: baseRes.data?.ai_replies_enabled ?? true,
              aiCommentsEnabled: baseRes.data?.ai_comments_enabled ?? false,
              discloseAiAssistant: false,
              goals: rawGoals,
            },
            migrationRequired: false,
          },
          { status: 200, headers: NO_STORE }
        );
      }
    }
    if (isMissingTable(res.error)) {
      return NextResponse.json(
        {
          config: {
            aiRepliesEnabled: true,
            aiCommentsEnabled: false,
            discloseAiAssistant: false,
            goals: DEFAULT_GOALS,
          },
          migrationRequired: true,
        },
        { status: 200, headers: NO_STORE }
      );
    }
    return NextResponse.json(
      { error: "Failed to load AI skills config." },
      { status: 500, headers: NO_STORE }
    );
  }

  const rawGoals = Array.isArray(res.data?.goals) && res.data.goals.length > 0
    ? res.data.goals
    : DEFAULT_GOALS;

  return NextResponse.json(
    {
      config: {
        aiRepliesEnabled: res.data?.ai_replies_enabled ?? true,
        aiCommentsEnabled: res.data?.ai_comments_enabled ?? false,
        discloseAiAssistant: res.data?.disclose_ai_assistant ?? false,
        goals: rawGoals,
      },
      migrationRequired: false,
    },
    { status: 200, headers: NO_STORE }
  );
}

export async function PATCH(request: NextRequest) {
  const canonicalOrigin = getCanonicalAppUrl(request.nextUrl.origin);
  if (!isAllowedMutationOrigin(request, canonicalOrigin)) {
    return NextResponse.json(
      { error: "Cross-origin request denied." },
      { status: 403, headers: NO_STORE }
    );
  }

  const { authenticated, context } = await getActiveWorkspaceContext();
  if (!authenticated || !context) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 401, headers: NO_STORE });
  }
  if (context.role !== "owner" && context.role !== "admin") {
    return NextResponse.json({ error: "Forbidden." }, { status: 403, headers: NO_STORE });
  }

  const body = await readBoundedJson(request, 8_192);
  if (!body.ok) {
    return NextResponse.json({ error: body.error }, { status: body.status, headers: NO_STORE });
  }
  const parsed = SkillsPatchSchema.safeParse(body.data);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid AI skills payload." },
      { status: 400, headers: NO_STORE }
    );
  }

  const supabase = await createSupabaseServerClient();
  const payload: Record<string, unknown> = {
    workspace_id: context.workspaceId,
    updated_at: new Date().toISOString(),
  };
  if (parsed.data.aiRepliesEnabled !== undefined) {
    payload.ai_replies_enabled = parsed.data.aiRepliesEnabled;
  }
  if (parsed.data.aiCommentsEnabled !== undefined) {
    payload.ai_comments_enabled = parsed.data.aiCommentsEnabled;
  }
  if (parsed.data.discloseAiAssistant !== undefined) {
    payload.disclose_ai_assistant = parsed.data.discloseAiAssistant;
  }
  if (parsed.data.goals !== undefined) {
    payload.goals = parsed.data.goals;
  }

  const upserted = await supabase
    .from("ai_skills_config")
    .upsert(payload, { onConflict: "workspace_id" })
    .select("ai_replies_enabled, ai_comments_enabled, disclose_ai_assistant, goals")
    .single();

  if (upserted.error) {
    if (isMissingColumn(upserted.error)) {
      if (parsed.data.discloseAiAssistant !== undefined) {
        return NextResponse.json(
          {
            error:
              "Automated assistant disclosure requires database migration 0012. Please run it in Supabase SQL Editor and retry.",
            migrationRequired: true,
          },
          { status: 409, headers: NO_STORE }
        );
      }
      const fallbackPayload = { ...payload };
      delete fallbackPayload.disclose_ai_assistant;
      const fallbackUpsert = await supabase
        .from("ai_skills_config")
        .upsert(fallbackPayload, { onConflict: "workspace_id" })
        .select("ai_replies_enabled, ai_comments_enabled, goals")
        .single();
      if (!fallbackUpsert.error) {
        return NextResponse.json(
          {
            config: {
              aiRepliesEnabled: fallbackUpsert.data.ai_replies_enabled,
              aiCommentsEnabled: fallbackUpsert.data.ai_comments_enabled,
              discloseAiAssistant: false,
              goals: fallbackUpsert.data.goals,
            },
          },
          { status: 200, headers: NO_STORE }
        );
      }
    }
    if (isMissingTable(upserted.error)) {
      return NextResponse.json(
        {
          error:
            "AI skills are temporarily unavailable. Please try again shortly.",
          migrationRequired: true,
        },
        { status: 409, headers: NO_STORE }
      );
    }
    return NextResponse.json(
      { error: "Failed to save AI skills." },
      { status: 500, headers: NO_STORE }
    );
  }

  return NextResponse.json(
    {
      config: {
        aiRepliesEnabled: upserted.data.ai_replies_enabled,
        aiCommentsEnabled: upserted.data.ai_comments_enabled,
        discloseAiAssistant: upserted.data.disclose_ai_assistant ?? false,
        goals: upserted.data.goals,
      },
    },
    { status: 200, headers: NO_STORE }
  );
}
