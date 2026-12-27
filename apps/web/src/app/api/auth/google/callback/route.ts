import crypto from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { decryptSecret, sanitizeAuthNextPath } from "@inboxhog/shared";
import { getCanonicalAppUrl } from "@/lib/qstash";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { sendFounderWelcomeEmail } from "@/lib/email";
import { enforceRateLimit, rateLimitJsonResponse } from "@/lib/rate-limit";
import {
  OAUTH_PENDING_COOKIE_NAME,
  verifyPendingOAuthCookie,
} from "@/lib/oauth-pending";

const GOOGLE_STATE_COOKIE = "ih_google_oauth";
const MAX_STATE_AGE_MS = 10 * 60 * 1000;

interface GoogleOAuthStatePayload {
  state: string;
  rawNonce: string;
  codeVerifier: string;
  nextPath: string;
  iat: number;
}

function safeRedirect(url: string, clearSecure: boolean): NextResponse {
  const res = NextResponse.redirect(url, { status: 302 });
  res.headers.set("Cache-Control", "no-store");
  res.headers.set("Referrer-Policy", "no-referrer");
  res.cookies.set(GOOGLE_STATE_COOKIE, "", {
    httpOnly: true,
    sameSite: "lax",
    secure: clearSecure,
    path: "/api/auth/google",
    maxAge: 0,
  });
  return res;
}

function timingSafeEqualsHex(a: string, b: string): boolean {
  const aBuf = Buffer.from(a, "utf8");
  const bBuf = Buffer.from(b, "utf8");
  if (aBuf.length !== bBuf.length) return false;
  return crypto.timingSafeEqual(aBuf, bBuf);
}

/**
 * Branded Google OIDC callback on `https://inboxhog.com/api/auth/google/callback`.
 * Exchanges the authorization code + PKCE verifier directly with Google, then
 * establishes the Supabase session using `signInWithIdToken` + raw nonce
 * (Supabase hashes rawNonce with SHA-256 to match `id_token.nonce`).
 */
export async function GET(request: NextRequest) {
  const rl = enforceRateLimit(request, "auth:google:callback", {
    windowMs: 60_000,
    maxRequests: 30,
  });
  if (!rl.ok) {
    return rateLimitJsonResponse(rl.retryAfterSec, {
      "Cache-Control": "no-store",
      "Referrer-Policy": "no-referrer",
    });
  }

  const canonicalOrigin = getCanonicalAppUrl(request.nextUrl.origin);
  const isSecure = canonicalOrigin.startsWith("https://");
  const failUrl = `${canonicalOrigin}/login?error=auth_callback_failed`;

  const oauthError = request.nextUrl.searchParams.get("error");
  if (oauthError) {
    const mapped =
      oauthError === "access_denied" ? "oauth_denied" : "auth_callback_failed";
    return safeRedirect(`${canonicalOrigin}/login?error=${mapped}`, isSecure);
  }

  const code = request.nextUrl.searchParams.get("code")?.trim() ?? "";
  const returnedState = request.nextUrl.searchParams.get("state")?.trim() ?? "";
  const sealedCookie = request.cookies.get(GOOGLE_STATE_COOKIE)?.value ?? "";
  const clientId = process.env.GOOGLE_OAUTH_CLIENT_ID?.trim() ?? "";
  const clientSecret = process.env.GOOGLE_OAUTH_CLIENT_SECRET?.trim() ?? "";
  const encryptionKey = process.env.TOKEN_ENCRYPTION_KEY?.trim() ?? "";

  if (
    !code ||
    !returnedState ||
    !sealedCookie ||
    !clientId ||
    !clientSecret ||
    !/^[0-9a-f]{64}$/i.test(encryptionKey)
  ) {
    return safeRedirect(failUrl, isSecure);
  }

  let parsedState: GoogleOAuthStatePayload;
  try {
    parsedState = JSON.parse(
      decryptSecret(sealedCookie, encryptionKey)
    ) as GoogleOAuthStatePayload;
  } catch {
    return safeRedirect(failUrl, isSecure);
  }

  if (
    !parsedState ||
    typeof parsedState.state !== "string" ||
    typeof parsedState.rawNonce !== "string" ||
    typeof parsedState.codeVerifier !== "string" ||
    typeof parsedState.iat !== "number" ||
    !Number.isFinite(parsedState.iat) ||
    parsedState.iat > Date.now() + 5_000 ||
    Date.now() - parsedState.iat > MAX_STATE_AGE_MS ||
    !timingSafeEqualsHex(parsedState.state, returnedState)
  ) {
    return safeRedirect(failUrl, isSecure);
  }

  const pendingOAuthReturnTo = verifyPendingOAuthCookie(
    request.cookies.get(OAUTH_PENDING_COOKIE_NAME)?.value,
    encryptionKey
  );
  let nextPath =
    parsedState.nextPath === "__pending__"
      ? (pendingOAuthReturnTo ?? "/dashboard")
      : sanitizeAuthNextPath(parsedState.nextPath, canonicalOrigin, "/dashboard");
  if (nextPath === "/dashboard" && pendingOAuthReturnTo) {
    nextPath = pendingOAuthReturnTo;
  }

  try {
    const tokenForm = new URLSearchParams({
      code,
      client_id: clientId,
      client_secret: clientSecret,
      redirect_uri: `${canonicalOrigin}/api/auth/google/callback`,
      grant_type: "authorization_code",
      code_verifier: parsedState.codeVerifier,
    });

    const tokenRes = await fetch("https://oauth2.googleapis.com/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: tokenForm.toString(),
      signal: AbortSignal.timeout(15_000),
    });

    if (!tokenRes.ok) {
      return safeRedirect(failUrl, isSecure);
    }

    const tokenJson = (await tokenRes.json().catch(() => null)) as {
      id_token?: string;
    } | null;
    const idToken =
      typeof tokenJson?.id_token === "string" ? tokenJson.id_token.trim() : "";
    if (!idToken) {
      return safeRedirect(failUrl, isSecure);
    }

    const supabase = await createSupabaseServerClient();
    const { data, error } = await supabase.auth.signInWithIdToken({
      provider: "google",
      token: idToken,
      nonce: parsedState.rawNonce,
    });

    if (error || !data?.session) {
      return safeRedirect(failUrl, isSecure);
    }

    if (data.user?.email && data.user.created_at) {
      const createdMs = Date.parse(data.user.created_at);
      if (Number.isFinite(createdMs) && Date.now() - createdMs < 60_000) {
        void sendFounderWelcomeEmail({ to: data.user.email, trigger: "signup" });
      }
    }

    return safeRedirect(`${canonicalOrigin}${nextPath}`, isSecure);
  } catch {
    return safeRedirect(failUrl, isSecure);
  }
}
