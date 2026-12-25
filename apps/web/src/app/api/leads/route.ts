import { z } from "zod";
import { NextRequest, NextResponse } from "next/server";
import { LeadIntentSchema, leadsToCsv } from "@inboxhog/shared";
import { getActiveWorkspaceContext } from "@/lib/supabase/workspace";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getCanonicalAppUrl } from "@/lib/qstash";
import { isAllowedMutationOrigin, readBoundedJson } from "@/lib/http-security";

const NO_STORE = { "Cache-Control": "no-store" };

const BASE_LEAD_SELECT =
  "id, ig_handle, full_name, email, intent, notes, source_post_id, conversation_id, created_at, updated_at";
const FULL_LEAD_SELECT = `${BASE_LEAD_SELECT}, status, automations_paused`;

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
  status: z.enum(["subscribed", "unsubscribed"]).optional(),
  automationsPaused: z.boolean().optional(),
});

function escapeLikePattern(raw: string): string {
  // Preserve "." and "_" so email domains and Instagram handles match accurately.
  // Escape literal "_" for SQL LIKE and strip PostgREST .or() control delimiters and "%".
  return raw
    .replace(/[%(),*"\\]/g, "")
    .replace(/_/g, "\\_")
    .slice(0, 100);
}

function isMissingColumn(
  err: { code?: string; message?: string } | null | undefined
): boolean {
  if (!err) return false;
  if (err.code === "42703" || err.code === "PGRST204") return true;
  const lower = (err.message ?? "").toLowerCase();
  return lower.includes("does not exist") && lower.includes("column");
}

export async function GET(request: NextRequest) {
  const { authenticated, context } = await getActiveWorkspaceContext();
  if (!authenticated || !context) {
    return NextResponse.json(
      { error: "Unauthorized." },
      { status: 401, headers: NO_STORE }
    );
  }

  const params = request.nextUrl.searchParams;
  const intentParam = params.get("intent")?.trim() ?? "";
  const statusParam = params.get("status")?.trim() ?? "";
  const tagIdParam = params.get("tagId")?.trim() ?? "";
  const hasEmailParam = params.get("hasEmail")?.trim().toLowerCase() === "true";
  const pausedParam = params.get("paused")?.trim().toLowerCase() === "true";
  const queryParam = escapeLikePattern(params.get("q")?.trim() ?? "");
  const format = params.get("format")?.trim().toLowerCase() ?? "json";

  const supabase = await createSupabaseServerClient();

  let tagFilteredIds: string[] | null = null;
  if (tagIdParam && z.string().uuid().safeParse(tagIdParam).success) {
    const linkRes = await supabase
      .from("lead_tag_links")
      .select("lead_id")
      .eq("workspace_id", context.workspaceId)
      .eq("tag_id", tagIdParam);
    if (!linkRes.error) {
      tagFilteredIds = (linkRes.data ?? []).map((r) => r.lead_id);
      if (tagFilteredIds.length === 0) {
        if (format === "csv") {
          return new NextResponse(leadsToCsv([]), {
            status: 200,
            headers: {
              "content-type": "text/csv; charset=utf-8",
              "content-disposition": 'attachment; filename="inboxhog-leads.csv"',
              "x-content-type-options": "nosniff",
              "cache-control": "no-store",
            },
          });
        }
        return NextResponse.json({ leads: [] }, { headers: NO_STORE });
      }
    }
  }

  const buildQuery = (selectCols: string, includeStatusFilter: boolean) => {
    let q = supabase
      .from("leads")
      .select(selectCols)
      .eq("workspace_id", context.workspaceId)
      .order("created_at", { ascending: false })
      .limit(format === "csv" ? 2000 : 200);

    if (intentParam && LeadIntentSchema.safeParse(intentParam).success) {
      q = q.eq("intent", intentParam);
    }
    if (
      includeStatusFilter &&
      (statusParam === "subscribed" || statusParam === "unsubscribed")
    ) {
      q = q.eq("status", statusParam);
    }
    if (hasEmailParam) {
      q = q.not("email", "is", null).neq("email", "");
    }
    if (includeStatusFilter && pausedParam) {
      q = q.eq("automations_paused", true);
    }
    if (tagFilteredIds) {
      q = q.in("id", tagFilteredIds);
    }
    if (queryParam) {
      q = q.or(
        `ig_handle.ilike."%${queryParam}%",full_name.ilike."%${queryParam}%",email.ilike."%${queryParam}%",notes.ilike."%${queryParam}%"`
      );
    }
    return q;
  };

  let data: Array<Record<string, unknown>> = [];
  const fullRes = await buildQuery(FULL_LEAD_SELECT, true);
  if (fullRes.error && isMissingColumn(fullRes.error)) {
    const baseRes = await buildQuery(BASE_LEAD_SELECT, false);
    if (baseRes.error) {
      return NextResponse.json(
        { error: "Failed to load leads." },
        { status: 500, headers: NO_STORE }
      );
    }
    data = ((baseRes.data ?? []) as unknown as Array<Record<string, unknown>>).map((row) => ({
      ...row,
      status: "subscribed",
      automations_paused: false,
    }));
  } else if (fullRes.error) {
    return NextResponse.json(
      { error: "Failed to load leads." },
      { status: 500, headers: NO_STORE }
    );
  } else {
    data = (fullRes.data ?? []) as unknown as Array<Record<string, unknown>>;
  }

  if (format === "csv") {
    const csv = leadsToCsv(data as unknown as Parameters<typeof leadsToCsv>[0]);
    return new NextResponse(csv, {
      status: 200,
      headers: {
        "content-type": "text/csv; charset=utf-8",
        "content-disposition": 'attachment; filename="inboxhog-leads.csv"',
        "x-content-type-options": "nosniff",
        "cache-control": "no-store",
      },
    });
  }

  return NextResponse.json({ leads: data }, { headers: NO_STORE });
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

  const body = await readBoundedJson(request, 8_192);
  if (!body.ok) {
    return NextResponse.json(
      { error: body.error },
      { status: body.status, headers: NO_STORE }
    );
  }

  const parsed = CreateLeadSchema.safeParse(body.data);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid lead payload.", details: parsed.error.flatten() },
      { status: 400, headers: NO_STORE }
    );
  }

  const normalizedHandle = parsed.data.igHandle
    .replace(/^@+/, "")
    .trim()
    .toLowerCase();
  if (!normalizedHandle) {
    return NextResponse.json(
      { error: "Instagram handle cannot be empty." },
      { status: 400, headers: NO_STORE }
    );
  }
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
        { status: 404, headers: NO_STORE }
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
    .select(BASE_LEAD_SELECT)
    .single();

  if (upserted.error || !upserted.data) {
    return NextResponse.json(
      { error: "Failed to save lead." },
      { status: 500, headers: NO_STORE }
    );
  }

  return NextResponse.json({ lead: upserted.data }, { status: 201, headers: NO_STORE });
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
    return NextResponse.json(
      { error: "Unauthorized." },
      { status: 401, headers: NO_STORE }
    );
  }

  const body = await readBoundedJson(request, 8_192);
  if (!body.ok) {
    return NextResponse.json(
      { error: body.error },
      { status: body.status, headers: NO_STORE }
    );
  }

  const parsed = PatchLeadSchema.safeParse(body.data);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid lead update.", details: parsed.error.flatten() },
      { status: 400, headers: NO_STORE }
    );
  }

  const updatePayload: Record<string, unknown> = {};
  if (parsed.data.fullName !== undefined)
    updatePayload.full_name = parsed.data.fullName;
  if (parsed.data.email !== undefined)
    updatePayload.email = parsed.data.email?.toLowerCase() ?? null;
  if (parsed.data.intent !== undefined) updatePayload.intent = parsed.data.intent;
  if (parsed.data.notes !== undefined) updatePayload.notes = parsed.data.notes;
  if (parsed.data.status !== undefined) updatePayload.status = parsed.data.status;
  if (parsed.data.automationsPaused !== undefined)
    updatePayload.automations_paused = parsed.data.automationsPaused;

  if (Object.keys(updatePayload).length === 0) {
    return NextResponse.json(
      { error: "No updatable fields provided." },
      { status: 400, headers: NO_STORE }
    );
  }

  const supabase = await createSupabaseServerClient();
  const updated = await supabase
    .from("leads")
    .update(updatePayload)
    .eq("id", parsed.data.id)
    .eq("workspace_id", context.workspaceId)
    .select(
      parsed.data.status !== undefined || parsed.data.automationsPaused !== undefined
        ? FULL_LEAD_SELECT
        : BASE_LEAD_SELECT
    )
    .maybeSingle();

  if (updated.error) {
    if (isMissingColumn(updated.error)) {
      return NextResponse.json(
        {
          error:
            "Contact status updates are temporarily unavailable. Please try again shortly.",
          migrationRequired: true,
        },
        { status: 409, headers: NO_STORE }
      );
    }
    return NextResponse.json(
      { error: "Failed to update lead." },
      { status: 500, headers: NO_STORE }
    );
  }

  if (!updated.data) {
    return NextResponse.json(
      { error: "Lead not found." },
      { status: 404, headers: NO_STORE }
    );
  }

  return NextResponse.json({ lead: updated.data }, { headers: NO_STORE });
}

export async function DELETE(request: NextRequest) {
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

  const id = request.nextUrl.searchParams.get("id")?.trim() ?? "";
  if (!z.string().uuid().safeParse(id).success) {
    return NextResponse.json(
      { error: "Invalid contact id." },
      { status: 400, headers: NO_STORE }
    );
  }

  const supabase = await createSupabaseServerClient();
  const del = await supabase
    .from("leads")
    .delete()
    .eq("id", id)
    .eq("workspace_id", context.workspaceId)
    .select("id")
    .maybeSingle();

  if (del.error) {
    return NextResponse.json(
      { error: "Failed to delete contact." },
      { status: 500, headers: NO_STORE }
    );
  }
  if (!del.data) {
    return NextResponse.json(
      { error: "Contact not found." },
      { status: 404, headers: NO_STORE }
    );
  }

  return NextResponse.json({ deleted: id }, { headers: NO_STORE });
}
