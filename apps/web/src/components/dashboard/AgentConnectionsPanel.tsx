"use client";

import { useState } from "react";
import { Trash, CheckCircle } from "@phosphor-icons/react";
import { confirmAction } from "@/components/ui/confirm-dialog";
import { StatusNotice } from "@/components/ui/status-notice";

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
    setTokens((list) => list.filter((t) => t.id !== tok.id));
    try {
      const res = await fetch(`/api/agents/tokens/${tok.id}`, {
        method: "DELETE",
      });
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) throw new Error(data.error || "Failed to revoke token.");
      setNotice(`Revoked agent token for ${tok.client_id}.`);
    } catch (err) {
      setTokens((list) => (list.some((t) => t.id === tok.id) ? list : [tok, ...list]));
      setError(err instanceof Error ? err.message : "Revoke failed.");
    } finally {
      setBusyId(null);
    }
  };

  const handleRemoveProxy = async (proxy: AgentProxyItem) => {
    const confirmed = await confirmAction({
      title: `Remove "${proxy.label}"?`,
      description:
        "Connected AI clients routed through this self-hosted instance will be disconnected.",
      confirmLabel: "Remove proxy",
    });
    if (!confirmed) return;
    setError(null);
    setNotice(null);
    setBusyId(proxy.id);
    setProxies((list) => list.filter((p) => p.id !== proxy.id));
    try {
      const res = await fetch(`/api/agents/proxies/${proxy.id}`, {
        method: "DELETE",
      });
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) throw new Error(data.error || "Failed to remove proxy.");
      setNotice(`Removed self-hosted proxy "${proxy.label}".`);
    } catch (err) {
      setProxies((list) => (list.some((p) => p.id === proxy.id) ? list : [proxy, ...list]));
      setError(err instanceof Error ? err.message : "Remove failed.");
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-4">
      {notice ? (
        <div
          role="status"
          className="flex items-center gap-2 rounded-xl border border-[#DBEAFE] bg-[#EFF6FF] px-4 py-3 text-xs text-[#1E40AF]"
        >
          <CheckCircle className="h-4 w-4 shrink-0 text-[#1D4ED8]" weight="fill" />
          <span>{notice}</span>
        </div>
      ) : null}

      {error ? (
        <StatusNotice tone="error" message={error} onDismiss={() => setError(null)} />
      ) : null}

      {/* Connected OAuth Agent Tokens */}
      <div className="rounded-2xl border border-[#E4E7EC] bg-white p-6">
        <h2 className="text-sm font-semibold text-[#0B0D12]">
          Active OAuth 2.1 Agent Sessions ({tokens.length})
        </h2>
        {tokens.length === 0 ? (
          <p className="mt-3 rounded-xl border border-dashed border-[#D0D5DD] bg-[#F8F9FB] px-4 py-5 text-xs text-[#525866]">
            No active agent sessions yet. Run{" "}
            <span className="font-mono font-medium text-[#0B0D12]">npx inboxhog login</span>{" "}
            or connect Claude / ChatGPT to{" "}
            <span className="font-mono font-medium text-[#0B0D12]">/api/mcp</span>.
          </p>
        ) : (
          <ul className="mt-3 space-y-2.5 text-xs">
            {tokens.map((tok) => (
              <li
                key={tok.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#E4E7EC] bg-[#F8F9FB] px-4 py-3"
              >
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono font-semibold text-[#0B0D12]">
                      {tok.client_id}
                    </span>
                    {tok.proxy_connection_id ? (
                      <span className="rounded-full border border-[#BFDBFE] bg-[#EFF6FF] px-2 py-0.5 font-mono text-[0.65rem] font-medium text-[#1D4ED8]">
                        Self-Host Proxy
                      </span>
                    ) : null}
                  </div>
                  <p className="mt-1 truncate font-mono text-[0.68rem] text-[#525866]">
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
                    className="inline-flex items-center gap-1.5 rounded-lg border border-red-200 bg-white px-3 py-1.5 text-[0.7rem] font-medium text-red-700 hover:bg-red-50 disabled:opacity-50"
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
      <div className="rounded-2xl border border-[#E4E7EC] bg-white p-6">
        <h2 className="text-sm font-semibold text-[#0B0D12]">
          Self-Host Cloud Proxy Connections ({proxies.length})
        </h2>
        {proxies.length === 0 ? (
          <p className="mt-3 rounded-xl border border-dashed border-[#D0D5DD] bg-[#F8F9FB] px-4 py-5 text-xs text-[#525866]">
            No self-hosted instances linked yet. Toggle &ldquo;Use my self-hosted instance&rdquo; on the OAuth consent screen to pair one securely.
          </p>
        ) : (
          <ul className="mt-3 space-y-2.5 text-xs">
            {proxies.map((c) => (
              <li
                key={c.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#E4E7EC] bg-[#F8F9FB] px-4 py-3"
              >
                <div className="min-w-0">
                  <p className="font-semibold text-[#0B0D12]">{c.label}</p>
                  <p className="mt-0.5 font-mono text-[0.68rem] text-[#525866]">
                    {c.instance_url}
                    {c.last_ping_at
                      ? ` · Last relay ${formatUtcTimestamp(c.last_ping_at)}`
                      : ""}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <span
                    className={`rounded-full border px-2 py-0.5 font-mono text-[0.65rem] font-medium ${
                      c.is_active
                        ? "border-[#DBEAFE] bg-[#EFF6FF] text-[#1D4ED8]"
                        : "border-[#D0D5DD] bg-white text-[#525866]"
                    }`}
                  >
                    {c.is_active ? "Active" : "Paused"}
                  </span>
                  {canManageProxies ? (
                    <button
                      type="button"
                      disabled={busyId === c.id}
                      onClick={() => handleRemoveProxy(c)}
                      className="rounded-lg border border-red-200 bg-white p-1.5 text-red-700 hover:bg-red-50 disabled:opacity-50"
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
