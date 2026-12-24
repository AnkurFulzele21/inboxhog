import { z } from "zod";
import { NextRequest, NextResponse } from "next/server";
import { getActiveWorkspaceContext } from "@/lib/supabase/workspace";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getCanonicalAppUrl } from "@/lib/qstash";
import { isAllowedMutationOrigin, readBoundedJson } from "@/lib/http-security";

const NO_STORE = { "Cache-Control": "no-store" };

const LabelCreateSchema = z.object({
  name: z.string().trim().min(1).max(60),
  color: z
    .string()
    .trim()
    .regex(/^#[0-9A-Fa-f]{6}$/, "Color must be a 6-digit hex code.")
    .default("#1D4ED8"),
});

const LabelAssignSchema = z.object({
  conversationId: z.string().uuid(),
  labelId: z.string().uuid(),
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
  const [labelsRes, linksRes] = await Promise.all([
    supabase
      .from("inbox_labels")
      .select("id, name, color, created_at")
      .eq("workspace_id", context.workspaceId)
      .order("name", { ascending: true }),
    supabase
      .from("conversation_label_links")
      .select("conversation_id, label_id")
      .eq("workspace_id", context.workspaceId)
      .limit(5000),
  ]);

  if (isMissingTable(labelsRes.error) || isMissingTable(linksRes.error)) {
    return NextResponse.json(
      { labels: [], links: [], migrationRequired: true },
      { status: 200, headers: NO_STORE }
    );
  }
  if (labelsRes.error || linksRes.error) {
    return NextResponse.json(
      { error: "Failed to load inbox labels." },
      { status: 500, headers: NO_STORE }
    );
  }

  return NextResponse.json(
    { labels: labelsRes.data ?? [], links: linksRes.data ?? [], migrationRequired: false },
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
  const parsed = LabelCreateSchema.safeParse(body.data);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid label name or hex color." },
      { status: 400, headers: NO_STORE }
    );
  }

  const supabase = await createSupabaseServerClient();
  const inserted = await supabase
    .from("inbox_labels")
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
            "Inbox labels are temporarily unavailable. Please try again shortly.",
          migrationRequired: true,
        },
        { status: 409, headers: NO_STORE }
      );
    }
    if (inserted.error.code === "23505") {
      return NextResponse.json(
        { error: "A label with that name already exists." },
        { status: 409, headers: NO_STORE }
      );
    }
    return NextResponse.json(
      { error: "Failed to create label." },
      { status: 500, headers: NO_STORE }
    );
  }

  return NextResponse.json({ label: inserted.data }, { status: 201, headers: NO_STORE });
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

  const body = await readBoundedJson(request, 2_048);
  if (!body.ok) {
    return NextResponse.json({ error: body.error }, { status: body.status, headers: NO_STORE });
  }
  const parsed = LabelAssignSchema.safeParse(body.data);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid label assignment payload." },
      { status: 400, headers: NO_STORE }
    );
  }

  const supabase = await createSupabaseServerClient();
  const [convRes, labelRes] = await Promise.all([
    supabase
      .from("conversations")
      .select("id")
      .eq("id", parsed.data.conversationId)
      .eq("workspace_id", context.workspaceId)
      .maybeSingle(),
    supabase
      .from("inbox_labels")
      .select("id")
      .eq("id", parsed.data.labelId)
      .eq("workspace_id", context.workspaceId)
      .maybeSingle(),
  ]);

  if (isMissingTable(labelRes.error)) {
    return NextResponse.json(
      { error: "Inbox labels are temporarily unavailable. Please try again shortly.", migrationRequired: true },
      { status: 409, headers: NO_STORE }
    );
  }
  if (convRes.error || !convRes.data || labelRes.error || !labelRes.data) {
    return NextResponse.json(
      { error: "Conversation or label not found in this workspace." },
      { status: 404, headers: NO_STORE }
    );
  }

  if (parsed.data.action === "add") {
    const up = await supabase.from("conversation_label_links").upsert(
      {
        workspace_id: context.workspaceId,
        conversation_id: parsed.data.conversationId,
        label_id: parsed.data.labelId,
      },
      { onConflict: "conversation_id,label_id", ignoreDuplicates: true }
    );
    if (up.error) {
      if (isMissingTable(up.error)) {
        return NextResponse.json(
          { error: "Inbox labels are temporarily unavailable. Please try again shortly.", migrationRequired: true },
          { status: 409, headers: NO_STORE }
        );
      }
      return NextResponse.json({ error: "Failed to add label." }, { status: 500, headers: NO_STORE });
    }
  } else {
    const del = await supabase
      .from("conversation_label_links")
      .delete()
      .eq("workspace_id", context.workspaceId)
      .eq("conversation_id", parsed.data.conversationId)
      .eq("label_id", parsed.data.labelId);
    if (del.error) {
      if (isMissingTable(del.error)) {
        return NextResponse.json(
          { error: "Inbox labels are temporarily unavailable. Please try again shortly.", migrationRequired: true },
          { status: 409, headers: NO_STORE }
        );
      }
      return NextResponse.json({ error: "Failed to remove label." }, { status: 500, headers: NO_STORE });
    }
  }

  return NextResponse.json({ ok: true, ...parsed.data }, { status: 200, headers: NO_STORE });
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
    return NextResponse.json({ error: "Invalid label id." }, { status: 400, headers: NO_STORE });
  }

  const supabase = await createSupabaseServerClient();
  const del = await supabase
    .from("inbox_labels")
    .delete()
    .eq("id", id)
    .eq("workspace_id", context.workspaceId)
    .select("id")
    .maybeSingle();

  if (del.error) {
    if (isMissingTable(del.error)) {
      return NextResponse.json(
        { error: "Inbox labels are temporarily unavailable. Please try again shortly.", migrationRequired: true },
        { status: 409, headers: NO_STORE }
      );
    }
    return NextResponse.json({ error: "Failed to delete label." }, { status: 500, headers: NO_STORE });
  }
  if (!del.data) {
    return NextResponse.json({ error: "Label not found." }, { status: 404, headers: NO_STORE });
  }

  return NextResponse.json({ deleted: id }, { status: 200, headers: NO_STORE });
}
