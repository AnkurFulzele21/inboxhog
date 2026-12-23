import { NextRequest, NextResponse } from "next/server";
import { encryptSecret } from "@inboxhog/shared";
import { getActiveWorkspaceContext } from "@/lib/supabase/workspace";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { getCanonicalAppUrl } from "@/lib/qstash";
import {
  exchangeCodeForLongLivedToken,
  fetchInstagramProfile,
  subscribeInstagramAccountWebhooks,
} from "@/lib/meta";
import {
  META_OAUTH_COOKIE_NAME,
  verifyMetaOAuthStateCookie,
} from "@/lib/meta-oauth-state";

function clearOAuthCookie(response: NextResponse, secure: boolean) {
  response.cookies.set(META_OAUTH_COOKIE_NAME, "", {
    httpOnly: true,
    sameSite: "lax",
    secure,
    path: "/api/auth/meta",
    maxAge: 0,
  });
  return response;
}

export async function GET(request: NextRequest) {
  const canonicalOrigin = getCanonicalAppUrl(request.nextUrl.origin);
  const secureCookie = canonicalOrigin.startsWith("https://");

  const redirectWithError = (code: string) =>
    clearOAuthCookie(
      NextResponse.redirect(
        new URL(
          `/dashboard/settings?meta_error=${encodeURIComponent(code)}`,
          canonicalOrigin
        )
      ),
      secureCookie
    );

  const { authenticated, context } = await getActiveWorkspaceContext();
  if (!authenticated || !context) {
    return clearOAuthCookie(
      NextResponse.redirect(new URL("/login?next=/dashboard/settings", canonicalOrigin)),
      secureCookie
    );
  }

  if (context.role !== "owner" && context.role !== "admin") {
    return redirectWithError("forbidden");
  }

  const params = request.nextUrl.searchParams;
  if (params.get("error")) {
    return redirectWithError("oauth_denied");
  }

  const code = params.get("code")?.trim() ?? "";
  const stateParam = params.get("state")?.trim() ?? "";
  const encryptionKey = process.env.TOKEN_ENCRYPTION_KEY?.trim() ?? "";

  if (!code || !stateParam || !/^[0-9a-f]{64}$/i.test(encryptionKey)) {
    return redirectWithError("invalid_state");
  }

  const stateCookie = request.cookies.get(META_OAUTH_COOKIE_NAME)?.value;
  const verifiedState = verifyMetaOAuthStateCookie(
    stateCookie,
    stateParam,
    encryptionKey
  );
  if (
    !verifiedState ||
    verifiedState.userId !== context.userId ||
    verifiedState.workspaceId !== context.workspaceId
  ) {
    return redirectWithError("invalid_state");
  }

  try {
    const redirectUri = `${canonicalOrigin}/api/auth/meta/callback`;
    const { accessToken, expiresIn } = await exchangeCodeForLongLivedToken({
      code,
      redirectUri,
    });
    const profile = await fetchInstagramProfile(accessToken);
    const tokenExpiresAt =
      typeof expiresIn === "number" && expiresIn > 0
        ? new Date(Date.now() + expiresIn * 1000).toISOString()
        : null;
    const accessTokenEnc = encryptSecret(accessToken, encryptionKey);

    const admin = createSupabaseAdminClient();

    // Prevent cross-tenant Instagram account hijacking (including paused rows).
    const existing = await admin
      .from("social_accounts")
      .select("id, workspace_id")
      .eq("channel", "instagram")
      .eq("external_account_id", profile.externalAccountId)
      .maybeSingle();

    if (existing.error) {
      return redirectWithError("save_failed");
    }

    let accountId: string;
    if (existing.data) {
      if (existing.data.workspace_id !== context.workspaceId) {
        return redirectWithError("account_linked_elsewhere");
      }

      const updated = await admin
        .from("social_accounts")
        .update({
          handle: profile.handle,
          avatar_url: profile.avatarUrl,
          access_token_enc: accessTokenEnc,
          token_expires_at: tokenExpiresAt,
          is_active: true,
        })
        .eq("id", existing.data.id)
        .eq("workspace_id", context.workspaceId)
        .select("id")
        .single();

      if (updated.error || !updated.data) {
        return redirectWithError("save_failed");
      }
      accountId = updated.data.id;
    } else {
      const inserted = await admin
        .from("social_accounts")
        .insert({
          workspace_id: context.workspaceId,
          channel: "instagram",
          external_account_id: profile.externalAccountId,
          handle: profile.handle,
          avatar_url: profile.avatarUrl,
          access_token_enc: accessTokenEnc,
          token_expires_at: tokenExpiresAt,
          is_active: true,
        })
        .select("id")
        .single();

      if (inserted.error) {
        if (inserted.error.code === "23505") {
          return redirectWithError("account_linked_elsewhere");
        }
        return redirectWithError("save_failed");
      }
      accountId = inserted.data.id;
    }

    try {
      await subscribeInstagramAccountWebhooks({
        igAccountId: profile.externalAccountId,
        accessToken,
      });
    } catch {
      // Best-effort until webhooks are configured in Meta Console.
    }

    await admin.from("audit_logs").insert({
      workspace_id: context.workspaceId,
      actor_user_id: context.userId,
      action: "social_account.connected",
      resource_type: "social_account",
      resource_id: accountId,
      metadata: {
        channel: "instagram",
        handle: profile.handle,
        token_expires_at: tokenExpiresAt,
      },
    });

    return clearOAuthCookie(
      NextResponse.redirect(
        new URL("/dashboard/settings?meta_connected=1", canonicalOrigin)
      ),
      secureCookie
    );
  } catch {
    return redirectWithError("exchange_failed");
  }
}
