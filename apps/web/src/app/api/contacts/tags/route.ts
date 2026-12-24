import { z } from "zod";
import { NextRequest, NextResponse } from "next/server";
import { getActiveWorkspaceContext } from "@/lib/supabase/workspace";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getCanonicalAppUrl } from "@/lib/qstash";
import { isAllowedMutationOrigin, readBoundedJson } from "@/lib/http-security";

const NO_STORE = { "Cache-Control": "no-store" };

const TagCreateSchema = z.object({
  name: z.string().trim().min(1).max(60),
  color: z
    .string()
    .trim()
    .regex(/^#[0-9A-Fa-f]{6}$/, "Color must be a 6-digit hex code.")
    .default("#1D4ED8"),
});

const TagAssignSchema = z.object({
  leadIds: z.array(z.string().uuid()).min(1).max(100),
  tagId: z.string().uuid(),
  action: z.enum(["add", "remove"]),
});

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
  const [tagsRes, linksRes] = await Promise.all([
    supabase
      .from("contact_tags")
      .select("id, name, color, created_at")
      .eq("workspace_id", context.workspaceId)
      .order("name", { ascending: true }),
    supabase
      .from("lead_tag_links")
      .select("lead_id, tag_id")
      .eq("workspace_id", context.workspaceId)
      .limit(5000),
  ]);

  if (isMissingTable(tagsRes.error) || isMissingTable(linksRes.error)) {
    return NextResponse.json(
      { tags: [], links: [], migrationRequired: true },
      { status: 200, headers: NO_STORE }
    );
  }
  if (tagsRes.error || linksRes.error) {
    return NextResponse.json(
      { error: "Failed to load contact tags." },
      { status: 500, headers: NO_STORE }
    );
  }

  return NextResponse.json(
    { tags: tagsRes.data ?? [], links: linksRes.data ?? [], migrationRequired: false },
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
    return NextResponse.json({ error: "Unauthorized." }, { status: 401, headers: NO_STORE });
  }

  const body = await readBoundedJson(request, 2_048);
  if (!body.ok) {
    return NextResponse.json({ error: body.error }, { status: body.status, headers: NO_STORE });
  }
  const parsed = TagCreateSchema.safeParse(body.data);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid tag name or hex color." },
      { status: 400, headers: NO_STORE }
    );
  }

  const supabase = await createSupabaseServerClient();
  const inserted = await supabase
    .from("contact_tags")
    .insert({
      workspace_id: context.workspaceId,
      name: parsed.data.name,
      color: parsed.data.color,
    })
    .select("id, name, color, created_at")
    .single();

  if (inserted.error) {
    if (isMissingTable(inserted.error)) {
      return NextResponse.json(
        {
          error:
            "Apply supabase/migrations/0005_company_saas_os.sql in Supabase SQL Editor to create contact tags.",
          migrationRequired: true,
        },
        { status: 409, headers: NO_STORE }
      );
    }
    if (inserted.error.code === "23505") {
      return NextResponse.json(
        { error: "A tag with that name already exists." },
        { status: 409, headers: NO_STORE }
      );
    }
    return NextResponse.json(
      { error: "Failed to create tag." },
      { status: 500, headers: NO_STORE }
    );
  }

  return NextResponse.json({ tag: inserted.data }, { status: 201, headers: NO_STORE });
}

export async function PUT(request: NextRequest) {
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

  const body = await readBoundedJson(request, 8_192);
  if (!body.ok) {
    return NextResponse.json({ error: body.error }, { status: body.status, headers: NO_STORE });
  }
  const parsed = TagAssignSchema.safeParse(body.data);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid tag assignment payload." },
      { status: 400, headers: NO_STORE }
    );
  }

  const uniqueLeadIds = Array.from(new Set(parsed.data.leadIds));
  const supabase = await createSupabaseServerClient();

  // Verify tag and every lead belong strictly to this workspace
  const [tagRes, leadsRes] = await Promise.all([
    supabase
      .from("contact_tags")
      .select("id")
      .eq("id", parsed.data.tagId)
      .eq("workspace_id", context.workspaceId)
      .maybeSingle(),
    supabase
      .from("leads")
      .select("id")
      .eq("workspace_id", context.workspaceId)
      .in("id", uniqueLeadIds),
  ]);

  if (isMissingTable(tagRes.error)) {
    return NextResponse.json(
      {
        error:
          "Apply supabase/migrations/0005_company_saas_os.sql in Supabase SQL Editor to tag contacts.",
        migrationRequired: true,
      },
      { status: 409, headers: NO_STORE }
    );
  }
  if (tagRes.error || !tagRes.data) {
    return NextResponse.json({ error: "Tag not found." }, { status: 404, headers: NO_STORE });
  }

  const validLeadIds = (leadsRes.data ?? []).map((r) => r.id);
  if (validLeadIds.length === 0) {
    return NextResponse.json({ error: "No matching contacts found." }, { status: 404, headers: NO_STORE });
  }

  if (parsed.data.action === "add") {
    const rows = validLeadIds.map((leadId) => ({
      workspace_id: context.workspaceId,
      lead_id: leadId,
      tag_id: parsed.data.tagId,
    }));
    const up = await supabase
      .from("lead_tag_links")
      .upsert(rows, { onConflict: "lead_id,tag_id", ignoreDuplicates: true });
    if (up.error) {
      if (isMissingTable(up.error)) {
        return NextResponse.json(
          { error: "Apply supabase/migrations/0005_company_saas_os.sql first.", migrationRequired: true },
          { status: 409, headers: NO_STORE }
        );
      }
      return NextResponse.json({ error: "Failed to attach tag." }, { status: 500, headers: NO_STORE });
    }
  } else {
    const del = await supabase
      .from("lead_tag_links")
      .delete()
      .eq("workspace_id", context.workspaceId)
      .eq("tag_id", parsed.data.tagId)
      .in("lead_id", validLeadIds);
    if (del.error) {
      if (isMissingTable(del.error)) {
        return NextResponse.json(
          { error: "Apply supabase/migrations/0005_company_saas_os.sql first.", migrationRequired: true },
          { status: 409, headers: NO_STORE }
        );
      }
      return NextResponse.json({ error: "Failed to remove tag." }, { status: 500, headers: NO_STORE });
    }
  }

  return NextResponse.json(
    { ok: true, leadIds: validLeadIds, tagId: parsed.data.tagId, action: parsed.data.action },
    { status: 200, headers: NO_STORE }
  );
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
    return NextResponse.json({ error: "Unauthorized." }, { status: 401, headers: NO_STORE });
  }

  const id = request.nextUrl.searchParams.get("id")?.trim() ?? "";
  if (!z.string().uuid().safeParse(id).success) {
    return NextResponse.json({ error: "Invalid tag id." }, { status: 400, headers: NO_STORE });
  }

  const supabase = await createSupabaseServerClient();
  const del = await supabase
    .from("contact_tags")
    .delete()
    .eq("id", id)
    .eq("workspace_id", context.workspaceId)
    .select("id")
    .maybeSingle();

  if (del.error) {
    if (isMissingTable(del.error)) {
      return NextResponse.json(
        { error: "Apply supabase/migrations/0005_company_saas_os.sql first.", migrationRequired: true },
        { status: 409, headers: NO_STORE }
      );
    }
    return NextResponse.json({ error: "Failed to delete tag." }, { status: 500, headers: NO_STORE });
  }
  if (!del.data) {
    return NextResponse.json({ error: "Tag not found." }, { status: 404, headers: NO_STORE });
  }

  return NextResponse.json({ deleted: id }, { status: 200, headers: NO_STORE });
}
