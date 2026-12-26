"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Check, Copy } from "@phosphor-icons/react";
import {
  API_ENDPOINT_GROUPS,
  CLI_COMMANDS_REFERENCE,
  ERROR_CODES_REFERENCE,
  MCP_PROTOCOL_ERRORS,
  MCP_TOOLS_REFERENCE,
  OAUTH_SCOPES_REFERENCE,
  WEBHOOK_EVENTS_REFERENCE,
} from "@/lib/public-docs-data";
import { cn } from "@/lib/utils";

const GUIDE_SECTIONS = [
  { id: "getting-started", label: "Getting started" },
  { id: "authentication", label: "Authentication & scopes" },
  { id: "errors", label: "Errors & limits" },
  { id: "mcp", label: "MCP server" },
  { id: "cli", label: "CLI & SKILL.md" },
  { id: "webhooks", label: "Webhooks" },
  { id: "self-hosting", label: "Self-hosting" },
];

const MCP_CLIENTS = [
  {
    id: "claude-web",
    label: "Claude Web / Desktop",
    note: "Settings → Connectors → Add custom connector. Uses OAuth 2.1 auto-discovery (RFC 8414 / 9728).",
    code: `https://inboxhog.com/api/mcp`,
  },
  {
    id: "chatgpt",
    label: "ChatGPT",
    note: "Settings → Connectors → Create MCP connector with OAuth 2.1 + Dynamic Client Registration.",
    code: `https://inboxhog.com/api/mcp`,
  },
  {
    id: "claude-code",
    label: "Claude Code CLI",
    note: "Register the remote Streamable HTTP server directly in Claude Code.",
    code: `claude mcp add --transport http inboxhog https://inboxhog.com/api/mcp`,
  },
  {
    id: "cursor-agy",
    label: "Cursor / Antigravity",
    note: "Add to .cursor/mcp.json or mcp.json (OAuth auto-discovered, or pass X-API-Key on Pro+).",
    code: `{\n  "mcpServers": {\n    "inboxhog": {\n      "url": "https://inboxhog.com/api/mcp"\n    }\n  }\n}`,
  },
];

const WEBHOOK_VERIFY_NODE = `import crypto from "node:crypto";

export function verifyInboxHogWebhook(rawBody, signatureHeader, secret) {
  const parts = Object.fromEntries(
    signatureHeader.split(",").map((kv) => kv.split("="))
  );
  if (!parts.t || !parts.v1) return false;
  const expected = crypto
    .createHmac("sha256", secret)
    .update(\`\${parts.t}.\${rawBody}\`)
    .digest("hex");
  return crypto.timingSafeEqual(
    Buffer.from(parts.v1, "hex"),
    Buffer.from(expected, "hex")
  );
}`;

const RESPONSE_HEADERS = [
  "X-RateLimit-Limit",
  "X-RateLimit-Remaining",
  "X-RateLimit-Reset",
  "Retry-After",
  "WWW-Authenticate",
  "Cache-Control: no-store",
];

