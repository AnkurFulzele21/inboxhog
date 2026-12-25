"use client";

import { MotionConfig } from "motion/react";
import { SmoothScrollProvider } from "@/components/landing/SmoothScrollProvider";
import { FloatingNav } from "@/components/landing/FloatingNav";
import { ScrollInsetHero } from "@/components/landing/ScrollInsetHero";
import { ProductVideoShowcase } from "@/components/landing/ProductVideoShowcase";
import { WhoIsItForSection } from "@/components/landing/WhoIsItForSection";
import { SeeInActionSection } from "@/components/landing/SeeInActionSection";
import { HowItWorksThreeSteps } from "@/components/landing/HowItWorksThreeSteps";
import { SafetyAndOutcomeBento } from "@/components/landing/SafetyAndOutcomeBento";
import { DeveloperAgentBand } from "@/components/landing/DeveloperAgentBand";
import { PricingSection } from "@/components/landing/PricingSection";
import { FaqAccordion } from "@/components/landing/FaqAccordion";
import { EditorialFooter } from "@/components/landing/EditorialFooter";

export function LandingPageClient() {
  return (
    <MotionConfig reducedMotion="user">
      <SmoothScrollProvider>
        <div className="min-h-screen bg-white text-[#0B0D12]">
          <FloatingNav />
          <main>
            <ScrollInsetHero />
            <ProductVideoShowcase />
            <WhoIsItForSection />
            <SeeInActionSection />
            <HowItWorksThreeSteps />
            <SafetyAndOutcomeBento />
            <DeveloperAgentBand />
            <div
              style={{
                background:
                  "linear-gradient(180deg, #FFFFFF 0%, #EFF6FF 24%, #E4F0FB 82%, #DCEBF8 100%)",
              }}
            >
              <PricingSection />
            </div>
            <FaqAccordion />
          </main>
          <EditorialFooter />
        </div>
      </SmoothScrollProvider>
    </MotionConfig>
  );
}
