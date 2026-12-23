import { z } from "zod";
import { NextRequest, NextResponse } from "next/server";
import { getActiveWorkspaceContext } from "@/lib/supabase/workspace";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { getCanonicalAppUrl } from "@/lib/qstash";
import { isAllowedMutationOrigin } from "@/lib/http-security";

const UuidSchema = z.string().uuid();

export async function DELETE(
  request: NextRequest,
  ctx: { params: Promise<{ id: string }> }
) {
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

  const { id } = await ctx.params;
  if (!UuidSchema.safeParse(id).success) {
    return NextResponse.json({ error: "Invalid token ID." }, { status: 400 });
  }

  const admin = createSupabaseAdminClient();
  const isAdmin = context.role === "owner" || context.role === "admin";
  let query = admin
    .from("oauth_tokens")
    .update({ revoked_at: new Date().toISOString() })
    .eq("id", id)
    .eq("workspace_id", context.workspaceId)
    .is("revoked_at", null);

  if (!isAdmin) {
    query = query.eq("user_id", context.userId);
  }

  const { data, error } = await query.select("id").maybeSingle();
  if (error) {
    return NextResponse.json({ error: "Failed to revoke token." }, { status: 500 });
  }
  if (!data) {
    return NextResponse.json({ error: "Active token not found." }, { status: 404 });
  }

  return NextResponse.json({ ok: true, revokedId: data.id });
}

