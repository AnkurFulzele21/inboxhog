import { z } from "zod";
import { NextRequest, NextResponse } from "next/server";
import { getActiveWorkspaceContext } from "@/lib/supabase/workspace";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getCanonicalAppUrl } from "@/lib/qstash";
import { isAllowedMutationOrigin, readBoundedJson } from "@/lib/http-security";

const NO_STORE = { "Cache-Control": "no-store" };

const BASE_SELECT =
  "id, ig_handle, full_name, email, intent, notes, source_post_id, conversation_id, created_at, updated_at";
const FULL_SELECT = `${BASE_SELECT}, status, automations_paused`;

const MergeSchema = z
  .object({
    primaryId: z.string().uuid(),
    secondaryId: z.string().uuid(),
  })
  .refine((d) => d.primaryId !== d.secondaryId, {
    message: "Choose two distinct contacts to merge.",
  });

const INTENT_RANK: Record<string, number> = {
  cold: 0,
  warm: 1,
  hot: 2,
};

function isMissingColumn(
  err: { code?: string; message?: string } | null | undefined
): boolean {
  if (!err) return false;
  if (err.code === "42703" || err.code === "PGRST204") return true;
  const lower = (err.message ?? "").toLowerCase();
  return lower.includes("does not exist") && lower.includes("column");
}

