"use client";

import { useEffect, useRef, useState } from "react";
import {
  Check,
  CheckCircle,
  Copy,
  Key,
  Trash,
  WarningCircle,
} from "@phosphor-icons/react";
import { cn } from "@/lib/utils";

export interface WorkspaceApiKeyItem {
  id: string;
  name: string;
  key_prefix: string;
  scopes: string[];
  expires_at: string | null;
  last_used_at: string | null;
  created_at: string;
}

const ALL_SCOPES = [
  { id: "reels:write", label: "reels:write" },
  { id: "playbooks:write", label: "playbooks:write" },
  { id: "inbox:read", label: "inbox:read" },
  { id: "inbox:write", label: "inbox:write" },
  { id: "leads:read", label: "leads:read" },
  { id: "stats:read", label: "stats:read" },
  { id: "mcp:tools", label: "mcp:tools" },
] as const;

const UTC_DATE_FMT = new Intl.DateTimeFormat("en-US", {
  year: "numeric",
  month: "short",
  day: "2-digit",
  timeZone: "UTC",
});

function formatUtcDate(value: string): string {
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? "Unknown" : `${UTC_DATE_FMT.format(d)} UTC`;
}

function isExpired(value: string | null): boolean {
  if (!value) return false;
  const ms = new Date(value).getTime();
  return Number.isFinite(ms) && ms <= Date.now();
}

