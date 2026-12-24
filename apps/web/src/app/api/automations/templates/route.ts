import crypto from "node:crypto";
import { z } from "zod";
import { NextRequest, NextResponse } from "next/server";
import { ApprovedLinkSchema, TriggerTypeSchema } from "@inboxhog/shared";
import { getActiveWorkspaceContext } from "@/lib/supabase/workspace";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getCanonicalAppUrl } from "@/lib/qstash";
import { isAllowedMutationOrigin, readBoundedJson } from "@/lib/http-security";

const NO_STORE = { "Cache-Control": "no-store" };

const TemplatePayloadSchema = z.object({
  triggerType: TriggerTypeSchema.optional(),
  triggerKeywords: z.array(z.string().trim().min(1).max(40)).max(25).optional(),
  publicReplyTemplates: z.array(z.string().trim().min(1).max(200)).max(10).optional(),
  openingDmTemplate: z.string().trim().max(900).optional(),
  aiCloserGoal: z.string().trim().max(1000).optional(),
  approvedLinks: z.array(ApprovedLinkSchema).max(10).optional(),
});

const TemplateCreateSchema = z.object({
  name: z.string().trim().min(1).max(120),
  description: z.string().trim().max(500).default(""),
  payload: TemplatePayloadSchema.default({}),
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
  const res = await supabase
    .from("user_templates")
    .select("id, name, description, payload, share_slug, created_at")
    .eq("workspace_id", context.workspaceId)
    .order("created_at", { ascending: false })
    .limit(50);

  if (res.error) {
    if (isMissingTable(res.error)) {
      return NextResponse.json(
        { templates: [], migrationRequired: true },
        { status: 200, headers: NO_STORE }
      );
    }
    return NextResponse.json(
      { error: "Failed to load templates." },
      { status: 500, headers: NO_STORE }
    );
  }

  return NextResponse.json(
    { templates: res.data ?? [], migrationRequired: false },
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

  const body = await readBoundedJson(request, 16_384);
  if (!body.ok) {
    return NextResponse.json({ error: body.error }, { status: body.status, headers: NO_STORE });
  }
  const parsed = TemplateCreateSchema.safeParse(body.data);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid template payload." },
      { status: 400, headers: NO_STORE }
    );
  }

  const shareSlug = `tpl-${crypto.randomBytes(6).toString("hex")}`;
  const supabase = await createSupabaseServerClient();
  const inserted = await supabase
    .from("user_templates")
    .insert({
      workspace_id: context.workspaceId,
      name: parsed.data.name,
      description: parsed.data.description,
      payload: parsed.data.payload,
      share_slug: shareSlug,
    })
    .select("id, name, description, payload, share_slug, created_at")
    .single();

  if (inserted.error) {
    if (isMissingTable(inserted.error)) {
      return NextResponse.json(
        {
          error:
            "Apply supabase/migrations/0005_company_saas_os.sql in Supabase SQL Editor to save reusable templates.",
          migrationRequired: true,
        },
        { status: 409, headers: NO_STORE }
      );
    }
    return NextResponse.json(
      { error: "Failed to save template." },
      { status: 500, headers: NO_STORE }
    );
  }

  return NextResponse.json({ template: inserted.data }, { status: 201, headers: NO_STORE });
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
    return NextResponse.json({ error: "Invalid template id." }, { status: 400, headers: NO_STORE });
  }

  const supabase = await createSupabaseServerClient();
  const del = await supabase
    .from("user_templates")
    .delete()
    .eq("id", id)
    .eq("workspace_id", context.workspaceId)
    .select("id")
    .maybeSingle();

  if (del.error) {
    if (isMissingTable(del.error)) {
      return NextResponse.json(
        {
          error:
            "Apply supabase/migrations/0005_company_saas_os.sql in Supabase SQL Editor to manage templates.",
          migrationRequired: true,
        },
        { status: 409, headers: NO_STORE }
      );
    }
    return NextResponse.json(
      { error: "Failed to delete template." },
      { status: 500, headers: NO_STORE }
    );
  }
  if (!del.data) {
    return NextResponse.json({ error: "Template not found." }, { status: 404, headers: NO_STORE });
  }

  return NextResponse.json({ deleted: id }, { status: 200, headers: NO_STORE });
}
