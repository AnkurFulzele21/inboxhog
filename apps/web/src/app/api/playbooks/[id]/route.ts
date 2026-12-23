import { z } from "zod";
import { NextRequest, NextResponse } from "next/server";
import {
  ApprovedLinkSchema,
  SafetyModeSchema,
  TriggerTypeSchema,
} from "@inboxhog/shared";
import { getActiveWorkspaceContext } from "@/lib/supabase/workspace";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getCanonicalAppUrl } from "@/lib/qstash";
import { isAllowedMutationOrigin, readBoundedJson } from "@/lib/http-security";

const UuidSchema = z.string().uuid();

const PlaybookPatchSchema = z.object({
  name: z.string().trim().min(2).max(100).optional(),
  triggerType: TriggerTypeSchema.optional(),
  triggerKeywords: z.array(z.string().trim().min(1).max(40)).max(25).optional(),
  publicReplyTemplates: z
    .array(z.string().trim().min(1).max(200))
    .min(1)
    .max(10)
    .optional(),
  openingDmTemplate: z.string().trim().min(1).max(900).optional(),
  aiCloserGoal: z.string().trim().min(5).max(1000).optional(),
  approvedLinks: z.array(ApprovedLinkSchema).max(10).optional(),
  safetyMode: SafetyModeSchema.optional(),
  isActive: z.boolean().optional(),
});

export async function PATCH(
  request: NextRequest,
  ctx: { params: Promise<{ id: string }> }
) {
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

  const { id } = await ctx.params;
  if (!UuidSchema.safeParse(id).success) {
    return NextResponse.json({ error: "Invalid Playbook ID." }, { status: 400 });
  }

  const body = await readBoundedJson(request, 16_384);
  if (!body.ok) {
    return NextResponse.json({ error: body.error }, { status: body.status });
  }

  const parsed = PlaybookPatchSchema.safeParse(body.data);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid update payload.", details: parsed.error.flatten() },
      { status: 400 }
    );
  }

  const supabase = await createSupabaseServerClient();
  const existing = await supabase
    .from("playbooks")
    .select("id, trigger_type, trigger_keywords")
    .eq("id", id)
    .eq("workspace_id", context.workspaceId)
    .maybeSingle();

  if (existing.error || !existing.data) {
    return NextResponse.json({ error: "Playbook not found." }, { status: 404 });
  }

  const effectiveTrigger = parsed.data.triggerType ?? existing.data.trigger_type;
  const effectiveKeywords =
    parsed.data.triggerKeywords ?? existing.data.trigger_keywords ?? [];
  if (effectiveTrigger === "keyword" && effectiveKeywords.length === 0) {
    return NextResponse.json(
      { error: "At least one keyword is required when triggerType is 'keyword'." },
      { status: 400 }
    );
  }

  const updatePayload: Record<string, unknown> = {};
  if (parsed.data.name !== undefined) updatePayload.name = parsed.data.name;
  if (parsed.data.triggerType !== undefined)
    updatePayload.trigger_type = parsed.data.triggerType;
  if (parsed.data.triggerKeywords !== undefined)
    updatePayload.trigger_keywords = parsed.data.triggerKeywords;
  if (parsed.data.publicReplyTemplates !== undefined)
    updatePayload.public_reply_templates = parsed.data.publicReplyTemplates;
  if (parsed.data.openingDmTemplate !== undefined)
    updatePayload.opening_dm_template = parsed.data.openingDmTemplate;
  if (parsed.data.aiCloserGoal !== undefined)
    updatePayload.ai_closer_goal = parsed.data.aiCloserGoal;
  if (parsed.data.approvedLinks !== undefined)
    updatePayload.approved_links = parsed.data.approvedLinks;
  if (parsed.data.safetyMode !== undefined)
    updatePayload.safety_mode = parsed.data.safetyMode;
  if (parsed.data.isActive !== undefined)
    updatePayload.is_active = parsed.data.isActive;

  if (Object.keys(updatePayload).length === 0) {
    return NextResponse.json(
      { error: "No updatable fields provided." },
      { status: 400 }
    );
  }

  const updated = await supabase
    .from("playbooks")
    .update(updatePayload)
    .eq("id", id)
    .eq("workspace_id", context.workspaceId)
    .select(
      "id, social_account_id, name, trigger_type, trigger_keywords, public_reply_templates, opening_dm_template, ai_closer_goal, approved_links, safety_mode, is_active, created_at, updated_at"
    )
    .maybeSingle();

  if (updated.error) {
    return NextResponse.json(
      { error: "Failed to update Playbook." },
      { status: 500 }
    );
  }
  if (!updated.data) {
    return NextResponse.json({ error: "Playbook not found." }, { status: 404 });
  }

  await supabase.from("audit_logs").insert({
    workspace_id: context.workspaceId,
    actor_user_id: context.userId,
    action: "playbook.updated",
    resource_type: "playbook",
    resource_id: id,
    metadata: { fields: Object.keys(updatePayload) },
  });

  return NextResponse.json({ playbook: updated.data });
}

export async function DELETE(
  request: NextRequest,
  ctx: { params: Promise<{ id: string }> }
) {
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

  const { id } = await ctx.params;
  if (!UuidSchema.safeParse(id).success) {
    return NextResponse.json({ error: "Invalid Playbook ID." }, { status: 400 });
  }

  const supabase = await createSupabaseServerClient();
  const deleted = await supabase
    .from("playbooks")
    .delete()
    .eq("id", id)
    .eq("workspace_id", context.workspaceId)
    .select("id")
    .maybeSingle();

  if (deleted.error || !deleted.data) {
    return NextResponse.json({ error: "Playbook not found." }, { status: 404 });
  }

  await supabase.from("audit_logs").insert({
    workspace_id: context.workspaceId,
    actor_user_id: context.userId,
    action: "playbook.deleted",
    resource_type: "playbook",
    resource_id: id,
  });

  return NextResponse.json({ ok: true, deletedId: id });
}
