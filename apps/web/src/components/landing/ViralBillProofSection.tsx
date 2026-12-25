"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import { motion, useReducedMotion } from "motion/react";
import { ArrowRight, Play } from "@phosphor-icons/react";

const EDITORIAL_EASE: [number, number, number, number] = [0.22, 1, 0.36, 1];

/**
 * Illustrative published contact-tier pricing comparison for legacy DM tools
 * vs. InboxHog Pro's flat $79/mo (unlimited contacts, zero viral overage).
 */
function estimateTieredCompetitorMonthly(contacts: number): number {
  if (contacts <= 5_000) return 45;
  if (contacts <= 10_000) return 65;
  if (contacts <= 15_000) return 95;
  if (contacts <= 25_000) return 145;
  if (contacts <= 50_000) return 235;
  if (contacts <= 75_000) return 395;
  return 595;
}

export function ViralBillProofSection() {
  const prefersReducedMotion = useReducedMotion();
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [playing, setPlaying] = useState(false);
  const [contacts, setContacts] = useState(25_000);

  const inboxHogPro = 79;
  const legacyMonthly = estimateTieredCompetitorMonthly(contacts);
  const maxBar = 610;
  const annualSavings = Math.max(0, (legacyMonthly - inboxHogPro) * 12);

  const handleStartVideo = () => {
    const el = videoRef.current;
    if (!el) return;
    setPlaying(true);
    void el.play().catch(() => {
      // Native controls remain available if autoplay is blocked.
    });
  };

  return (
    <section
      id="proof"
      className="relative overflow-x-clip bg-white px-4 pb-16 pt-16 sm:px-6 md:px-8 md:pb-24 md:pt-24"
    >
      <div className="mx-auto max-w-[1160px]">
        {/* Part A — Real 30s Product Outcome Video */}
        <motion.div
          initial={prefersReducedMotion ? false : { opacity: 0, y: 18 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.2 }}
          transition={{ duration: 0.55, ease: EDITORIAL_EASE }}
          className="mx-auto max-w-3xl text-center"
        >
          <p className="font-sans text-sm font-medium text-[#1D4ED8]">
            Watch the live product
          </p>
          <h2 className="font-display mt-3 text-[2.05rem] font-semibold leading-[1.06] tracking-[-0.035em] text-[#0B0D12] [text-wrap:balance] sm:text-[2.75rem] lg:text-[3.35rem]">
            See InboxHog turn a Reel into leads in{" "}
            <span className="font-editorial-serif font-normal italic text-[#1D4ED8]">
              30 seconds.
            </span>
          </h2>
          <p className="mx-auto mt-3.5 max-w-xl text-[1rem] leading-[1.6] text-[#525866]">
            Real dashboard, real follow-gate DM flow, real visual Reel calendar — zero slides or mockups.
          </p>
        </motion.div>

        <motion.div
          initial={prefersReducedMotion ? false : { opacity: 0, y: 24 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.15 }}
          transition={{ duration: 0.6, delay: 0.08, ease: EDITORIAL_EASE }}
          className="relative mx-auto mt-9 max-w-[1040px] overflow-hidden rounded-[24px] border border-[#DBEAFE] bg-[#F4F8FF] p-2 shadow-[0_28px_72px_-24px_rgba(11,19,43,0.22)] sm:mt-11 sm:rounded-[30px] sm:p-3"
        >
          <div className="relative aspect-video w-full overflow-hidden rounded-[18px] bg-[#0B132B] sm:rounded-[22px]">
            <video
              ref={videoRef}
              src="/videos/inboxhog-demo.mp4"
              poster="/videos/inboxhog-demo-poster.jpg"
              controls={playing}
              playsInline
              preload="metadata"
              onPlay={() => setPlaying(true)}
              onEnded={() => setPlaying(false)}
              className="h-full w-full object-cover"
            >
              Your browser does not support embedded video playback.
            </video>

            {!playing && (
              <button
                type="button"
                onClick={handleStartVideo}
                aria-label="Play 30-second InboxHog product walkthrough"
                className="group absolute inset-0 flex items-center justify-center bg-[#0B132B]/18 transition-colors hover:bg-[#0B132B]/28 focus-visible:outline-2 focus-visible:outline-offset-[-4px] focus-visible:outline-white"
              >
                <span className="flex h-16 w-16 items-center justify-center rounded-full bg-white text-[#1D4ED8] shadow-[0_14px_40px_rgba(11,19,43,0.34)] transition-transform duration-200 group-hover:scale-105 sm:h-20 sm:w-20">
                  <Play className="ml-1 h-7 w-7 sm:h-8 sm:w-8" weight="fill" />
                </span>
              </button>
            )}
          </div>
        </motion.div>

        {/* Part B — ManyChat Viral-Bill Proof Calculator */}
        <div className="mt-16 border-t border-[#E4ECFA] pt-14 md:mt-24 md:pt-20">
          <div className="grid items-center gap-10 lg:grid-cols-12 lg:gap-14">
            <div className="lg:col-span-5">
              <p className="font-sans text-sm font-medium text-[#1D4ED8]">
                Zero contact tax
              </p>
              <h3 className="font-display mt-2.5 text-[1.85rem] font-semibold leading-[1.08] tracking-[-0.03em] text-[#0B0D12] [text-wrap:balance] sm:text-[2.4rem]">
                Stop getting penalized when a Reel goes viral.
              </h3>
              <p className="mt-3.5 text-[1rem] leading-[1.6] text-[#525866]">
                Legacy DM tools raise your bill every time your audience grows. InboxHog stays flat with unlimited contacts on every tier.
              </p>

              <div className="mt-7">
                <div className="flex items-baseline justify-between gap-3">
                  <label
                    htmlFor="viral-contacts-slider"
                    className="text-sm font-medium text-[#0B0D12]"
                  >
                    Active Instagram contacts
                  </label>
                  <span className="font-display text-xl font-semibold text-[#1D4ED8] tabular-nums">
                    {contacts.toLocaleString("en-US")}
                  </span>
                </div>
                <input
                  id="viral-contacts-slider"
                  type="range"
                  min={5_000}
                  max={100_000}
                  step={5_000}
                  value={contacts}
                  onChange={(e) => setContacts(Number(e.target.value))}
                  className="mt-3.5 h-2 w-full cursor-pointer appearance-none rounded-full bg-[#DCE6F7] accent-[#1D4ED8]"
                />
                <div className="mt-2 flex justify-between text-xs font-medium text-[#64748B] tabular-nums">
                  <span>5,000</span>
                  <span>50,000</span>
                  <span>100,000</span>
                </div>
              </div>

              <div className="mt-6 flex flex-wrap items-center gap-4">
                <Link
                  href="/compare"
                  className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#1D4ED8] hover:underline"
                >
                  See full ManyChat comparison
                  <ArrowRight className="h-4 w-4" weight="bold" />
                </Link>
              </div>
            </div>

            <div className="space-y-6 rounded-[26px] border border-[#E4ECFA] bg-[#F4F8FF]/70 p-6 sm:p-9 lg:col-span-7">
              {/* InboxHog Bar */}
              <div>
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <div>
                    <span className="font-display text-lg font-semibold text-[#0B0D12]">
                      InboxHog Pro
                    </span>
                    <span className="ml-2.5 text-sm text-[#525866]">
                      Flat · Unlimited contacts
                    </span>
                  </div>
                  <span className="font-display text-2xl font-semibold text-[#1D4ED8] tabular-nums">
                    $79/mo
                  </span>
                </div>
                <div className="mt-3 h-4 w-full overflow-hidden rounded-full bg-white ring-1 ring-[#DCE6F7]">
                  <motion.div
                    initial={false}
                    animate={{ width: `${Math.max(12, Math.round((inboxHogPro / maxBar) * 100))}%` }}
                    transition={{ type: "spring", stiffness: 260, damping: 28 }}
                    className="h-full rounded-full bg-[#1D4ED8]"
                  />
                </div>
              </div>

              {/* Legacy Contact-Tiered Bar */}
              <div>
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <div>
                    <span className="font-display text-lg font-semibold text-[#0B0D12]">
                      ManyChat / Contact-tiered tools
                    </span>
                    <span className="ml-2.5 text-sm text-[#525866]">
                      Scales with every follower
                    </span>
                  </div>
                  <span className="font-display text-2xl font-semibold text-[#0B0D12] tabular-nums">
                    ${legacyMonthly}/mo
                  </span>
                </div>
                <div className="mt-3 h-4 w-full overflow-hidden rounded-full bg-white ring-1 ring-[#DCE6F7]">
                  <motion.div
                    initial={false}
                    animate={{ width: `${Math.max(12, Math.round((legacyMonthly / maxBar) * 100))}%` }}
                    transition={{ type: "spring", stiffness: 260, damping: 28 }}
                    className="h-full rounded-full bg-[#CBD5E1]"
                  />
                </div>
              </div>

              {/* Savings Summary */}
              <div className="flex flex-wrap items-baseline justify-between gap-4 border-t border-[#DCE6F7] pt-5">
                <div>
                  <p className="text-sm text-[#525866]">
                    Estimated savings at {contacts.toLocaleString("en-US")} contacts
                  </p>
                  <p className="mt-0.5 font-display text-3xl font-semibold tracking-[-0.03em] text-[#0B0D12] tabular-nums sm:text-4xl">
                    ${annualSavings.toLocaleString("en-US")}
                    <span className="ml-1.5 font-sans text-base font-medium text-[#525866]">
                      saved / year
                    </span>
                  </p>
                </div>
                <Link
                  href="/login?mode=signup&plan=pro"
                  className="inline-flex h-11 items-center justify-center gap-2 rounded-full bg-[#1D4ED8] px-5 text-sm font-semibold text-white shadow-[0_8px_22px_rgba(29,78,216,0.22)] transition-colors hover:bg-[#1E40AF]"
                >
                  Lock in flat pricing
                  <ArrowRight className="h-4 w-4" weight="bold" />
                </Link>
              </div>

              <p className="text-xs text-[#64748B]">
                Illustrative estimate based on published contact-tier pricing. Actual competitor bills vary by plan and add-ons.
              </p>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
