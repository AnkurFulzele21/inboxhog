import { z } from "zod";
import { NextRequest, NextResponse } from "next/server";
import { getActiveWorkspaceContext } from "@/lib/supabase/workspace";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { getCanonicalAppUrl } from "@/lib/qstash";
import { isAllowedMutationOrigin } from "@/lib/http-security";
import { enforceRateLimit, rateLimitJsonResponse } from "@/lib/rate-limit";

const UuidSchema = z.string().uuid();
const NO_STORE = { "Cache-Control": "no-store" } as const;

export async function DELETE(
  request: NextRequest,
  ctx: { params: Promise<{ id: string }> }
) {
  const rl = enforceRateLimit(request, "agents:tokens:delete", {
    windowMs: 5 * 60 * 1000,
    maxRequests: 30,
  });
  if (!rl.ok) return rateLimitJsonResponse(rl.retryAfterSec);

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

  const { id } = await ctx.params;
  if (!UuidSchema.safeParse(id).success) {
    return NextResponse.json(
      { error: "Invalid token ID." },
      { status: 400, headers: NO_STORE }
    );
  }

  const admin = createSupabaseAdminClient();
  const isAdmin = context.role === "owner" || context.role === "admin";

  let lookup = admin
    .from("oauth_tokens")
    .select("id, family_id, client_id")
    .eq("id", id)
    .eq("workspace_id", context.workspaceId)
    .maybeSingle();

  if (!isAdmin) {
    lookup = admin
      .from("oauth_tokens")
      .select("id, family_id, client_id")
      .eq("id", id)
      .eq("workspace_id", context.workspaceId)
      .eq("user_id", context.userId)
      .maybeSingle();
  }

  const found = await lookup;
  if (found.error) {
    return NextResponse.json(
      { error: "Failed to locate token." },
      { status: 500, headers: NO_STORE }
    );
  }
  if (!found.data) {
    return NextResponse.json(
      { error: "Active token not found." },
      { status: 404, headers: NO_STORE }
    );
  }

  const nowIso = new Date().toISOString();
  const revokeRes = found.data.family_id
    ? await admin
        .from("oauth_tokens")
        .update({ revoked_at: nowIso })
        .eq("workspace_id", context.workspaceId)
        .eq("family_id", found.data.family_id)
        .is("revoked_at", null)
        .select("id")
    : await admin
        .from("oauth_tokens")
        .update({ revoked_at: nowIso })
        .eq("id", found.data.id)
        .eq("workspace_id", context.workspaceId)
        .is("revoked_at", null)
        .select("id");

  if (revokeRes.error) {
    return NextResponse.json(
      { error: "Failed to revoke token." },
      { status: 500, headers: NO_STORE }
    );
  }

  await admin.from("audit_logs").insert({
    workspace_id: context.workspaceId,
    actor_user_id: context.userId,
    action: "oauth_token.revoked",
    resource_type: "oauth_token",
    resource_id: found.data.id,
    metadata: {
      client_id: found.data.client_id,
      family_revoked_count: revokeRes.data?.length ?? 0,
    },
  });

  return NextResponse.json(
    {
      ok: true,
      revokedId: found.data.id,
      revokedCount: revokeRes.data?.length ?? 0,
    },
    { headers: NO_STORE }
  );
}
