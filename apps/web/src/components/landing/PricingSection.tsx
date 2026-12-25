"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  INBOXHOG_PRICING_PLANS,
  PricingComponent,
  type BillingCycle,
} from "@/components/ui/pricing-card";

/**
 * Homepage pricing showcase powered by InboxHog's Monid Cobalt Clean
 * light-mode PricingComponent — matching /pricing identically.
 */
export function PricingSection() {
  const router = useRouter();
  const [billingCycle, setBillingCycle] = useState<BillingCycle>("annually");

  const handlePlanSelect = (planId: string, cycle: BillingCycle) => {
    router.push(
      `/login?mode=signup&plan=${encodeURIComponent(planId)}&cycle=${encodeURIComponent(cycle)}`
    );
  };

  return (
    <section id="pricing" className="bg-transparent py-16 md:py-24">
      <PricingComponent
        plans={INBOXHOG_PRICING_PLANS}
        billingCycle={billingCycle}
        onCycleChange={setBillingCycle}
        onPlanSelect={handlePlanSelect}
        heading={
          <>
            Build your growth engine now.
            <span className="block font-editorial-serif font-normal italic text-[#1D4ED8]">
              Start for free.
            </span>
          </>
        }
        subheading="Flat pricing with unlimited contacts on every tier — 7-day Cloud trial or self-host free forever under GNU AGPL-3.0."
      />
    </section>
  );
}
