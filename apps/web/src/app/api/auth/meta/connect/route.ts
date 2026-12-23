import crypto from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { getActiveWorkspaceContext } from "@/lib/supabase/workspace";
import { getCanonicalAppUrl } from "@/lib/qstash";
import { buildInstagramAuthorizeUrl, isUnifiedLoginMode } from "@/lib/meta";
import {
  META_OAUTH_COOKIE_NAME,
  META_OAUTH_TTL_MS,
  signMetaOAuthStateCookie,
} from "@/lib/meta-oauth-state";

export async function GET(request: NextRequest) {
  const canonicalOrigin = getCanonicalAppUrl(request.nextUrl.origin);
  const { authenticated, context } = await getActiveWorkspaceContext();

  if (!authenticated || !context) {
    return NextResponse.redirect(
      new URL("/login?next=/dashboard/settings", canonicalOrigin)
    );
  }

  if (context.role !== "owner" && context.role !== "admin") {
    return NextResponse.redirect(
      new URL("/dashboard/settings?meta_error=forbidden", canonicalOrigin)
    );
  }

  const appId = isUnifiedLoginMode()
    ? (process.env.META_APP_ID?.trim() ?? "")
    : process.env.META_INSTAGRAM_APP_ID?.trim() ||
      process.env.META_APP_ID?.trim() ||
      "";
  const encryptionKey = process.env.TOKEN_ENCRYPTION_KEY?.trim() ?? "";
  if (!appId || !/^[0-9a-f]{64}$/i.test(encryptionKey)) {
    return NextResponse.redirect(
      new URL("/dashboard/settings?meta_error=not_configured", canonicalOrigin)
    );
  }

  const state = crypto
    .randomBytes(32)
    .toString("base64")
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/g, "");
  const cookieValue = signMetaOAuthStateCookie(
    {
      state,
      userId: context.userId,
      workspaceId: context.workspaceId,
      iat: Date.now(),
    },
    encryptionKey
  );

  const redirectUri = `${canonicalOrigin}/api/auth/meta/callback`;
  const authorizeUrl = buildInstagramAuthorizeUrl({ state, redirectUri });

  const response = NextResponse.redirect(authorizeUrl, { status: 302 });
  response.cookies.set(META_OAUTH_COOKIE_NAME, cookieValue, {
    httpOnly: true,
    sameSite: "lax",
    secure: canonicalOrigin.startsWith("https://"),
    path: "/api/auth/meta",
    maxAge: Math.floor(META_OAUTH_TTL_MS / 1000),
  });
  return response;
}
