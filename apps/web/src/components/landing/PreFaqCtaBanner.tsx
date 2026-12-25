"use client";

import { useRef } from "react";
import Link from "next/link";
import { motion, useInView, useReducedMotion } from "motion/react";

const EDITORIAL_EASE: [number, number, number, number] = [0.22, 1, 0.36, 1];

/**
 * Closing conversion card rendered right above the FAQ accordion.
 * Uses InboxHog's Cobalt Meadow garden backdrop, hand-drawn looped arrow,
 * and the exact pill-button style from MeadowRiseFooter.
 */
export function PreFaqCtaBanner() {
  const prefersReducedMotion = useReducedMotion();
  const cardRef = useRef<HTMLDivElement>(null);
  const inView = useInView(cardRef, { once: true, amount: 0.35 });

  return (
    <section
      aria-label="Start your free trial"
      className="relative overflow-x-clip bg-white px-4 pb-2 pt-12 sm:px-6 md:px-8 md:pt-16"
    >
      <div
        ref={cardRef}
        className="relative mx-auto max-w-[1120px] overflow-hidden rounded-[26px] border border-[#BFDBFE]/60 px-6 py-9 shadow-[0_28px_72px_-26px_rgba(11,19,43,0.34)] sm:rounded-[34px] sm:px-10 sm:py-12 md:px-14 md:py-14"
      >
        {/* Garden background */}
        <img
          src="/images/hero-cobalt-meadow.jpg"
          alt=""
          aria-hidden="true"
          loading="lazy"
          className="pointer-events-none absolute inset-0 h-full w-full select-none object-cover object-center"
        />

        {/* Atmospheric cobalt scrim so white headline and arrow stay crisp */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0"
          style={{
            background:
              "linear-gradient(100deg, rgba(11,19,43,0.88) 0%, rgba(20,43,102,0.78) 52%, rgba(29,78,216,0.52) 100%)",
          }}
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-white/45 to-transparent"
        />

        <div className="relative z-10 flex flex-col items-start justify-between gap-7 md:flex-row md:items-center md:gap-8">
          <div className="min-w-0 max-w-xl">
            <h2 className="font-display text-[1.95rem] font-semibold leading-[1.08] tracking-[-0.035em] text-white sm:text-[2.55rem]">
              Ready to{" "}
              <span className="font-editorial-serif font-normal italic text-[#BFDBFE]">
                get started?
              </span>
            </h2>
            <p className="mt-2.5 max-w-md text-[0.95rem] leading-[1.58] text-[#E2E8F0] sm:text-[1.02rem]">
              Connect your Instagram and schedule your first Reel &amp; DM flow in minutes. Your first 7 days are free.
            </p>
          </div>

          <div className="flex shrink-0 items-center gap-4 sm:gap-5">
            {/* Hand-drawn looped white arrow pointing toward the button */}
            <svg
              viewBox="0 0 110 68"
              fill="none"
              aria-hidden="true"
              className="hidden h-14 w-24 shrink-0 text-white/95 sm:block"
            >
              <motion.path
                d="M12 58 C 34 56, 54 34, 46 14 C 39 -2, 22 10, 32 28 C 44 48, 76 46, 98 34"
                stroke="currentColor"
                strokeWidth="2.4"
                strokeLinecap="round"
                strokeLinejoin="round"
                initial={prefersReducedMotion ? false : { pathLength: 0, opacity: 0 }}
                animate={inView || prefersReducedMotion ? { pathLength: 1, opacity: 1 } : { pathLength: 0, opacity: 0 }}
                transition={{ duration: 0.9, ease: EDITORIAL_EASE }}
              />
              <motion.path
                d="M88 29 L 100 33 L 92 44"
                stroke="currentColor"
                strokeWidth="2.4"
                strokeLinecap="round"
                strokeLinejoin="round"
                initial={prefersReducedMotion ? false : { pathLength: 0, opacity: 0 }}
                animate={inView || prefersReducedMotion ? { pathLength: 1, opacity: 1 } : { pathLength: 0, opacity: 0 }}
                transition={{ duration: 0.35, delay: 0.72, ease: EDITORIAL_EASE }}
              />
            </svg>

            {/* Footer-matching pill CTA button */}
            <Link
              href="/login?mode=signup"
              className="group relative inline-flex h-12 shrink-0 items-center gap-3 overflow-hidden rounded-full bg-white pl-6 pr-2 text-sm font-semibold text-[#0B0D12] shadow-[0_12px_32px_-8px_rgba(11,19,43,0.48)] transition-transform duration-200 hover:scale-[1.02] active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
            >
              <span className="whitespace-nowrap">Start your 7-day trial</span>
              <span
                aria-hidden="true"
                className="relative grid h-8 w-8 shrink-0 place-items-center overflow-hidden rounded-full bg-[#0B132B] text-white transition-colors duration-300 group-hover:bg-[#1D4ED8]"
              >
                <svg
                  viewBox="0 0 16 16"
                  className="col-start-1 row-start-1 h-3.5 w-3.5 transition-transform duration-300 ease-[cubic-bezier(0.65,0,0.25,1)] group-hover:-translate-y-[150%] group-hover:translate-x-[150%]"
                >
                  <path
                    d="M4.5 11.5l7-7M5.5 4.5h6v6"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.75"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
                <svg
                  viewBox="0 0 16 16"
                  className="col-start-1 row-start-1 h-3.5 w-3.5 -translate-x-[150%] translate-y-[150%] transition-transform duration-300 ease-[cubic-bezier(0.65,0,0.25,1)] group-hover:translate-x-0 group-hover:translate-y-0"
                >
                  <path
                    d="M4.5 11.5l7-7M5.5 4.5h6v6"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.75"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
              </span>
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}
