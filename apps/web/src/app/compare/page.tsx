import type { Metadata } from "next";
import { PublicHeader } from "@/components/public/PublicHeader";
import { ComparePageClient } from "@/components/public/ComparePageClient";
import { EditorialFooter } from "@/components/landing/EditorialFooter";

export const metadata: Metadata = {
  title: "Compare InboxHog vs Alternatives",
  description:
    "Compare InboxHog honestly against ManyChat, LinkDM, InstantDM, Inrō, and CreatorFlow — pricing, AI agents, MCP, CLI, and switching guides.",
};

export default function ComparePage() {
  return (
    <div className="min-h-screen bg-[#F8F9FB]">
      <PublicHeader />
      <main>
        <ComparePageClient />
      </main>
      <EditorialFooter />
    </div>
  );
}
