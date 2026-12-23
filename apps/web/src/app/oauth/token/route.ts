import crypto from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { sha256Hex, verifyPkceS256 } from "@inboxhog/shared";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { enforceRateLimit, rateLimitJsonResponse } from "@/lib/rate-limit";

const MAX_TOKEN_BODY_BYTES = 16_384;
const ACCESS_TOKEN_TTL_SEC = 60 * 60; // 1 hour
const REFRESH_TOKEN_TTL_SEC = 30 * 24 * 60 * 60; // 30 days

const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization",
};

const NO_STORE_HEADERS = {
  ...CORS_HEADERS,
  "Cache-Control": "no-store",
  Pragma: "no-cache",
};

export async function OPTIONS() {
  return new NextResponse(null, { status: 204, headers: CORS_HEADERS });
}

async function parseTokenParams(
  request: NextRequest
): Promise<Record<string, string> | null> {
  const lenHeader = request.headers.get("content-length");
  if (lenHeader) {
    const len = Number(lenHeader);
    if (!Number.isFinite(len) || len > MAX_TOKEN_BODY_BYTES) return null;
  }

  const rawBuf = Buffer.from(await request.arrayBuffer());
  if (rawBuf.byteLength > MAX_TOKEN_BODY_BYTES) return null;
  const rawText = rawBuf.toString("utf8");
  const contentType = (request.headers.get("content-type") ?? "").toLowerCase();

  try {
    if (contentType.includes("application/json")) {
      const parsed = JSON.parse(rawText) as Record<string, unknown>;
      const out: Record<string, string> = {};
      for (const [k, v] of Object.entries(parsed)) {
        if (typeof v === "string") out[k] = v.trim();
      }
      return out;
    }

    const sp = new URLSearchParams(rawText);
    const out: Record<string, string> = {};
    sp.forEach((v, k) => {
      out[k] = v.trim();
    });
    return out;
  } catch {
    return null;
  }
}

function generateTokenPair() {
  return {
    accessToken: `ih_at_${crypto.randomBytes(32).toString("hex")}`,
    refreshToken: `ih_rt_${crypto.randomBytes(32).toString("hex")}`,
  };
}

