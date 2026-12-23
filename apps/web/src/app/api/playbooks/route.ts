import { NextRequest, NextResponse } from "next/server";
import { PlaybookInputSchema } from "@inboxhog/shared";
import { getActiveWorkspaceContext } from "@/lib/supabase/workspace";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getCanonicalAppUrl } from "@/lib/qstash";
import { isAllowedMutationOrigin, readBoundedJson } from "@/lib/http-security";

export async function GET() {
  const { authenticated, context } = await getActiveWorkspaceContext();
  if (!authenticated || !context) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  }

  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("playbooks")
    .select(
      "id, social_account_id, name, trigger_type, trigger_keywords, public_reply_templates, opening_dm_template, ai_closer_goal, approved_links, safety_mode, is_active, created_at, updated_at"
    )
    .eq("workspace_id", context.workspaceId)
    .order("created_at", { ascending: false });

  if (error) {
    return NextResponse.json(
      { error: "Failed to load playbooks." },
      { status: 500 }
    );
  }

  return NextResponse.json({ playbooks: data ?? [] });
}

export async function POST(request: NextRequest) {
  const canonicalOrigin = getCanonicalAppUrl(request.nextUrl.origin);
  if (!isAllowedMutationOrigin(request, canonicalOrigin)) {
    return NextResponse.json(
      { error: "Cross-origin request denied." },
      { status: 403 }
    );
  }

  const { authenticated, context } = await getActiveWorkspaceContext();
  if (!authenticated || !context) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  }

  const body = await readBoundedJson(request, 16_384);
  if (!body.ok) {
    return NextResponse.json({ error: body.error }, { status: body.status });
  }

  const parsed = PlaybookInputSchema.safeParse(body.data);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid Playbook payload.", details: parsed.error.flatten() },
      { status: 400 }
    );
  }

  const supabase = await createSupabaseServerClient();

  // Explicit workspace ownership verification on target Instagram account.
  const acct = await supabase
    .from("social_accounts")
    .select("id")
    .eq("id", parsed.data.socialAccountId)
    .eq("workspace_id", context.workspaceId)
    .maybeSingle();

  if (acct.error || !acct.data) {
    return NextResponse.json(
      { error: "Instagram account not found in this workspace." },
      { status: 404 }
    );
  }

  const inserted = await supabase
    .from("playbooks")
    .insert({
      workspace_id: context.workspaceId,
      social_account_id: parsed.data.socialAccountId,
      name: parsed.data.name,
      trigger_type: parsed.data.triggerType,
      trigger_keywords: parsed.data.triggerKeywords,
      public_reply_templates: parsed.data.publicReplyTemplates,
      opening_dm_template: parsed.data.openingDmTemplate,
      ai_closer_goal: parsed.data.aiCloserGoal,
      approved_links: parsed.data.approvedLinks,
      safety_mode: parsed.data.safetyMode,
      is_active: true,
    })
    .select(
      "id, social_account_id, name, trigger_type, trigger_keywords, public_reply_templates, opening_dm_template, ai_closer_goal, approved_links, safety_mode, is_active, created_at, updated_at"
    )
    .single();

  if (inserted.error || !inserted.data) {
    return NextResponse.json(
      { error: "Failed to create Playbook." },
      { status: 500 }
    );
  }

  await supabase.from("audit_logs").insert({
    workspace_id: context.workspaceId,
    actor_user_id: context.userId,
    action: "playbook.created",
    resource_type: "playbook",
    resource_id: inserted.data.id,
    metadata: {
      trigger_type: inserted.data.trigger_type,
      safety_mode: inserted.data.safety_mode,
    },
  });

  return NextResponse.json({ playbook: inserted.data }, { status: 201 });
}