export function WorkspaceApiKeysPanel({
  initialKeys,
  canManageKeys,
  migrationMissing,
  appUrl,
}: {
  initialKeys: WorkspaceApiKeyItem[];
  canManageKeys: boolean;
  migrationMissing: boolean;
  appUrl: string;
}) {
  const [keys, setKeys] = useState<WorkspaceApiKeyItem[]>(initialKeys);
  const [name, setName] = useState("");
  const [expiresInDays, setExpiresInDays] = useState<0 | 30 | 90 | 365>(0);
  const [selectedScopes, setSelectedScopes] = useState<string[]>(
    ALL_SCOPES.map((s) => s.id)
  );
  const [creating, setCreating] = useState(false);
  const [busyIds, setBusyIds] = useState<Set<string>>(() => new Set());
  const [revealedKey, setRevealedKey] = useState<string | null>(null);
  const [revealedKeyId, setRevealedKeyId] = useState<string | null>(null);
  const [copiedTarget, setCopiedTarget] = useState<"key" | "curl" | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => {
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, []);

  const toggleScope = (scope: string) => {
    setSelectedScopes((prev) =>
      prev.includes(scope) ? prev.filter((s) => s !== scope) : [...prev, scope]
    );
  };

  const copyText = async (value: string, target: "key" | "curl") => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedTarget(target);
      if (timerRef.current) clearTimeout(timerRef.current);
      timerRef.current = setTimeout(() => setCopiedTarget(null), 1800);
    } catch {
      setCopiedTarget(null);
      setError("Could not copy to clipboard. Please copy the key manually.");
    }
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || selectedScopes.length === 0) return;
    setError(null);
    setNotice(null);
    setCreating(true);
    try {
      const res = await fetch("/api/agents/api-keys", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: name.trim(),
          scopes: selectedScopes,
          expiresInDays,
        }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        rawKey?: string;
        apiKey?: WorkspaceApiKeyItem;
        error?: string;
      };
      if (!res.ok || !data.rawKey || !data.apiKey) {
        throw new Error(data.error || "Failed to generate API key.");
      }
      setKeys((prev) => [data.apiKey!, ...prev]);
      setRevealedKey(data.rawKey);
      setRevealedKeyId(data.apiKey.id);
      setCopiedTarget(null);
      setName("");
      setNotice("API key created. Copy it now — it will not be shown again.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to create API key.");
    } finally {
      setCreating(false);
    }
  };

  const handleRevoke = async (item: WorkspaceApiKeyItem) => {
    if (!window.confirm(`Revoke API key "${item.name}"? Any n8n/Zapier workflows using it will stop working immediately.`)) {
      return;
    }
    setError(null);
    setNotice(null);
    setBusyIds((prev) => {
      const next = new Set(prev);
      next.add(item.id);
      return next;
    });
    setKeys((list) => list.filter((k) => k.id !== item.id));
    try {
      const res = await fetch(`/api/agents/api-keys/${item.id}`, {
        method: "DELETE",
      });
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) throw new Error(data.error || "Failed to revoke API key.");
      if (revealedKeyId === item.id) {
        setRevealedKey(null);
        setRevealedKeyId(null);
      }
      setNotice(`Revoked API key "${item.name}".`);
    } catch (err) {
      setKeys((list) => (list.some((k) => k.id === item.id) ? list : [item, ...list]));
      setError(err instanceof Error ? err.message : "Revoke failed.");
    } finally {
      setBusyIds((prev) => {
        const next = new Set(prev);
        next.delete(item.id);
        return next;
      });
    }
  };

  const curlSnippet = revealedKey
    ? `curl -H "X-API-Key: ${revealedKey}" ${appUrl}/api/v1/stats/daily`
    : "";

  return (
    <section
      id="api-keys"
      className="space-y-4 rounded-2xl border border-[#E4E7EC] bg-white p-6 shadow-[0_1px_2px_rgba(16,24,40,0.03)]"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="font-display flex items-center gap-2 text-lg font-semibold text-[#0B0D12]">
            <Key className="h-4.5 w-4.5 text-[#1D4ED8]" weight="fill" />
            Static API Keys (n8n, Zapier, Make &amp; Proxy)
          </h2>
          <p className="mt-1 max-w-2xl text-xs text-[#525866]">
            Use revocable (or expiring) <code className="font-mono">ih_live_...</code> keys for
            headless automation tools via <code className="font-mono">X-API-Key</code>{" "}
            or <code className="font-mono">Authorization: Bearer</code>. Stored
            SHA-256 hashed at rest.
          </p>
        </div>
      </div>

      {migrationMissing ? (
        <div
          role="alert"
          className="rounded-xl border border-[#EAECEF] bg-[#FAFAFB] px-4 py-3 text-xs text-[#525866]"
        >
          Paste{" "}
          <code className="font-mono font-semibold">
            supabase/migrations/0004_workspace_api_keys.sql
          </code>{" "}
          into your Supabase SQL Editor and run it to activate Static API Keys.
        </div>
      ) : null}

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
        <div
          role="alert"
          className="flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-700"
        >
          <WarningCircle className="h-4 w-4 shrink-0 text-red-600" weight="fill" />
          <span>{error}</span>
        </div>
      ) : null}

      {/* One-time Key Reveal */}
      {revealedKey ? (
        <div className="space-y-3 rounded-xl border border-[#BFDBFE] bg-[#EFF6FF] p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs font-semibold text-[#1E3A8A]">
              Copy your new API key now — it will never be shown again
            </p>
            <button
              type="button"
              onClick={() => setRevealedKey(null)}
              className="text-[0.7rem] font-medium text-[#1D4ED8] hover:underline"
            >
              Dismiss
            </button>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <code className="min-w-0 flex-1 overflow-x-auto rounded-lg bg-[#0F1117] px-3 py-2 font-mono text-xs text-[#F8FAFC]">
              {revealedKey}
            </code>
            <button
              type="button"
              aria-live="polite"
              onClick={() => copyText(revealedKey, "key")}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#1D4ED8] px-3 py-2 text-xs font-semibold text-white hover:bg-[#1E40AF]"
            >
              {copiedTarget === "key" ? (
                <>
                  <Check className="h-3.5 w-3.5" weight="bold" />
                  Copied
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5" />
                  Copy Key
                </>
              )}
            </button>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <pre className="min-w-0 flex-1 overflow-x-auto rounded-lg bg-[#0F1117] px-3 py-2 font-mono text-[0.7rem] text-[#CBD5E1]">
              {curlSnippet}
            </pre>
            <button
              type="button"
              aria-live="polite"
              onClick={() => copyText(curlSnippet, "curl")}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#BFDBFE] bg-white px-3 py-2 text-xs font-medium text-[#1E3A8A] hover:bg-[#DBEAFE]/50"
            >
              {copiedTarget === "curl" ? "Copied" : "Copy cURL"}
            </button>
          </div>
        </div>
      ) : null}

      {/* Create Key Form */}
      {canManageKeys && !migrationMissing ? (
        <form
          onSubmit={handleCreate}
          className="space-y-3 rounded-xl border border-[#E4E7EC] bg-[#F8F9FB] p-4"
        >
          <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_160px_auto]">
            <div>
              <label
                htmlFor="api-key-name"
                className="block text-xs font-medium text-[#344054]"
              >
                Key label
              </label>
              <input
                id="api-key-name"
                type="text"
                required
                maxLength={80}
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. n8n Production Workflow"
                className="mt-1 w-full rounded-lg border border-[#D0D5DD] bg-white px-3 py-2 text-base text-[#0B0D12] placeholder:text-[#98A2B3] focus:border-[#1D4ED8] focus:outline-none sm:text-sm"
              />
            </div>
            <div>
              <label
                htmlFor="api-key-expiry"
                className="block text-xs font-medium text-[#344054]"
              >
                Expiration
              </label>
              <select
                id="api-key-expiry"
                value={expiresInDays}
                onChange={(e) =>
                  setExpiresInDays(Number(e.target.value) as 0 | 30 | 90 | 365)
                }
                className="mt-1 w-full rounded-lg border border-[#D0D5DD] bg-white px-3 py-2 text-base text-[#0B0D12] focus:border-[#1D4ED8] focus:outline-none sm:text-sm"
              >
                <option value={0}>Never expires</option>
                <option value={30}>30 days</option>
                <option value={90}>90 days</option>
                <option value={365}>1 year</option>
              </select>
            </div>
            <div className="flex items-end">
              <button
                type="submit"
                disabled={creating || !name.trim() || selectedScopes.length === 0}
                className="w-full rounded-lg bg-[#1D4ED8] px-4 py-2 text-sm font-semibold text-white hover:bg-[#1E40AF] disabled:opacity-50 sm:w-auto"
              >
                {creating ? "Generating…" : "Generate Key"}
              </button>
            </div>
          </div>

          <fieldset>
            <legend className="mb-1.5 text-[0.7rem] font-medium text-[#525866]">
              Scopes
            </legend>
            <div className="flex flex-wrap gap-1.5">
              {ALL_SCOPES.map((s) => {
                const active = selectedScopes.includes(s.id);
                return (
                  <button
                    key={s.id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => toggleScope(s.id)}
                    className={cn(
                      "rounded-full border px-2.5 py-1 font-mono text-[0.68rem] font-medium transition-colors",
                      active
                        ? "border-[#1D4ED8] bg-[#EFF6FF] text-[#1D4ED8]"
                        : "border-[#D0D5DD] bg-white text-[#667085] hover:text-[#0B0D12]"
                    )}
                  >
                    {s.label}
                  </button>
                );
              })}
            </div>
          </fieldset>
        </form>
      ) : !canManageKeys ? (
        <p className="text-xs text-[#667085]">
          Only workspace owners or admins can generate or revoke API keys.
        </p>
      ) : null}

      {/* Active Keys List */}
      {keys.length === 0 ? (
        <p className="rounded-xl border border-dashed border-[#D0D5DD] bg-[#F8F9FB] px-4 py-6 text-center text-xs text-[#667085]">
          No active static API keys yet.
        </p>
      ) : (
        <ul className="divide-y divide-[#EAECF0] rounded-xl border border-[#E4E7EC]">
          {keys.map((item) => {
            const expired = isExpired(item.expires_at);
            return (
              <li
                key={item.id}
                className="flex flex-wrap items-center justify-between gap-3 px-4 py-3"
              >
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="text-sm font-semibold text-[#0B0D12]">
                      {item.name}
                    </p>
                    <code className="rounded bg-[#F2F4F7] px-1.5 py-0.5 font-mono text-[0.68rem] text-[#344054]">
                      {item.key_prefix}…
                    </code>
                    {expired ? (
                      <span className="rounded-full border border-[#EAECEF] bg-[#F5F6F8] px-2 py-0.5 text-[0.62rem] font-semibold text-[#525866]">
                        Expired
                      </span>
                    ) : null}
                  </div>
                  <p
                    suppressHydrationWarning
                    className="mt-1 font-mono text-[0.68rem] text-[#667085]"
                  >
                    Created {formatUtcDate(item.created_at)} ·{" "}
                    {item.expires_at
                      ? `${expired ? "Expired" : "Expires"} ${formatUtcDate(item.expires_at)}`
                      : "Never expires"}
                    {item.last_used_at
                      ? ` · Last used ${formatUtcDate(item.last_used_at)}`
                      : " · Never used"}
                  </p>
                  <div className="mt-1.5 flex flex-wrap gap-1">
                    {item.scopes.map((sc) => (
                      <span
                        key={sc}
                        className="rounded-md bg-[#F8F9FB] px-1.5 py-0.5 font-mono text-[0.62rem] text-[#475467]"
                      >
                        {sc}
                      </span>
                    ))}
                  </div>
                </div>
                {canManageKeys ? (
                  <button
                    type="button"
                    disabled={busyIds.has(item.id)}
                    onClick={() => handleRevoke(item)}
                    className="inline-flex items-center gap-1 rounded-lg border border-[#D0D5DD] bg-white px-2.5 py-1.5 text-xs font-medium text-[#667085] hover:bg-red-50 hover:text-red-700 disabled:opacity-50"
                  >
                    <Trash className="h-3.5 w-3.5" />
                    Revoke
                  </button>
                ) : null}
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
