import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, Check, X } from "lucide-react";
import { PublicHeader } from "@/components/public/PublicHeader";
import { EditorialFooter } from "@/components/landing/EditorialFooter";
import { buildBofuCompareGraph, serializeJsonLd } from "@/lib/seo-schema";

export const metadata: Metadata = {
  title: "Open-Source ManyChat Alternative (2026) — Docker & AGPL-3.0",
  description:
    "Self-host InboxHog, the open-source ManyChat alternative for Instagram Reels scheduling and comment-to-DM automation. Public multi-arch Docker image, Railway 1-click template, and built-in OAuth 2.1 MCP server.",
  alternates: { canonical: "/compare/open-source-manychat-alternative" },
  openGraph: {
    type: "article",
    locale: "en_US",
    url: "https://inboxhog.com/compare/open-source-manychat-alternative",
    siteName: "InboxHog",
    title: "Open-Source ManyChat Alternative (2026) — Docker & AGPL-3.0",
    description:
      "Deploy your own Instagram Reel scheduler, comment-to-DM engine, and Remote MCP server with Docker, Railway, Coolify, or Elestio.",
    images: [{ url: "/brand/inboxhog-og.png", width: 1200, height: 630, alt: "Open-Source ManyChat Alternative — InboxHog" }],
  },
  twitter: {
    card: "summary_large_image",
    title: "Open-Source ManyChat Alternative (2026) — Docker & AGPL-3.0",
    description:
      "Zero contact overage tax. Self-host free under GNU AGPL-3.0 or run InboxHog Cloud from $29/mo.",
    images: ["/brand/inboxhog-og.png"],
  },
};

const MATRIX = [
  { name: "GNU AGPL-3.0 open-source license", inboxhog: true, saas: false },
  { name: "Public multi-arch Docker image (amd64 + arm64)", inboxhog: true, saas: false },
  { name: "1-click Railway template & Coolify / Elestio configs", inboxhog: true, saas: false },
  { name: "Unlimited stored contacts (zero per-contact tax)", inboxhog: true, saas: false },
  { name: "Direct Instagram Reel scheduling & calendar", inboxhog: true, saas: false },
  { name: "Draft & Approve AI inbox with approved URL allowlist", inboxhog: true, saas: false },
  { name: "OAuth 2.1 Streamable HTTP MCP server & CLI", inboxhog: true, saas: false },
  { name: "Official Instagram Platform API webhooks", inboxhog: true, saas: true },
];

const FAQS = [
  {
    q: "Is InboxHog really free to self-host?",
    a: "Yes. Set INBOXHOG_SELF_HOSTED=true on your own Docker, Railway, Coolify, or Elestio deployment to unlock every feature under GNU AGPL-3.0-only with no license key required.",
  },
  {
    q: "What external services do I need to self-host InboxHog?",
    a: "You bring your own Supabase Postgres project (one bundled schema_all.sql file sets up tables and RLS), a Meta Developer App, and Upstash QStash for delayed queues. Cloudflare R2 (for Reel MP4 uploads) and an LLM API key (Gemini, OpenAI, or Anthropic) are optional depending on which features you use.",
  },
  {
    q: "Can I deploy with one click without building Next.js myself?",
    a: "Yes. InboxHog publishes a public multi-arch image at ghcr.io/ankurfulzele21/inboxhog:latest that hydrates Supabase public config at runtime, plus an official 1-click Railway template at https://railway.com/deploy/inboxhog.",
  },
  {
    q: "What if I prefer not to manage infrastructure?",
    a: "InboxHog Cloud runs the same codebase with flat monthly pricing (Starter $29/mo, Pro $79/mo, Agency $199/mo), unlimited contacts, and a 7-day free trial.",
  },
];

