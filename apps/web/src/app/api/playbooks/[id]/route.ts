import { z } from "zod";
import { NextRequest, NextResponse } from "next/server";
import {
  ApprovedLinkSchema,
  AutomationFlowConfigSchema,
  SafetyModeSchema,
  TargetScopeSchema,
  TriggerTypeSchema,
} from "@inboxhog/shared";
import { getActiveWorkspaceContext } from "@/lib/supabase/workspace";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getCanonicalAppUrl } from "@/lib/qstash";
import { isAllowedMutationOrigin, readBoundedJson } from "@/lib/http-security";

const NO_STORE = { "Cache-Control": "no-store" };
const UuidSchema = z.string().uuid();

const BASE_SELECT =
  "id, social_account_id, name, trigger_type, trigger_keywords, public_reply_templates, opening_dm_template, ai_closer_goal, approved_links, safety_mode, is_active, created_at, updated_at";
const MID_SELECT = `${BASE_SELECT}, folder_id, target_scope, target_media_id, follow_gate_enabled, follow_gate_message`;
const FULL_SELECT = `${MID_SELECT}, flow_config`;

function isMissingColumn(
  err: { code?: string; message?: string } | null | undefined
): boolean {
  if (!err) return false;
  if (err.code === "42703" || err.code === "PGRST204") return true;
  const lower = (err.message ?? "").toLowerCase();
  return lower.includes("does not exist") && lower.includes("column");
}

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
  folderId: z.string().uuid().nullable().optional(),
  targetScope: TargetScopeSchema.optional(),
  targetMediaId: z.string().trim().max(120).nullable().optional(),
  followGateEnabled: z.boolean().optional(),
  followGateMessage: z.string().trim().max(500).nullable().optional(),
  flowConfig: AutomationFlowConfigSchema.optional(),
});

