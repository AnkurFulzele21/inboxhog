"use client";

import { useEffect, useRef, useState } from "react";
import {
  ArrowUpRight,
  BookOpen,
  Check,
  Copy,
  Key,
  LinkSimple,
  PlayCircle,
  PlugsConnected,
  Plus,
  TerminalWindow,
  Trash,
  X,
} from "@phosphor-icons/react";
import { confirmAction } from "@/components/ui/confirm-dialog";
import { DialogModal } from "@/components/ui/dialog-modal";
import { SlideOver } from "@/components/ui/slide-over";
import { StatusNotice } from "@/components/ui/status-notice";
import {
  notifyDashboard,
  openDashboardTourModal,
} from "@/components/dashboard/DashboardNotifications";
import { cn } from "@/lib/utils";

export interface AgentHubApiKey {
  id: string;
  name: string;
  key_prefix: string;
  scopes: string[];
  expires_at: string | null;
  last_used_at: string | null;
  created_at: string;
}

export interface AgentHubToken {
  id: string;
  client_id: string;
  user_id: string;
  scopes: string[];
  expires_at: string;
  last_used_at: string | null;
  created_at: string;
  proxy_connection_id: string | null;
}

export interface AgentHubProxy {
  id: string;
  label: string;
  instance_url: string;
  is_active: boolean;
  last_ping_at: string | null;
}

const SCOPE_OPTIONS = [
  { id: "reels:write", label: "Reels" },
  { id: "playbooks:write", label: "Automations" },
  { id: "inbox:read", label: "Inbox read" },
  { id: "inbox:write", label: "Inbox write" },
  { id: "leads:read", label: "Leads" },
  { id: "stats:read", label: "Analytics" },
  { id: "mcp:tools", label: "MCP tools" },
] as const;

const SCOPE_LABEL_MAP = new Map<string, string>(
  SCOPE_OPTIONS.map((s) => [s.id, s.label])
);

function formatScopeLabel(scope: string): string {
  return SCOPE_LABEL_MAP.get(scope) ?? scope;
}

function formatLocalDate(iso: string | null | undefined): string {
  if (!iso) return "Never";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  return new Intl.DateTimeFormat(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
  }).format(d);
}

function formatLocalDateTime(iso: string | null | undefined): string {
  if (!iso) return "Never";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  return new Intl.DateTimeFormat(undefined, {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  }).format(d);
}

function isExpired(value: string | null): boolean {
  if (!value) return false;
  const ms = new Date(value).getTime();
  return Number.isFinite(ms) && ms <= Date.now();
}

type AgentTab = "connect" | "keys" | "sessions" | "proxies";

