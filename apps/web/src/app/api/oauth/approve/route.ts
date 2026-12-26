import crypto from "node:crypto";
import { z } from "zod";
import { NextRequest, NextResponse } from "next/server";
import {
  encryptSecret,
  isAllowedRedirectUri,
  isSafeOutboundWebhookUrl,
  OAUTH_SCOPES,
  sha256Hex,
} from "@inboxhog/shared";
import { getActiveWorkspaceContext } from "@/lib/supabase/workspace";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { getCanonicalAppUrl } from "@/lib/qstash";
import { isAllowedMutationOrigin, readBoundedJson } from "@/lib/http-security";
import { enforceRateLimit, rateLimitJsonResponse } from "@/lib/rate-limit";
import { requireWorkspaceAccessResponse } from "@/lib/usage-quotas";
import { clearPendingOAuthCookie } from "@/lib/oauth-pending";

const ApproveSchema = z.object({
  clientId: z.string().trim().min(1).max(128),
  redirectUri: z.string().trim().url().max(1000),
  state: z.string().max(2048).optional().default(""),
  codeChallenge: z.string().trim().min(43).max(128),
  scopes: z.array(z.enum(OAUTH_SCOPES)).min(1),
  target: z.enum(["cloud", "self_hosted"]).default("cloud"),
  proxyLabel: z.string().trim().min(1).max(100).optional(),
  instanceUrl: z.string().trim().url().max(300).optional(),
  apiKey: z.string().trim().min(1).max(512).optional(),
});

const CODE_TTL_MS = 5 * 60 * 1000;

