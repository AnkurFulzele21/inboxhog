import { z } from "zod";
import { NextRequest, NextResponse } from "next/server";
import {
  findUnfilledKnowledgePlaceholders,
  isSafeOutboundWebhookUrl,
} from "@inboxhog/shared";
import { getActiveWorkspaceContext } from "@/lib/supabase/workspace";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getCanonicalAppUrl } from "@/lib/qstash";
import { isAllowedMutationOrigin, readBoundedJson } from "@/lib/http-security";

const NO_STORE = { "Cache-Control": "no-store" };

const SafeHttpsUrlSchema = z
  .string()
  .trim()
  .url()
  .refine(
    (val) => isSafeOutboundWebhookUrl(val),
    "Only public HTTPS URLs without credentials are allowed."
  );

const CreateSourceSchema = z.object({
  sourceType: z.enum(["text", "faq", "url"]),
  title: z.string().trim().min(2).max(120),
  content: z.string().trim().max(4000).default(""),
  sourceUrl: SafeHttpsUrlSchema.optional().or(z.literal("")),
});

const PatchSourceSchema = z.object({
  id: z.string().uuid(),
  isActive: z.boolean(),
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
    .from("ai_knowledge_sources")
    .select("id, source_type, title, content, source_url, is_active, created_at")
    .eq("workspace_id", context.workspaceId)
    .order("created_at", { ascending: false })
    .limit(50);

  if (res.error) {
    if (isMissingTable(res.error)) {
      return NextResponse.json(
        { sources: [], migrationRequired: true },
        { status: 200, headers: NO_STORE }
      );
    }
    return NextResponse.json(
      { error: "Failed to load knowledge sources." },
      { status: 500, headers: NO_STORE }
    );
  }

  return NextResponse.json(
    { sources: res.data ?? [], migrationRequired: false },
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
  if (context.role !== "owner" && context.role !== "admin") {
    return NextResponse.json(
      { error: "Only workspace owners and admins can add AI sources." },
      { status: 403, headers: NO_STORE }
    );
  }

  const body = await readBoundedJson(request, 16_384);
  if (!body.ok) {
    return NextResponse.json({ error: body.error }, { status: body.status, headers: NO_STORE });
  }
  const parsed = CreateSourceSchema.safeParse(body.data);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid knowledge source payload." },
      { status: 400, headers: NO_STORE }
    );
  }

  if (parsed.data.sourceType === "url" && !parsed.data.sourceUrl) {
    return NextResponse.json(
      { error: "Provide a valid HTTPS URL for a website source." },
      { status: 400, headers: NO_STORE }
    );
  }

  const placeholders = findUnfilledKnowledgePlaceholders({
    title: parsed.data.title,
    content: parsed.data.content,
    sourceUrl: parsed.data.sourceType === "url" ? parsed.data.sourceUrl : "",
  });
  if (placeholders.length > 0) {
    return NextResponse.json(
      {
        error: `Replace placeholder text before saving: ${placeholders.join(", ")}`,
        placeholders,
      },
      { status: 400, headers: NO_STORE }
    );
  }

  const supabase = await createSupabaseServerClient();
  const inserted = await supabase
    .from("ai_knowledge_sources")
    .insert({
      workspace_id: context.workspaceId,
      source_type: parsed.data.sourceType,
      title: parsed.data.title,
      content: parsed.data.content,
      source_url: parsed.data.sourceUrl || null,
      is_active: true,
    })
    .select("id, source_type, title, content, source_url, is_active, created_at")
    .single();

  if (inserted.error) {
    if (isMissingTable(inserted.error)) {
      return NextResponse.json(
        {
          error:
            "AI knowledge sources are temporarily unavailable. Please try again shortly.",
          migrationRequired: true,
        },
        { status: 409, headers: NO_STORE }
      );
    }
    return NextResponse.json(
      { error: "Failed to save knowledge source." },
      { status: 500, headers: NO_STORE }
    );
  }

  return NextResponse.json({ source: inserted.data }, { status: 201, headers: NO_STORE });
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

  const body = await readBoundedJson(request, 4_096);
  if (!body.ok) {
    return NextResponse.json({ error: body.error }, { status: body.status, headers: NO_STORE });
  }
  const parsed = PatchSourceSchema.safeParse(body.data);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid update payload." }, { status: 400, headers: NO_STORE });
  }

  const supabase = await createSupabaseServerClient();
  const updated = await supabase
    .from("ai_knowledge_sources")
    .update({ is_active: parsed.data.isActive })
    .eq("id", parsed.data.id)
    .eq("workspace_id", context.workspaceId)
    .select("id, is_active")
    .maybeSingle();

  if (updated.error) {
    if (isMissingTable(updated.error)) {
      return NextResponse.json(
        {
          error:
            "AI knowledge sources are temporarily unavailable. Please try again shortly.",
          migrationRequired: true,
        },
        { status: 409, headers: NO_STORE }
      );
    }
    return NextResponse.json(
      { error: "Failed to update knowledge source." },
      { status: 500, headers: NO_STORE }
    );
  }
  if (!updated.data) {
    return NextResponse.json({ error: "Source not found." }, { status: 404, headers: NO_STORE });
  }

  return NextResponse.json({ source: updated.data }, { status: 200, headers: NO_STORE });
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
  if (context.role !== "owner" && context.role !== "admin") {
    return NextResponse.json({ error: "Forbidden." }, { status: 403, headers: NO_STORE });
  }

  const id = request.nextUrl.searchParams.get("id")?.trim() ?? "";
  if (!z.string().uuid().safeParse(id).success) {
    return NextResponse.json({ error: "Invalid source id." }, { status: 400, headers: NO_STORE });
  }

  const supabase = await createSupabaseServerClient();
  const del = await supabase
    .from("ai_knowledge_sources")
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
            "AI knowledge sources are temporarily unavailable. Please try again shortly.",
          migrationRequired: true,
        },
        { status: 409, headers: NO_STORE }
      );
    }
    return NextResponse.json(
      { error: "Failed to delete knowledge source." },
      { status: 500, headers: NO_STORE }
    );
  }
  if (!del.data) {
    return NextResponse.json({ error: "Source not found." }, { status: 404, headers: NO_STORE });
  }

  return NextResponse.json({ deleted: id }, { status: 200, headers: NO_STORE });
}
