import { redirect } from "next/navigation";
import Link from "next/link";
import {
  isAllowedRedirectUri,
  normalizeRequestedScopes,
} from "@inboxhog/shared";
import { getActiveWorkspaceContext } from "@/lib/supabase/workspace";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { InboxHogLogo } from "@/components/landing/InboxHogLogo";
import { OAuthConsentForm } from "@/components/oauth/OAuthConsentForm";

const META_ERROR_MESSAGES: Record<string, string> = {
  forbidden: "Only workspace owners and admins can connect Instagram accounts.",
  not_configured: "Meta Instagram app credentials or encryption key are not configured yet.",
  oauth_denied: "Instagram login was cancelled or denied before completion.",
  invalid_state: "Your Instagram login session expired or failed CSRF verification. Please try again.",
  account_linked_elsewhere: "That Instagram account is already connected to another InboxHog workspace.",
  save_failed: "Instagram login succeeded, but saving the encrypted token failed. Please retry.",
  exchange_failed: "Could not complete the Meta token exchange. Verify Redirect URI and Instagram Tester status.",
};

export default async function OAuthAuthorizePage(props: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await props.searchParams;
  const pick = (key: string) => {
    const v = params[key];
    return typeof v === "string" ? v.trim() : "";
  };

  const clientId = pick("client_id");
  const redirectUri = pick("redirect_uri");
  const responseType = pick("response_type");
  const scopeRaw = pick("scope");
  const state = pick("state");
  const codeChallenge = pick("code_challenge");
  const codeChallengeMethod = pick("code_challenge_method");

  const ALLOWED_OAUTH_PARAMS = [
    "client_id",
    "redirect_uri",
    "response_type",
    "scope",
    "state",
    "code_challenge",
    "code_challenge_method",
  ] as const;
  const qs = new URLSearchParams();
  for (const k of ALLOWED_OAUTH_PARAMS) {
    const v = params[k];
    if (typeof v === "string" && v.length > 0) {
      qs.set(k, v);
    }
  }
  const returnPath = `/oauth/authorize?${qs.toString()}`;
  const connectMetaHref = `/api/auth/meta/connect?returnTo=${encodeURIComponent(
    returnPath
  )}`;

  const { authenticated, context } = await getActiveWorkspaceContext();
  if (!authenticated || !context) {
    redirect(`/login?next=${encodeURIComponent(returnPath)}`);
  }

  let validationError: string | null = null;
  let clientName = clientId;

  if (!clientId || !redirectUri) {
    validationError = "Missing required client_id or redirect_uri parameter.";
  } else if (redirectUri.length > 400) {
    validationError = "redirect_uri exceeds maximum allowed length (400 characters).";
  } else if (state.length > 512) {
    validationError = "state exceeds maximum allowed length (512 characters).";
  } else if (responseType !== "code") {
    validationError = "Only response_type=code is supported (OAuth 2.1).";
  } else if (
    !codeChallenge ||
    codeChallenge.length < 43 ||
    codeChallenge.length > 128 ||
    codeChallengeMethod !== "S256"
  ) {
    validationError = "PKCE S256 (code_challenge 43-128 chars & code_challenge_method=S256) is required.";
  } else {
    const admin = createSupabaseAdminClient();
    const { data: client, error } = await admin
      .from("oauth_clients")
      .select("client_id, client_name, redirect_uris")
      .eq("client_id", clientId)
      .maybeSingle();

    if (error || !client) {
      validationError = `Unknown OAuth client "${clientId}". Register the client via /oauth/register or verify your setup.`;
    } else if (!isAllowedRedirectUri(client.redirect_uris ?? [], redirectUri)) {
      validationError = "The requested redirect_uri does not match this client's registered URIs.";
    } else {
      clientName = client.client_name;
    }
  }

  const scopes = normalizeRequestedScopes(scopeRaw);
  if (!validationError && scopes.length === 0) {
    validationError = "Invalid scope: none of the requested OAuth scopes are supported.";
  }

  const canManageProxies =
    context.role === "owner" || context.role === "admin";
  const isDynamicClient = clientId.startsWith("ih_dcr_");

  let connectedAccounts: Array<{ id: string; handle: string }> = [];
  if (!validationError) {
    const supabase = await createSupabaseServerClient();
    const acctRes = await supabase
      .from("social_accounts")
      .select("id, handle")
      .eq("workspace_id", context.workspaceId)
      .eq("channel", "instagram")
      .eq("is_active", true)
      .order("created_at", { ascending: false });
    if (!acctRes.error && acctRes.data) {
      connectedAccounts = acctRes.data as Array<{ id: string; handle: string }>;
    }
  }

  const metaErrorCode = pick("meta_error");
  const metaError = metaErrorCode
    ? META_ERROR_MESSAGES[metaErrorCode] ??
      "Could not connect Instagram. Please try again."
    : null;
  const metaConnected =
    pick("meta_connected") === "1" && connectedAccounts.length > 0;

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-[#F8F9FB] px-4 py-12 text-[#0B0D12]">
      <Link href="/dashboard/agents" className="mb-7 inline-flex items-center">
        <InboxHogLogo size={28} wordmarkClassName="text-[1.25rem]" />
      </Link>

      <div className="w-full max-w-lg rounded-2xl border border-[#E4E7EC] bg-white p-7 shadow-[0_12px_40px_rgba(16,24,40,0.06)]">
        <p className="font-mono text-[0.68rem] font-semibold uppercase tracking-[0.12em] text-[#1D4ED8]">
          OAuth 2.1 + PKCE Consent
        </p>
        <h1 className="font-display mt-1.5 text-2xl font-semibold tracking-[-0.03em] text-[#0B0D12]">
          {validationError ? "Authorization Request Invalid" : `Authorize ${clientName}`}
        </h1>
        <p className="mt-1.5 text-xs leading-relaxed text-[#525866]">
          {validationError
            ? validationError
            : `Signed in to workspace "${context.workspaceName}". Access tokens are stored hashed and can be revoked anytime in Agent Connect.`}
        </p>

        {validationError ? (
          <div className="mt-6">
            <Link
              href="/dashboard/agents"
              className="inline-flex rounded-xl border border-[#D0D5DD] bg-white px-4 py-2 text-xs font-medium text-[#344054] hover:bg-[#F2F4F7]"
            >
              Back to Agent Connect
            </Link>
          </div>
        ) : (
          <div className="mt-6">
            <OAuthConsentForm
              clientId={clientId}
              clientName={clientName}
              redirectUri={redirectUri}
              state={state}
              codeChallenge={codeChallenge}
              scopes={scopes}
              workspaceName={context.workspaceName}
              canManageProxies={canManageProxies}
              isDynamicClient={isDynamicClient}
              connectedAccounts={connectedAccounts}
              connectMetaHref={connectMetaHref}
              metaConnected={metaConnected}
              metaError={metaError}
            />
          </div>
        )}
      </div>
    </div>
  );
}
