import { z } from "zod";
import { NextRequest, NextResponse } from "next/server";
import { getActiveWorkspaceContext } from "@/lib/supabase/workspace";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { getCanonicalAppUrl } from "@/lib/qstash";
import { isAllowedMutationOrigin } from "@/lib/http-security";
import { enforceRateLimit, rateLimitJsonResponse } from "@/lib/rate-limit";

const NO_STORE = { "Cache-Control": "no-store" };
const UuidSchema = z.string().uuid();

export async function DELETE(
  request: NextRequest,
  ctx: { params: Promise<{ id: string }> }
) {
  const rl = enforceRateLimit(request, "agents:api-keys:delete", {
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

  if (context.role !== "owner" && context.role !== "admin") {
    return NextResponse.json(
      { error: "Only workspace owners or admins can revoke API keys." },
      { status: 403, headers: NO_STORE }
    );
  }

  const { id } = await ctx.params;
  if (!UuidSchema.safeParse(id).success) {
    return NextResponse.json(
      { error: "Invalid API key ID." },
      { status: 400, headers: NO_STORE }
    );
  }

  const admin = createSupabaseAdminClient();
  const { data, error } = await admin
    .from("workspace_api_keys")
    .update({ revoked_at: new Date().toISOString() })
    .eq("id", id)
    .eq("workspace_id", context.workspaceId)
    .is("revoked_at", null)
    .select("id, name, key_prefix")
    .maybeSingle();

  if (error) {
    return NextResponse.json(
      { error: "Failed to revoke API key." },
      { status: 500, headers: NO_STORE }
    );
  }
  if (!data) {
    return NextResponse.json(
      { error: "Active API key not found." },
      { status: 404, headers: NO_STORE }
    );
  }

  const auditRes = await admin.from("audit_logs").insert({
    workspace_id: context.workspaceId,
    actor_user_id: context.userId,
    action: "api_key.revoked",
    resource_type: "workspace_api_key",
    resource_id: data.id,
    metadata: {
      name: data.name,
      key_prefix: data.key_prefix,
    },
  });
  if (auditRes.error) {
    console.error("[api-keys] audit log error:", auditRes.error.message);
  }

  return NextResponse.json(
    { ok: true, revokedId: data.id },
    { headers: NO_STORE }
  );
}
