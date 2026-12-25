import type { Metadata } from "next";
import { PublicHeader } from "@/components/public/PublicHeader";
import { PricingCalculatorClient } from "@/components/public/PricingCalculatorClient";
import { EditorialFooter } from "@/components/landing/EditorialFooter";
import { FounderHelpPill } from "@/components/public/FounderHelpPill";
import { buildPricingGraph, serializeJsonLd } from "@/lib/seo-schema";

export const metadata: Metadata = {
  title: "Pricing",
  description:
    "Flat monthly Instagram Reel & AI DM automation pricing with unlimited contacts — Starter $29/mo, Pro $79/mo, Agency $199/mo, or self-host free forever under GNU AGPL-3.0.",
  alternates: {
    canonical: "/pricing",
  },
  openGraph: {
    type: "website",
    locale: "en_US",
    url: "https://inboxhog.com/pricing",
    siteName: "InboxHog",
    title: "Pricing — InboxHog",
    description:
      "Unlimited contacts and keyword triggers on every tier. Compare InboxHog Cloud plans against ManyChat contact overages or self-host free under GNU AGPL-3.0.",
    images: [
      {
        url: "/brand/inboxhog-og.png",
        width: 1200,
        height: 630,
        alt: "InboxHog Pricing — Unlimited Contacts",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "Pricing — InboxHog",
    description:
      "Flat monthly pricing from $29/mo with unlimited contacts — or self-host free forever under GNU AGPL-3.0.",
    images: ["/brand/inboxhog-og.png"],
  },
};

export default function PricingPage() {
  return (
    <div className="min-h-screen bg-[#F8F9FB]">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: serializeJsonLd(buildPricingGraph()) }}
      />
      <PublicHeader showSearch={false} />
      <main>
        <PricingCalculatorClient />
      </main>
      <EditorialFooter />
      <FounderHelpPill />
    </div>
  );
}