export function AgentHubClient({
  appUrl,
  initialKeys,
  initialTokens,
  initialProxies,
  canManage,
  currentUserId,
  apiKeysMigrationMissing,
  loadError,
}: {
  appUrl: string;
  initialKeys: AgentHubApiKey[];
  initialTokens: AgentHubToken[];
  initialProxies: AgentHubProxy[];
  canManage: boolean;
  currentUserId: string;
  apiKeysMigrationMissing: boolean;
  loadError?: string | null;
}) {
  const [tab, setTab] = useState<AgentTab>("connect");
  const [keys, setKeys] = useState<AgentHubApiKey[]>(initialKeys);
  const [tokens, setTokens] = useState<AgentHubToken[]>(initialTokens);
  const [proxies, setProxies] = useState<AgentHubProxy[]>(initialProxies);

  const [guideOpen, setGuideOpen] = useState(false);
  const [createKeyOpen, setCreateKeyOpen] = useState(false);
  const [keyName, setKeyName] = useState("");
  const [expiresInDays, setExpiresInDays] = useState<0 | 30 | 90 | 365>(0);
  const [selectedScopes, setSelectedScopes] = useState<string[]>(
    SCOPE_OPTIONS.map((s) => s.id)
  );
  const [creating, setCreating] = useState(false);
  const [createError, setCreateError] = useState<string | null>(null);
  const [revealedKey, setRevealedKey] = useState<string | null>(null);
  const [revealedKeyId, setRevealedKeyId] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(loadError ?? null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const copyTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (typeof window !== "undefined" && window.location.hash === "#api-keys") {
      setTab("keys");
    }
    return () => {
      if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
    };
  }, []);

  const copyText = async (value: string, id: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedId(id);
      if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
      copyTimerRef.current = setTimeout(() => setCopiedId(null), 1800);
    } catch {
      notifyDashboard({ message: "Copy failed — please copy manually.", tone: "error" });
    }
  };

  const toggleScope = (scopeId: string) => {
    setSelectedScopes((prev) =>
      prev.includes(scopeId) ? prev.filter((s) => s !== scopeId) : [...prev, scopeId]
    );
  };

  const handleCreateKey = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!keyName.trim() || selectedScopes.length === 0) return;
    setCreateError(null);
    setCreating(true);
    try {
      const res = await fetch("/api/agents/api-keys", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: keyName.trim(),
          scopes: selectedScopes,
          expiresInDays,
        }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        rawKey?: string;
        apiKey?: AgentHubApiKey;
        error?: string;
      };
      if (!res.ok || !data.rawKey || !data.apiKey) {
        throw new Error(data.error || "Could not generate API key.");
      }
      setKeys((prev) => [data.apiKey!, ...prev]);
      setRevealedKey(data.rawKey);
      setRevealedKeyId(data.apiKey.id);
      setKeyName("");
      setCreateKeyOpen(false);
      setTab("keys");
      notifyDashboard({
        message: "API key created. Copy it now — it will not be shown again.",
        tone: "success",
      });
    } catch (err) {
      setCreateError(err instanceof Error ? err.message : "Could not generate API key.");
    } finally {
      setCreating(false);
    }
  };

  const handleRevokeKey = async (item: AgentHubApiKey) => {
    const confirmed = await confirmAction({
      title: `Revoke "${item.name}"?`,
      description:
        "Any n8n, Zapier, Make, or API workflow using this key will stop immediately.",
      confirmLabel: "Revoke key",
    });
    if (!confirmed) {
      return;
    }
    setBusyId(item.id);
    setError(null);
    setKeys((prev) => prev.filter((k) => k.id !== item.id));
    try {
      const res = await fetch(`/api/agents/api-keys/${item.id}`, { method: "DELETE" });
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) throw new Error(data.error || "Could not revoke API key.");
      if (revealedKeyId === item.id) {
        setRevealedKey(null);
        setRevealedKeyId(null);
      }
      notifyDashboard({ message: `Revoked "${item.name}".`, tone: "info" });
    } catch (err) {
      setKeys((prev) => (prev.some((k) => k.id === item.id) ? prev : [item, ...prev]));
      setError(err instanceof Error ? err.message : "Could not revoke API key.");
    } finally {
      setBusyId(null);
    }
  };

  const handleRevokeToken = async (tok: AgentHubToken) => {
    setBusyId(tok.id);
    setError(null);
    setTokens((prev) => prev.filter((t) => t.id !== tok.id));
    try {
      const res = await fetch(`/api/agents/tokens/${tok.id}`, { method: "DELETE" });
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) throw new Error(data.error || "Could not revoke session.");
      notifyDashboard({ message: `Revoked session for ${tok.client_id}.`, tone: "info" });
    } catch (err) {
      setTokens((prev) => (prev.some((t) => t.id === tok.id) ? prev : [tok, ...prev]));
      setError(err instanceof Error ? err.message : "Could not revoke session.");
    } finally {
      setBusyId(null);
    }
  };

  const handleRemoveProxy = async (proxy: AgentHubProxy) => {
    const confirmed = await confirmAction({
      title: `Remove "${proxy.label}"?`,
      description:
        "Connected AI clients routed through this self-hosted instance will be disconnected.",
      confirmLabel: "Remove proxy",
    });
    if (!confirmed) return;
    setBusyId(proxy.id);
    setError(null);
    setProxies((prev) => prev.filter((p) => p.id !== proxy.id));
    try {
      const res = await fetch(`/api/agents/proxies/${proxy.id}`, { method: "DELETE" });
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) throw new Error(data.error || "Could not remove proxy.");
      notifyDashboard({ message: `Removed "${proxy.label}".`, tone: "info" });
    } catch (err) {
      setProxies((prev) => (prev.some((p) => p.id === proxy.id) ? prev : [proxy, ...prev]));
      setError(err instanceof Error ? err.message : "Could not remove proxy.");
    } finally {
      setBusyId(null);
    }
  };

  const quickConnectCards = [
    {
      id: "cli",
      title: "Local CLI",
      description: "Browser OAuth with 1-click Instagram connect and local credentials.",
      command: `npx inboxhog login --url ${appUrl}`,
      icon: TerminalWindow,
    },
    {
      id: "mcp",
      title: "Remote MCP server",
      description: "Paste directly into Claude or ChatGPT custom connector settings.",
      command: `${appUrl}/api/mcp`,
      icon: PlugsConnected,
    },
    {
      id: "skill",
      title: "Agent skill",
      description: "Teaches coding agents Reel scheduling, automations, and lead export.",
      command: "npx skills add AnkurFulzele21/inboxhog --skill inboxhog",
      icon: BookOpen,
    },
    {
      id: "rest",
      title: "REST endpoint",
      description: "Use from n8n, Zapier, or Make with your X-API-Key header.",
      command: `${appUrl}/api/v1/reels/schedule`,
      icon: LinkSimple,
    },
  ];

  const curlSnippet = revealedKey
    ? `curl -H "X-API-Key: ${revealedKey}" ${appUrl}/api/v1/stats/daily`
    : "";

  return (
    <div className="min-w-0 space-y-6">
      {/* Editorial Header */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-[clamp(1.6rem,2.4vw,2rem)] font-semibold tracking-[-0.03em] text-[#0B0D12]">
            Agent{" "}
            <span className="font-editorial-serif font-normal italic text-[#1D4ED8]">
              connect
            </span>
          </h1>
          <p className="mt-1 max-w-xl text-sm text-[#525866]">
            Connect Claude, ChatGPT, coding agents, or n8n workflows to your InboxHog workspace.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => openDashboardTourModal("agents")}
            className="inline-flex h-9 items-center gap-1.5 rounded-full border border-[#DBEAFE] bg-[#EFF6FF] px-3.5 text-xs font-semibold text-[#1D4ED8] transition-all hover:bg-[#1D4ED8] hover:text-white active:scale-[0.97]"
          >
            <PlayCircle className="h-3.5 w-3.5" weight="fill" />
            Guide
          </button>
          <button
            type="button"
            onClick={() => setGuideOpen(true)}
            className="inline-flex h-9 items-center gap-1.5 rounded-full border border-[#EAECEF] bg-white px-4 text-xs font-medium text-[#344054] transition-colors hover:bg-[#F8F9FB] hover:text-[#0B0D12]"
          >
            <BookOpen className="h-3.5 w-3.5" />
            Setup guide
          </button>
          {canManage && !apiKeysMigrationMissing && (
            <button
              type="button"
              onClick={() => {
                setCreateError(null);
                setCreateKeyOpen(true);
              }}
              className="inline-flex h-9 items-center gap-1.5 rounded-full bg-[#1D4ED8] px-4 text-xs font-semibold text-white transition-colors hover:bg-[#1E40AF]"
            >
              <Plus className="h-3.5 w-3.5" weight="bold" />
              New API key
            </button>
          )}
        </div>
      </div>

      {/* Segmented Tabs */}
      <div
        role="tablist"
        aria-label="Agent connection sections"
        className="no-scrollbar flex w-fit max-w-full flex-nowrap items-center overflow-x-auto rounded-full border border-[#EAECEF] bg-white p-0.5 text-xs font-medium"
      >
        {(
          [
            { id: "connect", label: "Quick connect" },
            { id: "keys", label: `API keys (${keys.length})` },
            { id: "sessions", label: `Active sessions (${tokens.length})` },
            { id: "proxies", label: `Self-host proxy (${proxies.length})` },
          ] as const
        ).map((item) => (
          <button
            key={item.id}
            type="button"
            role="tab"
            aria-selected={tab === item.id}
            onClick={() => setTab(item.id)}
            className={cn(
              "shrink-0 whitespace-nowrap rounded-full px-3.5 py-1.5 transition-all tabular-nums",
              tab === item.id
                ? "bg-[#0B0D12] text-white"
                : "text-[#525866] hover:text-[#0B0D12]"
            )}
          >
            {item.label}
          </button>
        ))}
      </div>

      {error && (
        <StatusNotice tone="error" message={error} onDismiss={() => setError(null)} />
      )}

      {/* One-time Secret Key Reveal */}
      {revealedKey && (
        <div className="space-y-3 rounded-2xl border border-[#BFDBFE] bg-[#EFF6FF]/60 p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="font-display text-sm font-semibold text-[#0B0D12]">
                Save your new API key
              </p>
              <p className="text-xs text-[#525866]">
                Copy it now — for security, we only store a SHA-256 hash and will not show it again.
              </p>
            </div>
            <button
              type="button"
              aria-label="Dismiss new key"
              onClick={() => setRevealedKey(null)}
              className="rounded-full p-1 text-[#667085] hover:bg-white hover:text-[#0B0D12]"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <code className="min-w-0 flex-1 overflow-x-auto rounded-xl border border-[#DBEAFE] bg-white px-3.5 py-2.5 text-xs text-[#0B0D12]">
              {revealedKey}
            </code>
            <button
              type="button"
              onClick={() => void copyText(revealedKey, "reveal-key")}
              className="inline-flex h-9 items-center gap-1.5 rounded-full bg-[#1D4ED8] px-4 text-xs font-semibold text-white hover:bg-[#1E40AF]"
            >
              {copiedId === "reveal-key" ? (
                <>
                  <Check className="h-3.5 w-3.5" weight="bold" />
                  Copied
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5" />
                  Copy key
                </>
              )}
            </button>
            <button
              type="button"
              onClick={() => void copyText(curlSnippet, "reveal-curl")}
              className="inline-flex h-9 items-center gap-1.5 rounded-full border border-[#DBEAFE] bg-white px-3.5 text-xs font-medium text-[#1D4ED8] hover:bg-[#EFF6FF]"
            >
              {copiedId === "reveal-curl" ? "Copied cURL" : "Copy cURL"}
            </button>
          </div>
        </div>
      )}

      {/* Tab 1: Quick Connect */}
      {tab === "connect" && (
        <div className="space-y-6">
          {/* Creator-Friendly Prompt Recipes (Postiz Agentic Playbook) */}
          <section className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="font-display text-sm font-semibold text-[#0B0D12]">
                  1-click agent prompt recipes
                </h2>
                <p className="text-xs text-[#667085]">
                  Copy a ready-made prompt and paste it into Claude, ChatGPT, or OpenClaw after connecting.
                </p>
              </div>
              <span className="rounded-full bg-[#EFF6FF] px-2.5 py-0.5 text-[11px] font-semibold text-[#1D4ED8]">
                No coding needed
              </span>
            </div>

            <div className="grid grid-cols-1 gap-3.5 md:grid-cols-2">
              {[
                {
                  id: "recipe-reels",
                  agent: "Claude",
                  logo: "/logos/claude.webp",
                  title: "Schedule 3 Reels & attach GUIDE DM",
                  prompt:
                    "Schedule 3 Instagram Reels for Mon, Wed, and Fri at 6 PM and attach my GUIDE comment-to-DM automation to all three.",
                },
                {
                  id: "recipe-leads",
                  agent: "ChatGPT",
                  logo: "/logos/chatgpt.webp",
                  title: "Audit hot leads & draft replies",
                  prompt:
                    "Pull my hot Instagram leads from the last 7 days, summarize who asked about pricing, and draft friendly follow-up DMs for my approval.",
                },
                {
                  id: "recipe-flow",
                  agent: "Claude / OpenClaw",
                  logo: "/logos/claude.webp",
                  title: "Launch a Follow-for-Link Reel flow",
                  prompt:
                    "Create a new Comment-to-DM automation on my latest Reel triggered by LINK with a friendly public comment reply and my offer URL.",
                },
                {
                  id: "recipe-brief",
                  agent: "CLI / Any Agent",
                  logo: null,
                  title: "Daily inbox briefing",
                  prompt:
                    "Show my InboxHog daily stats, list any pending AI drafts awaiting review, and check if any scheduled Reels failed.",
                },
              ].map((recipe) => {
                const isCopied = copiedId === recipe.id;
                return (
                  <div
                    key={recipe.id}
                    className="flex flex-col justify-between gap-3 rounded-[20px] border border-[#E4E7EC]/90 bg-white p-4.5 shadow-[0_12px_30px_-18px_rgba(11,13,18,0.12),0_1px_2px_rgba(11,13,18,0.04)] transition-shadow hover:shadow-[0_18px_36px_-18px_rgba(29,78,216,0.16)]"
                  >
                    <div className="space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <span className="inline-flex items-center gap-2 text-xs font-semibold text-[#0B0D12]">
                          {recipe.logo ? (
                            <img
                              src={recipe.logo}
                              alt={recipe.agent}
                              className="h-4.5 w-4.5 rounded-sm object-contain"
                            />
                          ) : (
                            <TerminalWindow className="h-4 w-4 text-[#1D4ED8]" weight="bold" />
                          )}
                          <span>{recipe.title}</span>
                        </span>
                        <span className="shrink-0 rounded-full bg-[#F8FAFC] px-2 py-0.5 text-[10.5px] font-medium text-[#525866] ring-1 ring-[#E4E7EC]">
                          {recipe.agent}
                        </span>
                      </div>
                      <p className="rounded-xl border border-[#F2F4F7] bg-[#F8FAFC] px-3 py-2 text-xs leading-relaxed text-[#475467]">
                        &ldquo;{recipe.prompt}&rdquo;
                      </p>
                    </div>
                    <div className="flex justify-end">
                      <button
                        type="button"
                        onClick={() => void copyText(recipe.prompt, recipe.id)}
                        className={cn(
                          "inline-flex h-8 items-center gap-1.5 rounded-full border px-3.5 text-[11px] font-semibold transition-all active:scale-[0.97]",
                          isCopied
                            ? "border-[#1D4ED8] bg-[#EFF6FF] text-[#1D4ED8]"
                            : "border-[#E4E7EC] bg-white text-[#344054] hover:border-[#BFDBFE] hover:text-[#1D4ED8]"
                        )}
                      >
                        {isCopied ? (
                          <>
                            <Check className="h-3.5 w-3.5" weight="bold" />
                            Copied prompt
                          </>
                        ) : (
                          <>
                            <Copy className="h-3.5 w-3.5" />
                            Copy prompt
                          </>
                        )}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          {/* Technical Connection Endpoints */}
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {quickConnectCards.map((card) => {
            const Icon = card.icon;
            const copied = copiedId === card.id;
            return (
              <div
                key={card.id}
                className="flex min-w-0 flex-col justify-between gap-4 overflow-hidden rounded-2xl border border-[#EAECEF] bg-white p-5 transition-colors hover:border-[#D0D5DD]"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2.5">
                    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[#EFF6FF] text-[#1D4ED8]">
                      <Icon className="h-4 w-4" weight="duotone" />
                    </span>
                    <h2 className="font-display text-sm font-semibold text-[#0B0D12]">
                      {card.title}
                    </h2>
                  </div>
                  <p className="mt-2.5 text-xs leading-relaxed text-[#525866]">
                    {card.description}
                  </p>
                </div>

                <div className="flex min-w-0 items-center gap-2 rounded-xl border border-[#EAECEF] bg-[#F8F9FB] px-3 py-2">
                  <code className="min-w-0 flex-1 overflow-x-auto whitespace-nowrap text-xs text-[#0B0D12]">
                    {card.command}
                  </code>
                  <button
                    type="button"
                    aria-label={`Copy ${card.title}`}
                    onClick={() => void copyText(card.command, card.id)}
                    className="inline-flex h-7 shrink-0 items-center gap-1 rounded-full bg-white px-2.5 text-xs font-medium text-[#344054] transition-colors hover:text-[#1D4ED8]"
                  >
                    {copied ? (
                      <>
                        <Check className="h-3.5 w-3.5 text-[#1D4ED8]" weight="bold" />
                        Copied
                      </>
                    ) : (
                      <>
                        <Copy className="h-3.5 w-3.5" />
                        Copy
                      </>
                    )}
                  </button>
                </div>
              </div>
            );
          })}
          </div>
        </div>
      )}

      {/* Tab 2: API Keys Data Table (21st.dev Stripe/Linear Style) */}
      {tab === "keys" && (
        <div className="space-y-4">
          {apiKeysMigrationMissing && (
            <StatusNotice
              tone="info"
              message="API keys are temporarily unavailable. Please refresh or contact support."
            />
          )}

          {keys.length === 0 ? (
            <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-[#D0D5DD] bg-white px-6 py-16 text-center">
              <Key className="h-6 w-6 text-[#98A2B3]" />
              <p className="font-display mt-3 text-sm font-semibold text-[#0B0D12]">
                No API keys yet
              </p>
              <p className="mt-1 max-w-sm text-xs text-[#667085]">
                Create a revocable key to trigger Reel schedules or sync leads from n8n, Zapier, or Make.
              </p>
              {canManage && !apiKeysMigrationMissing && (
                <button
                  type="button"
                  onClick={() => setCreateKeyOpen(true)}
                  className="mt-4 inline-flex h-9 items-center gap-1.5 rounded-full bg-[#1D4ED8] px-4 text-xs font-semibold text-white hover:bg-[#1E40AF]"
                >
                  <Plus className="h-3.5 w-3.5" weight="bold" />
                  New API key
                </button>
              )}
            </div>
          ) : (
            <div className="overflow-hidden rounded-2xl border border-[#EAECEF] bg-white">
              <div className="overflow-x-auto">
                <table className="w-full min-w-[680px] text-left text-xs">
                  <thead>
                    <tr className="border-b border-[#EAECEF] bg-[#FAFAFB] text-[#667085]">
                      <th className="px-5 py-3 font-medium">Name</th>
                      <th className="px-4 py-3 font-medium">Secret key</th>
                      <th className="px-4 py-3 font-medium">Created</th>
                      <th className="px-4 py-3 font-medium">Last used</th>
                      <th className="px-4 py-3 font-medium">Scopes</th>
                      <th className="px-5 py-3 text-right font-medium">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#F2F4F7]">
                    {keys.map((item) => {
                      const expired = isExpired(item.expires_at);
                      return (
                        <tr key={item.id} className="transition-colors hover:bg-[#FAFAFB]">
                          <td className="px-5 py-3.5">
                            <div className="flex items-center gap-2">
                              <span className="font-display font-medium text-[#0B0D12]">
                                {item.name}
                              </span>
                              {expired && (
                                <span className="rounded-full bg-[#F2F4F7] px-2 py-0.5 text-[11px] font-medium text-[#667085]">
                                  Expired
                                </span>
                              )}
                            </div>
                          </td>
                          <td className="px-4 py-3.5 text-[#525866] tabular-nums">
                            {item.key_prefix}••••••••
                          </td>
                          <td
                            suppressHydrationWarning
                            className="px-4 py-3.5 text-[#525866] tabular-nums"
                          >
                            {formatLocalDate(item.created_at)}
                            {item.expires_at && !expired && (
                              <span className="block text-[11px] text-[#8A94A6]">
                                Expires {formatLocalDate(item.expires_at)}
                              </span>
                            )}
                          </td>
                          <td
                            suppressHydrationWarning
                            className="px-4 py-3.5 text-[#525866] tabular-nums"
                          >
                            {item.last_used_at ? formatLocalDateTime(item.last_used_at) : "Never"}
                          </td>
                          <td className="px-4 py-3.5 text-[#525866]">
                            {item.scopes.map(formatScopeLabel).slice(0, 3).join(", ")}
                            {item.scopes.length > 3 ? ` +${item.scopes.length - 3}` : ""}
                          </td>
                          <td className="px-5 py-3.5 text-right">
                            {canManage && (
                              <button
                                type="button"
                                disabled={busyId === item.id}
                                onClick={() => void handleRevokeKey(item)}
                                className="inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-medium text-[#667085] transition-colors hover:bg-[#F2F4F7] hover:text-[#0B0D12] disabled:opacity-45"
                              >
                                <Trash className="h-3.5 w-3.5" />
                                Revoke
                              </button>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Tab 3: Active OAuth 2.1 Sessions */}
      {tab === "sessions" && (
        <div className="overflow-hidden rounded-2xl border border-[#EAECEF] bg-white">
          {tokens.length === 0 ? (
            <div className="px-6 py-16 text-center">
              <p className="font-display text-sm font-semibold text-[#0B0D12]">
                No active agent sessions
              </p>
              <p className="mt-1 text-xs text-[#667085]">
                Run the CLI login or connect Claude or ChatGPT to create an OAuth session.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[600px] text-left text-xs">
                <thead>
                  <tr className="border-b border-[#EAECEF] bg-[#FAFAFB] text-[#667085]">
                    <th className="px-5 py-3 font-medium">Client</th>
                    <th className="px-4 py-3 font-medium">Scopes</th>
                    <th className="px-4 py-3 font-medium">Connected</th>
                    <th className="px-4 py-3 font-medium">Last active</th>
                    <th className="px-5 py-3 text-right font-medium">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F2F4F7]">
                  {tokens.map((tok) => (
                    <tr key={tok.id} className="transition-colors hover:bg-[#FAFAFB]">
                      <td className="px-5 py-3.5">
                        <span className="font-display font-medium text-[#0B0D12]">
                          {tok.client_id === "inboxhog-cli"
                            ? "InboxHog CLI"
                            : tok.client_id.startsWith("ih_dcr_")
                              ? "MCP Client"
                              : tok.client_id}
                        </span>
                        {tok.proxy_connection_id && (
                          <span className="ml-2 text-[11px] font-medium text-[#1D4ED8]">
                            Self-host proxy
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3.5 text-[#525866]">
                        {tok.scopes.map(formatScopeLabel).slice(0, 4).join(", ")}
                        {tok.scopes.length > 4 ? ` +${tok.scopes.length - 4}` : ""}
                      </td>
                      <td
                        suppressHydrationWarning
                        className="px-4 py-3.5 text-[#525866] tabular-nums"
                      >
                        {formatLocalDateTime(tok.created_at)}
                      </td>
                      <td
                        suppressHydrationWarning
                        className="px-4 py-3.5 text-[#525866] tabular-nums"
                      >
                        {tok.last_used_at ? formatLocalDateTime(tok.last_used_at) : "Never"}
                      </td>
                      <td className="px-5 py-3.5 text-right">
                        {(canManage || tok.user_id === currentUserId) && (
                          <button
                            type="button"
                            disabled={busyId === tok.id}
                            onClick={() => void handleRevokeToken(tok)}
                            className="inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-medium text-[#667085] transition-colors hover:bg-[#F2F4F7] hover:text-[#0B0D12] disabled:opacity-45"
                          >
                            <Trash className="h-3.5 w-3.5" />
                            Revoke
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* Tab 4: Self-Host Proxy */}
      {tab === "proxies" && (
        <div className="overflow-hidden rounded-2xl border border-[#EAECEF] bg-white">
          {proxies.length === 0 ? (
            <div className="px-6 py-16 text-center">
              <p className="font-display text-sm font-semibold text-[#0B0D12]">
                No self-hosted instances linked
              </p>
              <p className="mt-1 text-xs text-[#667085]">
                Enable self-hosted instance pairing on the OAuth consent screen to connect one securely.
              </p>
            </div>
          ) : (
            <ul className="divide-y divide-[#F2F4F7]">
              {proxies.map((proxy) => (
                <li
                  key={proxy.id}
                  className="flex flex-wrap items-center justify-between gap-4 px-5 py-4"
                >
                  <div className="min-w-0">
                    <p className="font-display text-sm font-medium text-[#0B0D12]">
                      {proxy.label}
                    </p>
                    <p
                      suppressHydrationWarning
                      className="mt-0.5 text-xs text-[#667085] tabular-nums"
                    >
                      {proxy.instance_url} ·{" "}
                      {proxy.last_ping_at
                        ? `Last ping ${formatLocalDateTime(proxy.last_ping_at)}`
                        : "Waiting for first ping"}
                    </p>
                  </div>
                  {canManage && (
                    <button
                      type="button"
                      disabled={busyId === proxy.id}
                      onClick={() => void handleRemoveProxy(proxy)}
                      className="inline-flex items-center gap-1 rounded-full px-3 py-1.5 text-xs font-medium text-[#667085] hover:bg-[#F2F4F7] hover:text-[#0B0D12]"
                    >
                      <Trash className="h-3.5 w-3.5" />
                      Remove
                    </button>
                  )}
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      {/* Create API Key Modal */}
      <DialogModal
        open={createKeyOpen}
        onClose={() => {
          setCreateError(null);
          setCreateKeyOpen(false);
        }}
        title="New API key"
        subtitle="Use for n8n, Zapier, Make, or custom scripts"
        maxWidthClass="max-w-md"
      >
        <form onSubmit={handleCreateKey} className="space-y-4">
          {createError && <StatusNotice tone="error" message={createError} />}
          <div>
            <label htmlFor="hub-key-name" className="block text-xs font-medium text-[#344054]">
              Key label
            </label>
            <input
              id="hub-key-name"
              type="text"
              required
              autoFocus
              maxLength={80}
              value={keyName}
              onChange={(e) => setKeyName(e.target.value)}
              placeholder="e.g. n8n Production Workflow"
              className="mt-1.5 w-full rounded-xl border border-[#EAECEF] bg-[#FAFAFB] px-3.5 py-2 text-base text-[#0B0D12] placeholder:text-[#8A94A6] focus:border-[#1D4ED8] focus:bg-white focus:outline-none sm:text-xs"
            />
          </div>

          <div>
            <label htmlFor="hub-key-exp" className="block text-xs font-medium text-[#344054]">
              Expiration
            </label>
            <select
              id="hub-key-exp"
              value={expiresInDays}
              onChange={(e) =>
                setExpiresInDays(Number(e.target.value) as 0 | 30 | 90 | 365)
              }
              className="mt-1.5 w-full rounded-xl border border-[#EAECEF] bg-[#FAFAFB] px-3.5 py-2 text-base text-[#0B0D12] focus:border-[#1D4ED8] focus:bg-white focus:outline-none sm:text-xs"
            >
              <option value={0}>Never expires</option>
              <option value={30}>30 days</option>
              <option value={90}>90 days</option>
              <option value={365}>1 year</option>
            </select>
          </div>

          <fieldset>
            <legend className="mb-2 text-xs font-medium text-[#344054]">
              Permissions
            </legend>
            <div className="flex flex-wrap gap-1.5">
              {SCOPE_OPTIONS.map((scope) => {
                const active = selectedScopes.includes(scope.id);
                return (
                  <button
                    key={scope.id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => toggleScope(scope.id)}
                    className={cn(
                      "rounded-full border px-3 py-1 text-xs font-medium transition-colors",
                      active
                        ? "border-[#1D4ED8] bg-[#EFF6FF] text-[#1D4ED8]"
                        : "border-[#EAECEF] bg-white text-[#525866] hover:border-[#D0D5DD]"
                    )}
                  >
                    {scope.label}
                  </button>
                );
              })}
            </div>
          </fieldset>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setCreateKeyOpen(false)}
              className="rounded-full px-4 py-2 text-xs font-medium text-[#525866] hover:bg-[#F2F4F7]"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={creating || !keyName.trim() || selectedScopes.length === 0}
              className="rounded-full bg-[#1D4ED8] px-5 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#1E40AF] disabled:opacity-45"
            >
              {creating ? "Creating…" : "Create key"}
            </button>
          </div>
        </form>
      </DialogModal>

      {/* Setup Guide Slide-Over */}
      <SlideOver
        open={guideOpen}
        onClose={() => setGuideOpen(false)}
        widthClass="max-w-md"
        title="Setup guide"
        subtitle="Three ways to drive InboxHog from your tools"
      >
        <div className="space-y-6 text-xs leading-relaxed text-[#525866]">
          <div className="space-y-2">
            <h3 className="font-display text-sm font-semibold text-[#0B0D12]">
              1. Claude, ChatGPT or Cursor
            </h3>
            <p>
              Add the Remote MCP URL below as a custom connector. You will approve access in one click using browser OAuth 2.1.
            </p>
            <code className="block overflow-x-auto rounded-xl border border-[#EAECEF] bg-[#F8F9FB] px-3 py-2 text-xs text-[#0B0D12]">
              {appUrl}/api/mcp
            </code>
          </div>

          <div className="space-y-2">
            <h3 className="font-display text-sm font-semibold text-[#0B0D12]">
              2. Terminal or coding agent
            </h3>
            <p>
              Sign in once from your terminal and install the InboxHog skill so your agent knows every workflow.
            </p>
            <code className="block overflow-x-auto rounded-xl border border-[#EAECEF] bg-[#F8F9FB] px-3 py-2 text-xs text-[#0B0D12]">
              npx inboxhog login --url {appUrl}
            </code>
          </div>

          <div className="space-y-2">
            <h3 className="font-display text-sm font-semibold text-[#0B0D12]">
              3. n8n, Zapier or Make
            </h3>
            <p>
              Generate an API key from the API keys tab, then pass it in the X-API-Key header on any request to our REST endpoints.
            </p>
            <code className="block overflow-x-auto rounded-xl border border-[#EAECEF] bg-[#F8F9FB] px-3 py-2 text-xs text-[#0B0D12]">
              X-API-Key: ih_live_...
            </code>
          </div>

          <a
            href="/docs"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-[#1D4ED8] hover:underline"
          >
            Read full API &amp; MCP documentation
            <ArrowUpRight className="h-3.5 w-3.5" />
          </a>
        </div>
      </SlideOver>
    </div>
  );
}
