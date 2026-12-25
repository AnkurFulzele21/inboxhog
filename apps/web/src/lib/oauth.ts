import dns from "node:dns/promises";
import https from "node:https";
import net from "node:net";
import { after, type NextRequest } from "next/server";
import {
  WORKSPACE_API_KEY_PREFIX,
  isPrivateOrReservedIp,
  isSafeOutboundWebhookUrl,
  isWorkspaceApiKeyFormat,
  sha256Hex,
  type OAuthScope,
} from "@inboxhog/shared";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { getCanonicalAppUrl } from "@/lib/qstash";

export interface AuthenticatedAgent {
  tokenId: string;
  clientId: string;
  workspaceId: string;
  userId: string;
  scopes: string[];
  targetMode: "cloud" | "self_hosted";
  proxyConnectionId: string | null;
  authMethod: "oauth" | "api_key";
}

export type BearerAuthResult =
  | { ok: true; agent: AuthenticatedAgent }
  | {
      ok: false;
      status: 401 | 403;
      error: string;
      wwwAuthenticate: string;
    };

function buildWwwAuthenticate(requestOrigin: string, errorCode?: string): string {
  const canonical = getCanonicalAppUrl(requestOrigin);
  const base = `Bearer resource_metadata="${canonical}/.well-known/oauth-protected-resource"`;
  return errorCode ? `${base}, error="${errorCode}"` : base;
}

/**
 * Validates either an OAuth 2.1 `Authorization: Bearer <token>` header or a
 * static workspace API key (`X-API-Key: ih_live_...` / `Bearer ih_live_...`)
 * against SHA-256-hashed, non-revoked, unexpired rows in Postgres.
 */
