"use client";

import { useEffect, useRef, useState } from "react";
import { motion, useReducedMotion, useScroll, useSpring, useTransform } from "motion/react";
import { CheckCircle, ShieldCheck } from "@phosphor-icons/react";
import { InboxHogLogo } from "./InboxHogLogo";

const EDITORIAL_EASE: [number, number, number, number] = [0.22, 1, 0.36, 1];

/**
 * 3 fanned white product cards on desktop (straightening smoothly on scroll).
 * On mobile (< md), cards render 100% straight with smooth vertical scroll reveals
 * so nothing clips or tilts awkwardly on narrow screens.
 */
export function FannedProductCards() {
  const ref = useRef<HTMLDivElement>(null);
  const prefersReducedMotion = useReducedMotion();
  const [isDesktop, setIsDesktop] = useState(false);

  useEffect(() => {
    const mq = window.matchMedia("(min-width: 768px)");
    const update = () => setIsDesktop(mq.matches);
    update();
    mq.addEventListener("change", update);
    return () => mq.removeEventListener("change", update);
  }, []);

  const { scrollYProgress } = useScroll({
    target: ref,
    offset: ["start end", "center center"],
  });

  const smooth = useSpring(scrollYProgress, {
    stiffness: 32,
    damping: 24,
    mass: 1.25,
  });

  const leftRotate = useTransform(smooth, [0, 1], [-5.5, -2.5]);
  const rightRotate = useTransform(smooth, [0, 1], [5.5, 2.5]);
  const centerY = useTransform(smooth, [0, 1], [24, -10]);

  return (
    <section ref={ref} className="overflow-x-clip px-4 pb-12 pt-14 sm:px-5 md:px-8 md:pb-24 md:pt-28">
      <div className="mx-auto max-w-4xl text-center">
        <h2 className="font-display text-[2.05rem] font-medium leading-[1.06] tracking-[-0.04em] text-[#0B0D12] [text-wrap:balance] sm:text-[clamp(2.5rem,4.8vw,4rem)]">
          Powered by better-for-you
          <br />
          Instagram infrastructure.
        </h2>
      </div>

      <div className="mx-auto mt-10 grid max-w-[1220px] items-stretch gap-5 md:mt-14 md:grid-cols-3 md:gap-6">
        {/* Left Card: Publish */}
        <motion.article
          initial={prefersReducedMotion ? false : { opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.2 }}
          transition={{ duration: 0.5, ease: EDITORIAL_EASE }}
          style={isDesktop && !prefersReducedMotion ? { rotate: leftRotate } : undefined}
          className="flex flex-col justify-between rounded-[24px] border border-[#E4E7EC]/80 bg-white p-5 shadow-[0_16px_44px_rgba(15,23,42,0.07)] transition-transform duration-300 sm:rounded-[28px] sm:p-6 md:hover:-translate-y-1.5"
        >
          <div className="flex h-[180px] items-center justify-center rounded-2xl bg-[#F4F7FC] p-5 sm:h-[200px]">
            <div className="flex h-28 w-44 flex-col justify-between rounded-2xl bg-gradient-to-br from-[#1D4ED8] to-[#0F172A] p-4 text-white shadow-[0_14px_30px_rgba(29,78,216,0.28)]">
              <div className="flex items-center justify-between">
                <InboxHogLogo size={20} withWordmark={false} inverted />
                <span className="text-[0.65rem] font-semibold text-[#93C5FD]">Direct upload</span>
              </div>
              <div>
                <p className="text-[0.62rem] text-white/75">reel-launch.mp4</p>
                <p className="text-xs font-semibold">Scheduled · Tue 14:00</p>
              </div>
            </div>
          </div>
          <div className="mt-5 px-1 sm:mt-6">
            <h3 className="font-display text-[1.35rem] font-medium tracking-[-0.025em] text-[#0B0D12] sm:text-[1.4rem]">
              Publish
            </h3>
            <p className="mt-2 text-sm leading-relaxed text-[#475569]">
              Fast direct video uploads and scheduled Reels with Comment-to-DM
              automations attached from day one.
            </p>
          </div>
        </motion.article>

        {/* Center Card: Automate */}
        <motion.article
          initial={prefersReducedMotion ? false : { opacity: 0, y: 22 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.2 }}
          transition={{ duration: 0.5, delay: 0.05, ease: EDITORIAL_EASE }}
          style={isDesktop && !prefersReducedMotion ? { y: centerY } : undefined}
          className="relative z-10 flex flex-col justify-between rounded-[24px] border border-[#E4E7EC]/80 bg-white p-5 shadow-[0_20px_52px_rgba(15,23,42,0.09)] transition-transform duration-300 sm:rounded-[28px] sm:p-6 md:hover:-translate-y-2"
        >
          <div className="flex h-[180px] flex-col justify-center gap-2.5 rounded-2xl bg-[#F8FAFC] p-4 sm:h-[200px] sm:p-5">
            <div className="flex items-center justify-between rounded-xl border border-[#E4E7EC] bg-white px-3.5 py-2.5 text-xs">
              <span className="font-medium text-[#0B0D12]">Comment &ldquo;GUIDE&rdquo;</span>
              <span className="rounded-full bg-[#EFF6FF] px-2 py-0.5 text-[0.65rem] font-semibold text-[#1E40AF]">
                7s pacing
              </span>
            </div>
            <div className="flex items-center justify-between rounded-xl border border-[#BFDBFE] bg-[#EFF6FF] px-3.5 py-2.5 text-xs">
              <span className="font-medium text-[#0B0D12]">Draft &amp; Approve</span>
              <ShieldCheck className="h-4 w-4 text-[#1D4ED8]" weight="fill" />
            </div>
            <div className="flex items-center justify-between rounded-xl border border-[#E4E7EC] bg-white px-3.5 py-2.5 text-xs">
              <span className="font-medium text-[#0B0D12]">Hot Lead Sync</span>
              <CheckCircle className="h-4 w-4 text-[#1D4ED8]" weight="fill" />
            </div>
          </div>
          <div className="mt-5 px-1 sm:mt-6">
            <h3 className="font-display text-[1.35rem] font-medium tracking-[-0.025em] text-[#0B0D12] sm:text-[1.4rem]">
              Automate
            </h3>
            <p className="mt-2 text-sm leading-relaxed text-[#475569]">
              Natural reply pacing, rotated public replies, and link approval
              guardrails to keep accounts safe.
            </p>
          </div>
        </motion.article>

        {/* Right Card: Scale */}
        <motion.article
          initial={prefersReducedMotion ? false : { opacity: 0, y: 24 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.2 }}
          transition={{ duration: 0.5, delay: 0.1, ease: EDITORIAL_EASE }}
          style={isDesktop && !prefersReducedMotion ? { rotate: rightRotate } : undefined}
          className="flex flex-col justify-between rounded-[24px] border border-[#E4E7EC]/80 bg-white p-5 shadow-[0_16px_44px_rgba(15,23,42,0.07)] transition-transform duration-300 sm:rounded-[28px] sm:p-6 md:hover:-translate-y-1.5"
        >
          <div className="flex h-[180px] flex-col justify-between rounded-2xl bg-gradient-to-b from-[#EFF6FF] to-[#DBEAFE]/50 p-5 sm:h-[200px]">
            <div>
              <p className="font-display text-[2.1rem] font-medium leading-none tracking-[-0.04em] text-[#0B0D12] tabular-nums sm:text-[2.25rem]">
                $0
              </p>
              <span className="mt-1.5 inline-block rounded-full bg-white px-2.5 py-0.5 text-[0.68rem] font-semibold text-[#1E40AF]">
                viral-reel overage
              </span>
            </div>
            <svg viewBox="0 0 220 58" className="h-14 w-full" aria-hidden="true">
              <path
                d="M0 44 C50 40 96 34 142 22 C178 13 200 10 220 6"
                fill="none"
                stroke="#1D4ED8"
                strokeWidth="2.5"
                strokeLinecap="round"
              />
            </svg>
          </div>
          <div className="mt-5 px-1 sm:mt-6">
            <h3 className="font-display text-[1.35rem] font-medium tracking-[-0.025em] text-[#0B0D12] sm:text-[1.4rem]">
              Scale
            </h3>
            <p className="mt-2 text-sm leading-relaxed text-[#475569]">
              Flat unlimited-contact Cloud plans, or $0 forever self-hosted
              under GNU AGPL-3.0.
            </p>
          </div>
        </motion.article>
      </div>
    </section>
  );
}
