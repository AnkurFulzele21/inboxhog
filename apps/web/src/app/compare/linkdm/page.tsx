import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, Check, X } from "lucide-react";
import { PublicHeader } from "@/components/public/PublicHeader";
import { EditorialFooter } from "@/components/landing/EditorialFooter";
import { buildBofuCompareGraph, serializeJsonLd } from "@/lib/seo-schema";

export const metadata: Metadata = {
  title: "InboxHog vs LinkDM (2026) — Reel Scheduler, AI Closer & MCP",
  description:
    "Compare InboxHog vs LinkDM for Instagram comment-to-DM automation: flat pricing with unlimited contacts, direct Reel scheduling, AI Closer with URL allowlist, Remote MCP & CLI, or free AGPL-3.0 self-hosting.",
  alternates: { canonical: "/compare/linkdm" },
  openGraph: {
    type: "article",
    locale: "en_US",
    url: "https://inboxhog.com/compare/linkdm",
    siteName: "InboxHog",
    title: "InboxHog vs LinkDM (2026) — Reel Scheduler, AI Closer & MCP",
    description:
      "LinkDM handles simple link-in-DM replies. InboxHog adds direct Reel scheduling, Draft & Approve AI replies, Remote MCP, CLI, and open-source self-hosting.",
    images: [{ url: "/brand/inboxhog-og.png", width: 1200, height: 630, alt: "InboxHog vs LinkDM" }],
  },
  twitter: {
    card: "summary_large_image",
    title: "InboxHog vs LinkDM (2026) — Reel Scheduler, AI Closer & MCP",
    description:
      "Compare LinkDM against InboxHog across Reel scheduling, AI reply safety, flat pricing, Remote MCP, and Docker self-hosting.",
    images: ["/brand/inboxhog-og.png"],
  },
};

const MATRIX = [
  { name: "Keyword comment-to-DM triggers", inboxhog: true, linkdm: true },
  { name: "Unlimited stored contacts on every tier", inboxhog: true, linkdm: true },
  { name: "Built-in direct Instagram Reel scheduler & calendar", inboxhog: true, linkdm: false },
  { name: "AI Closer with Approved URL Allowlist & Draft & Approve mode", inboxhog: true, linkdm: false },
  { name: "Human takeover echo auto-pause", inboxhog: true, linkdm: false },
  { name: "OAuth 2.1 Remote MCP server (/api/mcp) & CLI", inboxhog: true, linkdm: false },
  { name: "Open-source & free Docker self-hosting (GNU AGPL-3.0)", inboxhog: true, linkdm: false },
  { name: "Built on the Instagram Platform API", inboxhog: true, linkdm: true },
];

const FAQS = [
  {
    q: "Should I choose InboxHog or LinkDM?",
    a: "Choose LinkDM if you only want basic single-step comment-to-link DMs with no scheduling or AI replies. Choose InboxHog if you want Instagram Reel scheduling, multi-step automations, Draft & Approve AI replies with link allowlists, or Remote MCP tools for Claude and ChatGPT in one workspace.",
  },
  {
    q: "Does InboxHog include flat pricing with unlimited contacts?",
    a: "Yes. Starter ($29/mo), Pro ($79/mo), and Agency ($199/mo) all include unlimited contacts and a 7-day free trial. You can also self-host InboxHog free under GNU AGPL-3.0.",
  },
  {
    q: "Can I run InboxHog from Claude, ChatGPT, or a terminal CLI?",
    a: "Yes. InboxHog ships a hosted OAuth 2.1 Remote MCP server (https://inboxhog.com/api/mcp) with 8 tools plus the zero-dependency npx inboxhog CLI. LinkDM does not ship an MCP server or CLI.",
  },
  {
    q: "How does InboxHog keep AI replies on-brand?",
    a: "New automations default to Draft & Approve so you inspect replies before sending. The AI Closer only shares URLs from your explicit allowlist and pauses automatically whenever you reply manually on a thread.",
  },
];

export default function CompareLinkDMPage() {
  return (
    <div className="min-h-screen bg-[#F8F9FB]">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: serializeJsonLd(
            buildBofuCompareGraph({
              slug: "linkdm",
              headline: "InboxHog vs LinkDM (2026): Reel Scheduling, AI Closer & Remote MCP",
              description:
                "Honest comparison of InboxHog and LinkDM across Instagram comment-to-DM automation, Reel scheduling, AI reply safety, MCP, and self-hosting.",
              breadcrumbLabel: "InboxHog vs LinkDM",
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
              <img src="/logos/linkdm.webp" alt="LinkDM" className="h-full w-full rounded-md object-contain" />
            </span>
          </div>
          <h1 className="font-display mx-auto mt-4 max-w-3xl text-[clamp(2.2rem,4.6vw,3.6rem)] font-semibold leading-[1.06] tracking-[-0.035em] text-[#0B0D12]">
            InboxHog vs{" "}
            <span className="font-editorial-serif font-normal italic text-[#1D4ED8]">
              LinkDM
            </span>
          </h1>
          <p className="mx-auto mt-4 max-w-2xl text-base leading-relaxed text-[#525866]">
            LinkDM focuses on sending one link when someone comments. InboxHog combines direct Instagram Reel scheduling, keyword DMs, Draft &amp; Approve AI replies, Remote MCP tools, and free GNU AGPL-3.0 self-hosting in one workspace.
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
              href="/mcp"
              className="inline-flex h-11 items-center rounded-full border border-[#D0D5DD] bg-white px-6 text-sm font-semibold text-[#0B0D12] transition hover:bg-[#F4F8FF]"
            >
              Explore MCP server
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
                  <th className="px-5 py-3.5 text-center">LinkDM</th>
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
                      {f.linkdm ? (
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
          <Link href="/compare/manychat" className="hover:underline">Compare vs ManyChat →</Link>
          <Link href="/compare/open-source-manychat-alternative" className="hover:underline">Open-source alternative →</Link>
          <Link href="/pricing" className="hover:underline">See Cloud &amp; self-host pricing →</Link>
        </div>
      </main>

      <EditorialFooter />
    </div>
  );
}