export async function POST(request: NextRequest) {
  const rl = enforceRateLimit(request, "oauth:token", {
    windowMs: 5 * 60 * 1000,
    maxRequests: 60,
  });
  if (!rl.ok) {
    return rateLimitJsonResponse(rl.retryAfterSec, NO_STORE_HEADERS, {
      error: "temporarily_unavailable",
      error_description: "Too many token requests. Please retry shortly.",
    });
  }

  const params = await parseTokenParams(request);
  if (!params) {
    return NextResponse.json(
      { error: "invalid_request", error_description: "Malformed or oversized body." },
      { status: 400, headers: NO_STORE_HEADERS }
    );
  }

  const grantType = params.grant_type ?? "";
  const admin = createSupabaseAdminClient();

  if (grantType === "authorization_code") {
    const code = params.code ?? "";
    const clientId = params.client_id ?? "";
    const redirectUri = params.redirect_uri ?? "";
    const codeVerifier = params.code_verifier ?? "";

    if (!code || !clientId || !redirectUri || !codeVerifier) {
      return NextResponse.json(
        { error: "invalid_request", error_description: "Missing required OAuth parameters." },
        { status: 400, headers: NO_STORE_HEADERS }
      );
    }

    const codeHash = sha256Hex(code);
    // Atomically consume single-use auth code (`consumed_at IS NULL`).
    const consumed = await admin
      .from("oauth_authorization_codes")
      .update({ consumed_at: new Date().toISOString() })
      .eq("code_hash", codeHash)
      .is("consumed_at", null)
      .select(
        "client_id, workspace_id, user_id, redirect_uri, scopes, code_challenge, target_mode, proxy_connection_id, expires_at"
      )
      .maybeSingle();

    if (consumed.error || !consumed.data) {
      return NextResponse.json(
        { error: "invalid_grant", error_description: "Authorization code is invalid or already used." },
        { status: 400, headers: NO_STORE_HEADERS }
      );
    }

    const row = consumed.data;
    const expiresMs = new Date(row.expires_at).getTime();
    if (
      !Number.isFinite(expiresMs) ||
      expiresMs <= Date.now() ||
      row.client_id !== clientId ||
      row.redirect_uri !== redirectUri ||
      !verifyPkceS256(codeVerifier, row.code_challenge)
    ) {
      return NextResponse.json(
        { error: "invalid_grant", error_description: "Code verification or PKCE check failed." },
        { status: 400, headers: NO_STORE_HEADERS }
      );
    }

    // Verify user is still a member of the workspace before issuing tokens.
    const memberRes = await admin
      .from("workspace_members")
      .select("user_id")
      .eq("workspace_id", row.workspace_id)
      .eq("user_id", row.user_id)
      .maybeSingle();
    if (memberRes.error || !memberRes.data) {
      return NextResponse.json(
        { error: "invalid_grant", error_description: "Workspace membership is no longer active." },
        { status: 400, headers: NO_STORE_HEADERS }
      );
    }

    const { accessToken, refreshToken } = generateTokenPair();
    const familyId = crypto.randomUUID();
    const accessExpiresAt = new Date(
      Date.now() + ACCESS_TOKEN_TTL_SEC * 1000
    ).toISOString();
    const refreshExpiresAt = new Date(
      Date.now() + REFRESH_TOKEN_TTL_SEC * 1000
    ).toISOString();

    const ins = await admin.from("oauth_tokens").insert({
      family_id: familyId,
      client_id: row.client_id,
      workspace_id: row.workspace_id,
      user_id: row.user_id,
      scopes: row.scopes,
      access_token_hash: sha256Hex(accessToken),
      refresh_token_hash: sha256Hex(refreshToken),
      target_mode: row.target_mode === "self_hosted" ? "self_hosted" : "cloud",
      proxy_connection_id: row.proxy_connection_id,
      expires_at: accessExpiresAt,
      refresh_expires_at: refreshExpiresAt,
    });

    if (ins.error) {
      return NextResponse.json(
        { error: "server_error", error_description: "Failed to persist token." },
        { status: 500, headers: NO_STORE_HEADERS }
      );
    }

    return NextResponse.json(
      {
        access_token: accessToken,
        token_type: "Bearer",
        expires_in: ACCESS_TOKEN_TTL_SEC,
        refresh_token: refreshToken,
        scope: (row.scopes as string[]).join(" "),
      },
      { headers: NO_STORE_HEADERS }
    );
  }

  if (grantType === "refresh_token") {
    const refreshTokenIn = params.refresh_token ?? "";
    const clientId = params.client_id ?? "";
    if (!refreshTokenIn || !clientId) {
      return NextResponse.json(
        { error: "invalid_request", error_description: "Missing refresh_token or client_id." },
        { status: 400, headers: NO_STORE_HEADERS }
      );
    }

    const refreshHash = sha256Hex(refreshTokenIn);
    // Atomically revoke old refresh token row bound to client_id (rotation prevents replay).
    const revoked = await admin
      .from("oauth_tokens")
      .update({ revoked_at: new Date().toISOString() })
      .eq("refresh_token_hash", refreshHash)
      .eq("client_id", clientId)
      .is("revoked_at", null)
      .select(
        "family_id, client_id, workspace_id, user_id, scopes, target_mode, proxy_connection_id, refresh_expires_at"
      )
      .maybeSingle();

    if (revoked.error || !revoked.data) {
      // OAuth 2.1 §4.3.1 replay detection: if an already-revoked refresh token is reused, revoke the whole family.
      if (!revoked.error) {
        const replayed = await admin
          .from("oauth_tokens")
          .select("family_id, revoked_at")
          .eq("refresh_token_hash", refreshHash)
          .maybeSingle();
        if (!replayed.error && replayed.data?.revoked_at && replayed.data.family_id) {
          const { error: famErr } = await admin
            .from("oauth_tokens")
            .update({ revoked_at: new Date().toISOString() })
            .eq("family_id", replayed.data.family_id)
            .is("revoked_at", null);
          if (famErr) {
            console.error("[oauth-token] family revocation failed:", famErr.message);
          }
        }
      }
      return NextResponse.json(
        { error: "invalid_grant", error_description: "Refresh token is invalid or revoked." },
        { status: 400, headers: NO_STORE_HEADERS }
      );
    }

    const row = revoked.data;
    const refreshExpMs = new Date(row.refresh_expires_at).getTime();
    if (!Number.isFinite(refreshExpMs) || refreshExpMs <= Date.now()) {
      return NextResponse.json(
        { error: "invalid_grant", error_description: "Refresh token expired." },
        { status: 400, headers: NO_STORE_HEADERS }
      );
    }

    // Verify user is still a member of the workspace before rotating tokens.
    const memberRes = await admin
      .from("workspace_members")
      .select("user_id")
      .eq("workspace_id", row.workspace_id)
      .eq("user_id", row.user_id)
      .maybeSingle();

    if (memberRes.error || !memberRes.data) {
      if (row.family_id) {
        const { error: famErr } = await admin
          .from("oauth_tokens")
          .update({ revoked_at: new Date().toISOString() })
          .eq("family_id", row.family_id)
          .is("revoked_at", null);
        if (famErr) {
          console.error("[oauth-token] removed-member family revoke failed:", famErr.message);
        }
      }
      return NextResponse.json(
        { error: "invalid_grant", error_description: "Workspace membership is no longer active." },
        { status: 400, headers: NO_STORE_HEADERS }
      );
    }

    const { accessToken, refreshToken } = generateTokenPair();
    const accessExpiresAt = new Date(
      Date.now() + ACCESS_TOKEN_TTL_SEC * 1000
    ).toISOString();
    const refreshExpiresAt = new Date(
      Date.now() + REFRESH_TOKEN_TTL_SEC * 1000
    ).toISOString();

    const ins = await admin.from("oauth_tokens").insert({
      family_id: row.family_id,
      client_id: row.client_id,
      workspace_id: row.workspace_id,
      user_id: row.user_id,
      scopes: row.scopes,
      access_token_hash: sha256Hex(accessToken),
      refresh_token_hash: sha256Hex(refreshToken),
      target_mode: row.target_mode === "self_hosted" ? "self_hosted" : "cloud",
      proxy_connection_id: row.proxy_connection_id,
      expires_at: accessExpiresAt,
      refresh_expires_at: refreshExpiresAt,
    });

    if (ins.error) {
      return NextResponse.json(
        { error: "server_error", error_description: "Failed to rotate token." },
        { status: 500, headers: NO_STORE_HEADERS }
      );
    }

    return NextResponse.json(
      {
        access_token: accessToken,
        token_type: "Bearer",
        expires_in: ACCESS_TOKEN_TTL_SEC,
        refresh_token: refreshToken,
        scope: (row.scopes as string[]).join(" "),
      },
      { headers: NO_STORE_HEADERS }
    );
  }

  return NextResponse.json(
    { error: "unsupported_grant_type" },
    { status: 400, headers: NO_STORE_HEADERS }
  );
}