export default function OpenSourceManyChatAlternativePage() {
  return (
    <div className="min-h-screen bg-[#F8F9FB]">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: serializeJsonLd(
            buildBofuCompareGraph({
              slug: "open-source-manychat-alternative",
              headline: "Open-Source ManyChat Alternative (2026): Self-Host Instagram Automation with Docker",
              description:
                "Compare self-hosted InboxHog (GNU AGPL-3.0) against closed SaaS contact-tier tools for Instagram Reels scheduling, DMs, and AI agents.",
              breadcrumbLabel: "Open-Source ManyChat Alternative",
              faqs: FAQS,
            })
          ),
        }}
      />
      <PublicHeader showSearch={false} />

      <main className="mx-auto max-w-5xl px-4 pb-20 pt-16 sm:px-6 md:pt-20">
        <div className="text-center">
          <Link href="/compare" className="text-xs font-semibold text-[#1D4ED8] hover:underline">
            ← All comparisons
          </Link>
          <h1 className="font-display mx-auto mt-5 max-w-3xl text-[clamp(2.2rem,4.6vw,3.6rem)] font-semibold leading-[1.06] tracking-[-0.035em] text-[#0B0D12]">
            The Open-Source{" "}
            <span className="font-editorial-serif font-normal italic text-[#1D4ED8]">
              ManyChat Alternative
            </span>
          </h1>
          <p className="mx-auto mt-4 max-w-2xl text-base leading-relaxed text-[#525866]">
            InboxHog is an AGPL-3.0 self-hosted Instagram Reel scheduler, comment-to-DM engine, and OAuth 2.1 MCP server. Pull the multi-arch Docker image, deploy in one click on Railway, or run InboxHog Cloud with unlimited contacts.
          </p>
          <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
            <a
              href="https://railway.com/deploy/inboxhog"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex h-11 items-center gap-2 rounded-full bg-[#1D4ED8] px-6 text-sm font-semibold text-white shadow-[0_8px_22px_rgba(29,78,216,0.22)] transition hover:bg-[#1E40AF]"
            >
              Deploy on Railway
              <ArrowRight className="h-4 w-4" />
            </a>
            <a
              href="https://github.com/AnkurFulzele21/inboxhog"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex h-11 items-center rounded-full border border-[#D0D5DD] bg-white px-6 text-sm font-semibold text-[#0B0D12] transition hover:bg-[#F4F8FF]"
            >
              View GitHub repo
            </a>
          </div>
        </div>

        <section className="mt-14 rounded-2xl border border-[#E4E7EC] bg-[#0B132B] p-6 text-left text-slate-100 shadow-[0_12px_36px_rgba(11,19,43,0.12)]">
          <p className="font-mono text-[11px] font-semibold uppercase tracking-wider text-[#93C5FD]">
            Public Multi-Arch Image (linux/amd64 + linux/arm64)
          </p>
          <pre className="mt-3 overflow-x-auto font-mono text-xs leading-relaxed text-white sm:text-sm">
{`docker pull ghcr.io/ankurfulzele21/inboxhog:latest
# Configure .env (set INBOXHOG_SELF_HOSTED=true), apply supabase/schema_all.sql
docker compose up -d`}
          </pre>
        </section>

        <section className="mt-14">
          <h2 className="font-display text-2xl font-semibold tracking-[-0.025em] text-[#0B0D12]">
            Self-hosted InboxHog vs closed per-contact SaaS
          </h2>
          <div className="mt-5 overflow-x-auto rounded-2xl border border-[#E4E7EC] bg-white shadow-[0_8px_30px_rgba(11,13,18,0.04)]">
            <table className="w-full min-w-[520px] text-left text-sm">
              <thead>
                <tr className="border-b border-[#E4E7EC] bg-[#F8FAFC] text-xs font-semibold text-[#475569]">
                  <th className="px-5 py-3.5">Capability</th>
                  <th className="bg-[#EFF6FF] px-5 py-3.5 text-center text-[#1D4ED8]">InboxHog (AGPL-3.0)</th>
                  <th className="px-5 py-3.5 text-center">Typical Closed SaaS</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E4E7EC]">
                {MATRIX.map((f) => (
                  <tr key={f.name}>
                    <td className="px-5 py-3.5 font-medium text-[#0B0D12]">{f.name}</td>
                    <td className="bg-[#EFF6FF]/50 px-5 py-3.5 text-center">
                      {f.inboxhog ? (
                        <Check className="mx-auto h-4.5 w-4.5 text-[#1D4ED8]" strokeWidth={2.5} />
                      ) : (
                        <X className="mx-auto h-4 w-4 text-[#CBD5E1]" />
                      )}
                    </td>
                    <td className="px-5 py-3.5 text-center">
                      {f.saas ? (
                        <Check className="mx-auto h-4.5 w-4.5 text-[#475569]" strokeWidth={2.5} />
                      ) : (
                        <X className="mx-auto h-4 w-4 text-[#CBD5E1]" />
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <section className="mt-14 space-y-4">
          <h2 className="font-display text-2xl font-semibold tracking-[-0.025em] text-[#0B0D12]">
            Frequently asked questions
          </h2>
          <div className="divide-y divide-[#E4E7EC] overflow-hidden rounded-2xl border border-[#E4E7EC] bg-white">
            {FAQS.map((faq) => (
              <div key={faq.q} className="p-5 sm:p-6">
                <h3 className="font-display text-base font-semibold text-[#0B0D12]">{faq.q}</h3>
                <p className="mt-2 text-sm leading-relaxed text-[#525866]">{faq.a}</p>
              </div>
            ))}
          </div>
        </section>

        <div className="mt-12 flex flex-wrap items-center justify-center gap-4 text-xs font-semibold text-[#1D4ED8]">
          <Link href="/docs#self-hosting" className="hover:underline">Full self-hosting docs →</Link>
          <Link href="/compare/manychat" className="hover:underline">InboxHog vs ManyChat →</Link>
          <Link href="/mcp" className="hover:underline">Instagram MCP server →</Link>
        </div>
      </main>

      <EditorialFooter />
    </div>
  );
}
