import type { Metadata } from "next";
import { redirect } from "next/navigation";
import Link from "next/link";
import {
  detectOAuthOriginLabel,
  hasFeatureAccess,
  isAllowedRedirectUri,
  normalizeRequestedScopes,
} from "@inboxhog/shared";
import { getActiveWorkspaceContext } from "@/lib/supabase/workspace";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { InboxHogLogo } from "@/components/landing/InboxHogLogo";
import { OAuthAuthorizeExperience } from "@/components/oauth/OAuthAuthorizeExperience";

export const metadata: Metadata = {
  title: "Authorize Agent",
  robots: { index: false, follow: false },
};

const META_ERROR_MESSAGES: Record<string, string> = {
  forbidden: "Only workspace owners and admins can connect Instagram accounts.",
  not_configured: "Instagram connection is temporarily unavailable. Please try again shortly.",
  oauth_denied: "Instagram login was cancelled or denied before completion.",
  invalid_state: "Your Instagram login session expired. Please try again.",
  account_linked_elsewhere: "That Instagram account is already connected to another InboxHog workspace.",
  save_failed: "Instagram login succeeded, but saving your connection failed. Please retry.",
  exchange_failed: "Could not complete Instagram sign-in. Please try again.",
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
    "resource",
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
  } else if (redirectUri.length > 1000) {
    validationError = "redirect_uri exceeds maximum allowed length (1000 characters).";
  } else if (state.length > 2048) {
    validationError = "state exceeds maximum allowed length (2048 characters).";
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
      const originLabel = detectOAuthOriginLabel(returnPath);
      clientName =
        client.client_name === "MCP Agent Client" && originLabel
          ? originLabel
          : client.client_name;
    }
  }

  const scopes = normalizeRequestedScopes(scopeRaw);
  if (!validationError && scopes.length === 0) {
    validationError = "Invalid scope: none of the requested OAuth scopes are supported.";
  }

  const canManageProxies =
    context.role === "owner" || context.role === "admin";
  const isDynamicClient = clientId.startsWith("ih_dcr_");
  const mcpEntitled = hasFeatureAccess(context.plan, "mcp_server");

  if (!validationError && !mcpEntitled) {
    return (
      <div className="grid min-h-screen grid-cols-1 bg-white text-[#0B0D12] lg:grid-cols-[minmax(0,1fr)_minmax(0,1.08fr)]">
        <div className="flex min-h-screen flex-col justify-between px-6 py-7 sm:px-12">
          <header>
            <Link
              href="/dashboard"
              className="inline-flex items-center rounded-lg focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#1D4ED8]"
            >
              <InboxHogLogo size={28} wordmarkClassName="text-[1.2rem]" />
            </Link>
          </header>

          <main className="mx-auto flex w-full max-w-[460px] flex-1 flex-col justify-center py-10">
            <h1 className="font-editorial-serif text-[clamp(2.6rem,4.2vw,3.5rem)] font-normal leading-[1.04] tracking-[-0.025em] text-[#0B0D12]">
              Start your <span className="italic text-[#1D4ED8]">7-day trial</span>
            </h1>
            <p className="mt-4 text-[16px] leading-[1.6] text-[#475467]">
              Connecting <strong>{clientName}</strong> via Remote MCP &amp; CLI is included on every paid InboxHog plan (<strong>Starter, Pro &amp; Agency</strong>). Your workspace currently has no active plan.
            </p>
            <div className="mt-7 flex flex-col gap-3.5">
              <Link
                href={`/subscribe?plan=starter&next=${encodeURIComponent(returnPath)}`}
                className="inline-flex h-[52px] w-full items-center justify-center rounded-full bg-[#1D4ED8] px-6 text-[15px] font-semibold text-white shadow-[0_6px_18px_rgba(29,78,216,0.16)] transition-colors hover:bg-[#1E40AF]"
              >
                {context.hasActiveAccess ? "View plans" : "Start your 7-day trial"}
              </Link>
              <Link
                href="/dashboard/billing"
                className="inline-flex h-[52px] w-full items-center justify-center rounded-full border border-[#E4E7EC] bg-white px-6 text-[15px] font-medium text-[#0B0D12] transition-colors hover:bg-[#F8F9FB]"
              >
                Manage billing
              </Link>
            </div>
          </main>

          <footer className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-[#667085]">
            <span>Self-hosting via Docker?</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono text-[11px]">INBOXHOG_SELF_HOSTED=true</span>
          </footer>
        </div>

        <div className="relative hidden flex-col justify-center overflow-hidden border-l border-[#E4E7EC] bg-gradient-to-b from-[#F4F8FF] via-[#EDF4FF] to-[#E3EEFF] px-12 py-12 lg:flex xl:px-16">
          <img
            src="/images/hero-cobalt-meadow.jpg"
            alt=""
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 bottom-0 h-[55%] w-full object-cover opacity-[0.14] [mask-image:linear-gradient(to_top,rgba(0,0,0,0.85),transparent)]"
          />
          <div className="relative max-w-md">
            <h2 className="font-editorial-serif text-[2.45rem] font-normal leading-[1.08] tracking-[-0.02em] text-[#0B0D12] xl:text-[2.85rem]">
              Run your inbox from{" "}
              <span className="italic text-[#1D4ED8]">any agent.</span>
            </h2>
            <p className="mt-3.5 text-[15px] leading-relaxed text-[#475467]">
              Every paid plan includes Claude &amp; ChatGPT Remote MCP, the npx inboxhog CLI, and AI DM Closer replies. Pro &amp; Agency add REST API keys and n8n, Make &amp; Zapier webhooks.
            </p>
          </div>
        </div>
      </div>
    );
  }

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
    "playbooks:write": "manage automations",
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

  if (validationError) {
    return (
      <div className="grid min-h-screen grid-cols-1 bg-white text-[#0B0D12] lg:grid-cols-[minmax(0,1fr)_minmax(0,1.08fr)]">
        <div className="flex min-h-screen flex-col justify-between px-6 py-7 sm:px-12">
          <header>
            <Link
              href="/dashboard/agents"
              className="inline-flex items-center rounded-lg focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#1D4ED8]"
            >
              <InboxHogLogo size={28} wordmarkClassName="text-[1.2rem]" />
            </Link>
          </header>

          <main className="mx-auto flex w-full max-w-[460px] flex-1 flex-col justify-center py-10">
            <h1 className="font-editorial-serif text-[clamp(2.8rem,4.4vw,3.75rem)] font-normal leading-[1.04] tracking-[-0.025em] text-[#0B0D12]">
              Link <span className="italic text-[#1D4ED8]">invalid</span>
            </h1>
            <p className="mt-4 text-[16px] leading-[1.6] text-[#475467]">
              {validationError}
            </p>
            <div className="mt-7 flex flex-col gap-3.5">
              <Link
                href="/dashboard/agents"
                className="inline-flex h-[52px] w-full items-center justify-center rounded-full bg-[#1D4ED8] px-6 text-[15px] font-semibold text-white shadow-[0_6px_18px_rgba(29,78,216,0.16)] transition-colors hover:bg-[#1E40AF]"
              >
                Back to Agent Connect
              </Link>
              <Link
                href="/dashboard"
                className="inline-flex h-[52px] w-full items-center justify-center rounded-full border border-[#E4E7EC] bg-white px-6 text-[15px] font-medium text-[#0B0D12] transition-colors hover:bg-[#F8F9FB]"
              >
                Open dashboard
              </Link>
            </div>
          </main>

          <footer className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-[#667085]">
            <span>Need help reconnecting?</span>
            <span aria-hidden="true">·</span>
            <Link href="/dashboard/agents" className="underline hover:text-[#0B0D12]">
              Agent Connect
            </Link>
          </footer>
        </div>

        <div className="relative hidden flex-col justify-center overflow-hidden border-l border-[#E4E7EC] bg-gradient-to-b from-[#F4F8FF] via-[#EDF4FF] to-[#E3EEFF] px-12 py-12 lg:flex xl:px-16">
          <img
            src="/images/hero-cobalt-meadow.jpg"
            alt=""
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 bottom-0 h-[55%] w-full object-cover opacity-[0.14] [mask-image:linear-gradient(to_top,rgba(0,0,0,0.85),transparent)]"
          />
          <div className="relative max-w-md">
            <h2 className="font-editorial-serif text-[2.45rem] font-normal leading-[1.08] tracking-[-0.02em] text-[#0B0D12] xl:text-[2.85rem]">
              Start a fresh{" "}
              <span className="italic text-[#1D4ED8]">connection.</span>
            </h2>
            <p className="mt-3.5 text-[15px] leading-relaxed text-[#475467]">
              For your security, pairing links expire quickly and require a valid redirect destination. Launch a new login from your CLI or AI client.
            </p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <OAuthAuthorizeExperience
      clientId={clientId}
      clientName={clientName}
      redirectUri={redirectUri}
      state={state}
      codeChallenge={codeChallenge}
      scopes={scopes}
      scopeSummaryText={scopeSummaryText}
      workspaceName={context.workspaceName}
      canManageProxies={canManageProxies}
      isDynamicClient={isDynamicClient}
      connectedAccounts={connectedAccounts}
      connectMetaHref={connectMetaHref}
      metaConnected={metaConnected}
      metaError={metaError}
    />
  );
}
