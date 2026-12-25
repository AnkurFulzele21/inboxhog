import type { Metadata } from "next";
import { LandingPageClient } from "@/components/landing/LandingPageClient";
import { FounderHelpPill } from "@/components/public/FounderHelpPill";
import { buildHomeGraph, serializeJsonLd } from "@/lib/seo-schema";

export const metadata: Metadata = {
  title: {
    absolute: "InboxHog — The Agentic Social Media Scheduling & Inbound Platform",
  },
  description:
    "The agentic social media scheduling & inbound platform with Instagram DM automation. Schedule Reels, run Comment-to-DM flows, and close leads from Web Studio, CLI, or AI agents (Claude, ChatGPT, Antigravity) — 80% cheaper than ManyChat, from $29/mo.",
  alternates: {
    canonical: "/",
  },
  openGraph: {
    type: "website",
    locale: "en_US",
    url: "https://inboxhog.com/",
    siteName: "InboxHog",
    title: "InboxHog — The Agentic Social Media Scheduling & Inbound Platform",
    description:
      "The agentic social media scheduling & inbound platform for Instagram DM automation, Reel publishing, and AI lead closing. Web Studio, CLI & 8 Remote MCP tools with flat pricing.",
    images: [
      {
        url: "/brand/inboxhog-og.png",
        width: 1200,
        height: 630,
        alt: "InboxHog — The Agentic Social Media Scheduling & Inbound Platform",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "InboxHog — The Agentic Social Media Scheduling & Inbound Platform",
    description:
      "The agentic social media scheduling & inbound platform for Instagram DM automation. Schedule Reels, convert comments into DM leads, and operate from Web, CLI, or Remote MCP.",
    images: ["/brand/inboxhog-og.png"],
  },
};

export default function HomePage() {
  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: serializeJsonLd(buildHomeGraph()) }}
      />
      <LandingPageClient />
      <FounderHelpPill />
    </>
  );
}
