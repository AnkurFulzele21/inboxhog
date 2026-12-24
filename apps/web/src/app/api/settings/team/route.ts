import { z } from "zod";
import { NextRequest, NextResponse } from "next/server";
import { getActiveWorkspaceContext } from "@/lib/supabase/workspace";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getCanonicalAppUrl } from "@/lib/qstash";
import { isAllowedMutationOrigin, readBoundedJson } from "@/lib/http-security";

const NO_STORE = { "Cache-Control": "no-store" };

const InviteSchema = z.object({
  email: z.string().trim().email().max(180),
  role: z.enum(["admin", "member"]).default("member"),
  groupName: z.string().trim().min(1).max(60).default("General"),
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

  const isAdmin = context.role === "owner" || context.role === "admin";
  const supabase = await createSupabaseServerClient();
  const membersRes = await supabase
    .from("workspace_members")
    .select("user_id, role, created_at")
    .eq("workspace_id", context.workspaceId)
    .order("created_at", { ascending: true });

  if (membersRes.error) {
    return NextResponse.json(
      { error: "Failed to load team members." },
      { status: 500, headers: NO_STORE }
    );
  }

  if (!isAdmin) {
    return NextResponse.json(
      {
        members: membersRes.data ?? [],
        invitations: [],
        migrationRequired: false,
      },
      { status: 200, headers: NO_STORE }
    );
  }

  const invitesRes = await supabase
    .from("workspace_invitations")
    .select("id, email, role, group_name, status, created_at")
    .eq("workspace_id", context.workspaceId)
    .order("created_at", { ascending: false });

  const migrationRequired = Boolean(
    invitesRes.error && isMissingTable(invitesRes.error)
  );

  if (invitesRes.error && !migrationRequired) {
    return NextResponse.json(
      { error: "Failed to load invitations." },
      { status: 500, headers: NO_STORE }
    );
  }

  return NextResponse.json(
    {
      members: membersRes.data ?? [],
      invitations: migrationRequired ? [] : (invitesRes.data ?? []),
      migrationRequired,
    },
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
      { error: "Only workspace owners and admins can invite teammates." },
      { status: 403, headers: NO_STORE }
    );
  }

  const body = await readBoundedJson(request, 4_096);
  if (!body.ok) {
    return NextResponse.json({ error: body.error }, { status: body.status, headers: NO_STORE });
  }
  const parsed = InviteSchema.safeParse(body.data);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Provide a valid email address and role." },
      { status: 400, headers: NO_STORE }
    );
  }

  const supabase = await createSupabaseServerClient();
  const inserted = await supabase
    .from("workspace_invitations")
    .insert({
      workspace_id: context.workspaceId,
      email: parsed.data.email.toLowerCase(),
      role: parsed.data.role,
      group_name: parsed.data.groupName,
      status: "pending",
      invited_by: context.userId,
    })
    .select("id, email, role, group_name, status, created_at")
    .single();

  if (inserted.error) {
    if (isMissingTable(inserted.error)) {
      return NextResponse.json(
        {
          error:
            "Apply supabase/migrations/0005_company_saas_os.sql in Supabase SQL Editor to enable team invitations.",
          migrationRequired: true,
        },
        { status: 409, headers: NO_STORE }
      );
    }
    if (inserted.error.code === "23505") {
      return NextResponse.json(
        { error: "A pending invitation already exists for that email address." },
        { status: 409, headers: NO_STORE }
      );
    }
    return NextResponse.json(
      { error: "Failed to create invitation." },
      { status: 500, headers: NO_STORE }
    );
  }

  return NextResponse.json({ invitation: inserted.data }, { status: 201, headers: NO_STORE });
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
    return NextResponse.json({ error: "Invalid invitation id." }, { status: 400, headers: NO_STORE });
  }

  const supabase = await createSupabaseServerClient();
  const del = await supabase
    .from("workspace_invitations")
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
            "Apply supabase/migrations/0005_company_saas_os.sql in Supabase SQL Editor to manage team invitations.",
          migrationRequired: true,
        },
        { status: 409, headers: NO_STORE }
      );
    }
    return NextResponse.json(
      { error: "Failed to revoke invitation." },
      { status: 500, headers: NO_STORE }
    );
  }
  if (!del.data) {
    return NextResponse.json({ error: "Invitation not found." }, { status: 404, headers: NO_STORE });
  }

  return NextResponse.json({ deleted: id }, { status: 200, headers: NO_STORE });
}