export async function PATCH(
  request: NextRequest,
  ctx: { params: Promise<{ id: string }> }
) {
  const canonicalOrigin = getCanonicalAppUrl(request.nextUrl.origin);
  if (!isAllowedMutationOrigin(request, canonicalOrigin)) {
    return NextResponse.json(
      { error: "Cross-origin request denied." },
      { status: 403, headers: NO_STORE }
    );
  }

  const { authenticated, context } = await getActiveWorkspaceContext();
  if (!authenticated || !context) {
    return NextResponse.json(
      { error: "Unauthorized." },
      { status: 401, headers: NO_STORE }
    );
  }

  const { id } = await ctx.params;
  if (!UuidSchema.safeParse(id).success) {
    return NextResponse.json(
      { error: "Invalid Playbook ID." },
      { status: 400, headers: NO_STORE }
    );
  }

  const body = await readBoundedJson(request, 16_384);
  if (!body.ok) {
    return NextResponse.json(
      { error: body.error },
      { status: body.status, headers: NO_STORE }
    );
  }

  const parsed = PlaybookPatchSchema.safeParse(body.data);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid update payload.", details: parsed.error.flatten() },
      { status: 400, headers: NO_STORE }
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
    return NextResponse.json(
      { error: "Playbook not found." },
      { status: 404, headers: NO_STORE }
    );
  }

  const effectiveTrigger = parsed.data.triggerType ?? existing.data.trigger_type;
  const effectiveKeywords =
    parsed.data.triggerKeywords ?? existing.data.trigger_keywords ?? [];
  if (effectiveTrigger === "keyword" && effectiveKeywords.length === 0) {
    return NextResponse.json(
      { error: "At least one keyword is required when triggerType is 'keyword'." },
      { status: 400, headers: NO_STORE }
    );
  }

  if (parsed.data.folderId) {
    const folderCheck = await supabase
      .from("automation_folders")
      .select("id")
      .eq("id", parsed.data.folderId)
      .eq("workspace_id", context.workspaceId)
      .maybeSingle();
    if (folderCheck.error?.code === "42P01" || folderCheck.error?.code === "PGRST205") {
      return NextResponse.json(
        {
          error:
            "Apply supabase/migrations/0005_company_saas_os.sql in Supabase SQL Editor to organize Playbooks into folders.",
          migrationRequired: true,
        },
        { status: 409, headers: NO_STORE }
      );
    }
    if (folderCheck.error || !folderCheck.data) {
      return NextResponse.json(
        { error: "Folder not found in this workspace." },
        { status: 404, headers: NO_STORE }
      );
    }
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
  if (parsed.data.folderId !== undefined)
    updatePayload.folder_id = parsed.data.folderId;
  if (parsed.data.targetScope !== undefined) {
    updatePayload.target_scope = parsed.data.targetScope;
    if (parsed.data.targetScope !== "specific_post") {
      updatePayload.target_media_id = null;
    } else {
      const nextMediaId = parsed.data.targetMediaId?.trim() || "";
      if (!nextMediaId) {
        return NextResponse.json(
          {
            error:
              "Instagram Media ID is required when targeting a specific Reel or post.",
          },
          { status: 400, headers: NO_STORE }
        );
      }
      updatePayload.target_media_id = nextMediaId;
    }
  } else if (parsed.data.targetMediaId !== undefined) {
    updatePayload.target_media_id = parsed.data.targetMediaId?.trim() || null;
  }
  if (parsed.data.followGateEnabled !== undefined)
    updatePayload.follow_gate_enabled = parsed.data.followGateEnabled;
  if (parsed.data.followGateMessage !== undefined)
    updatePayload.follow_gate_message =
      parsed.data.followGateMessage?.trim() || null;
  if (parsed.data.flowConfig !== undefined)
    updatePayload.flow_config = parsed.data.flowConfig;

  if (Object.keys(updatePayload).length === 0) {
    return NextResponse.json(
      { error: "No updatable fields provided." },
      { status: 400, headers: NO_STORE }
    );
  }

  const updated = await supabase
    .from("playbooks")
    .update(updatePayload)
    .eq("id", id)
    .eq("workspace_id", context.workspaceId)
    .select(FULL_SELECT)
    .maybeSingle();

  if (updated.error) {
    if (isMissingColumn(updated.error)) {
      const { flow_config: _ignored, ...withoutFlow } = updatePayload;
      if (Object.keys(withoutFlow).length > 0) {
        const midUpdated = await supabase
          .from("playbooks")
          .update(withoutFlow)
          .eq("id", id)
          .eq("workspace_id", context.workspaceId)
          .select(MID_SELECT)
          .maybeSingle();
        if (!midUpdated.error && midUpdated.data) {
          await supabase.from("audit_logs").insert({
            workspace_id: context.workspaceId,
            actor_user_id: context.userId,
            action: "playbook.updated",
            resource_type: "playbook",
            resource_id: id,
            metadata: { fields: Object.keys(withoutFlow) },
          });
          return NextResponse.json(
            { playbook: midUpdated.data, migrationRequired: true },
            { headers: NO_STORE }
          );
        }
      }
      return NextResponse.json(
        {
          error:
            "Apply supabase/migrations/0010_automation_interactive_buttons.sql in Supabase SQL Editor to save interactive button settings.",
          migrationRequired: true,
        },
        { status: 409, headers: NO_STORE }
      );
    }
    return NextResponse.json(
      { error: "Failed to update Playbook." },
      { status: 500, headers: NO_STORE }
    );
  }
  if (!updated.data) {
    return NextResponse.json(
      { error: "Playbook not found." },
      { status: 404, headers: NO_STORE }
    );
  }

  await supabase.from("audit_logs").insert({
    workspace_id: context.workspaceId,
    actor_user_id: context.userId,
    action: "playbook.updated",
    resource_type: "playbook",
    resource_id: id,
    metadata: { fields: Object.keys(updatePayload) },
  });

  return NextResponse.json({ playbook: updated.data }, { headers: NO_STORE });
}

export async function DELETE(
  request: NextRequest,
  ctx: { params: Promise<{ id: string }> }
) {
  const canonicalOrigin = getCanonicalAppUrl(request.nextUrl.origin);
  if (!isAllowedMutationOrigin(request, canonicalOrigin)) {
    return NextResponse.json(
      { error: "Cross-origin request denied." },
      { status: 403, headers: NO_STORE }
    );
  }

  const { authenticated, context } = await getActiveWorkspaceContext();
  if (!authenticated || !context) {
    return NextResponse.json(
      { error: "Unauthorized." },
      { status: 401, headers: NO_STORE }
    );
  }

  const { id } = await ctx.params;
  if (!UuidSchema.safeParse(id).success) {
    return NextResponse.json(
      { error: "Invalid Playbook ID." },
      { status: 400, headers: NO_STORE }
    );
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
    return NextResponse.json(
      { error: "Playbook not found." },
      { status: 404, headers: NO_STORE }
    );
  }

  await supabase.from("audit_logs").insert({
    workspace_id: context.workspaceId,
    actor_user_id: context.userId,
    action: "playbook.deleted",
    resource_type: "playbook",
    resource_id: id,
  });

  return NextResponse.json({ ok: true, deletedId: id }, { headers: NO_STORE });
}
