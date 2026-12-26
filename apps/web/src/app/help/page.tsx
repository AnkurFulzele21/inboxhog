import type { Metadata } from "next";
import { PublicHeader } from "@/components/public/PublicHeader";
import { HelpCenterClient } from "@/components/public/HelpCenterClient";
import { EditorialFooter } from "@/components/landing/EditorialFooter";
import { buildHelpGraph, serializeJsonLd } from "@/lib/seo-schema";

export const metadata: Metadata = {
  title: "Help Center",
  description:
    "Plain-English guides for connecting Instagram, multi-step Automations, Reel scheduling, AI URL whitelist guardrails, Realtime Inbox, CLI, Remote MCP, and Docker self-hosting.",
  alternates: {
    canonical: "/help",
  },
  openGraph: {
    type: "article",
    locale: "en_US",
    url: "https://inboxhog.com/help",
    siteName: "InboxHog",
    title: "Help Center — InboxHog",
    description:
      "Step-by-step setup guides for Meta Instagram OAuth, multi-step Comment-to-DM Automations, direct R2 Reel scheduling, CLI, and Remote MCP.",
    images: [
      {
        url: "/brand/inboxhog-og.png",
        width: 1200,
        height: 630,
        alt: "InboxHog Help Center",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "Help Center — InboxHog",
    description:
      "Guides for connecting Instagram, Automations, Reel scheduling, AI guardrails, CLI, and Remote MCP.",
    images: ["/brand/inboxhog-og.png"],
  },
};

export default function HelpPage() {
  return (
    <div className="min-h-screen bg-white">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: serializeJsonLd(buildHelpGraph()) }}
      />
      <PublicHeader />
      <main>
        <HelpCenterClient />
      </main>
      <EditorialFooter />
    </div>
  );
}
