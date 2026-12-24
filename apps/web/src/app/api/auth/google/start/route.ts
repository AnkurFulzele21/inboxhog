import crypto from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { encryptSecret, sha256Hex } from "@inboxhog/shared";
import { getCanonicalAppUrl } from "@/lib/qstash";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { enforceRateLimit, rateLimitJsonResponse } from "@/lib/rate-limit";

const GOOGLE_STATE_COOKIE = "ih_google_oauth";
const COOKIE_MAX_AGE_SECONDS = 600;

function sanitizeNextPath(raw: string | null, canonicalOrigin: string): string {
  const value = (raw ?? "").trim();
  if (
    !value ||
    value.length > 500 ||
    !value.startsWith("/") ||
    value.startsWith("//") ||
    value.includes("\\") ||
    /[\u0000-\u001f]/.test(value)
  ) {
    return "/dashboard";
  }
  try {
    const resolved = new URL(value, canonicalOrigin);
    if (resolved.origin !== canonicalOrigin) return "/dashboard";
    return `${resolved.pathname}${resolved.search}${resolved.hash}`;
  } catch {
    return "/dashboard";
  }
}

function base64UrlSha256(input: string): string {
  return crypto
    .createHash("sha256")
    .update(input, "utf8")
    .digest("base64")
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/g, "");
}

function withSecurityHeaders(res: NextResponse): NextResponse {
  res.headers.set("Cache-Control", "no-store");
  res.headers.set("Referrer-Policy", "no-referrer");
  return res;
}

/**
 * Branded Google OIDC starter for InboxHog.
 * - When `GOOGLE_OAUTH_CLIENT_ID`, `GOOGLE_OAUTH_CLIENT_SECRET`, and
 *   `TOKEN_ENCRYPTION_KEY` are configured, Google shows `inboxhog.com` instead
 *   of `*.supabase.co` by redirecting through `/api/auth/google/callback` with
 *   PKCE S256 + SHA-256 bound nonce and exchanging via Supabase `signInWithIdToken`.
 * - Until those 2 Google env vars are set in root `.env`, seamlessly falls back
 *   to Supabase's built-in Google OAuth redirect so sign-in always works.
 */
export async function GET(request: NextRequest) {
  const rl = enforceRateLimit(request, "auth:google:start", {
    windowMs: 60_000,
    maxRequests: 20,
  });
  if (!rl.ok) {
    return rateLimitJsonResponse(rl.retryAfterSec);
  }

  const canonicalOrigin = getCanonicalAppUrl(request.nextUrl.origin);
  const nextPath = sanitizeNextPath(
    request.nextUrl.searchParams.get("next"),
    canonicalOrigin
  );

  const clientId = process.env.GOOGLE_OAUTH_CLIENT_ID?.trim() ?? "";
  const clientSecret = process.env.GOOGLE_OAUTH_CLIENT_SECRET?.trim() ?? "";
  const encryptionKey = process.env.TOKEN_ENCRYPTION_KEY?.trim() ?? "";

  if ((clientId || clientSecret) && !(clientId && clientSecret && /^[0-9a-f]{64}$/i.test(encryptionKey))) {
    console.warn(
      "[google-oidc] Partial Google OIDC configuration detected; falling back to Supabase Google OAuth."
    );
  }

  if (clientId && clientSecret && /^[0-9a-f]{64}$/i.test(encryptionKey)) {
    const state = crypto.randomBytes(32).toString("hex");
    const rawNonce = crypto.randomBytes(32).toString("hex");
    const hashedNonce = sha256Hex(rawNonce);
    const codeVerifier = crypto.randomBytes(32).toString("base64url");
    const codeChallenge = base64UrlSha256(codeVerifier);

    const sealed = encryptSecret(
      JSON.stringify({
        state,
        rawNonce,
        codeVerifier,
        nextPath,
        iat: Date.now(),
      }),
      encryptionKey
    );

    const authUrl = new URL("https://accounts.google.com/o/oauth2/v2/auth");
    authUrl.searchParams.set("client_id", clientId);
    authUrl.searchParams.set(
      "redirect_uri",
      `${canonicalOrigin}/api/auth/google/callback`
    );
    authUrl.searchParams.set("response_type", "code");
    authUrl.searchParams.set("scope", "openid email profile");
    authUrl.searchParams.set("state", state);
    authUrl.searchParams.set("nonce", hashedNonce);
    authUrl.searchParams.set("code_challenge", codeChallenge);
    authUrl.searchParams.set("code_challenge_method", "S256");
    authUrl.searchParams.set("prompt", "select_account");

    const res = NextResponse.redirect(authUrl.toString(), { status: 302 });
    res.cookies.set(GOOGLE_STATE_COOKIE, sealed, {
      httpOnly: true,
      sameSite: "lax",
      secure: canonicalOrigin.startsWith("https://"),
      path: "/api/auth/google",
      maxAge: COOKIE_MAX_AGE_SECONDS,
    });
    return withSecurityHeaders(res);
  }

  // Graceful fallback to Supabase Google OAuth while GOOGLE_OAUTH_CLIENT_ID/SECRET
  // are not yet configured in the runtime environment.
  try {
    const supabase = await createSupabaseServerClient();
    const { data, error } = await supabase.auth.signInWithOAuth({
      provider: "google",
      options: {
        redirectTo: `${canonicalOrigin}/auth/callback?next=${encodeURIComponent(nextPath)}`,
        skipBrowserRedirect: true,
      },
    });
    if (error || !data?.url) {
      return withSecurityHeaders(
        NextResponse.redirect(`${canonicalOrigin}/login?error=auth_callback_failed`, {
          status: 302,
        })
      );
    }
    return withSecurityHeaders(NextResponse.redirect(data.url, { status: 302 }));
  } catch {
    return withSecurityHeaders(
      NextResponse.redirect(`${canonicalOrigin}/login?error=auth_callback_failed`, {
        status: 302,
      })
    );
  }
}
