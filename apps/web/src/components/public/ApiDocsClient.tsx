"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Check, Copy } from "@phosphor-icons/react";
import {
  API_ENDPOINT_GROUPS,
  ERROR_CODES_REFERENCE,
  MCP_TOOLS_REFERENCE,
  WEBHOOK_EVENTS_REFERENCE,
} from "@/lib/public-docs-data";
import { cn } from "@/lib/utils";

const GUIDE_SECTIONS = [
  { id: "getting-started", label: "Getting started" },
  { id: "authentication", label: "Authentication" },
  { id: "errors", label: "Errors & limits" },
  { id: "mcp", label: "MCP server" },
  { id: "cli", label: "CLI & SKILL.md" },
  { id: "webhooks", label: "Webhooks" },
  { id: "self-hosting", label: "Self-hosting" },
];

export function ApiDocsClient() {
  const [activeId, setActiveId] = useState("getting-started");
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

  return (
    <div className="overflow-x-clip bg-white">
      <div className="mx-auto grid max-w-[1360px] gap-10 px-4 py-10 md:grid-cols-[225px_minmax(0,1fr)] md:px-8 md:py-12">
        {/* Sticky Left Sidebar matching MailCheap f_10.jpg & f_12.jpg */}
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
                  href="https://github.com/AnkurFulzele21/inboxhog"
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
                Developer Reference
              </p>
              <h1 className="font-display mt-2 text-[clamp(2.25rem,4vw,3.1rem)] font-semibold tracking-[-0.035em] text-[#0B0D12]">
                API, MCP &amp; Open-Source Docs
              </h1>
              <p className="mt-2.5 max-w-2xl text-base leading-relaxed text-[#525866]">
                Every dashboard action works through the REST API, Remote MCP server, local CLI, signed webhooks, and self-hosted Docker stack — using the exact same security guardrails and Meta reply windows.
              </p>
            </div>

            {/* Side-by-side base URL cards matching MailCheap f_10.jpg */}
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

            {/* 1-2-3 Setup Timeline */}
            <ol className="min-w-0 space-y-6 border-l border-[#E4E7EC] pl-6">
              <li className="relative min-w-0">
                <span className="absolute -left-[37px] top-0 flex h-6 w-6 items-center justify-center rounded-full border border-[#BFDBFE] bg-[#EFF6FF] font-mono text-xs font-semibold text-[#1D4ED8]">
                  1
                </span>
                <h2 className="text-sm font-semibold text-[#0B0D12]">
                  Create a Static API Key (or sign in via OAuth)
                </h2>
                <p className="mt-1 text-sm text-[#525866]">
                  Open{" "}
                  <Link href="/dashboard/agents#api-keys" className="font-medium text-[#1D4ED8] hover:underline">
                    Agent Connect → Static API Keys
                  </Link>{" "}
                  to generate a revocable <code className="font-mono text-xs">ih_live_...</code> key for n8n, Zapier, Make, or scripts. Keys are shown once and stored SHA-256 hashed.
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
                  Local coding agents run <code className="font-mono text-xs">npx inboxhog login</code> via browser OAuth 2.1 + PKCE. Remote web agents (ChatGPT, Claude Web) connect directly to{" "}
                  <code className="font-mono text-xs">/api/mcp</code>.
                </p>
              </li>
            </ol>
          </section>

          {/* Authentication */}
          <section id="authentication" className="min-w-0 scroll-mt-24 space-y-4 border-t border-[#E4E7EC] pt-12">
            <h2 className="font-display text-2xl font-semibold text-[#0B0D12]">
              Authentication
            </h2>
            <p className="max-w-2xl text-sm leading-relaxed text-[#525866]">
              InboxHog supports two secure, revocable auth paths — both scoped to a single workspace and validated on every request against SHA-256 hashes in Postgres:
            </p>
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="rounded-2xl border border-[#E4E7EC] bg-[#F8F9FB] p-5">
                <h3 className="text-sm font-semibold text-[#0B0D12]">
                  Static API Keys (<code className="font-mono text-xs">ih_live_...</code>)
                </h3>
                <p className="mt-1.5 text-xs leading-relaxed text-[#525866]">
                  Best for n8n, Zapier, Make, cron scripts, and Cloud MCP Proxy. Send via{" "}
                  <code className="font-mono">X-API-Key</code> or{" "}
                  <code className="font-mono">Authorization: Bearer</code>.
                </p>
              </div>
              <div className="rounded-2xl border border-[#E4E7EC] bg-[#F8F9FB] p-5">
                <h3 className="text-sm font-semibold text-[#0B0D12]">
                  OAuth 2.1 + PKCE (S256)
                </h3>
                <p className="mt-1.5 text-xs leading-relaxed text-[#525866]">
                  Best for CLI, Claude, and ChatGPT. Supports RFC 8414/9728 discovery, Dynamic Client Registration, rotating refresh tokens, and inline 1-click Instagram connect.
                </p>
              </div>
            </div>
          </section>

          {/* Errors & Rate Limits */}
          <section id="errors" className="min-w-0 scroll-mt-24 space-y-4 border-t border-[#E4E7EC] pt-12">
            <h2 className="font-display text-2xl font-semibold text-[#0B0D12]">
              Errors &amp; rate limits
            </h2>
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
          <section id="mcp" className="min-w-0 scroll-mt-24 space-y-4 border-t border-[#E4E7EC] pt-12">
            <h2 className="font-display text-2xl font-semibold text-[#0B0D12]">
              Remote MCP server
            </h2>
            <p className="max-w-2xl text-sm leading-relaxed text-[#525866]">
              Add <code className="break-all font-mono text-xs sm:break-normal">https://inboxhog.com/api/mcp</code> to Claude Web, ChatGPT, or any Streamable HTTP MCP client. During OAuth consent, choose <strong>Connect InboxHog Cloud</strong> or <strong>Use my self-hosted instance</strong> to relay calls over the encrypted Cloud MCP Proxy.
            </p>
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
          </section>

          {/* CLI & SKILL.md */}
          <section id="cli" className="min-w-0 scroll-mt-24 space-y-4 border-t border-[#E4E7EC] pt-12">
            <h2 className="font-display text-2xl font-semibold text-[#0B0D12]">
              CLI &amp; SKILL.md
            </h2>
            <p className="max-w-2xl text-sm leading-relaxed text-[#525866]">
              For local coding agents (Claude Code, Cursor, Codex, OpenClaw), the CLI keeps tokens out of chat context in <code className="break-all font-mono text-xs sm:break-normal">~/.inboxhog/credentials.json</code> (<code className="font-mono text-xs">0600</code>).
            </p>
            <div className="max-w-full overflow-hidden rounded-xl bg-[#0F1117]">
              <div className="flex items-center justify-between border-b border-white/10 px-4 py-2 text-[0.7rem] text-[#94A3B8]">
                <span>npx inboxhog</span>
                <button
                  type="button"
                  aria-live="polite"
                  onClick={() =>
                    copy(
                      `npx inboxhog login\nnpx inboxhog playbooks:create --keyword GUIDE --offer "https://example.com/guide" --mode draft_approve --json\nnpx inboxhog reels:schedule --video ./reel.mp4 --caption "Comment GUIDE below" --at "2026-12-25T14:00:00Z" --json\nnpx inboxhog leads:export --intent hot --format json`,
                      "cli-snippet"
                    )
                  }
                  className="text-[#CBD5E1] hover:text-white"
                >
                  {copiedId === "cli-snippet" ? "Copied" : "Copy"}
                </button>
              </div>
              <pre className="overflow-x-auto px-4 py-3.5 font-mono text-xs leading-relaxed text-[#F8FAFC]">
{`npx inboxhog login
npx inboxhog playbooks:create --keyword GUIDE --offer "https://example.com/guide" --mode draft_approve --json
npx inboxhog reels:schedule --video ./reel.mp4 --caption "Comment GUIDE below" --at "2026-12-25T14:00:00Z" --json
npx inboxhog leads:export --intent hot --format json`}
              </pre>
            </div>
          </section>

          {/* Outgoing Webhooks */}
          <section id="webhooks" className="min-w-0 scroll-mt-24 space-y-4 border-t border-[#E4E7EC] pt-12">
            <h2 className="font-display text-2xl font-semibold text-[#0B0D12]">
              Outgoing signed webhooks
            </h2>
            <p className="max-w-2xl text-sm leading-relaxed text-[#525866]">
              Configure an HTTPS webhook URL in{" "}
              <Link href="/dashboard/settings" className="font-medium text-[#1D4ED8] hover:underline">
                Settings
              </Link>{" "}
              to stream Instagram lead events straight to n8n, Zapier, Make, or your own backend over DNS-pinned TLS.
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
          </section>

          {/* Self-Hosting */}
          <section id="self-hosting" className="min-w-0 scroll-mt-24 space-y-4 border-t border-[#E4E7EC] pt-12">
            <h2 className="font-display text-2xl font-semibold text-[#0B0D12]">
              Self-hosting (GNU AGPL-3.0)
            </h2>
            <p className="max-w-2xl text-sm leading-relaxed text-[#525866]">
              Clone the repository, apply the SQL migrations in <code className="break-all font-mono text-xs sm:break-normal">supabase/migrations/</code>, configure <code className="font-mono text-xs">.env</code>, and boot with Docker Compose.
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

          {/* API Reference — 2-Column Endpoint Rows matching MailCheap f_12.jpg */}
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
                        Response (200)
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
