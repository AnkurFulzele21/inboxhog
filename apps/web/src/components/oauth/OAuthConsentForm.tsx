"use client";

import { useState } from "react";
import {
  CaretDown,
  Cloud,
  Desktop,
  InstagramLogo,
  Plug,
  ShieldCheck,
} from "@phosphor-icons/react";
import { StatusNotice } from "@/components/ui/status-notice";
import { cn } from "@/lib/utils";

const SCOPE_LABELS: Record<string, string> = {
  "reels:write": "Upload & schedule Instagram Reels",
  "playbooks:write": "Create & update Automations",
  "inbox:read": "Read DM threads & pending drafts",
  "inbox:write": "Approve drafts & send replies",
  "leads:read": "List & export captured leads",
  "stats:read": "Read daily outcome metrics",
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
  const [detailsOpen, setDetailsOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  let redirectOrigin = redirectUri;
  try {
    redirectOrigin = new URL(redirectUri).origin;
  } catch {
    // Server already validated redirectUri.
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
      {/* Compact inline Instagram account status / 1-click connect */}
      {target === "cloud" ? (
        <div className="space-y-2.5">
          {metaConnected ? (
            <StatusNotice
              tone="success"
              message="Instagram connected. Click Allow below to finish pairing."
            />
          ) : null}

          {metaError ? <StatusNotice tone="error" message={metaError} /> : null}

          {connectedAccounts.length > 0 ? (
            <div className="flex flex-wrap items-center gap-2">
              {connectedAccounts.map((acct) => (
                <span
                  key={acct.id}
                  className="inline-flex items-center gap-1.5 rounded-full border border-[#E4E7EC] bg-[#F8F9FB] px-3 py-1 text-xs font-medium text-[#0B0D12]"
                >
                  <InstagramLogo className="h-3.5 w-3.5 text-[#1D4ED8]" weight="fill" />
                  @{acct.handle.replace(/^@+/, "")}
                </span>
              ))}
              {canManageProxies ? (
                <a
                  href={connectMetaHref}
                  className="text-xs font-medium text-[#1D4ED8] hover:underline"
                >
                  + Add account
                </a>
              ) : null}
            </div>
          ) : canManageProxies ? (
            <a
              href={connectMetaHref}
              className="flex items-center justify-between gap-3 rounded-2xl border border-[#E4E7EC] bg-[#FAFAFB] px-4 py-3 text-xs transition-colors hover:border-[#1D4ED8] hover:bg-white"
            >
              <span className="flex items-center gap-2.5">
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#EFF6FF] text-[#1D4ED8]">
                  <Plug className="h-3.5 w-3.5" weight="bold" />
                </span>
                <span>
                  <span className="block font-semibold text-[#0B0D12]">
                    Connect Instagram first (optional)
                  </span>
                  <span className="block text-[#667085]">
                    Meta drops you right back here to finish pairing {clientName}
                  </span>
                </span>
              </span>
              <span className="shrink-0 font-semibold text-[#1D4ED8]">Connect</span>
            </a>
          ) : null}
        </div>
      ) : null}

      {target === "self_hosted" && !detailsOpen ? (
        <div className="flex items-center justify-between gap-2 rounded-2xl border border-[#DBEAFE] bg-[#EFF6FF] px-3.5 py-2.5 text-xs text-[#1E40AF]">
          <span className="truncate font-medium">
            Target: Self-hosted{" "}
            {instanceUrl.trim() ? `(${instanceUrl.trim()})` : "(setup required)"}
          </span>
          <button
            type="button"
            onClick={() => setDetailsOpen(true)}
            className="shrink-0 font-semibold text-[#1D4ED8] hover:underline"
          >
            Edit
          </button>
        </div>
      ) : target === "self_hosted" ? (
        <p className="rounded-xl border border-[#DBEAFE] bg-[#EFF6FF] px-3.5 py-2 text-xs text-[#1E40AF]">
          Authorizing <strong className="font-semibold">{clientName}</strong> for your self-hosted instance below.
        </p>
      ) : null}

      {error ? (
        <StatusNotice tone="error" message={error} onDismiss={() => setError(null)} />
      ) : null}

      {/* Stacked full-width reference pill buttons */}
      <div className="space-y-2.5 pt-1">
        <button
          type="submit"
          disabled={
            submitting ||
            (target === "self_hosted" &&
              (!proxyLabel.trim() || !instanceUrl.trim() || !apiKey.trim()))
          }
          className="inline-flex h-12 w-full items-center justify-center rounded-full bg-[#1D4ED8] px-6 text-sm font-semibold text-white shadow-[0_8px_24px_rgba(29,78,216,0.22)] transition-colors hover:bg-[#1E40AF] active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-50"
        >
          {submitting ? "Authorizing…" : "Allow"}
        </button>

        <button
          type="button"
          disabled={submitting}
          onClick={handleDeny}
          className="inline-flex h-12 w-full items-center justify-center rounded-full border border-[#E4E7EC] bg-white px-6 text-sm font-medium text-[#0B0D12] transition-colors hover:bg-[#F8F9FB] disabled:opacity-50"
        >
          Cancel
        </button>
      </div>

      {/* Quiet expandable details: redirect URI, self-hosted proxy & scopes */}
      <div className="pt-1">
        <button
          type="button"
          aria-expanded={detailsOpen}
          aria-controls="oauth-details-panel"
          onClick={() => setDetailsOpen((o) => !o)}
          className="inline-flex items-center gap-1.5 text-xs font-medium text-[#667085] transition-colors hover:text-[#0B0D12]"
        >
          <span>Details &amp; permissions</span>
          <CaretDown
            className={cn(
              "h-3.5 w-3.5 transition-transform",
              detailsOpen && "rotate-180"
            )}
          />
        </button>

        {detailsOpen ? (
          <div
            id="oauth-details-panel"
            className="mt-3 space-y-4 rounded-2xl border border-[#E4E7EC] bg-[#FAFAFB] p-4"
          >
            {/* Redirect destination */}
            <div>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs font-medium text-[#525866]">
                  Redirect destination
                </p>
                {isDynamicClient ? (
                  <span className="rounded-full border border-[#E4E7EC] bg-white px-2 py-0.5 font-mono text-[11px] font-medium text-[#525866]">
                    Dynamic client
                  </span>
                ) : null}
              </div>
              <p className="mt-1 font-mono text-xs font-semibold text-[#0B0D12]">
                {redirectOrigin}
              </p>
              <p className="mt-0.5 break-all font-mono text-[11px] text-[#667085]">
                {redirectUri}
              </p>
            </div>

            {/* Cloud vs Self-Hosted MCP Proxy Toggle */}
            {canManageProxies ? (
              <div className="space-y-2 border-t border-[#EAECEF] pt-3">
                <p className="text-xs font-medium text-[#525866]">Target instance</p>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    aria-pressed={target === "cloud"}
                    onClick={() => setTarget("cloud")}
                    className={cn(
                      "flex items-center gap-2 rounded-xl border px-3 py-2 text-left text-xs font-medium transition-colors",
                      target === "cloud"
                        ? "border-[#1D4ED8] bg-white text-[#0B0D12]"
                        : "border-[#E4E7EC] bg-white text-[#667085] hover:text-[#0B0D12]"
                    )}
                  >
                    <Cloud className="h-3.5 w-3.5 shrink-0 text-[#1D4ED8]" weight="fill" />
                    <span className="truncate">{workspaceName}</span>
                  </button>
                  <button
                    type="button"
                    aria-pressed={target === "self_hosted"}
                    onClick={() => setTarget("self_hosted")}
                    className={cn(
                      "flex items-center gap-2 rounded-xl border px-3 py-2 text-left text-xs font-medium transition-colors",
                      target === "self_hosted"
                        ? "border-[#1D4ED8] bg-white text-[#0B0D12]"
                        : "border-[#E4E7EC] bg-white text-[#667085] hover:text-[#0B0D12]"
                    )}
                  >
                    <Desktop className="h-3.5 w-3.5 shrink-0 text-[#1D4ED8]" weight="fill" />
                    <span className="truncate">Self-hosted</span>
                  </button>
                </div>

                {target === "self_hosted" ? (
                  <div className="space-y-2.5 pt-1">
                    <div>
                      <label htmlFor="proxy-label" className="block text-[11px] font-medium text-[#525866]">
                        Label
                      </label>
                      <input
                        id="proxy-label"
                        type="text"
                        required
                        value={proxyLabel}
                        onChange={(e) => setProxyLabel(e.target.value)}
                        className="mt-1 w-full rounded-xl border border-[#D0D5DD] bg-white px-3 py-2 text-base text-[#0B0D12] focus:border-[#1D4ED8] focus:outline-none sm:text-xs"
                      />
                    </div>
                    <div>
                      <label htmlFor="proxy-url" className="block text-[11px] font-medium text-[#525866]">
                        Instance HTTPS URL
                      </label>
                      <input
                        id="proxy-url"
                        type="url"
                        required
                        placeholder="https://hog.yourdomain.com"
                        value={instanceUrl}
                        onChange={(e) => setInstanceUrl(e.target.value)}
                        className="mt-1 w-full rounded-xl border border-[#D0D5DD] bg-white px-3 py-2 text-base text-[#0B0D12] placeholder:text-[#98A2B3] focus:border-[#1D4ED8] focus:outline-none sm:text-xs"
                      />
                    </div>
                    <div>
                      <label htmlFor="proxy-key" className="block text-[11px] font-medium text-[#525866]">
                        Self-hosted API key
                      </label>
                      <input
                        id="proxy-key"
                        type="password"
                        required
                        autoComplete="off"
                        value={apiKey}
                        onChange={(e) => setApiKey(e.target.value)}
                        placeholder="ih_live_... or ih_at_..."
                        className="mt-1 w-full rounded-xl border border-[#D0D5DD] bg-white px-3 py-2 text-base text-[#0B0D12] placeholder:text-[#98A2B3] focus:border-[#1D4ED8] focus:outline-none sm:text-xs"
                      />
                    </div>
                  </div>
                ) : null}
              </div>
            ) : null}

            {/* Requested scopes */}
            <div className="border-t border-[#EAECEF] pt-3">
              <p className="text-xs font-medium text-[#525866]">
                Requested permissions
              </p>
              <ul className="mt-2 space-y-1.5">
                {scopes.map((scope) => (
                  <li key={scope} className="flex items-start gap-2 text-xs text-[#344054]">
                    <ShieldCheck
                      className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#1D4ED8]"
                      weight="fill"
                    />
                    <span>
                      <span className="font-mono font-medium text-[#0B0D12]">
                        {scope}
                      </span>{" "}
                      — {SCOPE_LABELS[scope] ?? scope}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        ) : null}
      </div>
    </form>
  );
}
