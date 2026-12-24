"use client";

import { useRef } from "react";
import { motion, useReducedMotion, useScroll, useSpring, useTransform } from "motion/react";
import { ArrowUp, Robot, ShieldCheck, TerminalWindow } from "@phosphor-icons/react";
import { InboxHogLogo } from "./InboxHogLogo";

const EDITORIAL_EASE: [number, number, number, number] = [0.22, 1, 0.36, 1];

const ECOSYSTEM = [
  "Meta Graph API",
  "Claude MCP",
  "ChatGPT",
  "Docker Compose",
  "Cloudflare R2",
  "n8n",
];

/**
 * Mirrors Fruitful frames 20–22:
 * Ecosystem serif strip -> scroll-lit headline -> scroll-drawing Cobalt SVG branching tree
 * -> 2x2 generous white editorial bento cards -> converging bottom trunk.
 */
export function DreamMachineGrid() {
  const sectionRef = useRef<HTMLDivElement>(null);
  const prefersReducedMotion = useReducedMotion();

  const { scrollYProgress } = useScroll({
    target: sectionRef,
    offset: ["start 80%", "end 30%"],
  });

  const smooth = useSpring(scrollYProgress, {
    stiffness: 32,
    damping: 24,
    mass: 1.25,
  });

  const secondLineOpacity = useTransform(smooth, [0.05, 0.3], [0.42, 1]);
  const topBranchLength = useTransform(smooth, [0.06, 0.36], [0, 1]);
  const midLineScaleY = useTransform(smooth, [0.28, 0.65], [0, 1]);
  const bottomBranchLength = useTransform(smooth, [0.62, 0.94], [0, 1]);

  return (
    <section
      id="system"
      ref={sectionRef}
      className="relative overflow-x-clip bg-white px-4 pt-14 sm:px-5 md:px-8 md:pt-28"
    >
      {/* Ecosystem Strip (Frame 20) */}
      <div className="mx-auto max-w-4xl text-center">
        <p className="font-editorial-serif text-[1.45rem] text-[#0B0D12]">
          Works natively with:
        </p>
        <div className="mt-5 flex flex-wrap items-center justify-center gap-x-8 gap-y-3 text-[#64748B]">
          {ECOSYSTEM.map((name) => (
            <span
              key={name}
              className="font-display text-[0.95rem] font-semibold tracking-[-0.02em] opacity-85"
            >
              {name}
            </span>
          ))}
        </div>
      </div>

      {/* Centered Scroll-Lit Statement */}
      <div className="mx-auto mt-14 max-w-4xl text-center md:mt-32">
        <h2 className="font-display text-[2.05rem] font-medium leading-[1.05] tracking-[-0.04em] text-[#0B0D12] [text-wrap:balance] sm:text-[clamp(2.65rem,5.2vw,4.4rem)]">
          This is your Instagram
          <motion.span
            style={{ opacity: secondLineOpacity }}
            className="block text-[#64748B]"
          >
            growth machine.
          </motion.span>
        </h2>
      </div>

      {/* Top Scroll-Drawing Cobalt SVG Tree Connector (Frame 21) */}
      <div className="mx-auto hidden max-w-[1180px] md:block" aria-hidden="true">
        <svg viewBox="0 0 1000 112" fill="none" className="h-[112px] w-full">
          {/* Ghost base tracks */}
          <path
            d="M500 12 V46 Q500 62 484 62 H266 Q250 62 250 78 V112"
            stroke="#E4E7EC"
            strokeWidth="3"
          />
          <path
            d="M500 12 V46 Q500 62 516 62 H734 Q750 62 750 78 V112"
            stroke="#E4E7EC"
            strokeWidth="3"
          />
          {/* Animated Cobalt strokes */}
          <motion.path
            d="M500 12 V46 Q500 62 484 62 H266 Q250 62 250 78 V112"
            stroke="#1D4ED8"
            strokeWidth="3"
            strokeLinecap="round"
            style={{ pathLength: topBranchLength }}
          />
          <motion.path
            d="M500 12 V46 Q500 62 516 62 H734 Q750 62 750 78 V112"
            stroke="#1D4ED8"
            strokeWidth="3"
            strokeLinecap="round"
            style={{ pathLength: topBranchLength }}
          />
          <circle cx="500" cy="12" r="8" fill="#1D4ED8" />
        </svg>
      </div>

      {/* 2x2 Large White Bento Grid (Frames 21–22) */}
      <div className="mx-auto mt-8 max-w-[1180px] md:mt-0">
        <div className="grid gap-5 md:grid-cols-2 md:gap-8">
          {/* Card 1: Built for you */}
          <motion.article
            initial={prefersReducedMotion ? false : { opacity: 0, y: 22 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.18 }}
            transition={{ duration: 0.5, ease: EDITORIAL_EASE }}
            className="overflow-hidden rounded-[24px] border border-[#E4E7EC]/80 bg-white shadow-[0_14px_42px_rgba(15,23,42,0.06)] sm:rounded-[28px]"
          >
            <div className="relative flex h-[220px] items-center justify-center overflow-hidden bg-gradient-to-br from-[#EAF3FB] via-[#DCEBF9] to-[#F4F8FD] p-4 sm:h-[270px] sm:p-6">
              <div className="-rotate-3 w-[230px] rounded-2xl border border-white bg-white p-4 shadow-[0_16px_36px_rgba(15,23,42,0.08)]">
                <p className="text-[0.68rem] font-semibold text-[#0B0D12]">
                  What should this Reel do?
                </p>
                <div className="mt-2.5 space-y-1.5 text-[0.64rem] text-[#475569]">
                  <div className="flex items-center gap-1.5">
                    <span className="h-2.5 w-2.5 rounded-full border border-[#CBD5E1]" />
                    <span>Schedule &amp; auto-publish</span>
                  </div>
                  <div className="flex items-center gap-1.5 font-semibold text-[#0B0D12]">
                    <span className="h-2.5 w-2.5 rounded-full bg-[#1D4ED8]" />
                    <span>Send link on &ldquo;VIBE&rdquo;</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <span className="h-2.5 w-2.5 rounded-full border border-[#CBD5E1]" />
                    <span>Capture emails in CRM</span>
                  </div>
                </div>
                <div className="mt-3 flex items-center justify-between rounded-full bg-[#F4F7FC] px-2.5 py-1 text-[0.6rem] text-[#64748B]">
                  <span>Draft &amp; Approve</span>
                  <span className="flex h-5 w-5 items-center justify-center rounded-full bg-[#1D4ED8] text-white">
                    <ArrowUp className="h-3 w-3" weight="bold" />
                  </span>
                </div>
              </div>
              <div className="ml-3 hidden h-28 w-24 rotate-6 overflow-hidden rounded-2xl border-4 border-white shadow-lg sm:block">
                <img
                  src="/images/creator-card-1.jpg"
                  alt="Creator portrait preview"
                  className="h-full w-full object-cover object-top"
                />
              </div>
            </div>
            <div className="p-6 text-center sm:p-8">
              <h3 className="font-display text-[1.5rem] font-medium tracking-[-0.03em] text-[#0B0D12] sm:text-[1.85rem]">
                Built for you
              </h3>
              <p className="mx-auto mt-2 max-w-sm text-[0.95rem] leading-[1.58] text-[#475569] sm:mt-2.5 sm:text-[1.03125rem]">
                Tailored to your Reels, offers, and safety rules. Set up your
                first 3-field automation in under 90 seconds.
              </p>
            </div>
          </motion.article>

          {/* Card 2: Full Picture */}
          <motion.article
            initial={prefersReducedMotion ? false : { opacity: 0, y: 22 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.18 }}
            transition={{ duration: 0.5, delay: 0.05, ease: EDITORIAL_EASE }}
            className="overflow-hidden rounded-[24px] border border-[#E4E7EC]/80 bg-white shadow-[0_14px_42px_rgba(15,23,42,0.06)] sm:rounded-[28px]"
          >
            <div className="relative flex h-[220px] flex-col items-center justify-center overflow-hidden bg-gradient-to-b from-[#F5F9FF] via-[#E8F1FD] to-white p-4 sm:h-[270px] sm:p-6">
              <div className="relative z-10 flex h-14 w-14 items-center justify-center rounded-2xl border border-[#BFDBFE] bg-white shadow-[0_12px_30px_rgba(29,78,216,0.16)]">
                <InboxHogLogo size={28} withWordmark={false} accentMark />
              </div>
              <svg viewBox="0 0 280 42" fill="none" className="h-10 w-[260px]" aria-hidden="true">
                <path d="M140 0V14C140 24 44 16 44 42" stroke="#94A3B8" strokeWidth="1.75" strokeDasharray="3 3" />
                <path d="M140 0V42" stroke="#1D4ED8" strokeWidth="2" />
                <path d="M140 0V14C140 24 236 16 236 42" stroke="#94A3B8" strokeWidth="1.75" strokeDasharray="3 3" />
              </svg>
              <div className="grid w-full max-w-[300px] grid-cols-3 gap-2.5 text-center">
                <div className="rounded-2xl bg-[#DBEAFE] px-2 py-4 text-xs font-semibold text-[#1E3A8A]">
                  Reels
                </div>
                <div className="rounded-2xl bg-[#D1FAE5] px-2 py-4 text-xs font-semibold text-[#065F46]">
                  Inbox DMs
                </div>
                <div className="rounded-2xl bg-[#E0E7FF] px-2 py-4 text-xs font-semibold text-[#312E81]">
                  Hot Leads
                </div>
              </div>
            </div>
            <div className="p-6 text-center sm:p-8">
              <h3 className="font-display text-[1.5rem] font-medium tracking-[-0.03em] text-[#0B0D12] sm:text-[1.85rem]">
                Full Picture
              </h3>
              <p className="mx-auto mt-2 max-w-sm text-[0.95rem] leading-[1.58] text-[#475569] sm:mt-2.5 sm:text-[1.03125rem]">
                Covers your entire Instagram funnel — direct publishing, comment
                triggers, AI drafts, and CRM lead capture.
              </p>
            </div>
          </motion.article>
        </div>

        {/* Subtle Vertical Connectors between Row 1 and Row 2 */}
        <div className="hidden grid-cols-2 md:grid" aria-hidden="true">
          <div className="flex justify-center">
            <div className="relative h-8 w-[3px] overflow-hidden bg-[#E4E7EC]">
              <motion.div
                style={{ scaleY: midLineScaleY, transformOrigin: "top" }}
                className="h-full w-full bg-[#1D4ED8]"
              />
            </div>
          </div>
          <div className="flex justify-center">
            <div className="relative h-8 w-[3px] overflow-hidden bg-[#E4E7EC]">
              <motion.div
                style={{ scaleY: midLineScaleY, transformOrigin: "top" }}
                className="h-full w-full bg-[#1D4ED8]"
              />
            </div>
          </div>
        </div>

        <div className="mt-5 grid gap-5 md:mt-0 md:grid-cols-2 md:gap-8">
          {/* Card 3: Effortless */}
          <motion.article
            initial={prefersReducedMotion ? false : { opacity: 0, y: 22 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.18 }}
            transition={{ duration: 0.5, ease: EDITORIAL_EASE }}
            className="overflow-hidden rounded-[24px] border border-[#E4E7EC]/80 bg-white shadow-[0_14px_42px_rgba(15,23,42,0.06)] sm:rounded-[28px]"
          >
            <div className="relative flex h-[220px] items-center justify-center overflow-hidden bg-[#F8FAFC] p-4 sm:h-[270px] sm:p-6">
              <div className="-rotate-12 space-y-2.5">
                <div className="flex items-center gap-3">
                  <span className="rounded-xl border border-[#BFDBFE] bg-[#EFF6FF] px-4 py-2 text-xs font-semibold text-[#1E40AF] shadow-sm">
                    3–15s Jitter
                  </span>
                  <span className="rounded-xl border border-[#E4E7EC] bg-white px-4 py-2 text-xs font-semibold text-[#0B0D12] shadow-sm">
                    Rotated Replies
                  </span>
                </div>
                <div className="ml-8 flex items-center gap-3">
                  <span className="rounded-xl border border-[#A7F3D0] bg-[#ECFDF5] px-4 py-2 text-xs font-semibold text-[#065F46] shadow-sm">
                    <ShieldCheck className="mr-1 inline h-3.5 w-3.5" weight="fill" />
                    URL Whitelist
                  </span>
                  <span className="rounded-xl border border-[#FDE68A] bg-[#FFFBEB] px-4 py-2 text-xs font-semibold text-[#92400E] shadow-sm">
                    24h Window
                  </span>
                </div>
                <div className="ml-3 flex items-center gap-3">
                  <span className="rounded-xl border border-[#E4E7EC] bg-white px-4 py-2 text-xs font-semibold text-[#0B0D12] shadow-sm">
                    Human Takeover Auto-Pause
                  </span>
                </div>
              </div>
            </div>
            <div className="p-6 text-center sm:p-8">
              <h3 className="font-display text-[1.5rem] font-medium tracking-[-0.03em] text-[#0B0D12] sm:text-[1.85rem]">
                Effortless
              </h3>
              <p className="mx-auto mt-2 max-w-sm text-[0.95rem] leading-[1.58] text-[#475569] sm:mt-2.5 sm:text-[1.03125rem]">
                Automates where every comment and DM goes with clarity about
                why. Steady progress without account bans.
              </p>
            </div>
          </motion.article>

          {/* Card 4: Agent-native */}
          <motion.article
            initial={prefersReducedMotion ? false : { opacity: 0, y: 22 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.18 }}
            transition={{ duration: 0.5, delay: 0.05, ease: EDITORIAL_EASE }}
            className="overflow-hidden rounded-[24px] border border-[#E4E7EC]/80 bg-white shadow-[0_14px_42px_rgba(15,23,42,0.06)] sm:rounded-[28px]"
          >
            <div className="relative flex h-[220px] flex-col items-center justify-center overflow-hidden bg-gradient-to-b from-[#EFF6FF] via-[#F4F8FE] to-white p-4 sm:h-[270px] sm:p-6">
              <div className="w-full max-w-[290px] rounded-2xl border border-[#E4E7EC] bg-white p-4 shadow-[0_16px_38px_rgba(15,23,42,0.08)]">
                <div className="flex items-center justify-between text-xs">
                  <span className="inline-flex items-center gap-1.5 font-mono font-semibold text-[#1E40AF]">
                    <Robot className="h-4 w-4" weight="fill" />
                    Remote MCP
                  </span>
                  <span className="rounded-full bg-[#ECFDF5] px-2 py-0.5 font-mono text-[0.65rem] font-semibold text-[#047857]">
                    OAuth 2.1
                  </span>
                </div>
                <svg viewBox="0 0 220 56" className="mt-3 h-14 w-full" aria-hidden="true">
                  <defs>
                    <linearGradient id="agentFill" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#1D4ED8" stopOpacity="0.22" />
                      <stop offset="100%" stopColor="#1D4ED8" stopOpacity="0.0" />
                    </linearGradient>
                  </defs>
                  <path
                    d="M0 48 C48 44 92 34 134 22 C168 12 194 8 220 4 L220 56 L0 56 Z"
                    fill="url(#agentFill)"
                  />
                  <path
                    d="M0 48 C48 44 92 34 134 22 C168 12 194 8 220 4"
                    fill="none"
                    stroke="#1D4ED8"
                    strokeWidth="2.5"
                    strokeLinecap="round"
                  />
                </svg>
                <div className="mt-2 flex items-center gap-2 rounded-lg bg-[#0F1117] px-3 py-2 font-mono text-[0.7rem] text-white">
                  <TerminalWindow className="h-3.5 w-3.5 text-[#60A5FA]" />
                  <span>npx inboxhog login</span>
                </div>
              </div>
            </div>
            <div className="p-6 text-center sm:p-8">
              <h3 className="font-display text-[1.5rem] font-medium tracking-[-0.03em] text-[#0B0D12] sm:text-[1.85rem]">
                Agent-native
              </h3>
              <p className="mx-auto mt-2 max-w-sm text-[0.95rem] leading-[1.58] text-[#475569] sm:mt-2.5 sm:text-[1.03125rem]">
                Control everything from a calm studio or hand the keys to Claude
                and ChatGPT over CLI and Remote MCP.
              </p>
            </div>
          </motion.article>
        </div>
      </div>

      {/* Bottom Scroll-Drawing Converging Trunk (Frame 23) */}
      <div className="mx-auto hidden max-w-[1180px] md:block" aria-hidden="true">
        <svg viewBox="0 0 1000 108" fill="none" className="h-[108px] w-full">
          <path
            d="M250 0 V30 Q250 46 266 46 H484 Q500 46 500 62 V108"
            stroke="#E4E7EC"
            strokeWidth="3"
          />
          <path
            d="M750 0 V30 Q750 46 734 46 H516 Q500 46 500 62 V108"
            stroke="#E4E7EC"
            strokeWidth="3"
          />
          <motion.path
            d="M250 0 V30 Q250 46 266 46 H484 Q500 46 500 62 V108"
            stroke="#1D4ED8"
            strokeWidth="3"
            strokeLinecap="round"
            style={{ pathLength: bottomBranchLength }}
          />
          <motion.path
            d="M750 0 V30 Q750 46 734 46 H516 Q500 46 500 62 V108"
            stroke="#1D4ED8"
            strokeWidth="3"
            strokeLinecap="round"
            style={{ pathLength: bottomBranchLength }}
          />
        </svg>
      </div>
    </section>
  );
}
