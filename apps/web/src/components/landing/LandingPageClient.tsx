"use client";

import { MotionConfig } from "motion/react";
import { SmoothScrollProvider } from "@/components/landing/SmoothScrollProvider";
import { OpeningCurtain } from "@/components/landing/OpeningCurtain";
import { FloatingNav } from "@/components/landing/FloatingNav";
import { ScrollInsetHero } from "@/components/landing/ScrollInsetHero";
import { PhoneJourneySection } from "@/components/landing/PhoneJourneySection";
import { DreamMachineGrid } from "@/components/landing/DreamMachineGrid";
import { TurnItOnTimeline } from "@/components/landing/TurnItOnTimeline";
import { WorkflowMasonry } from "@/components/landing/WorkflowMasonry";
import { FannedProductCards } from "@/components/landing/FannedProductCards";
import { PricingSection } from "@/components/landing/PricingSection";
import { FaqAccordion } from "@/components/landing/FaqAccordion";
import { EditorialFooter } from "@/components/landing/EditorialFooter";

export function LandingPageClient() {
  return (
    <MotionConfig reducedMotion="user">
      <SmoothScrollProvider>
        <div className="min-h-screen bg-white text-[#0B0D12]">
          <OpeningCurtain />
          <FloatingNav />
          <main>
            <ScrollInsetHero />
            <PhoneJourneySection />
            <DreamMachineGrid />
            <TurnItOnTimeline />
            <WorkflowMasonry />
            {/* Shared luminous ice-blue wash spanning Fanned Cards into Pricing (Fruitful frame 28) */}
            <div
              style={{
                background:
                  "linear-gradient(180deg, #FFFFFF 0%, #FFFFFF 16%, #DCEBF8 36%, #E4F0FB 86%, #DCEBF8 100%)",
              }}
            >
              <FannedProductCards />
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
