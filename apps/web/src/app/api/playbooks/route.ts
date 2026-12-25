import { NextRequest, NextResponse } from "next/server";
import { PlaybookInputSchema } from "@inboxhog/shared";
import { getActiveWorkspaceContext } from "@/lib/supabase/workspace";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getCanonicalAppUrl } from "@/lib/qstash";
import { isAllowedMutationOrigin, readBoundedJson } from "@/lib/http-security";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { requireWorkspaceAccessResponse } from "@/lib/usage-quotas";

const NO_STORE = { "Cache-Control": "no-store" };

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

export async function GET() {
  const { authenticated, context } = await getActiveWorkspaceContext();
  if (!authenticated || !context) {
    return NextResponse.json(
      { error: "Unauthorized." },
      { status: 401, headers: NO_STORE }
    );
  }

  const supabase = await createSupabaseServerClient();
  const fullRes = await supabase
    .from("playbooks")
    .select(FULL_SELECT)
    .eq("workspace_id", context.workspaceId)
    .order("created_at", { ascending: false });

  if (fullRes.error && isMissingColumn(fullRes.error)) {
    const midRes = await supabase
      .from("playbooks")
      .select(MID_SELECT)
      .eq("workspace_id", context.workspaceId)
      .order("created_at", { ascending: false });
    if (!midRes.error) {
      return NextResponse.json(
        { playbooks: midRes.data ?? [], migrationRequired: true },
        { status: 200, headers: NO_STORE }
      );
    }
    const baseRes = await supabase
      .from("playbooks")
      .select(BASE_SELECT)
      .eq("workspace_id", context.workspaceId)
      .order("created_at", { ascending: false });
    if (baseRes.error) {
      return NextResponse.json(
        { error: "Failed to load playbooks." },
        { status: 500, headers: NO_STORE }
      );
    }
    return NextResponse.json(
      { playbooks: baseRes.data ?? [], migrationRequired: true },
      { status: 200, headers: NO_STORE }
    );
  }

  if (fullRes.error) {
    return NextResponse.json(
      { error: "Failed to load playbooks." },
      { status: 500, headers: NO_STORE }
    );
  }

  return NextResponse.json(
    { playbooks: fullRes.data ?? [], migrationRequired: false },
    { status: 200, headers: NO_STORE }
  );
}

export async function POST(request: NextRequest) {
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

  const entitlementErr = await requireWorkspaceAccessResponse(
    createSupabaseAdminClient(),
    context.workspaceId,
    "dm_automations",
    context.email,
    NO_STORE
  );
  if (entitlementErr) return entitlementErr;

  const body = await readBoundedJson(request, 65_536);
  if (!body.ok) {
    return NextResponse.json(
      { error: body.error },
      { status: body.status, headers: NO_STORE }
    );
  }

  const parsed = PlaybookInputSchema.safeParse(body.data);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid Playbook payload.", details: parsed.error.flatten() },
      { status: 400, headers: NO_STORE }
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
      { status: 404, headers: NO_STORE }
    );
  }

  if (parsed.data.folderId) {
    const folderCheck = await supabase
      .from("automation_folders")
      .select("id")
      .eq("id", parsed.data.folderId)
      .eq("workspace_id", context.workspaceId)
      .maybeSingle();
    if (folderCheck.error?.code !== "42P01" && folderCheck.error?.code !== "PGRST205") {
      if (folderCheck.error || !folderCheck.data) {
        return NextResponse.json(
          { error: "Folder not found in this workspace." },
          { status: 404, headers: NO_STORE }
        );
      }
    }
  }

  const baseInsert = {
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
  };

  const midInsertPayload = {
    ...baseInsert,
    folder_id: parsed.data.folderId ?? null,
    target_scope: parsed.data.targetScope ?? "any_post",
    target_media_id:
      parsed.data.targetScope === "specific_post"
        ? parsed.data.targetMediaId?.trim() || null
        : null,
    follow_gate_enabled: Boolean(parsed.data.followGateEnabled),
    follow_gate_message: parsed.data.followGateMessage?.trim() || null,
  };

  let inserted = await supabase
    .from("playbooks")
    .insert({
      ...midInsertPayload,
      flow_config: parsed.data.flowConfig ?? {},
    })
    .select(FULL_SELECT)
    .single();

  if (inserted.error && isMissingColumn(inserted.error)) {
    const midInsert = await supabase
      .from("playbooks")
      .insert(midInsertPayload)
      .select(MID_SELECT)
      .single();
    if (!midInsert.error && midInsert.data) {
      await supabase.from("audit_logs").insert({
        workspace_id: context.workspaceId,
        actor_user_id: context.userId,
        action: "playbook.created",
        resource_type: "playbook",
        resource_id: midInsert.data.id,
        metadata: {
          trigger_type: midInsert.data.trigger_type,
          safety_mode: midInsert.data.safety_mode,
          target_scope: midInsert.data.target_scope ?? "any_post",
        },
      });
      return NextResponse.json(
        { playbook: midInsert.data, migrationRequired: true },
        { status: 201, headers: NO_STORE }
      );
    }
    const fallbackInsert = await supabase
      .from("playbooks")
      .insert(baseInsert)
      .select(BASE_SELECT)
      .single();
    if (fallbackInsert.error || !fallbackInsert.data) {
      return NextResponse.json(
        { error: "Failed to create Playbook." },
        { status: 500, headers: NO_STORE }
      );
    }
    await supabase.from("audit_logs").insert({
      workspace_id: context.workspaceId,
      actor_user_id: context.userId,
      action: "playbook.created",
      resource_type: "playbook",
      resource_id: fallbackInsert.data.id,
      metadata: {
        trigger_type: fallbackInsert.data.trigger_type,
        safety_mode: fallbackInsert.data.safety_mode,
      },
    });
    return NextResponse.json(
      { playbook: fallbackInsert.data, migrationRequired: true },
      { status: 201, headers: NO_STORE }
    );
  }

  if (inserted.error || !inserted.data) {
    return NextResponse.json(
      { error: "Failed to create Playbook." },
      { status: 500, headers: NO_STORE }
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
      target_scope: inserted.data.target_scope ?? "any_post",
    },
  });

  return NextResponse.json(
    { playbook: inserted.data },
    { status: 201, headers: NO_STORE }
  );
}
