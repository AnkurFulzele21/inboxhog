import type { Metadata } from "next";
import { LandingPageClient } from "@/components/landing/LandingPageClient";
import { buildHomeGraph, serializeJsonLd } from "@/lib/seo-schema";

export const metadata: Metadata = {
  title: {
    absolute: "InboxHog: The Agentic Instagram Scheduling & DM Platform",
  },
  description:
    "InboxHog is the agentic Instagram scheduling and DM automation platform: schedule Reels, automate Comment-to-DM flows, and close leads via Web, CLI, or MCP.",
  alternates: {
    canonical: "/",
  },
  openGraph: {
    type: "website",
    locale: "en_US",
    url: "https://inboxhog.com/",
    siteName: "InboxHog",
    title: "InboxHog: The Agentic Instagram Scheduling & DM Platform",
    description:
      "InboxHog is the agentic Instagram scheduling and DM automation platform: schedule Reels, automate Comment-to-DM flows, and close leads via Web, CLI, or MCP.",
    images: [
      {
        url: "/brand/inboxhog-og.png",
        width: 1200,
        height: 630,
        alt: "InboxHog: The Agentic Instagram Scheduling & DM Platform",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "InboxHog: The Agentic Instagram Scheduling & DM Platform",
    description:
      "Schedule Reels, automate Comment-to-DM flows, and close leads via Web, CLI, or Remote MCP.",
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
