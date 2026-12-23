import { redirect } from "next/navigation";
import Link from "next/link";
import {
  isAllowedRedirectUri,
  normalizeRequestedScopes,
} from "@inboxhog/shared";
import { getActiveWorkspaceContext } from "@/lib/supabase/workspace";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { InboxHogLogo } from "@/components/landing/InboxHogLogo";
import { OAuthConsentForm } from "@/components/oauth/OAuthConsentForm";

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

  const qs = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) {
    if (typeof v === "string") qs.set(k, v);
  }
  const returnPath = `/oauth/authorize?${qs.toString()}`;

  const { authenticated, context } = await getActiveWorkspaceContext();
  if (!authenticated || !context) {
    redirect(`/login?next=${encodeURIComponent(returnPath)}`);
  }

  let validationError: string | null = null;
  let clientName = clientId;

  if (!clientId || !redirectUri) {
    validationError = "Missing required client_id or redirect_uri parameter.";
  } else if (responseType !== "code") {
    validationError = "Only response_type=code is supported (OAuth 2.1).";
  } else if (!codeChallenge || codeChallengeMethod !== "S256") {
    validationError = "PKCE S256 (code_challenge & code_challenge_method=S256) is required.";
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

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-[#0B0D12] px-4 py-12 text-white">
      <Link href="/dashboard/agents" className="mb-7 inline-flex items-center">
        <InboxHogLogo size={28} inverted wordmarkClassName="text-[1.25rem]" />
      </Link>

      <div className="w-full max-w-lg rounded-2xl border border-white/10 bg-[#121620] p-7 shadow-[0_24px_70px_rgba(0,0,0,0.45)]">
        <p className="font-mono text-[0.68rem] uppercase tracking-[0.12em] text-[#60A5FA]">
          OAuth 2.1 + PKCE Consent
        </p>
        <h1 className="font-display mt-1.5 text-2xl font-medium tracking-[-0.03em] text-white">
          {validationError ? "Authorization Request Invalid" : `Authorize ${clientName}`}
        </h1>
        <p className="mt-1.5 text-xs text-[#94A3B8]">
          {validationError
            ? validationError
            : `Signed in to workspace "${context.workspaceName}". Access tokens are stored hashed and can be revoked anytime in Agent Connect.`}
        </p>

        {validationError ? (
          <div className="mt-6">
            <Link
              href="/dashboard/agents"
              className="inline-flex rounded-xl border border-white/15 px-4 py-2 text-xs font-medium text-white hover:bg-white/10"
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
            />
          </div>
        )}
      </div>
    </div>
  );
}
