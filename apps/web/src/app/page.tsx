import type { Metadata } from "next";
import { LandingPageClient } from "@/components/landing/LandingPageClient";
import { FounderHelpPill } from "@/components/public/FounderHelpPill";
import { buildHomeGraph, serializeJsonLd } from "@/lib/seo-schema";

export const metadata: Metadata = {
  title: {
    absolute: "InboxHog — Run Instagram Reels & DMs on Autopilot with AI Agents",
  },
  description:
    "Run your Instagram Reels, Comment-to-DM automations, and AI lead closing on autopilot from Web Studio, CLI, or Claude & ChatGPT — with Draft & Approve safety and unlimited contacts.",
  alternates: {
    canonical: "/",
  },
  openGraph: {
    type: "website",
    locale: "en_US",
    url: "https://inboxhog.com/",
    siteName: "InboxHog",
    title: "InboxHog — Run Instagram Reels & DMs on Autopilot with AI Agents",
    description:
      "Schedule Reels, catch every comment, and turn Instagram DMs into qualified leads from Web Studio, CLI, or Claude & ChatGPT.",
    images: [
      {
        url: "/brand/inboxhog-og.png",
        width: 1200,
        height: 630,
        alt: "InboxHog — Run Instagram Reels & DMs on Autopilot with AI Agents",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "InboxHog — Run Instagram Reels & DMs on Autopilot with AI Agents",
    description:
      "Schedule Reels, automate Comment-to-DM flows, and close leads via Web Studio, CLI, or Remote MCP.",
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
