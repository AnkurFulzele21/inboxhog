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

export async function GET() {
  const { authenticated, context } = await getActiveWorkspaceContext();
  if (!authenticated || !context) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 401, headers: NO_STORE });
  }

  const supabase = await createSupabaseServerClient();
  const res = await supabase
    .from("ai_skills_config")
    .select("ai_replies_enabled, ai_comments_enabled, goals")
    .eq("workspace_id", context.workspaceId)
    .maybeSingle();

  if (res.error) {
    if (isMissingTable(res.error)) {
      return NextResponse.json(
        {
          config: {
            aiRepliesEnabled: true,
            aiCommentsEnabled: false,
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
  if (parsed.data.goals !== undefined) {
    payload.goals = parsed.data.goals;
  }

  const upserted = await supabase
    .from("ai_skills_config")
    .upsert(payload, { onConflict: "workspace_id" })
    .select("ai_replies_enabled, ai_comments_enabled, goals")
    .single();

  if (upserted.error) {
    if (isMissingTable(upserted.error)) {
      return NextResponse.json(
        {
          error:
            "Apply supabase/migrations/0005_company_saas_os.sql in Supabase SQL Editor to persist AI Skills settings.",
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
        goals: upserted.data.goals,
      },
    },
    { status: 200, headers: NO_STORE }
  );
}