export async function authenticateBearerToken(
  request: NextRequest,
  requiredScope?: OAuthScope | readonly OAuthScope[]
): Promise<BearerAuthResult> {
  const authHeader = request.headers.get("authorization") ?? "";
  const apiKeyHeader = request.headers.get("x-api-key")?.trim() ?? "";

  const bearerMatch = /^Bearer\s+(.+)$/i.exec(authHeader.trim());
  const rawToken =
    bearerMatch?.[1]?.trim() ||
    (apiKeyHeader.startsWith(WORKSPACE_API_KEY_PREFIX) ? apiKeyHeader : "");

  if (!rawToken) {
    return {
      ok: false,
      status: 401,
      error: "Missing Bearer OAuth token or X-API-Key header.",
      wwwAuthenticate: buildWwwAuthenticate(request.nextUrl.origin),
    };
  }

  if (rawToken.startsWith(WORKSPACE_API_KEY_PREFIX)) {
    if (!isWorkspaceApiKeyFormat(rawToken)) {
      return {
        ok: false,
        status: 401,
        error: "Invalid workspace API key format.",
        wwwAuthenticate: buildWwwAuthenticate(
          request.nextUrl.origin,
          "invalid_token"
        ),
      };
    }

    const keyHash = sha256Hex(rawToken);
    const admin = createSupabaseAdminClient();
    const { data, error } = await admin
      .from("workspace_api_keys")
      .select(
        "id, workspace_id, created_by_user_id, name, scopes, expires_at, revoked_at"
      )
      .eq("key_hash", keyHash)
      .is("revoked_at", null)
      .maybeSingle();

    if (error || !data) {
      return {
        ok: false,
        status: 401,
        error: "Invalid or revoked workspace API key.",
        wwwAuthenticate: buildWwwAuthenticate(
          request.nextUrl.origin,
          "invalid_token"
        ),
      };
    }

    if (data.expires_at) {
      const expiresMs = new Date(data.expires_at).getTime();
      if (!Number.isFinite(expiresMs) || expiresMs <= Date.now()) {
        return {
          ok: false,
          status: 401,
          error: "Workspace API key has expired.",
          wwwAuthenticate: buildWwwAuthenticate(
            request.nextUrl.origin,
            "invalid_token"
          ),
        };
      }
    }

    const scopes = Array.isArray(data.scopes) ? (data.scopes as string[]) : [];
    if (requiredScope) {
      const requiredList = Array.isArray(requiredScope)
        ? requiredScope
        : [requiredScope];
      const hasScope = requiredList.some((s) => scopes.includes(s));
      if (!hasScope) {
        return {
          ok: false,
          status: 403,
          error: `Missing required API key scope: ${requiredList.join(" or ")}.`,
          wwwAuthenticate: buildWwwAuthenticate(
            request.nextUrl.origin,
            "insufficient_scope"
          ),
        };
      }
    }

    const memberRes = await admin
      .from("workspace_members")
      .select("user_id")
      .eq("workspace_id", data.workspace_id)
      .eq("user_id", data.created_by_user_id)
      .maybeSingle();

    if (memberRes.error) {
      return {
        ok: false,
        status: 401,
        error: "Could not verify workspace membership.",
        wwwAuthenticate: buildWwwAuthenticate(
          request.nextUrl.origin,
          "invalid_token"
        ),
      };
    }

    if (!memberRes.data) {
      const { error: revErr } = await admin
        .from("workspace_api_keys")
        .update({ revoked_at: new Date().toISOString() })
        .eq("id", data.id);
      if (revErr) {
        console.error("[oauth] failed to revoke removed-member API key:", revErr.message);
      }
      return {
        ok: false,
        status: 401,
        error: "Workspace membership has been revoked.",
        wwwAuthenticate: buildWwwAuthenticate(
          request.nextUrl.origin,
          "invalid_token"
        ),
      };
    }

    const keyId = data.id;
    const touchKey = async () => {
      const { error: touchErr } = await admin
        .from("workspace_api_keys")
        .update({ last_used_at: new Date().toISOString() })
        .eq("id", keyId);
      if (touchErr) {
        console.error("[oauth] api key last_used_at update failed:", touchErr.message);
      }
    };
    try {
      after(touchKey);
    } catch {
      void touchKey();
    }

    return {
      ok: true,
      agent: {
        tokenId: data.id,
        clientId: `api-key:${data.name}`,
        workspaceId: data.workspace_id,
        userId: data.created_by_user_id,
        scopes,
        targetMode: "cloud",
        proxyConnectionId: null,
        authMethod: "api_key",
      },
    };
  }

  if (!rawToken || rawToken.length < 24 || rawToken.length > 256) {
    return {
      ok: false,
      status: 401,
      error: "Invalid Bearer token format.",
      wwwAuthenticate: buildWwwAuthenticate(
        request.nextUrl.origin,
        "invalid_token"
      ),
    };
  }

  const tokenHash = sha256Hex(rawToken);
  const admin = createSupabaseAdminClient();
  const { data, error } = await admin
    .from("oauth_tokens")
    .select(
      "id, client_id, workspace_id, user_id, scopes, target_mode, proxy_connection_id, expires_at, revoked_at"
    )
    .eq("access_token_hash", tokenHash)
    .is("revoked_at", null)
    .maybeSingle();

  if (error || !data) {
    return {
      ok: false,
      status: 401,
      error: "Invalid or revoked OAuth token.",
      wwwAuthenticate: buildWwwAuthenticate(
        request.nextUrl.origin,
        "invalid_token"
      ),
    };
  }

  const expiresMs = new Date(data.expires_at).getTime();
  if (!Number.isFinite(expiresMs) || expiresMs <= Date.now()) {
    return {
      ok: false,
      status: 401,
      error: "OAuth access token has expired. Refresh via /oauth/token.",
      wwwAuthenticate: buildWwwAuthenticate(
        request.nextUrl.origin,
        "invalid_token"
      ),
    };
  }

  const scopes = Array.isArray(data.scopes) ? (data.scopes as string[]) : [];
  if (requiredScope) {
    const requiredList = Array.isArray(requiredScope)
      ? requiredScope
      : [requiredScope];
    const hasScope = requiredList.some((s) => scopes.includes(s));
    if (!hasScope) {
      return {
        ok: false,
        status: 403,
        error: `Missing required OAuth scope: ${requiredList.join(" or ")}.`,
        wwwAuthenticate: buildWwwAuthenticate(
          request.nextUrl.origin,
          "insufficient_scope"
        ),
      };
    }
  }

  // Verify the token owner is still an active member of the workspace (HIGH #6).
  const memberRes = await admin
    .from("workspace_members")
    .select("user_id")
    .eq("workspace_id", data.workspace_id)
    .eq("user_id", data.user_id)
    .maybeSingle();

  if (memberRes.error) {
    return {
      ok: false,
      status: 401,
      error: "Could not verify workspace membership.",
      wwwAuthenticate: buildWwwAuthenticate(
        request.nextUrl.origin,
        "invalid_token"
      ),
    };
  }

  if (!memberRes.data) {
    const { error: revErr } = await admin
      .from("oauth_tokens")
      .update({ revoked_at: new Date().toISOString() })
      .eq("id", data.id);
    if (revErr) {
      console.error("[oauth] failed to revoke removed-member token:", revErr.message);
    }
    return {
      ok: false,
      status: 401,
      error: "Workspace membership has been revoked.",
      wwwAuthenticate: buildWwwAuthenticate(
        request.nextUrl.origin,
        "invalid_token"
      ),
    };
  }

  // Best-effort usage timestamp update executed via Next.js after() (MEDIUM #9).
  const tokenId = data.id;
  const touch = async () => {
    const { error: touchErr } = await admin
      .from("oauth_tokens")
      .update({ last_used_at: new Date().toISOString() })
      .eq("id", tokenId);
    if (touchErr) {
      console.error("[oauth] last_used_at update failed:", touchErr.message);
    }
  };
  try {
    after(touch);
  } catch {
    void touch();
  }

  const targetMode: "cloud" | "self_hosted" =
    data.target_mode === "self_hosted" ? "self_hosted" : "cloud";

  return {
    ok: true,
    agent: {
      tokenId: data.id,
      clientId: data.client_id,
      workspaceId: data.workspace_id,
      userId: data.user_id,
      scopes,
      targetMode,
      proxyConnectionId: data.proxy_connection_id ?? null,
      authMethod: "oauth",
    },
  };
}

