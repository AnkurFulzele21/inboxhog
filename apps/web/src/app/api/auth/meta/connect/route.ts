import crypto from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { sanitizeMetaReturnTo } from "@inboxhog/shared";
import { getActiveWorkspaceContext } from "@/lib/supabase/workspace";
import { getCanonicalAppUrl } from "@/lib/qstash";
import { buildInstagramAuthorizeUrl, isUnifiedLoginMode } from "@/lib/meta";
import {
  META_OAUTH_COOKIE_NAME,
  META_OAUTH_TTL_MS,
  signMetaOAuthStateCookie,
} from "@/lib/meta-oauth-state";
import { setPendingOAuthCookie } from "@/lib/oauth-pending";

function buildErrorRedirect(
  canonicalOrigin: string,
  returnTo: string,
  code: string
): NextResponse {
  const url = new URL(sanitizeMetaReturnTo(returnTo), canonicalOrigin);
  url.searchParams.delete("meta_connected");
  url.searchParams.set("meta_error", code);
  return NextResponse.redirect(url);
}

export async function GET(request: NextRequest) {
  const canonicalOrigin = getCanonicalAppUrl(request.nextUrl.origin);
  const returnTo = sanitizeMetaReturnTo(
    request.nextUrl.searchParams.get("returnTo")
  );
  const { authenticated, context } = await getActiveWorkspaceContext();

  if (!authenticated || !context) {
    return NextResponse.redirect(
      new URL(
        `/login?next=${encodeURIComponent(returnTo)}`,
        canonicalOrigin
      )
    );
  }

  if (context.role !== "owner" && context.role !== "admin") {
    return buildErrorRedirect(canonicalOrigin, returnTo, "forbidden");
  }

  if (!context.hasActiveAccess) {
    return buildErrorRedirect(canonicalOrigin, returnTo, "subscription_required");
  }

  const appId = isUnifiedLoginMode()
    ? (process.env.META_APP_ID?.trim() ?? "")
    : process.env.META_INSTAGRAM_APP_ID?.trim() ||
      process.env.META_APP_ID?.trim() ||
      "";
  const encryptionKey = process.env.TOKEN_ENCRYPTION_KEY?.trim() ?? "";
  if (!appId || !/^[0-9a-f]{64}$/i.test(encryptionKey)) {
    return buildErrorRedirect(canonicalOrigin, returnTo, "not_configured");
  }

  const state = crypto
    .randomBytes(32)
    .toString("base64")
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/g, "");
  let safeReturnTo = returnTo;
  let cookieValue = signMetaOAuthStateCookie(
    {
      state,
      userId: context.userId,
      workspaceId: context.workspaceId,
      iat: Date.now(),
      returnTo: safeReturnTo,
    },
    encryptionKey
  );
  if (Buffer.byteLength(cookieValue, "utf8") > 3800) {
    safeReturnTo = returnTo.startsWith("/oauth/authorize?")
      ? "/oauth/authorize"
      : "/dashboard/settings";
    cookieValue = signMetaOAuthStateCookie(
      {
        state,
        userId: context.userId,
        workspaceId: context.workspaceId,
        iat: Date.now(),
        returnTo: safeReturnTo,
      },
      encryptionKey
    );
  }

  const switchAccount = request.nextUrl.searchParams.get("switchAccount") === "1";
  const redirectUri = `${canonicalOrigin}/api/auth/meta/callback`;
  const authorizeUrl = buildInstagramAuthorizeUrl({
    state,
    redirectUri,
    promptLogin: switchAccount,
  });

  const secureCookie = canonicalOrigin.startsWith("https://");
  const response = NextResponse.redirect(authorizeUrl, { status: 302 });
  response.cookies.set(META_OAUTH_COOKIE_NAME, cookieValue, {
    httpOnly: true,
    sameSite: "lax",
    secure: secureCookie,
    path: "/api/auth/meta",
    maxAge: Math.floor(META_OAUTH_TTL_MS / 1000),
  });
  if (returnTo.startsWith("/oauth/authorize?")) {
    setPendingOAuthCookie(response, returnTo, secureCookie);
  }
  return response;
}
