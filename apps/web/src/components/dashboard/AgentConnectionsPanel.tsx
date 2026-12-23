"use client";

import { useState } from "react";
import { Trash, WarningCircle, CheckCircle } from "@phosphor-icons/react";

export interface AgentTokenItem {
  id: string;
  client_id: string;
  user_id: string;
  scopes: string[];
  expires_at: string;
  last_used_at: string | null;
  created_at: string;
  proxy_connection_id: string | null;
}

const UTC_DATE_FMT = new Intl.DateTimeFormat("en-US", {
  timeZone: "UTC",
  dateStyle: "medium",
  timeStyle: "short",
});

function formatUtcTimestamp(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return `${UTC_DATE_FMT.format(date)} UTC`;
}

export interface AgentProxyItem {
  id: string;
  label: string;
  instance_url: string;
  is_active: boolean;
  last_ping_at: string | null;
}

export function AgentConnectionsPanel({
  initialTokens,
  initialProxies,
  canManageProxies,
  currentUserId,
  loadError,
}: {
  initialTokens: AgentTokenItem[];
  initialProxies: AgentProxyItem[];
  canManageProxies: boolean;
  currentUserId: string;
  loadError?: string | null;
}) {
  const [tokens, setTokens] = useState(initialTokens);
  const [proxies, setProxies] = useState(initialProxies);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(loadError ?? null);
  const [notice, setNotice] = useState<string | null>(null);

  const handleRevokeToken = async (tok: AgentTokenItem) => {
    setError(null);
    setNotice(null);
    setBusyId(tok.id);
    try {
      const res = await fetch(`/api/agents/tokens/${tok.id}`, {
        method: "DELETE",
      });
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) throw new Error(data.error || "Failed to revoke token.");
      setTokens((prev) => prev.filter((t) => t.id !== tok.id));
      setNotice(`Revoked agent token for ${tok.client_id}.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Revoke failed.");
    } finally {
      setBusyId(null);
    }
  };

  const handleRemoveProxy = async (proxy: AgentProxyItem) => {
    if (!window.confirm(`Remove self-hosted proxy "${proxy.label}"?`)) return;
    setError(null);
    setNotice(null);
    setBusyId(proxy.id);
    try {
      const res = await fetch(`/api/agents/proxies/${proxy.id}`, {
        method: "DELETE",
      });
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) throw new Error(data.error || "Failed to remove proxy.");
      setProxies((prev) => prev.filter((p) => p.id !== proxy.id));
      setNotice(`Removed self-hosted proxy "${proxy.label}".`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Remove failed.");
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="mt-6 space-y-6">
      {notice ? (
        <div
          role="status"
          className="flex items-center gap-2 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-3 text-xs text-emerald-200"
        >
          <CheckCircle className="h-4 w-4 shrink-0 text-emerald-400" weight="fill" />
          <span>{notice}</span>
        </div>
      ) : null}

      {error ? (
        <div
          role="alert"
          className="flex items-center gap-2 rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-xs text-red-200"
        >
          <WarningCircle className="h-4 w-4 shrink-0 text-red-400" weight="fill" />
          <span>{error}</span>
        </div>
      ) : null}

      {/* Connected OAuth Agent Tokens */}
      <div className="rounded-2xl border border-white/10 bg-[#121620] p-6">
        <p className="font-mono text-xs uppercase tracking-wider text-[#60A5FA]">
          Active OAuth 2.1 Agent Sessions ({tokens.length})
        </p>
        {tokens.length === 0 ? (
          <p className="mt-3 rounded-xl border border-dashed border-white/15 bg-[#0B0D12] px-4 py-4 text-xs text-[#94A3B8]">
            No active agent sessions yet. Run <span className="font-mono text-white">npx inboxhog login</span> or connect Claude / ChatGPT to <span className="font-mono text-white">/api/mcp</span>.
          </p>
        ) : (
          <ul className="mt-3 space-y-2.5 text-xs">
            {tokens.map((tok) => (
              <li
                key={tok.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-white/10 bg-[#0B0D12] px-4 py-3"
              >
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono font-medium text-white">
                      {tok.client_id}
                    </span>
                    {tok.proxy_connection_id ? (
                      <span className="rounded-full bg-[#1D4ED8]/20 px-2 py-0.5 font-mono text-[0.65rem] text-[#93C5FD]">
                        Self-Host Proxy
                      </span>
                    ) : null}
                  </div>
                  <p className="mt-1 truncate font-mono text-[0.68rem] text-[#64748B]">
                    Scopes: {tok.scopes.join(", ")}
                    {tok.last_used_at
                      ? ` · Last used ${formatUtcTimestamp(tok.last_used_at)}`
                      : " · Not used yet"}
                  </p>
                </div>
                {canManageProxies || tok.user_id === currentUserId ? (
                  <button
                    type="button"
                    disabled={busyId === tok.id}
                    onClick={() => handleRevokeToken(tok)}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-red-400/30 px-3 py-1.5 text-[0.7rem] font-medium text-red-300 hover:bg-red-500/10 disabled:opacity-50"
                  >
                    <Trash className="h-3.5 w-3.5" />
                    Revoke
                  </button>
                ) : null}
              </li>
            ))}
          </ul>
        )}
      </div>

      {/* Self-Host Cloud Proxy Connections */}
      <div className="rounded-2xl border border-white/10 bg-[#121620] p-6">
        <p className="font-mono text-xs uppercase tracking-wider text-[#60A5FA]">
          Self-Host Cloud Proxy Connections ({proxies.length})
        </p>
        {proxies.length === 0 ? (
          <p className="mt-3 rounded-xl border border-dashed border-white/15 bg-[#0B0D12] px-4 py-4 text-xs text-[#94A3B8]">
            No self-hosted instances linked yet. Toggle &ldquo;Use my self-hosted instance&rdquo; on the OAuth consent screen to pair one securely.
          </p>
        ) : (
          <ul className="mt-3 space-y-2.5 text-xs">
            {proxies.map((c) => (
              <li
                key={c.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-white/10 bg-[#0B0D12] px-4 py-3"
              >
                <div className="min-w-0">
                  <p className="font-medium text-white">{c.label}</p>
                  <p className="mt-0.5 font-mono text-[0.68rem] text-[#64748B]">
                    {c.instance_url}
                    {c.last_ping_at
                      ? ` · Last relay ${formatUtcTimestamp(c.last_ping_at)}`
                      : ""}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <span
                    className={`rounded-full px-2 py-0.5 font-mono text-[0.65rem] ${
                      c.is_active
                        ? "bg-emerald-500/15 text-emerald-300"
                        : "bg-white/10 text-slate-400"
                    }`}
                  >
                    {c.is_active ? "Active" : "Paused"}
                  </span>
                  {canManageProxies ? (
                    <button
                      type="button"
                      disabled={busyId === c.id}
                      onClick={() => handleRemoveProxy(c)}
                      className="rounded-lg border border-red-400/30 p-1.5 text-red-300 hover:bg-red-500/10 disabled:opacity-50"
                      aria-label={`Remove ${c.label}`}
                    >
                      <Trash className="h-3.5 w-3.5" />
                    </button>
                  ) : null}
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
