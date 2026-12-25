import crypto from "node:crypto";
import { z } from "zod";
import { NextRequest, NextResponse } from "next/server";
import {
  OAUTH_SCOPES,
  WORKSPACE_API_KEY_PREFIX,
  sha256Hex,
} from "@inboxhog/shared";
import { getActiveWorkspaceContext } from "@/lib/supabase/workspace";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { getCanonicalAppUrl } from "@/lib/qstash";
import { isAllowedMutationOrigin, readBoundedJson } from "@/lib/http-security";
import { enforceRateLimit, rateLimitJsonResponse } from "@/lib/rate-limit";
import { requireWorkspaceAccessResponse } from "@/lib/usage-quotas";

const NO_STORE = { "Cache-Control": "no-store" };
const MAX_ACTIVE_KEYS = 25;

const CreateApiKeySchema = z.object({
  name: z.string().trim().min(1, "Key name is required.").max(80),
  scopes: z
    .array(z.enum(OAUTH_SCOPES))
    .min(1, "Select at least one scope.")
    .default([...OAUTH_SCOPES]),
  expiresInDays: z
    .union([z.literal(0), z.literal(30), z.literal(90), z.literal(365)])
    .default(0),
});

function isMissingTableError(msg: string): boolean {
  const lower = msg.toLowerCase();
  return (
    lower.includes("does not exist") ||
    lower.includes("could not find the table")
  );
}

export async function POST(request: NextRequest) {
  const rl = enforceRateLimit(request, "agents:api-keys:create", {
    windowMs: 5 * 60 * 1000,
    maxRequests: 20,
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
      { error: "Only workspace owners or admins can create API keys." },
      { status: 403, headers: NO_STORE }
    );
  }

  const body = await readBoundedJson(request, 8192);
  if (!body.ok) {
    return NextResponse.json(
      { error: body.error },
      { status: body.status, headers: NO_STORE }
    );
  }

  const parsed = CreateApiKeySchema.safeParse(body.data);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid API key request." },
      { status: 400, headers: NO_STORE }
    );
  }

  const admin = createSupabaseAdminClient();
  const entitlementErr = await requireWorkspaceAccessResponse(
    admin,
    context.workspaceId,
    "static_api_keys",
    context.email,
    NO_STORE
  );
  if (entitlementErr) return entitlementErr;

  const countRes = await admin
    .from("workspace_api_keys")
    .select("id", { count: "exact", head: true })
    .eq("workspace_id", context.workspaceId)
    .is("revoked_at", null)
    .or(`expires_at.is.null,expires_at.gt.${new Date().toISOString()}`);

  if (countRes.error) {
    if (isMissingTableError(countRes.error.message)) {
      return NextResponse.json(
        {
          error:
            "API keys are temporarily unavailable. Please try again shortly.",
        },
        { status: 503, headers: NO_STORE }
      );
    }
    return NextResponse.json(
      { error: "Failed to check active API keys." },
      { status: 500, headers: NO_STORE }
    );
  }

  if ((countRes.count ?? 0) >= MAX_ACTIVE_KEYS) {
    return NextResponse.json(
      {
        error: `Maximum of ${MAX_ACTIVE_KEYS} active API keys per workspace reached. Revoke an unused key first.`,
      },
      { status: 400, headers: NO_STORE }
    );
  }

  const uniqueScopes = Array.from(new Set(parsed.data.scopes));
  const rawKey = `${WORKSPACE_API_KEY_PREFIX}${crypto.randomBytes(24).toString("hex")}`;
  const keyPrefix = rawKey.slice(0, 16);
  const keyHash = sha256Hex(rawKey);
  const expiresAt =
    parsed.data.expiresInDays > 0
      ? new Date(
          Date.now() + parsed.data.expiresInDays * 24 * 60 * 60 * 1000
        ).toISOString()
      : null;

  const ins = await admin
    .from("workspace_api_keys")
    .insert({
      workspace_id: context.workspaceId,
      created_by_user_id: context.userId,
      name: parsed.data.name,
      key_prefix: keyPrefix,
      key_hash: keyHash,
      scopes: uniqueScopes,
      expires_at: expiresAt,
    })
    .select("id, name, key_prefix, scopes, expires_at, last_used_at, created_at")
    .single();

  if (ins.error || !ins.data) {
    if (ins.error && isMissingTableError(ins.error.message)) {
      return NextResponse.json(
        {
          error:
            "API keys are temporarily unavailable. Please try again shortly.",
        },
        { status: 503, headers: NO_STORE }
      );
    }
    return NextResponse.json(
      { error: "Failed to create workspace API key." },
      { status: 500, headers: NO_STORE }
    );
  }

  const auditRes = await admin.from("audit_logs").insert({
    workspace_id: context.workspaceId,
    actor_user_id: context.userId,
    action: "api_key.created",
    resource_type: "workspace_api_key",
    resource_id: ins.data.id,
    metadata: {
      name: ins.data.name,
      key_prefix: ins.data.key_prefix,
      scopes: uniqueScopes,
      expires_at: expiresAt,
    },
  });
  if (auditRes.error) {
    console.error("[api-keys] audit log error:", auditRes.error.message);
  }

  return NextResponse.json(
    {
      ok: true,
      rawKey,
      apiKey: ins.data,
    },
    { status: 201, headers: NO_STORE }
  );
}
