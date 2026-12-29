import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, Check, X } from "lucide-react";
import { PublicHeader } from "@/components/public/PublicHeader";
import { EditorialFooter } from "@/components/landing/EditorialFooter";
import { buildBofuCompareGraph, serializeJsonLd } from "@/lib/seo-schema";

export const metadata: Metadata = {
  title: "InboxHog vs InstantDM (2026) — Reel Scheduling, AI & Open Source",
  description:
    "Compare InboxHog vs InstantDM for Instagram DM automation: flat pricing with unlimited contacts, built-in Reel scheduling, Draft & Approve AI Closer, OAuth 2.1 Remote MCP & CLI, or free GNU AGPL-3.0 self-hosting.",
  alternates: { canonical: "/compare/instantdm" },
  openGraph: {
    type: "article",
    locale: "en_US",
    url: "https://inboxhog.com/compare/instantdm",
    siteName: "InboxHog",
    title: "InboxHog vs InstantDM (2026) — Reel Scheduling, AI & Open Source",
    description:
      "Honest side-by-side comparison of InboxHog and InstantDM across Reel scheduling, AI reply controls, MCP tooling, and self-hosting.",
    images: [{ url: "/brand/inboxhog-og.png", width: 1200, height: 630, alt: "InboxHog vs InstantDM" }],
  },
  twitter: {
    card: "summary_large_image",
    title: "InboxHog vs InstantDM (2026) — Reel Scheduling, AI & Open Source",
    description:
      "Unlimited contacts, Reel scheduling, AI Closer guardrails, MCP & CLI — compare InboxHog vs InstantDM.",
    images: ["/brand/inboxhog-og.png"],
  },
};

const MATRIX = [
  { name: "Keyword comment-to-DM automation", inboxhog: true, instantdm: true },
  { name: "Unlimited stored contacts", inboxhog: true, instantdm: true },
  { name: "Direct Instagram Reel scheduler & visual calendar", inboxhog: true, instantdm: false },
  { name: "AI Closer with Approved URL Allowlist", inboxhog: true, instantdm: false },
  { name: "Human takeover auto-pause on manual replies", inboxhog: true, instantdm: false },
  { name: "OAuth 2.1 Remote MCP server (/api/mcp) & CLI", inboxhog: true, instantdm: false },
  { name: "Self-hostable open source (GNU AGPL-3.0)", inboxhog: true, instantdm: false },
  { name: "Team workspace roles & per-account filtering", inboxhog: true, instantdm: false },
];

const FAQS = [
  {
    q: "How is InboxHog different from InstantDM?",
    a: "Both automate Instagram comment-to-DM replies. InboxHog adds direct Reel scheduling, multi-account agency filtering, team invites, Draft & Approve AI replies limited to an explicit URL allowlist, and an 8-tool Remote MCP server for Claude and ChatGPT.",
  },
  {
    q: "Can agencies manage multiple Instagram accounts in InboxHog?",
    a: "Yes. Pro supports 5 Instagram accounts ($79/mo) and Agency supports 25 Instagram accounts ($199/mo), with team roles and per-account filtering across Home, Automations, Calendar, Inbox, and Contacts.",
  },
  {
    q: "Is there a free trial or self-hosted option?",
    a: "Yes. InboxHog Cloud includes a 7-day free trial on every plan, and the full codebase is free to self-host under GNU AGPL-3.0 via Docker or Railway.",
  },
];

export default function CompareInstantDMPage() {
  return (
    <div className="min-h-screen bg-[#F8F9FB]">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: serializeJsonLd(
            buildBofuCompareGraph({
              slug: "instantdm",
              headline: "InboxHog vs InstantDM (2026): Full Instagram Reels, DM & AI Agent Workspace",
              description:
                "Compare InboxHog vs InstantDM across Reel scheduling, Draft & Approve AI replies, multi-account team support, Remote MCP, and AGPL-3.0 self-hosting.",
              breadcrumbLabel: "InboxHog vs InstantDM",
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
          <div className="mt-5 flex items-center justify-center gap-3">
            <span className="flex h-11 w-11 items-center justify-center rounded-2xl border border-[#E4E7EC] bg-white p-1.5 shadow-[0_6px_16px_rgba(11,13,18,0.06)]">
              <img src="/logos/inboxhog.webp" alt="InboxHog" className="h-full w-full rounded-lg object-contain" />
            </span>
            <span className="text-sm font-semibold text-[#94A3B8]">vs</span>
            <span className="flex h-11 w-11 items-center justify-center rounded-2xl border border-[#E4E7EC] bg-white p-1.5 shadow-[0_6px_16px_rgba(11,13,18,0.06)]">
              <img src="/logos/instantdm.webp" alt="InstantDM" className="h-full w-full rounded-md object-contain" />
            </span>
          </div>
          <h1 className="font-display mx-auto mt-4 max-w-3xl text-[clamp(2.2rem,4.6vw,3.6rem)] font-semibold leading-[1.06] tracking-[-0.035em] text-[#0B0D12]">
            InboxHog vs{" "}
            <span className="font-editorial-serif font-normal italic text-[#1D4ED8]">
              InstantDM
            </span>
          </h1>
          <p className="mx-auto mt-4 max-w-2xl text-base leading-relaxed text-[#525866]">
            Go beyond standalone link replies. InboxHog brings Reel scheduling, team workspaces, Draft &amp; Approve AI replies, Remote MCP tools, and Docker self-hosting into one clean dashboard.
          </p>
          <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
            <Link
              href="/login?mode=signup&plan=starter&cycle=annually"
              className="inline-flex h-11 items-center gap-2 rounded-full bg-[#1D4ED8] px-6 text-sm font-semibold text-white shadow-[0_8px_22px_rgba(29,78,216,0.22)] transition hover:bg-[#1E40AF]"
            >
              Start 7-day free trial
              <ArrowRight className="h-4 w-4" />
            </Link>
            <Link
              href="/pricing"
              className="inline-flex h-11 items-center rounded-full border border-[#D0D5DD] bg-white px-6 text-sm font-semibold text-[#0B0D12] transition hover:bg-[#F4F8FF]"
            >
              See full pricing
            </Link>
          </div>
        </div>

        <section className="mt-16">
          <h2 className="font-display text-2xl font-semibold tracking-[-0.025em] text-[#0B0D12]">
            Side-by-side capability check
          </h2>
          <div className="mt-5 overflow-x-auto rounded-2xl border border-[#E4E7EC] bg-white shadow-[0_8px_30px_rgba(11,13,18,0.04)]">
            <table className="w-full min-w-[520px] text-left text-sm">
              <thead>
                <tr className="border-b border-[#E4E7EC] bg-[#F8FAFC] text-xs font-semibold text-[#475569]">
                  <th className="px-5 py-3.5">Capability</th>
                  <th className="bg-[#EFF6FF] px-5 py-3.5 text-center text-[#1D4ED8]">InboxHog</th>
                  <th className="px-5 py-3.5 text-center">InstantDM</th>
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
                      {f.instantdm ? (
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
          <Link href="/compare/linkdm" className="hover:underline">Compare vs LinkDM →</Link>
          <Link href="/compare/manychat" className="hover:underline">Compare vs ManyChat →</Link>
          <Link href="/compare/open-source-manychat-alternative" className="hover:underline">Open-source alternative →</Link>
        </div>
      </main>

      <EditorialFooter />
    </div>
  );
}
