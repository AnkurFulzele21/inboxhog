import type { Metadata } from "next";
import { PublicHeader } from "@/components/public/PublicHeader";
import { PricingCalculatorClient } from "@/components/public/PricingCalculatorClient";
import { EditorialFooter } from "@/components/landing/EditorialFooter";

export const metadata: Metadata = {
  title: "Pricing — InboxHog",
  description:
    "Flat monthly Instagram Reel & AI DM automation pricing with unlimited contacts — or self-host free forever under GNU AGPL-3.0.",
};

export default function PricingPage() {
  return (
    <div className="min-h-screen bg-[#F8F9FB]">
      <PublicHeader />
      <main>
        <PricingCalculatorClient />
      </main>
      <EditorialFooter />
    </div>
  );
}