export function ApiDocsClient() {
  const [activeId, setActiveId] = useState("getting-started");
  const [activeClientId, setActiveClientId] = useState("claude-web");
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    const syncFromHash = () => {
      const hash = window.location.hash.replace(/^#/, "");
      if (hash) setActiveId(hash);
    };
    syncFromHash();
    window.addEventListener("hashchange", syncFromHash);
    return () => {
      window.removeEventListener("hashchange", syncFromHash);
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, []);

  const copy = async (text: string, id: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      if (timerRef.current) clearTimeout(timerRef.current);
      timerRef.current = setTimeout(() => setCopiedId(null), 1800);
    } catch {
      setCopiedId(null);
    }
  };

  const scrollTo = (id: string) => {
    setActiveId(id);
    window.history.replaceState(null, "", `#${id}`);
    document.getElementById(id)?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  const activeClient = MCP_CLIENTS.find((c) => c.id === activeClientId) ?? MCP_CLIENTS[0];

  return (
    <div className="overflow-x-clip bg-white">
      <div className="mx-auto grid max-w-[1360px] gap-10 px-4 py-10 md:grid-cols-[225px_minmax(0,1fr)] md:px-8 md:py-12">
        {/* Sticky Left Sidebar */}
        <aside className="hidden md:block">
          <div className="sticky top-24 space-y-6">
            <nav aria-label="Docs guides" className="space-y-0.5">
              {GUIDE_SECTIONS.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => scrollTo(item.id)}
                  className={cn(
                    "w-full rounded-lg px-3 py-1.5 text-left text-[0.84rem] transition-colors",
                    activeId === item.id
                      ? "bg-[#EFF6FF] font-semibold text-[#1D4ED8]"
                      : "text-[#525866] hover:bg-[#F8F9FB] hover:text-[#0B0D12]"
                  )}
                >
                  {item.label}
                </button>
              ))}
            </nav>

            <div>
              <p className="font-display px-3 pb-1.5 text-xs font-semibold text-[#475569]">
                Endpoints
              </p>
              <nav aria-label="API endpoint groups" className="space-y-0.5">
                {API_ENDPOINT_GROUPS.map((g) => (
                  <button
                    key={g.id}
                    type="button"
                    onClick={() => scrollTo(g.id)}
                    className={cn(
                      "flex w-full items-center justify-between rounded-lg px-3 py-1.5 text-left text-[0.84rem] transition-colors",
                      activeId === g.id
                        ? "bg-[#EFF6FF] font-semibold text-[#1D4ED8]"
                        : "text-[#525866] hover:bg-[#F8F9FB] hover:text-[#0B0D12]"
                    )}
                  >
                    <span>{g.title}</span>
                    <span className="font-mono text-[0.7rem] text-[#98A2B3]">
                      {g.endpoints.length}
                    </span>
                  </button>
                ))}
              </nav>
            </div>

            <div>
              <p className="font-display px-3 pb-1.5 text-xs font-semibold text-[#475569]">
                For Agents
              </p>
              <div className="space-y-1 px-3 text-[0.82rem]">
                <a href="/llms.txt" className="block text-[#525866] hover:text-[#1D4ED8]">
                  llms.txt
                </a>
                <a
                  href="/.well-known/oauth-authorization-server"
                  className="block text-[#525866] hover:text-[#1D4ED8]"
                >
                  OAuth metadata
                </a>
                <a
                  href="https://github.com/AnkurFulzele21/inboxhog/blob/main/skills/inboxhog/SKILL.md"
                  target="_blank"
                  rel="noreferrer"
                  className="block text-[#525866] hover:text-[#1D4ED8]"
                >
                  SKILL.md on GitHub
                </a>
              </div>
            </div>
          </div>
        </aside>

        {/* Main Docs Canvas */}
        <div className="min-w-0 space-y-16">
          {/* Getting Started */}
          <section id="getting-started" className="min-w-0 scroll-mt-24 space-y-6">
            <div>
              <p className="font-display text-xs font-semibold text-[#1D4ED8]">
                Developer Reference · CLI v0.2.2
              </p>
              <h1 className="font-display mt-2 text-[clamp(2.25rem,4vw,3.1rem)] font-semibold tracking-[-0.035em] text-[#0B0D12]">
                API, MCP &amp; Open-Source Docs
              </h1>
              <p className="mt-2.5 max-w-2xl text-base leading-relaxed text-[#525866]">
                Every dashboard action works through the REST API, Remote MCP server, local CLI, signed webhooks, and self-hosted Docker stack — using the exact same security guardrails and Meta reply windows.
              </p>
            </div>

            {/* Side-by-side base URL cards */}
            <div className="grid gap-3.5 sm:grid-cols-2">
              {[
                {
                  id: "base-rest",
                  label: "REST API",
                  meta: "JSON in and out",
                  value: "https://inboxhog.com/api/v1",
                },
                {
                  id: "base-mcp",
                  label: "MCP server",
                  meta: "Streamable HTTP",
                  value: "https://inboxhog.com/api/mcp",
                },
              ].map((card) => (
                <div
                  key={card.id}
                  className="flex items-center justify-between gap-3 rounded-2xl border border-[#E4E7EC] bg-[#F8F9FB] px-4 py-3.5"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 text-[0.7rem] text-[#667085]">
                      <span className="font-semibold text-[#344054]">
                        {card.label}
                      </span>
                      <span>· {card.meta}</span>
                    </div>
                    <p className="mt-1 truncate font-mono text-xs font-medium text-[#0B0D12]">
                      {card.value}
                    </p>
                  </div>
                  <button
                    type="button"
                    aria-label={`Copy ${card.label} URL`}
                    aria-live="polite"
                    onClick={() => copy(card.value, card.id)}
                    className="rounded-lg border border-[#D0D5DD] bg-white p-2 text-[#344054] hover:bg-[#F2F4F7]"
                  >
                    {copiedId === card.id ? (
                      <Check className="h-4 w-4 text-[#1D4ED8]" weight="bold" />
                    ) : (
                      <Copy className="h-4 w-4" />
                    )}
                  </button>
                </div>
              ))}
            </div>

            {/* Plan Gating Summary Banner */}
            <div className="rounded-2xl border border-[#BFDBFE] bg-[#EFF6FF]/60 p-4 text-xs leading-relaxed text-[#1E3A8A]">
              <strong className="font-semibold text-[#0B0D12]">Plan access:</strong>{" "}
              OAuth 2.1 CLI &amp; Remote MCP are included on <strong className="font-semibold">Starter ($29/mo)+</strong>.{" "}
              Static API Keys (<code className="font-mono">ih_live_...</code>) &amp; Outgoing Webhooks require{" "}
              <strong className="font-semibold">Pro ($79/mo)+</strong>.{" "}
              BYO AI Keys require <strong className="font-semibold">Agency ($199/mo)</strong>.{" "}
              Self-hosted instances (<code className="font-mono">INBOXHOG_SELF_HOSTED=true</code>) unlock everything free under GNU AGPL-3.0.
            </div>

            {/* 1-2-3 Setup Timeline */}
            <ol className="min-w-0 space-y-6 border-l border-[#E4E7EC] pl-6">
              <li className="relative min-w-0">
                <span className="absolute -left-[37px] top-0 flex h-6 w-6 items-center justify-center rounded-full border border-[#BFDBFE] bg-[#EFF6FF] font-mono text-xs font-semibold text-[#1D4ED8]">
                  1
                </span>
                <h2 className="text-sm font-semibold text-[#0B0D12]">
                  Sign in via OAuth 2.1 or create a Static API Key (Pro+)
                </h2>
                <p className="mt-1 text-sm text-[#525866]">
                  For CLI &amp; MCP, run <code className="font-mono text-xs">npx inboxhog login</code> (Starter+). For n8n, Zapier, Make, or server scripts, open{" "}
                  <Link href="/dashboard/agents#api-keys" className="font-medium text-[#1D4ED8] hover:underline">
                    Agent Connect → API keys
                  </Link>{" "}
                  to generate a revocable <code className="font-mono text-xs">ih_live_...</code> key (Pro+; max 25 active/workspace, 0/30/90/365-day expiry, shown once and stored SHA-256 hashed).
                </p>
              </li>

              <li className="relative min-w-0">
                <span className="absolute -left-[37px] top-0 flex h-6 w-6 items-center justify-center rounded-full border border-[#BFDBFE] bg-[#EFF6FF] font-mono text-xs font-semibold text-[#1D4ED8]">
                  2
                </span>
                <h2 className="text-sm font-semibold text-[#0B0D12]">
                  Make your first request
                </h2>
                <p className="mt-1 text-sm text-[#525866]">
                  Pass <code className="font-mono text-xs">X-API-Key</code> (or{" "}
                  <code className="font-mono text-xs">Authorization: Bearer</code>) on any{" "}
                  <code className="font-mono text-xs">/api/v1/*</code> endpoint.
                </p>
                <div className="mt-3 max-w-full overflow-hidden rounded-xl bg-[#0F1117]">
                  <div className="flex items-center justify-between border-b border-white/10 px-4 py-2 text-[0.7rem] text-[#94A3B8]">
                    <span>Terminal</span>
                    <button
                      type="button"
                      aria-live="polite"
                      onClick={() =>
                        copy(
                          `curl "https://inboxhog.com/api/v1/stats/daily" \\\n  -H "X-API-Key: $INBOXHOG_API_KEY"`,
                          "qs-curl"
                        )
                      }
                      className="inline-flex items-center gap-1 text-[#CBD5E1] hover:text-white"
                    >
                      {copiedId === "qs-curl" ? "Copied" : "Copy"}
                    </button>
                  </div>
                  <pre className="max-w-full overflow-x-auto px-4 py-3.5 font-mono text-xs leading-relaxed text-[#F8FAFC]">
{`curl "https://inboxhog.com/api/v1/stats/daily" \\
  -H "X-API-Key: $INBOXHOG_API_KEY"`}
                  </pre>
                </div>
              </li>

              <li className="relative min-w-0">
                <span className="absolute -left-[37px] top-0 flex h-6 w-6 items-center justify-center rounded-full border border-[#BFDBFE] bg-[#EFF6FF] font-mono text-xs font-semibold text-[#1D4ED8]">
                  3
                </span>
                <h2 className="text-sm font-semibold text-[#0B0D12]">
                  Or connect an AI assistant directly
                </h2>
                <p className="mt-1 text-sm text-[#525866]">
                  Local coding agents run <code className="font-mono text-xs">npx inboxhog login</code> via browser OAuth 2.1 + PKCE. Remote web agents (ChatGPT, Claude Web, Cursor, Antigravity) connect directly to{" "}
                  <code className="font-mono text-xs">/api/mcp</code>.
                </p>
              </li>
            </ol>
          </section>

          {/* Authentication & Scopes */}
          <section id="authentication" className="min-w-0 scroll-mt-24 space-y-5 border-t border-[#E4E7EC] pt-12">
            <h2 className="font-display text-2xl font-semibold text-[#0B0D12]">
              Authentication &amp; scopes
            </h2>
            <p className="max-w-2xl text-sm leading-relaxed text-[#525866]">
              InboxHog supports two secure, revocable auth paths — both scoped to a single workspace and validated on every request against SHA-256 hashes in Postgres:
            </p>
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="rounded-2xl border border-[#E4E7EC] bg-[#F8F9FB] p-5">
                <h3 className="text-sm font-semibold text-[#0B0D12]">
                  Static API Keys (<code className="font-mono text-xs">ih_live_...</code>) · Pro+
                </h3>
                <p className="mt-1.5 text-xs leading-relaxed text-[#525866]">
                  48 hex chars after <code className="font-mono">ih_live_</code>. Max 25 active keys per workspace with 0 (never), 30, 90, or 365-day expiry. Auto-revoked if the creator is removed from the workspace. Send via{" "}
                  <code className="font-mono">X-API-Key</code> or{" "}
                  <code className="font-mono">Authorization: Bearer</code>.
                </p>
              </div>
              <div className="rounded-2xl border border-[#E4E7EC] bg-[#F8F9FB] p-5">
                <h3 className="text-sm font-semibold text-[#0B0D12]">
                  OAuth 2.1 + PKCE (S256) · Starter+
                </h3>
                <p className="mt-1.5 text-xs leading-relaxed text-[#525866]">
                  Best for CLI, Claude, ChatGPT, Cursor, and Antigravity. Supports RFC 8414/9728 discovery, Dynamic Client Registration (<code className="font-mono">/oauth/register</code>), rotating refresh tokens, and inline 1-click Instagram connect.
                </p>
              </div>
            </div>

            <div className="max-w-full overflow-x-auto rounded-2xl border border-[#E4E7EC]">
              <table className="w-full min-w-[480px] border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-[#E4E7EC] bg-[#F8F9FB] font-semibold text-[#475569]">
                    <th className="px-4 py-3">Scope</th>
                    <th className="px-4 py-3">Grants access to</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EAECF0]">
                  {OAUTH_SCOPES_REFERENCE.map((s) => (
                    <tr key={s.scope}>
                      <td className="px-4 py-2.5 font-mono font-semibold text-[#1D4ED8]">{s.scope}</td>
                      <td className="px-4 py-2.5 text-[#525866]">{s.desc}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          {/* Errors & Rate Limits */}
          <section id="errors" className="min-w-0 scroll-mt-24 space-y-5 border-t border-[#E4E7EC] pt-12">
            <h2 className="font-display text-2xl font-semibold text-[#0B0D12]">
              Errors &amp; rate limits
            </h2>
            <p className="max-w-2xl text-sm leading-relaxed text-[#525866]">
              Every REST endpoint enforces a per-IP rate limit (<code className="font-mono text-xs">120 / min</code>) plus workspace plan RPM (<code className="font-mono text-xs">60</code> Starter / <code className="font-mono text-xs">120</code> Pro / <code className="font-mono text-xs">300</code> Agency; trials <code className="font-mono text-xs">20–30 RPM</code>) and monthly plan quotas. Inspect these response headers:
            </p>
            <div className="flex flex-wrap gap-2">
              {RESPONSE_HEADERS.map((hdr) => (
                <code
                  key={hdr}
                  className="rounded-lg border border-[#E4E7EC] bg-[#F8F9FB] px-2.5 py-1 font-mono text-[0.72rem] text-[#0B0D12]"
                >
                  {hdr}
                </code>
              ))}
            </div>
            <div className="max-w-full overflow-x-auto rounded-2xl border border-[#E4E7EC]">
              <table className="w-full min-w-[540px] border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-[#E4E7EC] bg-[#F8F9FB] font-semibold text-[#475569]">
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3">Code</th>
                    <th className="px-4 py-3">Meaning</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EAECF0]">
                  {ERROR_CODES_REFERENCE.map((err) => (
                    <tr key={err.status}>
                      <td className="px-4 py-3 font-mono font-semibold text-[#0B0D12]">
                        {err.status}
                      </td>
                      <td className="px-4 py-3 font-mono text-[#1D4ED8]">{err.code}</td>
                      <td className="px-4 py-3 text-[#525866]">{err.meaning}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          {/* MCP Server */}
          <section id="mcp" className="min-w-0 scroll-mt-24 space-y-6 border-t border-[#E4E7EC] pt-12">
            <div>
              <h2 className="font-display text-2xl font-semibold text-[#0B0D12]">
                Remote MCP server
              </h2>
              <p className="mt-2 max-w-2xl text-sm leading-relaxed text-[#525866]">
                Streamable HTTP endpoint on <code className="break-all font-mono text-xs sm:break-normal">POST /api/mcp</code> (256 KB max JSON body; <code className="font-mono text-xs">OPTIONS</code>/<code className="font-mono text-xs">DELETE</code> return <code className="font-mono text-xs">204</code>; <code className="font-mono text-xs">GET</code> returns <code className="font-mono text-xs">405</code>). Supports protocol versions <code className="font-mono text-xs">2025-06-18</code>, <code className="font-mono text-xs">2025-03-26</code> (default), and <code className="font-mono text-xs">2024-11-05</code>. All 8 tools enforce Zod <code className="font-mono text-xs">.strict()</code> schemas (<code className="font-mono text-xs">additionalProperties: false</code>).
              </p>
            </div>

            {/* Per-Client Setup Tabs */}
            <div className="rounded-2xl border border-[#E4E7EC] bg-[#F8F9FB] p-4 sm:p-5">
              <div className="flex flex-wrap gap-2">
                {MCP_CLIENTS.map((client) => (
                  <button
                    key={client.id}
                    type="button"
                    onClick={() => setActiveClientId(client.id)}
                    className={cn(
                      "rounded-full px-3.5 py-1.5 text-xs font-medium transition-colors",
                      activeClientId === client.id
                        ? "bg-[#1D4ED8] text-white"
                        : "border border-[#D0D5DD] bg-white text-[#344054] hover:bg-[#EFF6FF]"
                    )}
                  >
                    {client.label}
                  </button>
                ))}
              </div>
              <p className="mt-3 text-xs text-[#525866]">{activeClient.note}</p>
              <div className="mt-3 overflow-hidden rounded-xl bg-[#0F1117]">
                <div className="flex items-center justify-between border-b border-white/10 px-4 py-2 text-[0.7rem] text-[#94A3B8]">
                  <span>{activeClient.label}</span>
                  <button
                    type="button"
                    aria-live="polite"
                    onClick={() => copy(activeClient.code, `mcp-${activeClient.id}`)}
                    className="text-[#CBD5E1] hover:text-white"
                  >
                    {copiedId === `mcp-${activeClient.id}` ? "Copied" : "Copy"}
                  </button>
                </div>
                <pre className="overflow-x-auto px-4 py-3 font-mono text-xs leading-relaxed text-[#F8FAFC]">
                  {activeClient.code}
                </pre>
              </div>
            </div>

            {/* 8 Tools Table */}
            <div className="max-w-full overflow-x-auto rounded-2xl border border-[#E4E7EC]">
              <table className="w-full min-w-[540px] border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-[#E4E7EC] bg-[#F8F9FB] font-semibold text-[#475569]">
                    <th className="px-4 py-3">Tool</th>
                    <th className="px-4 py-3">Required Scope</th>
                    <th className="px-4 py-3">What it does</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EAECF0]">
                  {MCP_TOOLS_REFERENCE.map((t) => (
                    <tr key={t.name}>
                      <td className="px-4 py-3 font-mono font-medium text-[#0B0D12]">
                        {t.name}
                      </td>
                      <td className="px-4 py-3 font-mono text-[#1D4ED8]">{t.scope}</td>
                      <td className="px-4 py-3 text-[#525866]">{t.desc}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Cloud MCP Proxy Note */}
            <div className="rounded-xl border border-[#E4E7EC] bg-[#F8F9FB] px-4 py-3 text-xs leading-relaxed text-[#525866]">
              <strong className="font-semibold text-[#0B0D12]">Self-Hosted Cloud MCP Proxy:</strong>{" "}
              Choose <em>Use my self-hosted instance</em> during OAuth consent to relay calls securely from <code className="font-mono">/api/mcp</code> to your Docker instance over DNS-pinned HTTPS with <code className="font-mono">X-InboxHog-Proxy-Hop</code> loop protection (max 1 hop), 1 MB response cap, and 15s timeout.
            </div>

            {/* JSON-RPC Errors Table */}
            <div>
              <h3 className="text-sm font-semibold text-[#0B0D12]">JSON-RPC error codes</h3>
              <div className="mt-2.5 max-w-full overflow-x-auto rounded-2xl border border-[#E4E7EC]">
                <table className="w-full min-w-[540px] border-collapse text-left text-xs">
                  <thead>
                    <tr className="border-b border-[#E4E7EC] bg-[#F8F9FB] font-semibold text-[#475569]">
                      <th className="px-4 py-2.5">Code</th>
                      <th className="px-4 py-2.5">HTTP</th>
                      <th className="px-4 py-2.5">Meaning</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#EAECF0]">
                    {MCP_PROTOCOL_ERRORS.map((e) => (
                      <tr key={e.code}>
                        <td className="px-4 py-2.5 font-mono font-semibold text-[#0B0D12]">{e.code}</td>
                        <td className="px-4 py-2.5 font-mono text-[#1D4ED8]">{e.http}</td>
                        <td className="px-4 py-2.5 text-[#525866]">{e.meaning}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </section>

          {/* CLI & SKILL.md */}
          <section id="cli" className="min-w-0 scroll-mt-24 space-y-5 border-t border-[#E4E7EC] pt-12">
            <div className="flex flex-wrap items-center gap-2.5">
              <h2 className="font-display text-2xl font-semibold text-[#0B0D12]">
                CLI &amp; SKILL.md
              </h2>
              <span className="rounded-full border border-[#BFDBFE] bg-[#EFF6FF] px-2.5 py-0.5 font-mono text-[0.7rem] font-semibold text-[#1D4ED8]">
                inboxhog@0.2.2
              </span>
            </div>
            <p className="max-w-2xl text-sm leading-relaxed text-[#525866]">
              For local coding agents (Claude Code, Cursor, Codex, OpenClaw, Antigravity), the CLI keeps tokens out of chat context in <code className="break-all font-mono text-xs sm:break-normal">~/.inboxhog/credentials.json</code> (<code className="font-mono text-xs">0600</code>). Install the agent workflow skill with one command:
            </p>
            <div className="max-w-full overflow-hidden rounded-xl bg-[#0F1117]">
              <div className="flex items-center justify-between border-b border-white/10 px-4 py-2 text-[0.7rem] text-[#94A3B8]">
                <span>Install SKILL.md &amp; run CLI workflow</span>
                <button
                  type="button"
                  aria-live="polite"
                  onClick={() =>
                    copy(
                      `npx skills add AnkurFulzele21/inboxhog --skill inboxhog\nnpx inboxhog login\nnpx inboxhog whoami --json\nnpx inboxhog automations:list --json\nnpx inboxhog playbooks:create --name "Guide Drop" --keyword "GUIDE,LINK" --offer "https://yourbrand.com/guide" --mode draft_approve --json\nnpx inboxhog reels:schedule --video ./reel.mp4 --caption "Comment GUIDE below" --at "2026-12-26T14:00:00Z" --playbook <uuid> --json\nnpx inboxhog inbox:list --conversation <uuid> --json\nnpx inboxhog inbox:reply --conversation <uuid> --approve --json\nnpx inboxhog leads:export --intent hot --format csv`,
                      "cli-snippet"
                    )
                  }
                  className="text-[#CBD5E1] hover:text-white"
                >
                  {copiedId === "cli-snippet" ? "Copied" : "Copy"}
                </button>
              </div>
              <pre className="overflow-x-auto px-4 py-3.5 font-mono text-xs leading-relaxed text-[#F8FAFC]">
{`npx skills add AnkurFulzele21/inboxhog --skill inboxhog
npx inboxhog login
npx inboxhog whoami --json
npx inboxhog automations:list --json
npx inboxhog playbooks:create --name "Guide Drop" --keyword "GUIDE,LINK" --offer "https://yourbrand.com/guide" --mode draft_approve --json
npx inboxhog reels:schedule --video ./reel.mp4 --caption "Comment GUIDE below" --at "2026-12-26T14:00:00Z" --playbook <uuid> --json
npx inboxhog inbox:list --conversation <uuid> --json
npx inboxhog inbox:reply --conversation <uuid> --approve --json
npx inboxhog leads:export --intent hot --format csv`}
              </pre>
            </div>

            <div className="max-w-full overflow-x-auto rounded-2xl border border-[#E4E7EC]">
              <table className="w-full min-w-[540px] border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-[#E4E7EC] bg-[#F8F9FB] font-semibold text-[#475569]">
                    <th className="px-4 py-3">Command</th>
                    <th className="px-4 py-3">Description</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EAECF0]">
                  {CLI_COMMANDS_REFERENCE.map((c) => (
                    <tr key={c.command}>
                      <td className="px-4 py-2.5 font-mono font-medium text-[#0B0D12]">{c.command}</td>
                      <td className="px-4 py-2.5 text-[#525866]">{c.desc}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          {/* Outgoing Webhooks */}
          <section id="webhooks" className="min-w-0 scroll-mt-24 space-y-5 border-t border-[#E4E7EC] pt-12">
            <h2 className="font-display text-2xl font-semibold text-[#0B0D12]">
              Outgoing signed webhooks (Pro+)
            </h2>
            <p className="max-w-2xl text-sm leading-relaxed text-[#525866]">
              Configure an HTTPS webhook URL (ports <code className="font-mono text-xs">443</code> or <code className="font-mono text-xs">8443</code>, no redirects, DNS-pinned TLS, 8s timeout) in{" "}
              <Link href="/dashboard/settings?tab=developer" className="font-medium text-[#1D4ED8] hover:underline">
                Settings → Webhooks &amp; AI Keys
              </Link>{" "}
              to stream lead events to n8n, Zapier, Make, or your backend. Requires Pro ($79/mo)+ or self-hosting.
            </p>
            <div className="grid gap-3 sm:grid-cols-3">
              {WEBHOOK_EVENTS_REFERENCE.map((ev) => (
                <div
                  key={ev.event}
                  className="rounded-xl border border-[#E4E7EC] bg-[#F8F9FB] p-4"
                >
                  <p className="font-mono text-xs font-semibold text-[#1D4ED8]">
                    {ev.event}
                  </p>
                  <p className="mt-1.5 text-xs leading-relaxed text-[#525866]">
                    {ev.desc}
                  </p>
                </div>
              ))}
            </div>
            <div className="rounded-xl border border-[#E4E7EC] bg-[#F8F9FB] p-4 text-xs leading-relaxed text-[#525866]">
              <p>
                <strong className="font-semibold text-[#0B0D12]">Headers:</strong>{" "}
                <code className="font-mono text-[#0B0D12]">X-InboxHog-Event</code> and{" "}
                <code className="font-mono text-[#1D4ED8]">X-InboxHog-Signature: t=&lt;unix_sec&gt;,v1=&lt;hex_hmac_sha256&gt;</code>{" "}
                computed over <code className="font-mono text-[#0B0D12]">&quot;&#123;timestamp&#125;.&#123;rawBody&#125;&quot;</code>.
              </p>
              <p className="mt-1">
                <strong className="font-semibold text-[#0B0D12]">JSON Envelope:</strong>{" "}
                <code className="font-mono text-[#0B0D12]">&#123; event, workspace_id, timestamp, data &#125;</code>
              </p>
            </div>
            <div className="max-w-full overflow-hidden rounded-xl bg-[#0F1117]">
              <div className="flex items-center justify-between border-b border-white/10 px-4 py-2 text-[0.7rem] text-[#94A3B8]">
                <span>Verify HMAC signature (Node.js)</span>
                <button
                  type="button"
                  aria-live="polite"
                  onClick={() => copy(WEBHOOK_VERIFY_NODE, "wh-node")}
                  className="text-[#CBD5E1] hover:text-white"
                >
                  {copiedId === "wh-node" ? "Copied" : "Copy"}
                </button>
              </div>
              <pre className="overflow-x-auto px-4 py-3.5 font-mono text-xs leading-relaxed text-[#F8FAFC]">
                {WEBHOOK_VERIFY_NODE}
              </pre>
            </div>
          </section>

          {/* Self-Hosting */}
          <section id="self-hosting" className="min-w-0 scroll-mt-24 space-y-4 border-t border-[#E4E7EC] pt-12">
            <h2 className="font-display text-2xl font-semibold text-[#0B0D12]">
              Self-hosting (GNU AGPL-3.0)
            </h2>
            <p className="max-w-2xl text-sm leading-relaxed text-[#525866]">
              Clone the repository, paste the single-file{" "}
              <code className="break-all font-mono text-xs sm:break-normal">supabase/schema_all.sql</code>{" "}
              (bundles migrations <code className="font-mono text-xs">0001–0014</code> in exact order) into Supabase SQL Editor, copy{" "}
              <code className="font-mono text-xs">.env.example</code> (defaults to{" "}
              <code className="font-mono text-xs">INBOXHOG_SELF_HOSTED=true</code>, unlocking all features free), and boot with Docker Compose.
            </p>
            <div className="max-w-full overflow-hidden rounded-xl bg-[#0F1117]">
              <div className="flex items-center justify-between border-b border-white/10 px-4 py-2 text-[0.7rem] text-[#94A3B8]">
                <span>Docker Compose</span>
                <button
                  type="button"
                  aria-live="polite"
                  onClick={() =>
                    copy(
                      `git clone https://github.com/AnkurFulzele21/inboxhog\ncd inboxhog\ncp .env.example .env\ndocker compose up -d --build`,
                      "docker-qs"
                    )
                  }
                  className="text-[#CBD5E1] hover:text-white"
                >
                  {copiedId === "docker-qs" ? "Copied" : "Copy"}
                </button>
              </div>
              <pre className="overflow-x-auto px-4 py-3.5 font-mono text-xs leading-relaxed text-[#F8FAFC]">
{`git clone https://github.com/AnkurFulzele21/inboxhog
cd inboxhog
cp .env.example .env
docker compose up -d --build`}
              </pre>
            </div>
          </section>

          {/* API Reference — 2-Column Endpoint Rows */}
          {API_ENDPOINT_GROUPS.map((group) => (
            <section
              key={group.id}
              id={group.id}
              className="min-w-0 scroll-mt-24 space-y-10 border-t border-[#E4E7EC] pt-12"
            >
              <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-[#E4E7EC] pb-4">
                <h2 className="font-display text-2xl font-semibold text-[#0B0D12]">
                  {group.title}
                </h2>
                <p className="text-xs text-[#667085]">{group.summary}</p>
              </div>

              {group.endpoints.map((ep) => (
                <div
                  key={ep.id}
                  className="grid min-w-0 items-start gap-6 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,0.9fr)]"
                >
                  {/* Left: Specification */}
                  <div className="min-w-0 space-y-4">
                    <div>
                      <h3 className="text-base font-semibold text-[#0B0D12]">
                        {ep.title}
                      </h3>
                      <div className="mt-1.5 flex flex-wrap items-center gap-2 font-mono text-xs">
                        <span
                          className={cn(
                            "rounded-md px-2 py-0.5 text-[0.68rem] font-bold",
                            ep.method === "GET"
                              ? "bg-[#EFF6FF] text-[#1D4ED8] ring-1 ring-[#BFDBFE]"
                              : "bg-[#EFF6FF] text-[#1D4ED8]"
                          )}
                        >
                          {ep.method}
                        </span>
                        <span className="break-all text-[#0B0D12] sm:break-normal">{ep.path}</span>
                      </div>
                    </div>

                    <p className="text-sm leading-relaxed text-[#525866]">
                      {ep.description}
                    </p>

                    <div className="flex flex-wrap gap-2 text-[0.68rem]">
                      {ep.mcpTool ? (
                        <span className="rounded-md border border-[#E4E7EC] bg-[#F8F9FB] px-2 py-1 text-[#344054]">
                          MCP tool <code className="font-mono font-semibold text-[#0B0D12]">{ep.mcpTool}</code>
                        </span>
                      ) : null}
                      <span className="rounded-md border border-[#E4E7EC] bg-[#F8F9FB] px-2 py-1 text-[#344054]">
                        Scope <code className="font-mono font-semibold text-[#1D4ED8]">{ep.scope}</code>
                      </span>
                      {ep.safetyTag ? (
                        <span className="rounded-md border border-[#E4E7EC] bg-[#F8F9FB] px-2 py-1 text-[#525866]">
                          {ep.safetyTag}
                        </span>
                      ) : null}
                      {ep.planNote ? (
                        <span className="rounded-md border border-[#BFDBFE] bg-[#EFF6FF] px-2 py-1 font-medium text-[#1D4ED8]">
                          {ep.planNote}
                        </span>
                      ) : null}
                      <span className="rounded-md border border-[#E4E7EC] bg-[#F8F9FB] px-2 py-1 text-[#525866]">
                        {ep.rateLimit}
                      </span>
                    </div>

                    {ep.params.length > 0 ? (
                      <div className="max-w-full overflow-x-auto rounded-xl border border-[#E4E7EC]">
                        <table className="w-full border-collapse text-left text-xs">
                          <thead>
                            <tr className="border-b border-[#E4E7EC] bg-[#F8F9FB] text-[0.68rem] font-semibold text-[#525866]">
                              <th className="px-3.5 py-2">Parameter</th>
                              <th className="px-3.5 py-2">Description</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-[#EAECF0]">
                            {ep.params.map((p) => (
                              <tr key={p.name}>
                                <td className="px-3.5 py-2.5 align-top">
                                  <div className="flex flex-wrap items-center gap-1.5">
                                    <code className="font-mono font-semibold text-[#0B0D12]">
                                      {p.name}
                                    </code>
                                    {p.required ? (
                                      <span className="rounded bg-amber-50 px-1.5 py-0.5 text-[0.6rem] font-semibold text-amber-800">
                                        required
                                      </span>
                                    ) : null}
                                  </div>
                                  <p className="mt-0.5 font-mono text-[0.65rem] text-[#667085]">
                                    {p.location} · {p.type}
                                  </p>
                                </td>
                                <td className="px-3.5 py-2.5 align-top text-[#525866]">
                                  {p.description}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    ) : null}
                  </div>

                  {/* Right: Copyable Request + Response cards */}
                  <div className="min-w-0 space-y-3">
                    <div className="max-w-full overflow-hidden rounded-xl bg-[#0F1117]">
                      <div className="flex items-center justify-between border-b border-white/10 px-4 py-2 text-[0.7rem] text-[#94A3B8]">
                        <span>Request</span>
                        <button
                          type="button"
                          aria-live="polite"
                          onClick={() => copy(ep.curl, `req-${ep.id}`)}
                          className="inline-flex items-center gap-1 text-[#CBD5E1] hover:text-white"
                        >
                          {copiedId === `req-${ep.id}` ? (
                            <>
                              <Check className="h-3.5 w-3.5 text-[#60A5FA]" weight="bold" />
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
                      <pre className="overflow-x-auto px-4 py-3.5 font-mono text-[0.72rem] leading-relaxed text-[#F8FAFC]">
                        {ep.curl}
                      </pre>
                    </div>

                    <div className="max-w-full overflow-hidden rounded-xl border border-[#E4E7EC] bg-[#F8F9FB]">
                      <div className="border-b border-[#E4E7EC] px-4 py-1.5 text-[0.68rem] font-medium text-[#525866]">
                        {ep.responseLabel ?? `Response (${ep.responseStatus ?? 200})`}
                      </div>
                      <pre className="max-w-full overflow-x-auto px-4 py-3 font-mono text-[0.72rem] leading-relaxed text-[#0B0D12]">
                        {ep.response}
                      </pre>
                    </div>
                  </div>
                </div>
              ))}
            </section>
          ))}
        </div>
      </div>
    </div>
  );
}
