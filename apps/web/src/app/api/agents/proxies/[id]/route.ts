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

  if (context.role !== "owner" && context.role !== "admin") {
    return NextResponse.json({ error: "Forbidden." }, { status: 403 });
  }

  const { id } = await ctx.params;
  if (!UuidSchema.safeParse(id).success) {
    return NextResponse.json({ error: "Invalid proxy ID." }, { status: 400 });
  }

  const admin = createSupabaseAdminClient();
  const existing = await admin
    .from("mcp_proxy_connections")
    .select("id")
    .eq("id", id)
    .eq("workspace_id", context.workspaceId)
    .maybeSingle();

  if (existing.error) {
    return NextResponse.json(
      { error: "Failed to verify proxy connection." },
      { status: 500 }
    );
  }
  if (!existing.data) {
    return NextResponse.json(
      { error: "Proxy connection not found." },
      { status: 404 }
    );
  }

  // Fail closed: explicitly revoke linked tokens & purge unconsumed codes before deleting proxy.
  const [revokeTokensRes, purgeCodesRes] = await Promise.all([
    admin
      .from("oauth_tokens")
      .update({ revoked_at: new Date().toISOString() })
      .eq("proxy_connection_id", id)
      .eq("workspace_id", context.workspaceId)
      .is("revoked_at", null),
    admin
      .from("oauth_authorization_codes")
      .delete()
      .eq("proxy_connection_id", id)
      .eq("workspace_id", context.workspaceId)
      .is("consumed_at", null),
  ]);

  if (revokeTokensRes.error || purgeCodesRes.error) {
    return NextResponse.json(
      { error: "Failed to revoke tokens linked to this proxy." },
      { status: 500 }
    );
  }

  const { data: deleted, error } = await admin
    .from("mcp_proxy_connections")
    .delete()
    .eq("id", id)
    .eq("workspace_id", context.workspaceId)
    .select("id")
    .maybeSingle();

  if (error) {
    return NextResponse.json(
      { error: "Failed to remove proxy connection." },
      { status: 500 }
    );
  }
  if (!deleted) {
    return NextResponse.json(
      { error: "Proxy connection not found." },
      { status: 404 }
    );
  }

  return NextResponse.json({ ok: true, deletedId: deleted.id });
}