function isMissingTable(
  err: { code?: string; message?: string } | null | undefined
): boolean {
  if (!err) return false;
  if (err.code === "42P01" || err.code === "PGRST205") return true;
  const lower = (err.message ?? "").toLowerCase();
  return lower.includes("does not exist") || lower.includes("could not find the table");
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
    return NextResponse.json({ error: "Unauthorized." }, { status: 401, headers: NO_STORE });
  }

  const body = await readBoundedJson(request, 4_096);
  if (!body.ok) {
    return NextResponse.json({ error: body.error }, { status: body.status, headers: NO_STORE });
  }
  const parsed = MergeSchema.safeParse(body.data);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Select two different contacts to merge." },
      { status: 400, headers: NO_STORE }
    );
  }

  const supabase = await createSupabaseServerClient();
  let hasExtendedCols = true;
  let primaryData: Record<string, unknown> | null = null;
  let secondaryData: Record<string, unknown> | null = null;

  const [primFull, secFull] = await Promise.all([
    supabase
      .from("leads")
      .select(FULL_SELECT)
      .eq("id", parsed.data.primaryId)
      .eq("workspace_id", context.workspaceId)
      .maybeSingle(),
    supabase
      .from("leads")
      .select(FULL_SELECT)
      .eq("id", parsed.data.secondaryId)
      .eq("workspace_id", context.workspaceId)
      .maybeSingle(),
  ]);

  if (
    (primFull.error && isMissingColumn(primFull.error)) ||
    (secFull.error && isMissingColumn(secFull.error))
  ) {
    hasExtendedCols = false;
    const [primBase, secBase] = await Promise.all([
      supabase
        .from("leads")
        .select(BASE_SELECT)
        .eq("id", parsed.data.primaryId)
        .eq("workspace_id", context.workspaceId)
        .maybeSingle(),
      supabase
        .from("leads")
        .select(BASE_SELECT)
        .eq("id", parsed.data.secondaryId)
        .eq("workspace_id", context.workspaceId)
        .maybeSingle(),
    ]);
    if (primBase.error || secBase.error) {
      return NextResponse.json(
        { error: "Failed to load contacts for merge." },
        { status: 500, headers: NO_STORE }
      );
    }
    primaryData = (primBase.data ?? null) as unknown as Record<string, unknown> | null;
    secondaryData = (secBase.data ?? null) as unknown as Record<string, unknown> | null;
  } else if (primFull.error || secFull.error) {
    return NextResponse.json(
      { error: "Failed to load contacts for merge." },
      { status: 500, headers: NO_STORE }
    );
  } else {
    primaryData = (primFull.data ?? null) as unknown as Record<string, unknown> | null;
    secondaryData = (secFull.data ?? null) as unknown as Record<string, unknown> | null;
  }

  if (!primaryData || !secondaryData) {
    return NextResponse.json(
      { error: "One or both contacts could not be found in this workspace." },
      { status: 404, headers: NO_STORE }
    );
  }

  const primary = primaryData;
  const secondary = secondaryData;

  const mergedIntent =
    (INTENT_RANK[String(secondary.intent)] ?? 0) >
    (INTENT_RANK[String(primary.intent)] ?? 0)
      ? String(secondary.intent)
      : String(primary.intent);

  const noteParts = [
    typeof primary.notes === "string" ? primary.notes.trim() : "",
    typeof secondary.notes === "string" ? secondary.notes.trim() : "",
  ].filter(Boolean);
  const uniqueNotes = Array.from(new Set(noteParts)).join("\n---\n").slice(0, 2000);

  // Copy tags FIRST and abort before deleting secondary if tag migration fails
  const secTags = await supabase
    .from("lead_tag_links")
    .select("tag_id")
    .eq("workspace_id", context.workspaceId)
    .eq("lead_id", String(secondary.id));

  if (secTags.error && !isMissingTable(secTags.error)) {
    return NextResponse.json(
      { error: "Failed to read tags from secondary contact before merge." },
      { status: 500, headers: NO_STORE }
    );
  }

  if (!secTags.error && secTags.data && secTags.data.length > 0) {
    const tagRows = secTags.data.map((row) => ({
      workspace_id: context.workspaceId,
      lead_id: String(primary.id),
      tag_id: row.tag_id,
    }));
    const tagUp = await supabase
      .from("lead_tag_links")
      .upsert(tagRows, { onConflict: "lead_id,tag_id", ignoreDuplicates: true });
    if (tagUp.error && !isMissingTable(tagUp.error)) {
      return NextResponse.json(
        { error: "Failed to copy tags before merging contacts." },
        { status: 500, headers: NO_STORE }
      );
    }
  }

  // Strictly preserve opt-out (unsubscribed) and automations_paused flags!
  const updateFields: Record<string, unknown> = {
    full_name: primary.full_name || secondary.full_name || null,
    email: primary.email || secondary.email || null,
    source_post_id: primary.source_post_id || secondary.source_post_id || null,
    conversation_id: primary.conversation_id || secondary.conversation_id || null,
    intent: mergedIntent,
    notes: uniqueNotes,
  };
  if (hasExtendedCols) {
    updateFields.status =
      primary.status === "unsubscribed" || secondary.status === "unsubscribed"
        ? "unsubscribed"
        : "subscribed";
    updateFields.automations_paused = Boolean(
      primary.automations_paused || secondary.automations_paused
    );
  }

  const updated = await supabase
    .from("leads")
    .update(updateFields)
    .eq("id", String(primary.id))
    .eq("workspace_id", context.workspaceId)
    .select(hasExtendedCols ? FULL_SELECT : BASE_SELECT)
    .single();

  if (updated.error || !updated.data) {
    return NextResponse.json(
      { error: "Failed to merge contacts." },
      { status: 500, headers: NO_STORE }
    );
  }

  const delSec = await supabase
    .from("leads")
    .delete()
    .eq("id", String(secondary.id))
    .eq("workspace_id", context.workspaceId);

  if (delSec.error) {
    // Best-effort rollback of primary fields so a failed delete leaves clean data
    await supabase
      .from("leads")
      .update({
        full_name: primary.full_name ?? null,
        email: primary.email ?? null,
        source_post_id: primary.source_post_id ?? null,
        conversation_id: primary.conversation_id ?? null,
        intent: primary.intent,
        notes: primary.notes ?? "",
        ...(hasExtendedCols
          ? {
              status: primary.status ?? "subscribed",
              automations_paused: Boolean(primary.automations_paused),
            }
          : {}),
      })
      .eq("id", String(primary.id))
      .eq("workspace_id", context.workspaceId);

    return NextResponse.json(
      { error: "Failed to remove duplicate contact; merge rolled back." },
      { status: 500, headers: NO_STORE }
    );
  }

  await supabase.from("audit_logs").insert({
    workspace_id: context.workspaceId,
    actor_user_id: context.userId,
    action: "lead.merged",
    resource_type: "lead",
    resource_id: String(primary.id),
    metadata: {
      merged_handle: String(secondary.ig_handle),
      removed_id: String(secondary.id),
      preserved_opt_out:
        hasExtendedCols && updateFields.status === "unsubscribed",
    },
  });

  return NextResponse.json(
    {
      lead: hasExtendedCols
        ? updated.data
        : {
            ...(updated.data as unknown as Record<string, unknown>),
            status: "subscribed",
            automations_paused: false,
          },
      removedId: String(secondary.id),
    },
    { status: 200, headers: NO_STORE }
  );
}
