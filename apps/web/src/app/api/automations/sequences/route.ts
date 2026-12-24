import { z } from "zod";
import { NextRequest, NextResponse } from "next/server";
import { getActiveWorkspaceContext } from "@/lib/supabase/workspace";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getCanonicalAppUrl } from "@/lib/qstash";
import { isAllowedMutationOrigin, readBoundedJson } from "@/lib/http-security";

const NO_STORE = { "Cache-Control": "no-store" };

const SequenceStepSchema = z.object({
  id: z.string().trim().min(1).max(60),
  delayHours: z.number().finite().min(0).max(720),
  body: z.string().trim().min(1).max(900),
});

const SequenceCreateSchema = z.object({
  name: z.string().trim().min(1).max(120),
  socialAccountId: z.string().uuid().nullable().optional(),
  isActive: z.boolean().default(false),
  steps: z.array(SequenceStepSchema).min(1).max(12),
});

const SequencePatchSchema = z.object({
  id: z.string().uuid(),
  name: z.string().trim().min(1).max(120).optional(),
  isActive: z.boolean().optional(),
  steps: z.array(SequenceStepSchema).min(1).max(12).optional(),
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
    .from("automation_sequences")
    .select("id, social_account_id, name, is_active, steps, created_at, updated_at")
    .eq("workspace_id", context.workspaceId)
    .order("updated_at", { ascending: false })
    .limit(50);

  if (res.error) {
    if (isMissingTable(res.error)) {
      return NextResponse.json(
        { sequences: [], migrationRequired: true },
        { status: 200, headers: NO_STORE }
      );
    }
    return NextResponse.json(
      { error: "Failed to load sequences." },
      { status: 500, headers: NO_STORE }
    );
  }

  return NextResponse.json(
    { sequences: res.data ?? [], migrationRequired: false },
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
  const parsed = SequenceCreateSchema.safeParse(body.data);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid sequence payload." },
      { status: 400, headers: NO_STORE }
    );
  }

  const supabase = await createSupabaseServerClient();
  if (parsed.data.socialAccountId) {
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
  }

  const inserted = await supabase
    .from("automation_sequences")
    .insert({
      workspace_id: context.workspaceId,
      social_account_id: parsed.data.socialAccountId ?? null,
      name: parsed.data.name,
      is_active: parsed.data.isActive,
      steps: parsed.data.steps,
    })
    .select("id, social_account_id, name, is_active, steps, created_at, updated_at")
    .single();

  if (inserted.error) {
    if (isMissingTable(inserted.error)) {
      return NextResponse.json(
        {
          error:
            "Apply supabase/migrations/0005_company_saas_os.sql in Supabase SQL Editor to save DM sequences.",
          migrationRequired: true,
        },
        { status: 409, headers: NO_STORE }
      );
    }
    return NextResponse.json(
      { error: "Failed to create sequence." },
      { status: 500, headers: NO_STORE }
    );
  }

  return NextResponse.json({ sequence: inserted.data }, { status: 201, headers: NO_STORE });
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

  const body = await readBoundedJson(request, 16_384);
  if (!body.ok) {
    return NextResponse.json({ error: body.error }, { status: body.status, headers: NO_STORE });
  }
  const parsed = SequencePatchSchema.safeParse(body.data);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid sequence update." },
      { status: 400, headers: NO_STORE }
    );
  }

  const payload: Record<string, unknown> = {};
  if (parsed.data.name !== undefined) payload.name = parsed.data.name;
  if (parsed.data.isActive !== undefined) payload.is_active = parsed.data.isActive;
  if (parsed.data.steps !== undefined) payload.steps = parsed.data.steps;
  if (Object.keys(payload).length === 0) {
    return NextResponse.json({ error: "No updatable fields provided." }, { status: 400, headers: NO_STORE });
  }

  const supabase = await createSupabaseServerClient();
  const updated = await supabase
    .from("automation_sequences")
    .update(payload)
    .eq("id", parsed.data.id)
    .eq("workspace_id", context.workspaceId)
    .select("id, social_account_id, name, is_active, steps, created_at, updated_at")
    .maybeSingle();

  if (updated.error) {
    if (isMissingTable(updated.error)) {
      return NextResponse.json(
        {
          error:
            "Apply supabase/migrations/0005_company_saas_os.sql in Supabase SQL Editor to update sequences.",
          migrationRequired: true,
        },
        { status: 409, headers: NO_STORE }
      );
    }
    return NextResponse.json(
      { error: "Failed to update sequence." },
      { status: 500, headers: NO_STORE }
    );
  }
  if (!updated.data) {
    return NextResponse.json({ error: "Sequence not found." }, { status: 404, headers: NO_STORE });
  }

  return NextResponse.json({ sequence: updated.data }, { status: 200, headers: NO_STORE });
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
    return NextResponse.json({ error: "Invalid sequence id." }, { status: 400, headers: NO_STORE });
  }

  const supabase = await createSupabaseServerClient();
  const del = await supabase
    .from("automation_sequences")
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
            "Apply supabase/migrations/0005_company_saas_os.sql in Supabase SQL Editor to delete sequences.",
          migrationRequired: true,
        },
        { status: 409, headers: NO_STORE }
      );
    }
    return NextResponse.json(
      { error: "Failed to delete sequence." },
      { status: 500, headers: NO_STORE }
    );
  }
  if (!del.data) {
    return NextResponse.json({ error: "Sequence not found." }, { status: 404, headers: NO_STORE });
  }

  return NextResponse.json({ deleted: id }, { status: 200, headers: NO_STORE });
}
