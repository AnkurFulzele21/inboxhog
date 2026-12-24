import type { Metadata } from "next";
import { PublicHeader } from "@/components/public/PublicHeader";
import { ApiDocsClient } from "@/components/public/ApiDocsClient";
import { EditorialFooter } from "@/components/landing/EditorialFooter";

export const metadata: Metadata = {
  title: "API, MCP & Open-Source Docs — InboxHog",
  description:
    "Developer documentation for InboxHog REST API v1, Remote MCP server, Static API Keys, CLI, SKILL.md, signed outgoing webhooks, and Docker self-hosting.",
};

export default function DocsPage() {
  return (
    <div className="min-h-screen bg-white">
      <PublicHeader />
      <main>
        <ApiDocsClient />
      </main>
      <EditorialFooter />
    </div>
  );
}
