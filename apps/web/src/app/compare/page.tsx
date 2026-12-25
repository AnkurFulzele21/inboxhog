import type { Metadata } from "next";
import { PublicHeader } from "@/components/public/PublicHeader";
import { ComparePageClient } from "@/components/public/ComparePageClient";
import { EditorialFooter } from "@/components/landing/EditorialFooter";
import { FounderHelpPill } from "@/components/public/FounderHelpPill";
import { buildCompareGraph, serializeJsonLd } from "@/lib/seo-schema";

export const metadata: Metadata = {
  title: "Compare InboxHog vs Alternatives",
  description:
    "Compare InboxHog honestly against ManyChat, LinkDM, InstantDM, Inrō, and CreatorFlow — pricing, unlimited contacts, AI closer agents, Remote MCP, CLI, and open-source self-hosting.",
  alternates: {
    canonical: "/compare",
  },
  openGraph: {
    type: "article",
    locale: "en_US",
    url: "https://inboxhog.com/compare",
    siteName: "InboxHog",
    title: "Compare InboxHog vs Alternatives — InboxHog",
    description:
      "Honest feature, pricing, and architecture comparison: InboxHog vs ManyChat, LinkDM, InstantDM, Inrō, and CreatorFlow.",
    images: [
      {
        url: "/brand/inboxhog-og.png",
        width: 1200,
        height: 630,
        alt: "Compare InboxHog vs ManyChat and Instagram DM Alternatives",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "Compare InboxHog vs Alternatives — InboxHog",
    description:
      "Honest comparison against ManyChat, LinkDM, InstantDM, Inrō, and CreatorFlow — pricing, MCP, CLI, and self-hosting.",
    images: ["/brand/inboxhog-og.png"],
  },
};

export default function ComparePage() {
  return (
    <div className="min-h-screen bg-[#F8F9FB]">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: serializeJsonLd(buildCompareGraph()) }}
      />
      <PublicHeader showSearch={false} />
      <main>
        <ComparePageClient />
      </main>
      <EditorialFooter />
      <FounderHelpPill />
    </div>
  );
}
