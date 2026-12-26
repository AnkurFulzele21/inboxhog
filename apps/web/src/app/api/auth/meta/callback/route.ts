import { NextRequest, NextResponse } from "next/server";
import {
  encryptSecret,
  getEffectivePlanQuotas,
  sanitizeMetaReturnTo,
} from "@inboxhog/shared";
import { getActiveWorkspaceContext } from "@/lib/supabase/workspace";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { getCanonicalAppUrl } from "@/lib/qstash";
import { logError, logWarn } from "@/lib/logger";
import {
  exchangeCodeForLongLivedToken,
  fetchInstagramProfile,
  subscribeInstagramAccountWebhooks,
} from "@/lib/meta";
import {
  META_OAUTH_COOKIE_NAME,
  peekVerifiedMetaReturnTo,
  verifyMetaOAuthStateCookie,
} from "@/lib/meta-oauth-state";
import {
  OAUTH_PENDING_COOKIE_NAME,
  verifyPendingOAuthCookie,
} from "@/lib/oauth-pending";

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

  const buildReturnRedirect = (
    basePath: string,
    key: "meta_connected" | "meta_error",
    value: string
  ) => {
    const url = new URL(sanitizeMetaReturnTo(basePath), canonicalOrigin);
    url.searchParams.delete("meta_connected");
    url.searchParams.delete("meta_error");
    url.searchParams.set(key, value);
    return clearOAuthCookie(NextResponse.redirect(url), secureCookie);
  };

  const encryptionKey = process.env.TOKEN_ENCRYPTION_KEY?.trim() ?? "";
  const pendingOAuthReturnTo = verifyPendingOAuthCookie(
    request.cookies.get(OAUTH_PENDING_COOKIE_NAME)?.value,
    encryptionKey
  );

  let targetReturnTo = pendingOAuthReturnTo ?? "/dashboard/settings";
  const redirectWithError = (code: string) =>
    buildReturnRedirect(targetReturnTo, "meta_error", code);

  const { authenticated, context } = await getActiveWorkspaceContext();
  if (!authenticated || !context) {
    const loginNext = pendingOAuthReturnTo ?? "/dashboard/settings";
    return clearOAuthCookie(
      NextResponse.redirect(
        new URL(`/login?next=${encodeURIComponent(loginNext)}`, canonicalOrigin)
      ),
      secureCookie
    );
  }

  const stateCookie = request.cookies.get(META_OAUTH_COOKIE_NAME)?.value;
  targetReturnTo = peekVerifiedMetaReturnTo(
    stateCookie,
    context.userId,
    context.workspaceId,
    encryptionKey
  );
  if (
    pendingOAuthReturnTo &&
    (targetReturnTo === "/oauth/authorize" || targetReturnTo === "/dashboard/settings")
  ) {
    targetReturnTo = pendingOAuthReturnTo;
  }

  if (context.role !== "owner" && context.role !== "admin") {
    return redirectWithError("forbidden");
  }

  if (!context.hasActiveAccess) {
    return redirectWithError("subscription_required");
  }

  const params = request.nextUrl.searchParams;
  if (params.get("error")) {
    return redirectWithError("oauth_denied");
  }

  const code = params.get("code")?.trim() ?? "";
  const stateParam = params.get("state")?.trim() ?? "";

  if (!code || !stateParam || !/^[0-9a-f]{64}$/i.test(encryptionKey)) {
    return redirectWithError("invalid_state");
  }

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
  targetReturnTo = sanitizeMetaReturnTo(verifiedState.returnTo);
  if (
    pendingOAuthReturnTo &&
    (targetReturnTo === "/oauth/authorize" || targetReturnTo === "/dashboard/settings")
  ) {
    targetReturnTo = pendingOAuthReturnTo;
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

    const isMissingColumnError = (err: { code?: string; message?: string } | null) =>
      Boolean(
        err &&
          (err.code === "42703" ||
            err.code === "PGRST204" ||
            (err.message ?? "").toLowerCase().includes("meta_app_scoped_user_id"))
      );

    let accountId: string;
    if (existing.data) {
      if (existing.data.workspace_id !== context.workspaceId) {
        return redirectWithError("account_linked_elsewhere");
      }

      const baseUpdate = {
        handle: profile.handle,
        avatar_url: profile.avatarUrl,
        access_token_enc: accessTokenEnc,
        token_expires_at: tokenExpiresAt,
        is_active: true,
      };
      let updated = await admin
        .from("social_accounts")
        .update({
          ...baseUpdate,
          meta_app_scoped_user_id: profile.appScopedUserId,
        })
        .eq("id", existing.data.id)
        .eq("workspace_id", context.workspaceId)
        .select("id")
        .single();

      if (isMissingColumnError(updated.error)) {
        updated = await admin
          .from("social_accounts")
          .update(baseUpdate)
          .eq("id", existing.data.id)
          .eq("workspace_id", context.workspaceId)
          .select("id")
          .single();
      }

      if (updated.error || !updated.data) {
        return redirectWithError("save_failed");
      }
      accountId = updated.data.id;
      // Clear Stage 3 needs_reconnect flag only after saving a newly issued token.
      await admin
        .from("social_accounts")
        .update({ needs_reconnect: false, last_meta_error_code: null })
        .eq("id", accountId)
        .eq("workspace_id", context.workspaceId);
    } else {
      // Enforce plan maxIgAccounts quota only when adding a NEW account (reconnects above stay unrestricted).
      const quotas = getEffectivePlanQuotas(context.plan, context.isNoCardTrial);
      const countRes = await admin
        .from("social_accounts")
        .select("id", { count: "exact", head: true })
        .eq("workspace_id", context.workspaceId);
      if (countRes.error) {
        return redirectWithError("save_failed");
      }
      if ((countRes.count ?? 0) >= quotas.maxIgAccounts) {
        return redirectWithError("account_limit_reached");
      }

      const baseInsert = {
        workspace_id: context.workspaceId,
        channel: "instagram",
        external_account_id: profile.externalAccountId,
        handle: profile.handle,
        avatar_url: profile.avatarUrl,
        access_token_enc: accessTokenEnc,
        token_expires_at: tokenExpiresAt,
        is_active: true,
      };
      let inserted = await admin
        .from("social_accounts")
        .insert({
          ...baseInsert,
          meta_app_scoped_user_id: profile.appScopedUserId,
        })
        .select("id")
        .single();

      if (isMissingColumnError(inserted.error)) {
        inserted = await admin
          .from("social_accounts")
          .insert(baseInsert)
          .select("id")
          .single();
      }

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
    } catch (subErr) {
      logWarn("meta.webhook_subscribe_failed", {
        workspaceId: context.workspaceId,
        accountId,
        err: subErr,
      });
    }

    const auditRes = await admin.from("audit_logs").insert({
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
    if (auditRes.error) {
      logWarn("meta.connect_audit_failed", {
        workspaceId: context.workspaceId,
        accountId,
        message: auditRes.error.message,
      });
    }

    return buildReturnRedirect(targetReturnTo, "meta_connected", "1");
  } catch (err) {
    logError("meta.oauth_exchange_failed", {
      workspaceId: context.workspaceId,
      err,
    });
    return redirectWithError("exchange_failed");
  }
}
