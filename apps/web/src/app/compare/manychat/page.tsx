import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, Check, X } from "lucide-react";
import { PublicHeader } from "@/components/public/PublicHeader";
import { EditorialFooter } from "@/components/landing/EditorialFooter";
import { buildBofuCompareGraph, serializeJsonLd } from "@/lib/seo-schema";

export const metadata: Metadata = {
  title: "InboxHog vs ManyChat (2026) — Flat Pricing & Unlimited Contacts",
  description:
    "Compare InboxHog vs ManyChat for Instagram DM automation: flat monthly pricing with unlimited contacts, built-in Reel scheduler, AI Closer guardrails, Remote MCP & CLI, or free GNU AGPL-3.0 self-hosting.",
  alternates: { canonical: "/compare/manychat" },
  openGraph: {
    type: "article",
    locale: "en_US",
    url: "https://inboxhog.com/compare/manychat",
    siteName: "InboxHog",
    title: "InboxHog vs ManyChat (2026) — Flat Pricing & Unlimited Contacts",
    description:
      "Stop paying viral contact taxes. Compare ManyChat contact tiers against InboxHog flat pricing, built-in Reel publishing, and AI agent MCP tools.",
    images: [{ url: "/brand/inboxhog-og.png", width: 1200, height: 630, alt: "InboxHog vs ManyChat" }],
  },
  twitter: {
    card: "summary_large_image",
    title: "InboxHog vs ManyChat (2026) — Flat Pricing & Unlimited Contacts",
    description:
      "Unlimited contacts, Reel scheduling, AI Closer, CLI & Remote MCP — compare InboxHog vs ManyChat honestly.",
    images: ["/brand/inboxhog-og.png"],
  },
};

const VIRAL_BILL_ROWS = [
  { contacts: "1,000 contacts", manychat: "$15 / mo", starter: "$29 / mo", pro: "$79 / mo", note: "ManyChat scales up fast on your first viral Reel." },
  { contacts: "10,000 contacts", manychat: "$65+ / mo", starter: "$29 / mo", pro: "$79 / mo", note: "Flat pricing — zero contact overage tax." },
  { contacts: "25,000 contacts", manychat: "$145+ / mo", starter: "$29 / mo", pro: "$79 / mo", note: "Save 45%–80% on every monthly bill." },
  { contacts: "50,000 contacts", manychat: "$295+ / mo", starter: "$29 / mo", pro: "$79 / mo", note: "Unlimited leads + full AI Closer & MCP on Pro." },
  { contacts: "100,000 contacts", manychat: "$435+ / mo", starter: "$29 / mo", pro: "$79 / mo", note: "Export clean CSV/JSON anytime with zero lock-in." },
];

const FEATURES = [
  { name: "Unlimited contacts on every plan", inboxhog: true, manychat: false },
  { name: "Custom multi-step Comment-to-DM flows (no flowchart maze)", inboxhog: true, manychat: false },
  { name: "Built-in direct Instagram Reel Scheduler", inboxhog: true, manychat: false },
  { name: "AI Closer with Approved URL Whitelist guardrail", inboxhog: true, manychat: false },
  { name: "Remote OAuth 2.1 MCP Server (/api/mcp) & CLI", inboxhog: true, manychat: false },
  { name: "Self-hostable open source (GNU AGPL-3.0)", inboxhog: true, manychat: false },
  { name: "WhatsApp, Facebook Messenger & SMS channels", inboxhog: false, manychat: true },
  { name: "Built on the Instagram Platform API", inboxhog: true, manychat: true },
];

const FAQS = [
  {
    q: "Why does ManyChat get expensive when an Instagram Reel goes viral?",
    a: "ManyChat prices by total stored contacts. One viral Reel that pulls 25,000 comments pushes you into higher contact tiers permanently until you manually prune leads. InboxHog stores unlimited contacts on every tier and bills flat monthly pricing ($29 / $79 / $199) or $0 self-hosted.",
  },
  {
    q: "Does InboxHog replace ManyChat for WhatsApp or Messenger?",
    a: "No — ManyChat is still stronger if you need WhatsApp, SMS, or Facebook Messenger. InboxHog is purpose-built for Instagram Reels scheduling, Comment-to-DM automations, AI lead closing, and AI-agent workflows (CLI & Remote MCP).",
  },
  {
    q: "Can I migrate my keyword triggers from ManyChat in one afternoon?",
    a: "Yes. Most creators only run 2–5 active Comment-to-DM keywords. Recreate each keyword in under 60 seconds using InboxHog's visual multi-step Automation studio (keyword, custom buttons, follow check, optional AI closer + approved link).",
  },
  {
    q: "Is InboxHog free to self-host?",
    a: "Yes. InboxHog is open source under GNU AGPL-3.0-only. Deploy it with Docker Compose and set INBOXHOG_SELF_HOSTED=true to unlock every feature on your own Supabase, Meta App, Upstash QStash, and Cloudflare R2 accounts.",
  },
];

