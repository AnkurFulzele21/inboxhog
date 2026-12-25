"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowRight, Check, Copy } from "@phosphor-icons/react";
import { AgentFlowBeam } from "@/components/landing/AgentFlowBeam";
import { cn } from "@/lib/utils";

type DevTab = "mcp" | "cli" | "rest" | "docker";

const DEV_SNIPPETS: Record<
  DevTab,
  { label: string; caption: string; code: string }
> = {
  mcp: {
    label: "Remote MCP",
    caption: "Streamable HTTP · OAuth 2.1 with PKCE · Zero API keys in chat",
    code: `claude mcp add inboxhog --transport http \\
  https://inboxhog.com/api/mcp`,
  },
  cli: {
    label: "CLI (npx)",
    caption: "Browser OAuth login & terminal lead export",
    code: `npx inboxhog login
npx inboxhog leads export --intent hot --format csv`,
  },
  rest: {
    label: "REST & n8n",
    caption: "Revocable ih_live_ keys (SHA-256 hashed at rest)",
    code: `curl "https://inboxhog.com/api/v1/stats/daily" \\
  -H "X-API-Key: ih_live_your_workspace_key"`,
  },
  docker: {
    label: "Self-Host Docker",
    caption: "GNU AGPL-3.0 · Set INBOXHOG_SELF_HOSTED=true to unlock all features",
    code: `git clone https://github.com/AnkurFulzele21/inboxhog
cd inboxhog && docker compose up -d`,
  },
};

const MCP_TOOLS = [
  "list_playbooks",
  "create_or_update_playbook",
  "presign_media_upload",
  "schedule_instagram_reel",
  "list_inbox_conversations",
  "approve_or_send_dm",
  "list_leads",
  "get_daily_lead_report",
] as const;

/**
 * Nevo's Rule: ONE dedicated band for developers, AI agents & self-hosters,
 * kept cleanly below Pricing so creators enjoy an uncluttered above-the-fold flow.
 */
export function DeveloperAgentBand() {
  const [tab, setTab] = useState<DevTab>("mcp");
  const [copied, setCopied] = useState(false);

  const current = DEV_SNIPPETS[tab];

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(current.code);
    } catch {
      // Ignore clipboard failures in restricted environments.
    }
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1800);
  };

  return (
    <section
      id="developers"
      className="relative overflow-x-clip bg-[#0B132B] px-4 py-16 text-white sm:px-6 md:px-8 md:py-24"
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_top,rgba(29,78,216,0.34),transparent_62%)]"
      />

      <div className="relative mx-auto max-w-[1160px] space-y-10">
        {/* Live Agent → InboxHog MCP → Instagram Animated Beam Flow */}
        <AgentFlowBeam />

        <div className="grid gap-10 lg:grid-cols-12 lg:items-center lg:gap-12">
        <div className="lg:col-span-5">
          <p className="font-sans text-sm font-medium text-[#93C5FD]">
            Developers &amp; AI agents
          </p>
          <h2 className="font-display mt-3 text-[2rem] font-semibold leading-[1.08] tracking-[-0.035em] text-white [text-wrap:balance] sm:text-[2.65rem]">
            Built for developers,{" "}
            <span className="font-editorial-serif font-normal italic text-[#93C5FD]">
              AI agents &amp; self-hosters.
            </span>
          </h2>
          <p className="mt-4 text-[1rem] leading-[1.6] text-[#CBD5E1]">
            Prefer prompting Claude, wiring n8n webhooks, or running your own Docker stack? Connect via OAuth 2.1 Remote MCP, run our CLI, or deploy free under GNU AGPL-3.0.
          </p>

          <div className="mt-7 flex flex-wrap items-center gap-3">
            <Link
              href="/docs"
              className="inline-flex h-11 items-center gap-2 rounded-full bg-white px-5 text-sm font-semibold text-[#0B132B] transition-colors hover:bg-[#EFF6FF]"
            >
              Read API &amp; MCP Docs
              <ArrowRight className="h-4 w-4" weight="bold" />
            </Link>
            <a
              href="https://github.com/AnkurFulzele21/inboxhog"
              target="_blank"
              rel="noreferrer"
              className="inline-flex h-11 items-center rounded-full border border-white/20 px-5 text-sm font-medium text-white transition-colors hover:bg-white/10"
            >
              GitHub
            </a>
            <a
              href="https://www.npmjs.com/package/inboxhog"
              target="_blank"
              rel="noreferrer"
              className="inline-flex h-11 items-center rounded-full border border-white/20 px-5 text-sm font-medium text-white transition-colors hover:bg-white/10"
            >
              npm
            </a>
          </div>
        </div>

        <div className="rounded-[24px] border border-white/12 bg-[#0F172A]/90 p-5 shadow-[0_24px_70px_-20px_rgba(0,0,0,0.45)] sm:p-6 lg:col-span-7">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-4">
            <div className="flex flex-wrap items-center gap-1.5" role="tablist" aria-label="Developer integration methods">
              {(Object.keys(DEV_SNIPPETS) as DevTab[]).map((key) => (
                <button
                  key={key}
                  type="button"
                  role="tab"
                  aria-selected={tab === key}
                  onClick={() => {
                    setTab(key);
                    setCopied(false);
                  }}
                  className={cn(
                    "rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors",
                    tab === key
                      ? "bg-[#1D4ED8] text-white"
                      : "text-[#CBD5E1] hover:bg-white/10 hover:text-white"
                  )}
                >
                  {DEV_SNIPPETS[key].label}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={() => void handleCopy()}
              className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/5 px-3 py-1.5 text-xs font-medium text-[#E2E8F0] transition-colors hover:bg-white/15"
            >
              {copied ? (
                <>
                  <Check className="h-3.5 w-3.5 text-[#34D399]" weight="bold" />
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

          <p className="mt-4 text-xs font-medium text-[#94A3B8]">
            {current.caption}
          </p>

          <pre className="mt-3 overflow-x-auto rounded-2xl border border-white/10 bg-[#070B14] p-4 font-mono text-[13px] leading-relaxed text-[#E2E8F0]">
            <code>{current.code}</code>
          </pre>

          <div className="mt-5">
            <p className="text-xs font-medium text-[#94A3B8]">
              8 Remote MCP tools included on Pro, Agency &amp; Self-Hosted
            </p>
            <div className="mt-2.5 flex flex-wrap gap-2">
              {MCP_TOOLS.map((tool) => (
                <span
                  key={tool}
                  className="rounded-lg border border-white/10 bg-white/5 px-2.5 py-1 font-mono text-[11.5px] text-[#CBD5E1]"
                >
                  {tool}
                </span>
              ))}
            </div>
          </div>
        </div>
        </div>
      </div>
    </section>
  );
}
