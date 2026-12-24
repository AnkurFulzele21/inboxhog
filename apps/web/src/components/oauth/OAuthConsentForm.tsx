"use client";

import { useState } from "react";
import {
  CheckCircle,
  Cloud,
  Desktop,
  Plug,
  ShieldCheck,
  WarningCircle,
} from "@phosphor-icons/react";

const SCOPE_LABELS: Record<string, string> = {
  "reels:write": "Upload & schedule Instagram Reels",
  "playbooks:write": "Create & update 3-field Playbooks",
  "inbox:read": "Read DM conversations & pending drafts",
  "inbox:write": "Approve AI drafts & send manual replies",
  "leads:read": "List & export captured leads",
  "stats:read": "Read daily Reel-to-Lead outcome stats",
  "mcp:tools": "Invoke InboxHog Remote MCP tools",
};

export function OAuthConsentForm({
  clientId,
  clientName,
  redirectUri,
  state,
  codeChallenge,
  scopes,
  workspaceName,
  canManageProxies,
  isDynamicClient,
  connectedAccounts,
  connectMetaHref,
  metaConnected,
  metaError,
}: {
  clientId: string;
  clientName: string;
  redirectUri: string;
  state: string;
  codeChallenge: string;
  scopes: string[];
  workspaceName: string;
  canManageProxies: boolean;
  isDynamicClient: boolean;
  connectedAccounts: Array<{ id: string; handle: string }>;
  connectMetaHref: string;
  metaConnected: boolean;
  metaError: string | null;
}) {
  const [target, setTarget] = useState<"cloud" | "self_hosted">("cloud");
  const [proxyLabel, setProxyLabel] = useState("My Self-Hosted InboxHog");
  const [instanceUrl, setInstanceUrl] = useState("");
  const [apiKey, setApiKey] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  let redirectOrigin = redirectUri;
  try {
    redirectOrigin = new URL(redirectUri).origin;
  } catch {
    // Keep raw string fallback (already server-validated).
  }

  const handleApprove = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const res = await fetch("/api/oauth/approve", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          clientId,
          redirectUri,
          state,
          codeChallenge,
          scopes,
          target,
          ...(target === "self_hosted"
            ? {
                proxyLabel: proxyLabel.trim(),
                instanceUrl: instanceUrl.trim(),
                apiKey: apiKey.trim(),
              }
            : {}),
        }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        redirectUrl?: string;
        error?: string;
      };
      if (!res.ok || !data.redirectUrl) {
        throw new Error(data.error || "Authorization failed.");
      }
      window.location.href = data.redirectUrl;
    } catch (err) {
      setError(err instanceof Error ? err.message : "Authorization failed.");
      setSubmitting(false);
    }
  };

  const handleDeny = () => {
    try {
      const u = new URL(redirectUri);
      u.searchParams.set("error", "access_denied");
      if (state) u.searchParams.set("state", state);
      window.location.href = u.toString();
    } catch {
      window.location.href = "/dashboard/agents";
    }
  };

  return (
    <form onSubmit={handleApprove} className="space-y-5">
      {/* Redirect destination */}
      <div className="rounded-xl border border-[#E4E7EC] bg-[#F8F9FB] p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-xs font-medium text-[#525866]">Redirect destination</p>
          {isDynamicClient ? (
            <span className="rounded-full border border-amber-300 bg-amber-50 px-2 py-0.5 font-mono text-[0.62rem] font-semibold uppercase tracking-wide text-amber-800">
              Unverified Dynamic Client
            </span>
          ) : null}
        </div>
        <p className="mt-1.5 font-mono text-xs font-semibold text-[#0B0D12]">
          {redirectOrigin}
        </p>
        <p className="mt-0.5 break-all font-mono text-[0.65rem] text-[#667085]">
          {redirectUri}
        </p>
      </div>

      {/* Cloud vs Self-Hosted MCP Proxy Toggle */}
      <div>
        <p className="mb-2 text-xs font-semibold text-[#344054]">
          Choose target InboxHog instance
        </p>
        <div className={`grid gap-2.5 ${canManageProxies ? "sm:grid-cols-2" : ""}`}>
          <button
            type="button"
            aria-pressed={target === "cloud"}
            onClick={() => setTarget("cloud")}
            className={`flex items-start gap-2.5 rounded-xl border p-3 text-left transition-colors ${
              target === "cloud"
                ? "border-[#1D4ED8] bg-[#EFF6FF] text-[#0B0D12]"
                : "border-[#E4E7EC] bg-white text-[#525866] hover:bg-[#F8F9FB]"
            }`}
          >
            <Cloud className="mt-0.5 h-4 w-4 shrink-0 text-[#1D4ED8]" weight="fill" />
            <div>
              <p className="text-xs font-semibold text-[#0B0D12]">
                Connect InboxHog Cloud
              </p>
              <p className="mt-0.5 text-[0.7rem] text-[#525866]">{workspaceName}</p>
            </div>
          </button>

          {canManageProxies ? (
            <button
              type="button"
              aria-pressed={target === "self_hosted"}
              onClick={() => setTarget("self_hosted")}
              className={`flex items-start gap-2.5 rounded-xl border p-3 text-left transition-colors ${
                target === "self_hosted"
                  ? "border-[#1D4ED8] bg-[#EFF6FF] text-[#0B0D12]"
                  : "border-[#E4E7EC] bg-white text-[#525866] hover:bg-[#F8F9FB]"
              }`}
            >
              <Desktop className="mt-0.5 h-4 w-4 shrink-0 text-[#1D4ED8]" weight="fill" />
              <div>
                <p className="text-xs font-semibold text-[#0B0D12]">
                  Use my self-hosted instance
                </p>
                <p className="mt-0.5 text-[0.7rem] text-[#525866]">
                  Encrypted Cloud MCP Proxy
                </p>
              </div>
            </button>
          ) : null}
        </div>
      </div>

      {/* Step 1 — Inline 1-Click Instagram Connection (Cloud Mode) */}
      {target === "cloud" ? (
        <div className="space-y-3 rounded-xl border border-[#E4E7EC] bg-[#F8F9FB] p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs font-semibold text-[#0B0D12]">
              Step 1 · Instagram Account
            </p>
            {connectedAccounts.length > 0 && canManageProxies ? (
              <a
                href={connectMetaHref}
                className="text-[0.7rem] font-medium text-[#1D4ED8] hover:underline"
              >
                + Add another
              </a>
            ) : null}
          </div>

          {metaConnected ? (
            <div
              role="status"
              className="flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-800"
            >
              <CheckCircle className="h-4 w-4 shrink-0 text-emerald-600" weight="fill" />
              <span>
                Instagram connected! Click Authorize below to finish pairing.
              </span>
            </div>
          ) : null}

          {metaError ? (
            <div
              role="alert"
              className="flex items-center gap-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900"
            >
              <WarningCircle className="h-4 w-4 shrink-0 text-amber-600" weight="fill" />
              <span>{metaError}</span>
            </div>
          ) : null}

          {connectedAccounts.length > 0 ? (
            <div className="flex flex-wrap gap-2">
              {connectedAccounts.map((acct) => (
                <span
                  key={acct.id}
                  className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 font-mono text-xs font-medium text-emerald-800"
                >
                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                  @{acct.handle.replace(/^@/, "")}
                </span>
              ))}
            </div>
          ) : canManageProxies ? (
            <div className="space-y-2.5">
              <p className="text-xs leading-relaxed text-[#525866]">
                Link your Instagram Professional account once and Meta will drop you
                right back here to approve{" "}
                <strong className="text-[#0B0D12]">{clientName}</strong>.
              </p>
              <a
                href={connectMetaHref}
                className="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-[#1D4ED8] bg-white px-4 py-2.5 text-sm font-semibold text-[#1D4ED8] transition-colors hover:bg-[#EFF6FF]"
              >
                <Plug className="h-4 w-4" weight="bold" />
                Connect Instagram (1 click)
              </a>
            </div>
          ) : (
            <p className="text-xs text-[#525866]">
              No Instagram account is linked yet. Ask a workspace owner or admin to
              connect one in Settings.
            </p>
          )}
        </div>
      ) : null}

      {/* Self-Hosted Proxy Fields */}
      {canManageProxies && target === "self_hosted" ? (
        <div className="space-y-3 rounded-xl border border-[#BFDBFE] bg-[#EFF6FF]/50 p-4">
          <p className="text-[0.72rem] leading-relaxed text-[#475467]">
            Calls to <span className="font-mono font-semibold text-[#1D4ED8]">/api/mcp</span>{" "}
            relay transparently to your HTTPS instance. Your key is encrypted with
            AES-256-GCM and private/local IPs are blocked.
          </p>
          <div>
            <label htmlFor="proxy-label" className="block text-xs font-medium text-[#344054]">
              Label
            </label>
            <input
              id="proxy-label"
              type="text"
              required
              value={proxyLabel}
              onChange={(e) => setProxyLabel(e.target.value)}
              className="mt-1 w-full rounded-lg border border-[#D0D5DD] bg-white px-3 py-2 text-base text-[#0B0D12] focus:border-[#1D4ED8] focus:outline-none sm:text-xs"
            />
          </div>
          <div>
            <label htmlFor="proxy-url" className="block text-xs font-medium text-[#344054]">
              Instance HTTPS URL
            </label>
            <input
              id="proxy-url"
              type="url"
              required
              placeholder="https://hog.yourdomain.com"
              value={instanceUrl}
              onChange={(e) => setInstanceUrl(e.target.value)}
              className="mt-1 w-full rounded-lg border border-[#D0D5DD] bg-white px-3 py-2 text-base text-[#0B0D12] placeholder:text-[#98A2B3] focus:border-[#1D4ED8] focus:outline-none sm:text-xs"
            />
          </div>
          <div>
            <label htmlFor="proxy-key" className="block text-xs font-medium text-[#344054]">
              Self-Hosted API Key / Bearer Token
            </label>
            <input
              id="proxy-key"
              type="password"
              required
              autoComplete="off"
              value={apiKey}
              onChange={(e) => setApiKey(e.target.value)}
              placeholder="ih_live_... or ih_at_..."
              className="mt-1 w-full rounded-lg border border-[#D0D5DD] bg-white px-3 py-2 text-base text-[#0B0D12] placeholder:text-[#98A2B3] focus:border-[#1D4ED8] focus:outline-none sm:text-xs"
            />
          </div>
        </div>
      ) : null}

      {/* Requested Permissions */}
      <div className="rounded-xl border border-[#E4E7EC] bg-[#F8F9FB] p-4">
        <p className="text-xs font-semibold text-[#344054]">
          {target === "cloud" ? "Step 2 · Requested permissions" : "Requested permissions"}
        </p>
        <ul className="mt-2.5 space-y-2">
          {scopes.map((scope) => (
            <li key={scope} className="flex items-start gap-2 text-xs text-[#344054]">
              <ShieldCheck
                className="mt-0.5 h-4 w-4 shrink-0 text-[#1D4ED8]"
                weight="fill"
              />
              <span>
                <span className="font-mono font-medium text-[#1D4ED8]">{scope}</span>{" "}
                — {SCOPE_LABELS[scope] ?? scope}
              </span>
            </li>
          ))}
        </ul>
      </div>

      {error ? (
        <div
          role="alert"
          className="flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-700"
        >
          <WarningCircle className="h-4 w-4 shrink-0 text-red-600" weight="fill" />
          <span>{error}</span>
        </div>
      ) : null}

      <div className="flex flex-wrap gap-3">
        <button
          type="submit"
          disabled={
            submitting ||
            (target === "self_hosted" && (!instanceUrl.trim() || !apiKey.trim()))
          }
          className="flex-1 rounded-xl bg-[#1D4ED8] px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#1E40AF] disabled:cursor-not-allowed disabled:opacity-50"
        >
          {submitting ? "Authorizing…" : `Authorize ${clientName}`}
        </button>
        <button
          type="button"
          disabled={submitting}
          onClick={handleDeny}
          className="rounded-xl border border-[#D0D5DD] bg-white px-4 py-2.5 text-sm font-medium text-[#344054] hover:bg-[#F2F4F7] disabled:opacity-50"
        >
          Deny
        </button>
      </div>
      {target === "cloud" && connectedAccounts.length === 0 ? (
        <p className="text-center text-[0.7rem] text-[#667085]">
          You can still authorize now and connect Instagram later in Settings.
        </p>
      ) : null}
    </form>
  );
}