export default function CompareManyChatPage() {
  return (
    <div className="min-h-screen bg-[#F8F9FB]">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: serializeJsonLd(
            buildBofuCompareGraph({
              slug: "manychat",
              headline: "InboxHog vs ManyChat (2026): Flat Pricing, Unlimited Contacts & Open Source",
              description:
                "Detailed cost and feature comparison between InboxHog and ManyChat for Instagram DM automation, Reel scheduling, and AI agents.",
              breadcrumbLabel: "InboxHog vs ManyChat",
              faqs: FAQS,
            })
          ),
        }}
      />
      <PublicHeader showSearch={false} />

      <main className="mx-auto max-w-5xl px-4 pb-20 pt-16 sm:px-6 md:pt-20">
        <div className="text-center">
          <Link
            href="/compare"
            className="text-xs font-semibold text-[#1D4ED8] hover:underline"
          >
            ← All comparisons
          </Link>
          <div className="mt-5 flex items-center justify-center gap-3">
            <span className="flex h-11 w-11 items-center justify-center rounded-2xl border border-[#E4E7EC] bg-white p-1.5 shadow-[0_6px_16px_rgba(11,13,18,0.06)]">
              <img src="/logos/inboxhog.webp" alt="InboxHog" className="h-full w-full rounded-lg object-contain" />
            </span>
            <span className="text-sm font-semibold text-[#94A3B8]">vs</span>
            <span className="flex h-11 w-11 items-center justify-center rounded-2xl border border-[#E4E7EC] bg-white p-2 shadow-[0_6px_16px_rgba(11,13,18,0.06)]">
              <img src="/logos/manychat.webp" alt="ManyChat" className="h-full w-full rounded-md object-contain" />
            </span>
          </div>
          <h1 className="font-display mx-auto mt-4 max-w-3xl text-[clamp(2.2rem,4.6vw,3.6rem)] font-semibold leading-[1.06] tracking-[-0.035em] text-[#0B0D12]">
            InboxHog vs{" "}
            <span className="font-editorial-serif font-normal italic text-[#1D4ED8]">
              ManyChat
            </span>
          </h1>
          <p className="mx-auto mt-4 max-w-2xl text-base leading-relaxed text-[#525866]">
            Stop paying a contact tax every time your Reel goes viral. InboxHog combines flat pricing, unlimited contacts, direct Reel scheduling, an AI Closer, and Remote MCP tools — or self-host free under GNU AGPL-3.0.
          </p>
          <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
            <Link
              href="/login?mode=signup&plan=pro&cycle=annually"
              className="inline-flex h-11 items-center gap-2 rounded-full bg-[#1D4ED8] px-6 text-sm font-semibold text-white shadow-[0_8px_22px_rgba(29,78,216,0.22)] transition hover:bg-[#1E40AF]"
            >
              Start 7-day Pro trial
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

        {/* Viral-Bill Cost Table */}
        <section className="mt-16">
          <h2 className="font-display text-2xl font-semibold tracking-[-0.025em] text-[#0B0D12]">
            The Viral-Reel Bill Comparison
          </h2>
          <p className="mt-1.5 text-sm text-[#525866]">
            Estimated public ManyChat Pro contact-tier pricing compared against InboxHog flat monthly rates (zero contact tax).
          </p>
          <div className="mt-5 overflow-x-auto rounded-2xl border border-[#E4E7EC] bg-white shadow-[0_8px_30px_rgba(11,13,18,0.04)]">
            <table className="w-full min-w-[600px] text-left text-sm">
              <thead>
                <tr className="border-b border-[#E4E7EC] bg-[#F8FAFC] text-xs font-semibold text-[#475569]">
                  <th className="px-5 py-3.5">Stored contacts</th>
                  <th className="px-4 py-3.5">ManyChat Pro (est.)</th>
                  <th className="bg-[#EFF6FF]/60 px-4 py-3.5 text-[#1D4ED8]">InboxHog Starter</th>
                  <th className="bg-[#EFF6FF] px-4 py-3.5 text-[#1D4ED8]">InboxHog Pro (AI + MCP)</th>
                  <th className="px-5 py-3.5">Takeaway</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E4E7EC]">
                {VIRAL_BILL_ROWS.map((row) => (
                  <tr key={row.contacts}>
                    <td className="px-5 py-3.5 font-medium text-[#0B0D12]">{row.contacts}</td>
                    <td className="px-4 py-3.5 tabular-nums text-[#525866]">{row.manychat}</td>
                    <td className="bg-[#EFF6FF]/40 px-4 py-3.5 font-semibold tabular-nums text-[#0B0D12]">{row.starter}</td>
                    <td className="bg-[#EFF6FF]/70 px-4 py-3.5 font-semibold tabular-nums text-[#1D4ED8]">{row.pro}</td>
                    <td className="px-5 py-3.5 text-xs text-[#525866]">{row.note}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="mt-2 text-xs text-[#667085]">
            ManyChat figures are approximate public list-tier estimates and may vary by billing cycle or region. Verify live pricing on manychat.com.
          </p>
        </section>

        {/* Feature Comparison Matrix */}
        <section className="mt-14">
          <h2 className="font-display text-2xl font-semibold tracking-[-0.025em] text-[#0B0D12]">
            Side-by-side capability check
          </h2>
          <div className="mt-5 overflow-x-auto rounded-2xl border border-[#E4E7EC] bg-white shadow-[0_8px_30px_rgba(11,13,18,0.04)]">
            <table className="w-full min-w-[520px] text-left text-sm">
              <thead>
                <tr className="border-b border-[#E4E7EC] bg-[#F8FAFC] text-xs font-semibold text-[#475569]">
                  <th className="px-5 py-3.5">Capability</th>
                  <th className="bg-[#EFF6FF] px-5 py-3.5 text-center text-[#1D4ED8]">InboxHog</th>
                  <th className="px-5 py-3.5 text-center">ManyChat</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E4E7EC]">
                {FEATURES.map((f) => (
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
                      {f.manychat ? (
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

        {/* Honest FAQ */}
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
      </main>

      <EditorialFooter />
    </div>
  );
}
