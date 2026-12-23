"use client";

import { useRef } from "react";
import { motion, useScroll, useSpring, useTransform } from "motion/react";
import { CheckCircle, ShieldCheck } from "@phosphor-icons/react";
import { InboxHogLogo } from "./InboxHogLogo";

/**
 * Mirrors Fruitful frames 27–28:
 * 3 fanned white product cards tilted gently at -3deg, 0deg, +3deg that straighten smoothly
 * on scroll — sitting over the upper edge of the luminous ice-blue Pricing wash.
 */
export function FannedProductCards() {
  const ref = useRef<HTMLDivElement>(null);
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
    <section ref={ref} className="overflow-x-clip px-5 pb-16 pt-20 md:px-8 md:pb-24 md:pt-28">
      <div className="mx-auto max-w-4xl text-center">
        <h2 className="font-display text-[clamp(2.5rem,4.8vw,4rem)] font-medium leading-[1.06] tracking-[-0.04em] text-[#0B0D12] [text-wrap:balance]">
          Powered by better-for-you
          <br />
          Instagram infrastructure.
        </h2>
      </div>

      <div className="mx-auto mt-14 grid max-w-[1220px] items-stretch gap-7 md:grid-cols-3 md:gap-6">
        {/* Left Tilted Card: Publish */}
        <motion.article
          style={{ rotate: leftRotate }}
          className="flex flex-col justify-between rounded-[28px] border border-[#E4E7EC]/80 bg-white p-6 shadow-[0_20px_56px_rgba(15,23,42,0.08)] transition-transform duration-300 hover:-translate-y-1.5"
        >
          <div className="flex h-[200px] items-center justify-center rounded-2xl bg-[#F4F7FC] p-5">
            <div className="flex h-28 w-44 flex-col justify-between rounded-2xl bg-gradient-to-br from-[#1D4ED8] to-[#0F172A] p-4 text-white shadow-[0_14px_30px_rgba(29,78,216,0.28)]">
              <div className="flex items-center justify-between">
                <InboxHogLogo size={20} withWordmark={false} inverted />
                <span className="font-mono text-[0.65rem] text-[#93C5FD]">R2 DIRECT</span>
              </div>
              <div>
                <p className="font-mono text-[0.62rem] text-white/75">reel-launch.mp4</p>
                <p className="text-xs font-semibold">Scheduled · Tue 14:00</p>
              </div>
            </div>
          </div>
          <div className="mt-6 px-1">
            <h3 className="font-display text-[1.4rem] font-medium tracking-[-0.025em] text-[#0B0D12]">
              Publish
            </h3>
            <p className="mt-2 text-sm leading-relaxed text-[#475569]">
              Direct Cloudflare R2 uploads and scheduled Reels with 3-field
              Playbooks attached from day one.
            </p>
          </div>
        </motion.article>

        {/* Center Elevated Card: Automate */}
        <motion.article
          style={{ y: centerY }}
          className="relative z-10 flex flex-col justify-between rounded-[28px] border border-[#E4E7EC]/80 bg-white p-6 shadow-[0_24px_64px_rgba(15,23,42,0.1)] transition-transform duration-300 hover:-translate-y-2"
        >
          <div className="flex h-[200px] flex-col justify-center gap-2.5 rounded-2xl bg-[#F8FAFC] p-5">
            <div className="flex items-center justify-between rounded-xl border border-[#E4E7EC] bg-white px-3.5 py-2.5 text-xs">
              <span className="font-medium text-[#0B0D12]">Comment &ldquo;VIBE&rdquo;</span>
              <span className="rounded-full bg-[#EFF6FF] px-2 py-0.5 font-mono text-[0.65rem] font-semibold text-[#1E40AF]">
                7s jitter
              </span>
            </div>
            <div className="flex items-center justify-between rounded-xl border border-[#BFDBFE] bg-[#EFF6FF] px-3.5 py-2.5 text-xs">
              <span className="font-medium text-[#0B0D12]">Draft &amp; Approve</span>
              <ShieldCheck className="h-4 w-4 text-[#1D4ED8]" weight="fill" />
            </div>
            <div className="flex items-center justify-between rounded-xl border border-[#A7F3D0] bg-[#ECFDF5] px-3.5 py-2.5 text-xs">
              <span className="font-medium text-[#065F46]">Hot Lead Sync</span>
              <CheckCircle className="h-4 w-4 text-[#047857]" weight="fill" />
            </div>
          </div>
          <div className="mt-6 px-1">
            <h3 className="font-display text-[1.4rem] font-medium tracking-[-0.025em] text-[#0B0D12]">
              Automate
            </h3>
            <p className="mt-2 text-sm leading-relaxed text-[#475569]">
              3–15s human jitter, rotated public replies, and code-level URL
              whitelisting to keep accounts safe.
            </p>
          </div>
        </motion.article>

        {/* Right Tilted Card: Scale */}
        <motion.article
          style={{ rotate: rightRotate }}
          className="flex flex-col justify-between rounded-[28px] border border-[#E4E7EC]/80 bg-white p-6 shadow-[0_20px_56px_rgba(15,23,42,0.08)] transition-transform duration-300 hover:-translate-y-1.5"
        >
          <div className="flex h-[200px] flex-col justify-between rounded-2xl bg-gradient-to-b from-[#EFF6FF] to-[#DBEAFE]/50 p-5">
            <div>
              <p className="font-display text-[2.25rem] font-medium leading-none tracking-[-0.04em] text-[#0B0D12] tabular-nums">
                $0
              </p>
              <span className="mt-1.5 inline-block rounded-full bg-white px-2.5 py-0.5 font-mono text-[0.65rem] font-semibold text-[#1E40AF]">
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
          <div className="mt-6 px-1">
            <h3 className="font-display text-[1.4rem] font-medium tracking-[-0.025em] text-[#0B0D12]">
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