const MAX_PROXY_RESPONSE_BYTES = 1_048_576; // 1 MB hard cap

/**
 * Relays an MCP JSON-RPC call to a user's self-hosted InboxHog instance over
 * DNS-pinned HTTPS (blocks SSRF against loopback, RFC-1918, link-local,
 * cloud metadata `169.254.169.254`, IPv4-mapped IPv6, and DNS rebinding).
 */
export async function relayToSelfHostedInstance(params: {
  instanceUrl: string;
  apiKey: string;
  path: string;
  method: "GET" | "POST";
  body?: string;
  canonicalOrigin?: string;
  proxyHop?: number;
}): Promise<{ ok: true; status: number; body: string } | { ok: false; status: number; error: string }> {
  const cleanedBase = params.instanceUrl.trim().replace(/\/+$/, "");
  if (!isSafeOutboundWebhookUrl(cleanedBase)) {
    return {
      ok: false,
      status: 400,
      error: "Self-hosted instance URL rejected (HTTPS public host required).",
    };
  }

  let baseUrl: URL;
  try {
    baseUrl = new URL(cleanedBase);
  } catch {
    return { ok: false, status: 400, error: "Malformed self-hosted instance URL." };
  }
  if (baseUrl.search || baseUrl.hash) {
    return {
      ok: false,
      status: 400,
      error: "Self-hosted instance URL must not contain a query string or fragment.",
    };
  }

  const normalizedPath = params.path.startsWith("/")
    ? params.path
    : `/${params.path}`;
  let targetUrl: URL;
  try {
    targetUrl = new URL(`${cleanedBase}${normalizedPath}`);
  } catch {
    return { ok: false, status: 400, error: "Malformed proxy target URL." };
  }

  if (!isSafeOutboundWebhookUrl(targetUrl.toString())) {
    return { ok: false, status: 400, error: "Unsafe proxy target URL." };
  }

  if (params.canonicalOrigin) {
    try {
      if (targetUrl.origin === new URL(params.canonicalOrigin).origin) {
        return {
          ok: false,
          status: 400,
          error: "Self-hosted proxy cannot target this same InboxHog origin.",
        };
      }
    } catch {
      // Ignore malformed canonicalOrigin override.
    }
  }

  const hostname = targetUrl.hostname.replace(/^\[|\]$/g, "").replace(/\.+$/, "");
  let resolvedIps: Array<{ address: string; family: number }>;
  try {
    resolvedIps = await dns.lookup(hostname, { all: true });
  } catch {
    return { ok: false, status: 502, error: "Could not resolve self-hosted host." };
  }

  if (
    resolvedIps.length === 0 ||
    resolvedIps.some((record) => isPrivateOrReservedIp(record.address))
  ) {
    return {
      ok: false,
      status: 403,
      error: "Self-hosted host resolved to a private or reserved IP address (SSRF blocked).",
    };
  }

  const target = resolvedIps[0];
  const family: 4 | 6 = target.family === 6 ? 6 : 4;
  const payload = params.body ?? "";

  try {
    const result = await new Promise<{ status: number; body: string }>(
      (resolve, reject) => {
        const headers: Record<string, string> = {
          Authorization: `Bearer ${params.apiKey}`,
          Accept: "application/json",
          Host: targetUrl.host,
          "X-InboxHog-Proxy-Hop": String((params.proxyHop ?? 0) + 1),
        };
        if (params.method === "POST") {
          headers["Content-Type"] = "application/json";
          headers["Content-Length"] = String(Buffer.byteLength(payload, "utf8"));
        }

        const req = https.request(
          {
            host: target.address,
            port: targetUrl.port ? Number(targetUrl.port) : 443,
            path: `${targetUrl.pathname}${targetUrl.search}`,
            method: params.method,
            family,
            servername: net.isIP(hostname) === 0 ? hostname : undefined,
            rejectUnauthorized: true,
            headers,
            timeout: 15_000,
          },
          (res) => {
            const chunks: Buffer[] = [];
            let total = 0;
            res.on("data", (chunk: Buffer) => {
              total += chunk.byteLength;
              if (total > MAX_PROXY_RESPONSE_BYTES) {
                req.destroy(new Error("Proxy response exceeded 1 MB cap."));
                return;
              }
              chunks.push(chunk);
            });
            res.on("end", () => {
              resolve({
                status: res.statusCode ?? 502,
                body: Buffer.concat(chunks).toString("utf8"),
              });
            });
            res.on("error", reject);
          }
        );

        req.on("timeout", () => {
          req.destroy(new Error("Self-hosted instance timed out."));
        });
        req.on("error", reject);
        if (params.method === "POST") {
          req.write(payload);
        }
        req.end();
      }
    );

    return { ok: true, status: result.status, body: result.body };
  } catch (err) {
    return {
      ok: false,
      status: 502,
      error:
        err instanceof Error
          ? err.message.slice(0, 180)
          : "Self-hosted proxy relay failed.",
    };
  }
}
