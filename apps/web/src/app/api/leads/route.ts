import { z } from "zod";
import { NextRequest, NextResponse } from "next/server";
import { LeadIntentSchema, leadsToCsv } from "@inboxhog/shared";
import { getActiveWorkspaceContext } from "@/lib/supabase/workspace";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getCanonicalAppUrl } from "@/lib/qstash";
import { isAllowedMutationOrigin, readBoundedJson } from "@/lib/http-security";

const CreateLeadSchema = z.object({
  igHandle: z.string().trim().min(1).max(60),
  fullName: z.string().trim().max(120).nullable().optional(),
  email: z.string().trim().email().max(254).nullable().optional(),
  intent: LeadIntentSchema.default("warm"),
  notes: z.string().max(2000).default(""),
  sourcePostId: z.string().uuid().nullable().optional(),
});

const PatchLeadSchema = z.object({
  id: z.string().uuid(),
  fullName: z.string().trim().max(120).nullable().optional(),
  email: z.string().trim().email().max(254).nullable().optional(),
  intent: LeadIntentSchema.optional(),
  notes: z.string().max(2000).optional(),
});

function escapeLikePattern(raw: string): string {
  return raw.replace(/[\\%_*(),]/g, "").slice(0, 100);
}

export async function GET(request: NextRequest) {
  const { authenticated, context } = await getActiveWorkspaceContext();
  if (!authenticated || !context) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  }

  const params = request.nextUrl.searchParams;
  const intentParam = params.get("intent")?.trim() ?? "";
  const queryParam = escapeLikePattern(params.get("q")?.trim() ?? "");
  const format = params.get("format")?.trim().toLowerCase() ?? "json";

  const supabase = await createSupabaseServerClient();
  let query = supabase
    .from("leads")
    .select(
      "id, ig_handle, full_name, email, intent, notes, source_post_id, conversation_id, created_at, updated_at"
    )
    .eq("workspace_id", context.workspaceId)
    .order("created_at", { ascending: false })
    .limit(format === "csv" ? 2000 : 200);

  if (intentParam && LeadIntentSchema.safeParse(intentParam).success) {
    query = query.eq("intent", intentParam);
  }
  if (queryParam) {
    query = query.or(
      `ig_handle.ilike.%${queryParam}%,full_name.ilike.%${queryParam}%,email.ilike.%${queryParam}%`
    );
  }

  const { data, error } = await query;
  if (error) {
    return NextResponse.json(
      { error: "Failed to load leads." },
      { status: 500 }
    );
  }

  const rows = data ?? [];
  if (format === "csv") {
    const csv = leadsToCsv(rows);
    return new NextResponse(csv, {
      status: 200,
      headers: {
        "content-type": "text/csv; charset=utf-8",
        "content-disposition": 'attachment; filename="inboxhog-leads.csv"',
        "x-content-type-options": "nosniff",
      },
    });
  }

  return NextResponse.json({ leads: rows });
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

  const body = await readBoundedJson(request, 8_192);
  if (!body.ok) {
    return NextResponse.json({ error: body.error }, { status: body.status });
  }

  const parsed = CreateLeadSchema.safeParse(body.data);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid lead payload.", details: parsed.error.flatten() },
      { status: 400 }
    );
  }

  const normalizedHandle = parsed.data.igHandle
    .replace(/^@+/, "")
    .trim()
    .toLowerCase();
  const supabase = await createSupabaseServerClient();

  if (parsed.data.sourcePostId) {
    const postCheck = await supabase
      .from("scheduled_posts")
      .select("id")
      .eq("id", parsed.data.sourcePostId)
      .eq("workspace_id", context.workspaceId)
      .maybeSingle();

    if (postCheck.error || !postCheck.data) {
      return NextResponse.json(
        { error: "sourcePostId not found in this workspace." },
        { status: 404 }
      );
    }
  }

  const upserted = await supabase
    .from("leads")
    .upsert(
      {
        workspace_id: context.workspaceId,
        ig_handle: normalizedHandle,
        full_name: parsed.data.fullName ?? null,
        email: parsed.data.email?.toLowerCase() ?? null,
        intent: parsed.data.intent,
        notes: parsed.data.notes,
        source_post_id: parsed.data.sourcePostId ?? null,
      },
      { onConflict: "workspace_id,ig_handle" }
    )
    .select(
      "id, ig_handle, full_name, email, intent, notes, source_post_id, conversation_id, created_at, updated_at"
    )
    .single();

  if (upserted.error || !upserted.data) {
    return NextResponse.json(
      { error: "Failed to save lead." },
      { status: 500 }
    );
  }

  return NextResponse.json({ lead: upserted.data }, { status: 201 });
}

export async function PATCH(request: NextRequest) {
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

  const body = await readBoundedJson(request, 8_192);
  if (!body.ok) {
    return NextResponse.json({ error: body.error }, { status: body.status });
  }

  const parsed = PatchLeadSchema.safeParse(body.data);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid lead update.", details: parsed.error.flatten() },
      { status: 400 }
    );
  }

  const updatePayload: Record<string, unknown> = {};
  if (parsed.data.fullName !== undefined)
    updatePayload.full_name = parsed.data.fullName;
  if (parsed.data.email !== undefined)
    updatePayload.email = parsed.data.email?.toLowerCase() ?? null;
  if (parsed.data.intent !== undefined) updatePayload.intent = parsed.data.intent;
  if (parsed.data.notes !== undefined) updatePayload.notes = parsed.data.notes;

  if (Object.keys(updatePayload).length === 0) {
    return NextResponse.json(
      { error: "No updatable fields provided." },
      { status: 400 }
    );
  }

  const supabase = await createSupabaseServerClient();
  const updated = await supabase
    .from("leads")
    .update(updatePayload)
    .eq("id", parsed.data.id)
    .eq("workspace_id", context.workspaceId)
    .select(
      "id, ig_handle, full_name, email, intent, notes, source_post_id, conversation_id, created_at, updated_at"
    )
    .maybeSingle();

  if (updated.error || !updated.data) {
    return NextResponse.json({ error: "Lead not found." }, { status: 404 });
  }

  return NextResponse.json({ lead: updated.data });
}
