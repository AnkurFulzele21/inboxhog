import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, Lock, ShieldCheck, Terminal, Wrench } from "lucide-react";
import { PublicHeader } from "@/components/public/PublicHeader";
import { EditorialFooter } from "@/components/landing/EditorialFooter";
import { MCP_TOOLS_REFERENCE } from "@/lib/public-docs-data";
import { buildMcpLandingGraph, serializeJsonLd } from "@/lib/seo-schema";

export const metadata: Metadata = {
  title: "Instagram MCP Server for Claude, ChatGPT & AI Agents",
  description:
    "Connect Claude, ChatGPT, Cursor, or Antigravity to Instagram via InboxHog's hosted OAuth 2.1 MCP server (/api/mcp) with 8 safe tools for Reels, DMs & leads.",
  alternates: { canonical: "/mcp" },
  openGraph: {
    type: "article",
    locale: "en_US",
    url: "https://inboxhog.com/mcp",
    siteName: "InboxHog",
    title: "Instagram MCP Server for Claude, ChatGPT & AI Agents — InboxHog",
    description:
      "Hosted Streamable HTTP Remote MCP server (/api/mcp) with OAuth 2.1 + PKCE and 8 Zod-strict tools to schedule Reels, manage DMs, and export leads.",
    images: [
      {
        url: "/brand/inboxhog-og.png",
        width: 1200,
        height: 630,
        alt: "InboxHog Instagram MCP Server",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "Instagram MCP Server for Claude, ChatGPT & AI Agents — InboxHog",
    description:
      "Connect Claude, ChatGPT, Cursor, or Antigravity to Instagram via OAuth 2.1 Remote MCP with 8 safe tools.",
    images: ["/brand/inboxhog-og.png"],
  },
};

const CLIENTS = [
  {
    name: "Claude Web & Desktop",
    detail: "Add InboxHog as a Custom Connector using OAuth 2.1 auto-discovery (RFC 8414 / 9728) — zero API keys pasted in chat.",
    snippet: "https://inboxhog.com/api/mcp",
  },
  {
    name: "ChatGPT Connectors",
    detail: "Create an MCP connector with Dynamic Client Registration (/oauth/register) and approve access in one click.",
    snippet: "https://inboxhog.com/api/mcp",
  },
  {
    name: "Antigravity & Cursor",
    detail: "Register the remote Streamable HTTP server inside mcp.json or .cursor/mcp.json for instant Instagram tool calls.",
    snippet: `"inboxhog": { "url": "https://inboxhog.com/api/mcp" }`,
  },
  {
    name: "Claude Code & CLI",
    detail: "Add the HTTP MCP transport or install the zero-dependency inboxhog@0.2.2 CLI and SKILL.md locally.",
    snippet: "claude mcp add --transport http inboxhog https://inboxhog.com/api/mcp",
  },
];

const GUARDRAILS = [
  {
    icon: Lock,
    title: "OAuth 2.1 + PKCE (S256)",
    desc: "Rotating refresh tokens, scoped permissions, and revocable sessions keep raw secrets out of chat context.",
  },
  {
    icon: Wrench,
    title: "Zod .strict() schemas",
    desc: "All 8 MCP tools enforce additionalProperties: false and validate every call against Meta's 24h DM / 7d comment windows.",
  },
  {
    icon: ShieldCheck,
    title: "Approved URL Whitelist",
    desc: "AI replies cannot send unapproved links. Draft & Approve mode and manual human takeover stay enforced across every agent.",
  },
  {
    icon: Terminal,
    title: "Cloud MCP Proxy for Docker",
    desc: "Self-host under GNU AGPL-3.0 while relaying remote MCP calls securely over DNS-pinned HTTPS with loop protection.",
  },
];

const FAQS = [
  {
    q: "Is Remote MCP included on the Starter plan?",
    a: "Yes. Both the hosted Remote MCP server (/api/mcp) and the OAuth 2.1 npx inboxhog CLI are included starting on Starter ($29/mo), as well as Pro ($79/mo), Agency ($199/mo), and self-hosted GNU AGPL-3.0 deployments.",
  },
  {
    q: "Do I need to paste an Instagram password or API key into Claude or ChatGPT?",
    a: "No. InboxHog uses RFC 8414 & RFC 9728 OAuth 2.1 discovery with Dynamic Client Registration and PKCE S256. You sign in via browser once, optionally link Instagram through Meta Login, and approve scoped tool access.",
  },
  {
    q: "Can an AI agent schedule Instagram Reels with a video file?",
    a: "Yes. Call presign_media_upload (strictly video/mp4, up to 100 MB), PUT the MP4 bytes directly to the signed Cloudflare R2 uploadUrl, then call schedule_instagram_reel passing the returned objectKey as mediaObjectKey.",
  },
  {
    q: "Can I use InboxHog's MCP server with my self-hosted Docker instance?",
    a: "Yes. During OAuth consent, choose 'Use my self-hosted instance' to relay Remote MCP tool calls securely through InboxHog's encrypted Cloud MCP Proxy over DNS-pinned HTTPS.",
  },
];

export default function McpLandingPage() {
  return (
    <div className="min-h-screen bg-[#F8F9FB]">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: serializeJsonLd(buildMcpLandingGraph()),
        }}
      />
      <PublicHeader />

      <main className="mx-auto max-w-5xl px-4 pb-20 pt-16 sm:px-6 md:pt-20">
        {/* Hero */}
        <section className="text-center">
          <p className="inline-flex items-center gap-2 rounded-full border border-[#BFDBFE] bg-[#EFF6FF] px-3.5 py-1 text-xs font-semibold text-[#1D4ED8]">
            Hosted Remote MCP · OAuth 2.1 + PKCE
          </p>
          <h1 className="font-display mx-auto mt-5 max-w-4xl text-[clamp(2.25rem,4.8vw,3.75rem)] font-semibold leading-[1.06] tracking-[-0.035em] text-[#0B0D12]">
            Instagram{" "}
            <span className="font-editorial-serif font-normal italic text-[#1D4ED8]">
              MCP Server
            </span>{" "}
            for Claude, ChatGPT &amp; Antigravity
          </h1>
          <p className="mx-auto mt-4 max-w-2xl text-base leading-relaxed text-[#525866]">
            Connect any OAuth 2.1 MCP client directly to Instagram Reels scheduling, Comment-to-DM automations, Realtime Inbox approvals, and lead exports — with zero leaked API keys.
          </p>

          <div className="mx-auto mt-6 inline-flex max-w-full items-center gap-2 rounded-2xl border border-[#E4E7EC] bg-white px-4 py-2.5 shadow-[0_6px_20px_rgba(11,13,18,0.04)]">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-[#667085]">
              Endpoint
            </span>
            <code className="truncate font-mono text-xs font-semibold text-[#0B0D12] sm:text-sm">
              https://inboxhog.com/api/mcp
            </code>
          </div>

          <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
            <Link
              href="/login?mode=signup"
              className="inline-flex h-11 items-center gap-2 rounded-full bg-[#1D4ED8] px-6 text-sm font-semibold text-white shadow-[0_8px_22px_rgba(29,78,216,0.22)] transition hover:bg-[#1E40AF]"
            >
              Start 7-day trial
              <ArrowRight className="h-4 w-4" />
            </Link>
            <Link
              href="/docs#mcp"
              className="inline-flex h-11 items-center rounded-full border border-[#D0D5DD] bg-white px-6 text-sm font-semibold text-[#0B0D12] transition hover:bg-[#F4F8FF]"
            >
              Full API &amp; MCP Docs
            </Link>
          </div>

          <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
            <a
              href="https://glama.ai/mcp/connectors/com.inboxhog/inbox-hog"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 rounded-full border border-[#E4E7EC] bg-white px-3 py-1.5 text-xs font-medium text-[#475569] shadow-[0_2px_8px_rgba(11,13,18,0.03)] transition hover:border-[#BFDBFE] hover:text-[#1D4ED8]"
            >
              <span>Listed on Glama</span>
              <img
                src="https://glama.ai/mcp/connectors/com.inboxhog/inbox-hog/badges/score.svg"
                alt="InboxHog MCP connector on Glama"
                loading="lazy"
                decoding="async"
                className="h-5 w-auto"
              />
            </a>
            <a
              href="https://claude.ai/customize/connectors?modal=add-custom-connector&connectorName=InboxHog&connectorUrl=https%3A%2F%2Finboxhog.com%2Fapi%2Fmcp"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex h-8 items-center gap-1.5 rounded-full border border-[#F3D2C4] bg-[#FFF7F4] px-3.5 text-xs font-semibold text-[#C2410C] transition hover:bg-[#FFEDE6]"
            >
              Add to Claude
              <ArrowRight className="h-3.5 w-3.5" />
            </a>
          </div>
        </section>

        {/* Supported Clients Grid */}
        <section className="mt-16">
          <h2 className="font-display text-2xl font-semibold tracking-[-0.025em] text-[#0B0D12]">
            Connect your favorite AI agent in seconds
          </h2>
          <p className="mt-1.5 text-sm text-[#525866]">
            Streamable HTTP transport supporting protocol versions 2025-06-18, 2025-03-26, and 2024-11-05.
          </p>
          <div className="mt-6 grid gap-4 sm:grid-cols-2">
            {CLIENTS.map((client) => (
              <div
                key={client.name}
                className="flex flex-col justify-between rounded-2xl border border-[#E4E7EC] bg-white p-5 shadow-[0_6px_20px_rgba(11,13,18,0.03)]"
              >
                <div>
                  <h3 className="font-display text-base font-semibold text-[#0B0D12]">
                    {client.name}
                  </h3>
                  <p className="mt-1.5 text-xs leading-relaxed text-[#525866]">
                    {client.detail}
                  </p>
                </div>
                <pre className="mt-4 overflow-x-auto rounded-xl bg-[#0F1117] px-3.5 py-2.5 font-mono text-[11px] leading-relaxed text-[#F8FAFC]">
                  {client.snippet}
                </pre>
              </div>
            ))}
          </div>
        </section>

        {/* 8 Tools Reference Table */}
        <section className="mt-16">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="font-display text-2xl font-semibold tracking-[-0.025em] text-[#0B0D12]">
              8 safe MCP tools built in
            </h2>
            <Link href="/docs#mcp" className="text-xs font-semibold text-[#1D4ED8] hover:underline">
              Inspect schemas &amp; error codes →
            </Link>
          </div>
          <div className="mt-5 overflow-x-auto rounded-2xl border border-[#E4E7EC] bg-white shadow-[0_8px_30px_rgba(11,13,18,0.04)]">
            <table className="w-full min-w-[600px] border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-[#E4E7EC] bg-[#F8FAFC] font-semibold text-[#475569]">
                  <th className="px-5 py-3.5">Tool</th>
                  <th className="px-4 py-3.5">Required Scope</th>
                  <th className="px-5 py-3.5">What it does</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EAECF0]">
                {MCP_TOOLS_REFERENCE.map((tool) => (
                  <tr key={tool.name}>
                    <td className="px-5 py-3 font-mono font-semibold text-[#0B0D12]">
                      {tool.name}
                    </td>
                    <td className="px-4 py-3 font-mono text-[#1D4ED8]">
                      {tool.scope}
                    </td>
                    <td className="px-5 py-3 text-[#525866]">{tool.desc}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        {/* Security & Guardrails */}
        <section className="mt-16">
          <h2 className="font-display text-2xl font-semibold tracking-[-0.025em] text-[#0B0D12]">
            Built for production safety
          </h2>
          <div className="mt-6 grid gap-4 sm:grid-cols-2">
            {GUARDRAILS.map((item) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.title}
                  className="rounded-2xl border border-[#E4E7EC] bg-white p-5"
                >
                  <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-[#EFF6FF] text-[#1D4ED8]">
                    <Icon className="h-4.5 w-4.5" />
                  </span>
                  <h3 className="mt-3 text-sm font-semibold text-[#0B0D12]">
                    {item.title}
                  </h3>
                  <p className="mt-1 text-xs leading-relaxed text-[#525866]">
                    {item.desc}
                  </p>
                </div>
              );
            })}
          </div>
        </section>

        {/* FAQs */}
        <section className="mt-16 space-y-4">
          <h2 className="font-display text-2xl font-semibold tracking-[-0.025em] text-[#0B0D12]">
            Frequently asked questions
          </h2>
          <div className="divide-y divide-[#E4E7EC] overflow-hidden rounded-2xl border border-[#E4E7EC] bg-white">
            {FAQS.map((faq) => (
              <div key={faq.q} className="p-5 sm:p-6">
                <h3 className="font-display text-base font-semibold text-[#0B0D12]">
                  {faq.q}
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-[#525866]">
                  {faq.a}
                </p>
              </div>
            ))}
          </div>
        </section>
      </main>

      <EditorialFooter />
    </div>
  );
}
