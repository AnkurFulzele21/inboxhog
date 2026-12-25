"use client";

import { useRouter } from "next/navigation";
import {
  INBOXHOG_PRICING_PLANS,
  PricingComponent,
} from "@/components/ui/pricing-card";
import { trackAnalyticsEvent } from "@/lib/analytics";

/**
 * Homepage pricing showcase powered by InboxHog's Monid Cobalt Clean
 * light-mode PricingComponent — matching /pricing identically.
 */
export function PricingSection() {
  const router = useRouter();

  const handlePlanSelect = (planId: string, cycle: "monthly" | "annually") => {
    trackAnalyticsEvent("plan_selected", { plan: planId, cycle, source: "home" });
    router.push(
      `/login?mode=signup&plan=${encodeURIComponent(planId)}&cycle=${encodeURIComponent(cycle)}`
    );
  };

  return (
    <section id="pricing" className="bg-transparent py-16 md:py-24">
      <PricingComponent
        plans={INBOXHOG_PRICING_PLANS}
        showSelfHostBanner={false}
        onPlanSelect={handlePlanSelect}
        heading={
          <>
            Build your growth engine now.
            <span className="block font-editorial-serif font-normal italic text-[#1D4ED8]">
              Start your 7-day trial.
            </span>
          </>
        }
        subheading="Simple flat pricing with unlimited contacts on every tier — start with a 7-day free trial."
      />
    </section>
  );
}
