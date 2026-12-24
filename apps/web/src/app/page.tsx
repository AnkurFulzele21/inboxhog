import type { Metadata } from "next";
import { LandingPageClient } from "@/components/landing/LandingPageClient";
import { buildHomeGraph, serializeJsonLd } from "@/lib/seo-schema";

export const metadata: Metadata = {
  title: {
    absolute: "InboxHog — Open-Source Instagram Reel Scheduler & AI DM Closer",
  },
  description:
    "Open-source ManyChat alternative for Instagram DM automation, direct-to-R2 Reel scheduling, and AI closer agents. Unlimited contacts from $29/mo or self-host free under GNU AGPL-3.0.",
  alternates: {
    canonical: "/",
  },
  openGraph: {
    type: "website",
    locale: "en_US",
    url: "https://inboxhog.com/",
    siteName: "InboxHog",
    title: "InboxHog — Open-Source Instagram Reel Scheduler & AI DM Closer",
    description:
      "Schedule Reels, auto-reply to comments, and close Instagram DMs with AI via Web UI, CLI, or ChatGPT/Claude Remote MCP. Flat pricing, unlimited contacts.",
    images: [
      {
        url: "/brand/inboxhog-og.png",
        width: 1200,
        height: 630,
        alt: "InboxHog — Open-Source Instagram Reel Scheduler & AI DM Closer",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "InboxHog — Open-Source Instagram Reel Scheduler & AI DM Closer",
    description:
      "Open-source ManyChat alternative with 3-field Comment-to-DM Playbooks, direct R2 Reel scheduling, CLI, and 8 Remote MCP tools.",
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
    </>
  );
}
