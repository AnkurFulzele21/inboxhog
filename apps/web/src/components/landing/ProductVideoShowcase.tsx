"use client";

import { useRef, useState } from "react";
import { motion, useReducedMotion } from "motion/react";
import { Play } from "@phosphor-icons/react";

const EDITORIAL_EASE: [number, number, number, number] = [0.22, 1, 0.36, 1];

const PROOF_STATS = [
  { value: "90 sec", label: "Instagram setup via Meta Login" },
  { value: "3–15s", label: "Configurable queued DM delay" },
  { value: "Unlimited", label: "Contacts on every plan" },
  { value: "24/7", label: "AI replies & lead capture" },
] as const;

/**
 * Standalone 30-second product walkthrough showcase + clean proof metrics strip.
 * Zero defensive competitor comparison — lets the live product speak for itself.
 */
export function ProductVideoShowcase() {
  const prefersReducedMotion = useReducedMotion();
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [playing, setPlaying] = useState(false);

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
      id="demo"
      className="relative overflow-x-clip bg-white px-4 pb-16 pt-12 sm:px-6 md:px-8 md:pb-24 md:pt-16"
    >
      <div className="mx-auto max-w-[1160px]">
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
            From Reel to qualified lead in{" "}
            <span className="font-editorial-serif font-normal italic text-[#1D4ED8]">
              30 seconds.
            </span>
          </h2>
          <p className="mx-auto mt-3.5 max-w-xl text-[1rem] leading-[1.6] text-[#525866]">
            Real dashboard, real Follow-Gate DM flow, real visual Reel calendar — zero slides or mockups.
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

        {/* Clean 4-Metric Real Product Strip */}
        <div className="mx-auto mt-8 grid max-w-[1040px] grid-cols-2 gap-3 sm:mt-12 sm:gap-5 md:grid-cols-4 md:gap-6">
          {PROOF_STATS.map((stat) => (
            <div
              key={stat.label}
              className="rounded-2xl border border-[#E4ECFA] bg-[#F4F8FF]/55 px-4 py-4 text-center sm:px-5 sm:py-5"
            >
              <p className="font-display text-2xl font-semibold tracking-[-0.03em] text-[#1D4ED8] tabular-nums sm:text-3xl">
                {stat.value}
              </p>
              <p className="mt-1.5 text-xs font-medium leading-snug text-[#525866] sm:text-[13px]">
                {stat.label}
              </p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