export async function POST(request: NextRequest) {
  const rl = enforceRateLimit(request, "oauth:approve", {
    windowMs: 5 * 60 * 1000,
    maxRequests: 30,
  });
  if (!rl.ok) {
    return rateLimitJsonResponse(rl.retryAfterSec);
  }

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

  const body = await readBoundedJson(request, 16_384);
  if (!body.ok) {
    return NextResponse.json({ error: body.error }, { status: body.status });
  }

  const parsed = ApproveSchema.safeParse(body.data);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid authorization approval payload." },
      { status: 400 }
    );
  }

  const admin = createSupabaseAdminClient();
  const entitlementErr = await requireWorkspaceAccessResponse(
    admin,
    context.workspaceId,
    "mcp_server",
    context.email
  );
  if (entitlementErr) return entitlementErr;

  const clientRes = await admin
    .from("oauth_clients")
    .select("client_id, redirect_uris")
    .eq("client_id", parsed.data.clientId)
    .maybeSingle();

  if (clientRes.error || !clientRes.data) {
    return NextResponse.json({ error: "Unknown OAuth client." }, { status: 400 });
  }

  if (!isAllowedRedirectUri(clientRes.data.redirect_uris ?? [], parsed.data.redirectUri)) {
    return NextResponse.json({ error: "Invalid redirect_uri." }, { status: 400 });
  }

  let proxyConnectionId: string | null = null;
  if (parsed.data.target === "self_hosted") {
    if (context.role !== "owner" && context.role !== "admin") {
      return NextResponse.json(
        { error: "Only workspace owners or admins can register self-hosted proxies." },
        { status: 403 }
      );
    }

    const encryptionKey = process.env.TOKEN_ENCRYPTION_KEY?.trim() ?? "";
    if (!/^[0-9a-f]{64}$/i.test(encryptionKey)) {
      return NextResponse.json(
        { error: "TOKEN_ENCRYPTION_KEY is not configured." },
        { status: 503 }
      );
    }
    const instanceUrl = parsed.data.instanceUrl?.replace(/\/+$/, "") ?? "";
    const apiKey = parsed.data.apiKey ?? "";
    if (!instanceUrl || !apiKey) {
      return NextResponse.json(
        { error: "Self-hosted instance URL and API key are required." },
        { status: 400 }
      );
    }
    if (!isSafeOutboundWebhookUrl(instanceUrl)) {
      return NextResponse.json(
        {
          error:
            "Self-hosted instance URL must be a public HTTPS URL (localhost and private IPs are blocked).",
        },
        { status: 400 }
      );
    }

    let parsedInstance: URL;
    try {
      parsedInstance = new URL(instanceUrl);
    } catch {
      return NextResponse.json(
        { error: "Invalid self-hosted instance URL." },
        { status: 400 }
      );
    }
    if (parsedInstance.search || parsedInstance.hash) {
      return NextResponse.json(
        { error: "Self-hosted instance URL must not contain query parameters or fragments." },
        { status: 400 }
      );
    }
    try {
      if (parsedInstance.origin === new URL(canonicalOrigin).origin) {
        return NextResponse.json(
          { error: "Self-hosted instance URL cannot point to this same InboxHog origin." },
          { status: 400 }
        );
      }
    } catch {
      // Ignore malformed canonicalOrigin.
    }

    const proxyIns = await admin
      .from("mcp_proxy_connections")
      .insert({
        workspace_id: context.workspaceId,
        label: parsed.data.proxyLabel || "Self-hosted instance",
        instance_url: instanceUrl,
        api_key_enc: encryptSecret(apiKey, encryptionKey),
        is_active: true,
      })
      .select("id")
      .single();

    if (proxyIns.error || !proxyIns.data) {
      return NextResponse.json(
        { error: "Failed to save encrypted self-hosted proxy connection." },
        { status: 500 }
      );
    }
    proxyConnectionId = proxyIns.data.id;
  }

  const rawCode = `ih_code_${crypto.randomBytes(32).toString("hex")}`;
  const codeHash = sha256Hex(rawCode);
  const expiresAt = new Date(Date.now() + CODE_TTL_MS).toISOString();

  const codeIns = await admin.from("oauth_authorization_codes").insert({
    code_hash: codeHash,
    client_id: parsed.data.clientId,
    workspace_id: context.workspaceId,
    user_id: context.userId,
    redirect_uri: parsed.data.redirectUri,
    scopes: parsed.data.scopes,
    code_challenge: parsed.data.codeChallenge,
    code_challenge_method: "S256",
    target_mode: parsed.data.target,
    proxy_connection_id: proxyConnectionId,
    expires_at: expiresAt,
  });

  if (codeIns.error) {
    if (proxyConnectionId) {
      const { error: rollbackErr } = await admin
        .from("mcp_proxy_connections")
        .delete()
        .eq("id", proxyConnectionId)
        .eq("workspace_id", context.workspaceId);
      if (rollbackErr) {
        console.error("[oauth-approve] failed to roll back proxy row:", rollbackErr.message);
      }
    }
    return NextResponse.json(
      { error: "Failed to issue authorization code." },
      { status: 500 }
    );
  }

  const auditRes = await admin.from("audit_logs").insert({
    workspace_id: context.workspaceId,
    actor_user_id: context.userId,
    action: "oauth.authorized",
    resource_type: "oauth_client",
    resource_id: parsed.data.clientId,
    metadata: {
      scopes: parsed.data.scopes,
      target: parsed.data.target,
    },
  });
  if (auditRes.error) {
    console.error("[oauth-approve] audit log error:", auditRes.error.message);
  }

  const redirectUrl = new URL(parsed.data.redirectUri);
  redirectUrl.searchParams.set("code", rawCode);
  if (parsed.data.state) {
    redirectUrl.searchParams.set("state", parsed.data.state);
  }

  const response = NextResponse.json(
    { redirectUrl: redirectUrl.toString() },
    { headers: { "Cache-Control": "no-store" } }
  );
  clearPendingOAuthCookie(response, canonicalOrigin.startsWith("https://"));
  return response;
}

export async function DELETE(request: NextRequest) {
  const canonicalOrigin = getCanonicalAppUrl(request.nextUrl.origin);
  if (!isAllowedMutationOrigin(request, canonicalOrigin)) {
    return NextResponse.json(
      { error: "Cross-origin request denied." },
      { status: 403 }
    );
  }
  const response = NextResponse.json(
    { ok: true },
    { headers: { "Cache-Control": "no-store" } }
  );
  clearPendingOAuthCookie(response, canonicalOrigin.startsWith("https://"));
  return response;
}
