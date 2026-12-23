"use client";

import { useState } from "react";
import { ShieldCheck, Cloud, Desktop, WarningCircle } from "@phosphor-icons/react";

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
    <form onSubmit={handleApprove} className="space-y-6">
      <div className="rounded-xl border border-white/10 bg-[#0B0D12] p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-xs font-medium text-[#94A3B8]">Redirect destination</p>
          {isDynamicClient ? (
            <span className="rounded-full border border-amber-400/30 bg-amber-500/10 px-2 py-0.5 font-mono text-[0.62rem] uppercase tracking-wide text-amber-200">
              Unverified Dynamic Client
            </span>
          ) : null}
        </div>
        <p className="mt-1.5 font-mono text-xs font-medium text-white">
          {redirectOrigin}
        </p>
        <p className="mt-0.5 break-all font-mono text-[0.65rem] text-[#64748B]">
          {redirectUri}
        </p>
      </div>

      <div className="rounded-xl border border-white/10 bg-[#0B0D12] p-4">
        <p className="text-xs font-medium text-[#94A3B8]">Requested permissions</p>
        <ul className="mt-2.5 space-y-2">
          {scopes.map((scope) => (
            <li key={scope} className="flex items-start gap-2 text-xs text-[#E2E8F0]">
              <ShieldCheck
                className="mt-0.5 h-4 w-4 shrink-0 text-[#60A5FA]"
                weight="fill"
              />
              <span>
                <span className="font-mono text-[#60A5FA]">{scope}</span> —{" "}
                {SCOPE_LABELS[scope] ?? scope}
              </span>
            </li>
          ))}
        </ul>
      </div>

      {/* Cloud vs Self-Hosted MCP Proxy Toggle */}
      <div>
        <p className="mb-2 text-xs font-medium text-[#CBD5E1]">
          Choose target InboxHog instance
        </p>
        <div className={`grid gap-2.5 ${canManageProxies ? "sm:grid-cols-2" : ""}`}>
          <button
            type="button"
            aria-pressed={target === "cloud"}
            onClick={() => setTarget("cloud")}
            className={`flex items-start gap-2.5 rounded-xl border p-3 text-left transition-colors ${
              target === "cloud"
                ? "border-[#3B82F6] bg-[#1D4ED8]/15 text-white"
                : "border-white/10 bg-[#0B0D12] text-[#94A3B8] hover:bg-white/5"
            }`}
          >
            <Cloud className="mt-0.5 h-4 w-4 shrink-0 text-[#60A5FA]" weight="fill" />
            <div>
              <p className="text-xs font-semibold text-white">Connect InboxHog Cloud</p>
              <p className="mt-0.5 text-[0.7rem] text-[#94A3B8]">{workspaceName}</p>
            </div>
          </button>

          {canManageProxies ? (
            <button
              type="button"
              aria-pressed={target === "self_hosted"}
              onClick={() => setTarget("self_hosted")}
              className={`flex items-start gap-2.5 rounded-xl border p-3 text-left transition-colors ${
                target === "self_hosted"
                  ? "border-[#3B82F6] bg-[#1D4ED8]/15 text-white"
                  : "border-white/10 bg-[#0B0D12] text-[#94A3B8] hover:bg-white/5"
              }`}
            >
              <Desktop className="mt-0.5 h-4 w-4 shrink-0 text-[#60A5FA]" weight="fill" />
              <div>
                <p className="text-xs font-semibold text-white">Use my self-hosted instance</p>
                <p className="mt-0.5 text-[0.7rem] text-[#94A3B8]">
                  Encrypted Cloud MCP Proxy
                </p>
              </div>
            </button>
          ) : null}
        </div>
      </div>

      {canManageProxies && target === "self_hosted" ? (
        <div className="space-y-3 rounded-xl border border-[#3B82F6]/30 bg-[#0B0D12] p-4">
          <p className="text-[0.72rem] leading-relaxed text-[#94A3B8]">
            Calls to <span className="font-mono text-[#60A5FA]">/api/mcp</span> relay
            transparently to your HTTPS instance. Your key is encrypted with AES-256-GCM
            and private/local IPs are blocked.
          </p>
          <div>
            <label htmlFor="proxy-label" className="block text-xs text-[#CBD5E1]">
              Label
            </label>
            <input
              id="proxy-label"
              type="text"
              required
              value={proxyLabel}
              onChange={(e) => setProxyLabel(e.target.value)}
              className="mt-1 w-full rounded-lg border border-white/10 bg-[#121620] px-3 py-2 text-xs text-white focus:border-[#3B82F6] focus:outline-none"
            />
          </div>
          <div>
            <label htmlFor="proxy-url" className="block text-xs text-[#CBD5E1]">
              Instance HTTPS URL
            </label>
            <input
              id="proxy-url"
              type="url"
              required
              placeholder="https://hog.yourdomain.com"
              value={instanceUrl}
              onChange={(e) => setInstanceUrl(e.target.value)}
              className="mt-1 w-full rounded-lg border border-white/10 bg-[#121620] px-3 py-2 text-xs text-white placeholder:text-[#64748B] focus:border-[#3B82F6] focus:outline-none"
            />
          </div>
          <div>
            <label htmlFor="proxy-key" className="block text-xs text-[#CBD5E1]">
              Self-Hosted Bearer Token / API Key
            </label>
            <input
              id="proxy-key"
              type="password"
              required
              autoComplete="off"
              value={apiKey}
              onChange={(e) => setApiKey(e.target.value)}
              placeholder="ih_at_..."
              className="mt-1 w-full rounded-lg border border-white/10 bg-[#121620] px-3 py-2 text-xs text-white placeholder:text-[#64748B] focus:border-[#3B82F6] focus:outline-none"
            />
          </div>
        </div>
      ) : null}

      {error ? (
        <div
          role="alert"
          className="flex items-center gap-2 rounded-xl border border-red-500/30 bg-red-500/10 px-3.5 py-2.5 text-xs text-red-200"
        >
          <WarningCircle className="h-4 w-4 shrink-0 text-red-400" weight="fill" />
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
          className="flex-1 rounded-xl bg-[#1D4ED8] px-4 py-2.5 text-sm font-medium text-white hover:bg-[#1E40AF] disabled:cursor-not-allowed disabled:opacity-50"
        >
          {submitting ? "Authorizing…" : `Authorize ${clientName}`}
        </button>
        <button
          type="button"
          disabled={submitting}
          onClick={handleDeny}
          className="rounded-xl border border-white/15 px-4 py-2.5 text-sm font-medium text-[#CBD5E1] hover:bg-white/10"
        >
          Deny
        </button>
      </div>
    </form>
  );
}
