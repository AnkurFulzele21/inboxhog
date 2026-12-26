import type { Metadata } from "next";
import { PublicHeader } from "@/components/public/PublicHeader";
import { ApiDocsClient } from "@/components/public/ApiDocsClient";
import { EditorialFooter } from "@/components/landing/EditorialFooter";
import { buildDocsGraph, serializeJsonLd } from "@/lib/seo-schema";

export const metadata: Metadata = {
  title: "Docs & API Reference",
  description:
    "Developer docs for InboxHog REST API v1, 8-tool OAuth 2.1 Remote MCP server, npx inboxhog CLI, signed webhooks, and Docker self-hosting.",
  alternates: {
    canonical: "/docs",
  },
  openGraph: {
    type: "article",
    locale: "en_US",
    url: "https://inboxhog.com/docs",
    siteName: "InboxHog",
    title: "Docs & API Reference — InboxHog",
    description:
      "REST API v1, OAuth 2.1 Remote MCP server with 8 tools, npx inboxhog CLI, signed webhooks, and Docker Compose self-hosting guide.",
    images: [
      {
        url: "/brand/inboxhog-og.png",
        width: 1200,
        height: 630,
        alt: "InboxHog API, Remote MCP & Self-Hosting Documentation",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "Docs & API Reference — InboxHog",
    description:
      "REST API v1, 8-tool Remote MCP server, CLI, signed webhooks, and Docker Compose self-hosting documentation.",
    images: ["/brand/inboxhog-og.png"],
  },
};

export default function DocsPage() {
  return (
    <div className="min-h-screen bg-white">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: serializeJsonLd(buildDocsGraph()) }}
      />
      <PublicHeader />
      <main>
        <ApiDocsClient />
      </main>
      <EditorialFooter />
    </div>
  );
}
