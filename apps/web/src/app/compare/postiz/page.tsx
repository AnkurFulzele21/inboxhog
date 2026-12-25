import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, Check, X } from "lucide-react";
import { PublicHeader } from "@/components/public/PublicHeader";
import { EditorialFooter } from "@/components/landing/EditorialFooter";
import { buildBofuCompareGraph, serializeJsonLd } from "@/lib/seo-schema";

export const metadata: Metadata = {
  title: "InboxHog vs Postiz (2026) — Agentic Instagram Scheduling + Inbound DM Closer",
  description:
    "Compare InboxHog vs Postiz honestly: Postiz excels at multi-network publishing while InboxHog turns every Instagram Reel into qualified DM leads with Comment-to-DM, Follow-Gate, AI Closer, CLI & Remote MCP.",
  alternates: { canonical: "/compare/postiz" },
  openGraph: {
    type: "article",
    locale: "en_US",
    url: "https://inboxhog.com/compare/postiz",
    siteName: "InboxHog",
    title: "InboxHog vs Postiz (2026) — Agentic Scheduling + Inbound DM Closer",
    description:
      "Postiz schedules across 20+ networks. InboxHog owns the full Instagram Reel-to-Revenue loop with Comment-to-DM automations, AI Closer & Remote MCP.",
    images: [{ url: "/brand/inboxhog-og.png", width: 1200, height: 630, alt: "InboxHog vs Postiz" }],
  },
  twitter: {
    card: "summary_large_image",
    title: "InboxHog vs Postiz (2026) — Scheduling + Inbound DM Closer",
    description:
      "When to choose Postiz, when to choose InboxHog, and how creators run both together.",
    images: ["/brand/inboxhog-og.png"],
  },
};

const MATRIX = [
  { name: "Direct Instagram Reel scheduling & calendar", inboxhog: true, postiz: true },
  { name: "Comment-to-DM keyword automations & button flows", inboxhog: true, postiz: false },
  { name: "Follow-Gate checks & email capture inside DMs", inboxhog: true, postiz: false },
  { name: "AI Closer with Approved URL Whitelist guardrail", inboxhog: true, postiz: false },
  { name: "Realtime Instagram Inbox + human echo auto-pause", inboxhog: true, postiz: false },
  { name: "Agent-first CLI & Remote OAuth 2.1 MCP server", inboxhog: true, postiz: true },
  { name: "Open-source self-hosting (GNU AGPL-3.0)", inboxhog: true, postiz: true },
  { name: "Multi-network publishing (X, LinkedIn, TikTok, YouTube, Reddit)", inboxhog: false, postiz: true },
];

const FAQS = [
  {
    q: "Should I pick InboxHog or Postiz?",
    a: "Choose Postiz if your priority is cross-posting to 10+ social networks (X, LinkedIn, TikTok, YouTube, Reddit). Choose InboxHog if Instagram Reels are your main growth channel and you want publishing plus inbound Comment-to-DM automation, Follow-Gate, email capture, and an AI Closer in one place.",
  },
  {
    q: "Can creators and agencies use InboxHog and Postiz together?",
    a: "Yes — many agentic builders schedule multi-channel posts with Postiz and run Instagram Reel publishing + inbound DM conversion through InboxHog (both expose MCP servers so Claude, ChatGPT, or Antigravity can orchestrate them side by side).",
  },
  {
    q: "Does InboxHog include flat pricing with unlimited contacts?",
    a: "Yes. Every InboxHog Cloud tier (Starter $29/mo, Pro $79/mo, Agency $199/mo) includes unlimited captured leads with zero contact overage fees — and self-hosting via Docker is free forever under GNU AGPL-3.0.",
  },
];

export default function ComparePostizPage() {
  return (
    <div className="min-h-screen bg-[#F8F9FB]">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: serializeJsonLd(
            buildBofuCompareGraph({
              slug: "postiz",
              headline: "InboxHog vs Postiz (2026): Agentic Instagram Scheduling & Inbound DM Closer",
              description:
                "Honest comparison of InboxHog and Postiz across social scheduling, Comment-to-DM automation, AI Closer, CLI, Remote MCP, and self-hosting.",
              breadcrumbLabel: "InboxHog vs Postiz",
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
            <span className="flex h-11 w-11 items-center justify-center rounded-2xl border border-[#E4E7EC] bg-white p-1.5 shadow-[0_6px_16px_rgba(11,13,18,0.06)]">
              <img src="/logos/postiz.webp" alt="Postiz" className="h-full w-full rounded-md object-contain" />
            </span>
          </div>
          <h1 className="font-display mx-auto mt-4 max-w-3xl text-[clamp(2.2rem,4.6vw,3.6rem)] font-semibold leading-[1.06] tracking-[-0.035em] text-[#0B0D12]">
            InboxHog vs{" "}
            <span className="font-editorial-serif font-normal italic text-[#1D4ED8]">
              Postiz
            </span>
          </h1>
          <p className="mx-auto mt-4 max-w-2xl text-base leading-relaxed text-[#525866]">
            We love Postiz for multi-network scheduling. InboxHog takes the same agentic, open-source philosophy and applies it to the full Instagram inbound loop: schedule the Reel, catch every comment, and close qualified leads in DMs.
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
              href="/docs#mcp"
              className="inline-flex h-11 items-center rounded-full border border-[#D0D5DD] bg-white px-6 text-sm font-semibold text-[#0B0D12] transition hover:bg-[#F4F8FF]"
            >
              Explore Remote MCP
            </Link>
          </div>
        </div>

        {/* Two-card summary */}
        <section className="mt-14 grid gap-5 md:grid-cols-2">
          <div className="rounded-2xl border border-[#BFDBFE] bg-white p-6 shadow-[0_10px_30px_-18px_rgba(29,78,216,0.22)]">
            <p className="text-xs font-semibold text-[#1D4ED8]">Best for Instagram revenue</p>
            <h2 className="font-display mt-1.5 text-xl font-semibold text-[#0B0D12]">
              When to choose InboxHog
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-[#525866]">
              You want one clean tool that publishes your Reels AND turns comments into emails, booked calls, and sales via interactive DM buttons, Follow-Gate checks, a safe AI Closer, and a realtime Inbox.
            </p>
          </div>
          <div className="rounded-2xl border border-[#E4E7EC] bg-white p-6">
            <p className="text-xs font-semibold text-[#667085]">Best for multi-channel reach</p>
            <h2 className="font-display mt-1.5 text-xl font-semibold text-[#0B0D12]">
              When to choose Postiz
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-[#525866]">
              You publish across X, LinkedIn, TikTok, YouTube, Pinterest, Threads, and Reddit from one calendar and handle DMs or lead qualification elsewhere.
            </p>
          </div>
        </section>

        {/* Capability table */}
        <section className="mt-14">
          <h2 className="font-display text-2xl font-semibold tracking-[-0.025em] text-[#0B0D12]">
            Capability comparison
          </h2>
          <div className="mt-5 overflow-x-auto rounded-2xl border border-[#E4E7EC] bg-white shadow-[0_8px_30px_rgba(11,13,18,0.04)]">
            <table className="w-full min-w-[520px] text-left text-sm">
              <thead>
                <tr className="border-b border-[#E4E7EC] bg-[#F8FAFC] text-xs font-semibold text-[#475569]">
                  <th className="px-5 py-3.5">Capability</th>
                  <th className="bg-[#EFF6FF] px-5 py-3.5 text-center text-[#1D4ED8]">InboxHog</th>
                  <th className="px-5 py-3.5 text-center">Postiz</th>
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
                      {f.postiz ? (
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
