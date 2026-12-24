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
import { ConsentConciergeArt } from "@/components/oauth/ConsentConciergeArt";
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
  } else if (clientId.length > 128) {
    validationError = "client_id exceeds maximum allowed length (128 characters).";
  } else if (redirectUri.length > 400) {
    validationError = "redirect_uri exceeds maximum allowed length (400 characters).";
  } else if (state.length > 512) {
    validationError = "state exceeds maximum allowed length (512 characters).";
  } else if (responseType !== "code") {
    validationError = "Only response_type=code is supported (OAuth 2.1).";
  } else if (
    !/^[A-Za-z0-9_-]{43,128}$/.test(codeChallenge) ||
    codeChallengeMethod !== "S256"
  ) {
    validationError = "PKCE S256 (base64url code_challenge 43–128 chars and code_challenge_method=S256) is required.";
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
    ? Object.hasOwn(META_ERROR_MESSAGES, metaErrorCode)
      ? META_ERROR_MESSAGES[metaErrorCode]
      : "Could not connect Instagram. Please try again."
    : null;
  const metaConnected =
    pick("meta_connected") === "1" && connectedAccounts.length > 0;

  const SHORT_SCOPE_SUMMARY: Record<string, string> = {
    "reels:write": "upload & schedule Reels",
    "playbooks:write": "manage playbooks",
    "inbox:read": "read DM threads",
    "inbox:write": "approve drafts & send DMs",
    "leads:read": "read leads",
    "stats:read": "read daily stats",
    "mcp:tools": "run MCP tools",
  };
  const scopeSummaryParts = scopes
    .filter((s) => s !== "mcp:tools" || scopes.length === 1)
    .map((s) => SHORT_SCOPE_SUMMARY[s] ?? s);
  const scopeSummaryText =
    scopeSummaryParts.length <= 1
      ? scopeSummaryParts[0] ?? "access your workspace"
      : `${scopeSummaryParts.slice(0, -1).join(", ")}, and ${scopeSummaryParts[scopeSummaryParts.length - 1]}`;

  return (
    <div className="flex min-h-screen flex-col bg-white text-[#0B0D12]">
      <header className="px-6 py-7 sm:px-10">
        <Link
          href="/dashboard/agents"
          className="inline-flex items-center rounded-lg focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#1D4ED8]"
        >
          <InboxHogLogo size={26} wordmarkClassName="text-[1.15rem]" />
        </Link>
      </header>

      <main className="mx-auto flex w-full max-w-5xl flex-1 items-center px-6 pb-16 pt-4 sm:px-10">
        <div className="grid w-full items-center gap-12 lg:grid-cols-[minmax(0,410px)_minmax(0,1fr)] lg:gap-16">
          {/* Left Column — Calm editorial consent */}
          <div className="w-full">
            <h1 className="font-editorial-serif text-[clamp(2.45rem,4vw,3.15rem)] font-normal leading-[1.06] tracking-[-0.025em] text-[#0B0D12]">
              {validationError ? (
                <>
                  Link{" "}
                  <span className="italic text-[#1D4ED8]">invalid</span>
                </>
              ) : (
                <>
                  You&apos;re{" "}
                  <span className="italic text-[#1D4ED8]">in</span>
                </>
              )}
            </h1>

            {validationError ? (
              <div className="mt-5 space-y-6">
                <p className="text-[15px] leading-relaxed text-[#525866]">
                  {validationError}
                </p>
                <div className="flex flex-col gap-3 pt-1">
                  <Link
                    href="/dashboard/agents"
                    className="inline-flex h-12 w-full items-center justify-center rounded-full bg-[#1D4ED8] px-6 text-sm font-semibold text-white shadow-[0_8px_24px_rgba(29,78,216,0.2)] transition-colors hover:bg-[#1E40AF]"
                  >
                    Back to Agent Connect
                  </Link>
                  <Link
                    href="/dashboard"
                    className="inline-flex h-12 w-full items-center justify-center rounded-full border border-[#E4E7EC] bg-white px-6 text-sm font-medium text-[#0B0D12] transition-colors hover:bg-[#F8F9FB]"
                  >
                    Open dashboard
                  </Link>
                </div>
              </div>
            ) : (
              <div className="mt-4">
                <p className="text-[15px] leading-relaxed text-[#525866]">
                  <strong className="font-semibold text-[#0B0D12]">
                    {clientName}
                  </strong>{" "}
                  will be able to {scopeSummaryText} for{" "}
                  <strong className="font-semibold text-[#0B0D12]">
                    {context.workspaceName}
                  </strong>
                  . Revoke access anytime.
                </p>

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
              </div>
            )}
          </div>

          {/* Right Column — Bespoke ink + cobalt concierge illustration */}
          <div className="hidden items-center justify-center lg:flex">
            <ConsentConciergeArt />
          </div>
        </div>
      </main>
    </div>
  );
}
