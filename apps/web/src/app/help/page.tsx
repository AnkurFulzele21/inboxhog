import type { Metadata } from "next";
import { PublicHeader } from "@/components/public/PublicHeader";
import { HelpCenterClient } from "@/components/public/HelpCenterClient";
import { EditorialFooter } from "@/components/landing/EditorialFooter";

export const metadata: Metadata = {
  title: "Help Center — InboxHog",
  description:
    "Plain-English guides for connecting Instagram, 3-field Playbooks, Reel scheduling, AI guardrails, Realtime Inbox, CLI, MCP, and self-hosting.",
};

export default function HelpPage() {
  return (
    <div className="min-h-screen bg-white">
      <PublicHeader />
      <main>
        <HelpCenterClient />
      </main>
      <EditorialFooter />
    </div>
  );
}
