"use client";

import { useRef } from "react";
import { motion, useScroll, useSpring, useTransform } from "motion/react";
import { ChatCircleDots, CheckCircle, TerminalWindow } from "@phosphor-icons/react";

const EDITORIAL_EASE: [number, number, number, number] = [0.22, 1, 0.36, 1];

const STEPS = [
  {
    num: "01",
    title: "Build It",
    body: "Upload your Reel to Cloudflare R2 and fill three plain-English Playbook fields. Zero 40-box flowcharts.",
    graphic: "build",
  },
  {
    num: "02",
    title: "Review It",
    body: "New offers default to Draft & Approve. Approve AI replies in one click while every link passes your whitelist.",
    graphic: "review",
  },
  {
    num: "03",
    title: "Turn it on",
    body: "Webhooks verify HMAC signatures, add a 3–15s human jitter, and rotate public replies automatically.",
    graphic: "toggle",
  },
  {
    num: "04",
    title: "Watch it work",
    body: "Hot leads and emails sync straight into your CRM, n8n webhooks, or AI agent workflows over Remote MCP.",
    graphic: "watch",
  },
] as const;

function StepGraphic({ kind }: { kind: (typeof STEPS)[number]["graphic"] }) {
  if (kind === "build") {
    return (
      <div className="mb-6 flex flex-col items-start">
        <div className="h-7 w-16 rounded-lg bg-[#FCD34D]" />
        <svg viewBox="0 0 110 26" fill="none" className="h-6 w-[110px]" aria-hidden="true">
          <path d="M32 0V12C32 18 14 14 14 26" stroke="#93C5FD" strokeWidth="2.5" strokeLinecap="round" />
          <path d="M32 0V26" stroke="#1D4ED8" strokeWidth="2.5" strokeLinecap="round" />
          <path d="M32 0V12C32 18 90 14 90 26" stroke="#A5B4FC" strokeWidth="2.5" strokeLinecap="round" />
        </svg>
        <div className="flex items-center gap-3">
          <span className="h-8 w-8 rounded-lg bg-[#93C5FD]" />
          <span className="h-8 w-10 rounded-lg bg-[#1D4ED8]" />
          <span className="h-8 w-8 rounded-lg bg-[#C7D2FE]" />
        </div>
      </div>
    );
  }

  if (kind === "review") {
    return (
      <div className="mb-6 flex items-center gap-3">
        <div className="inline-flex h-11 items-center gap-2 rounded-2xl rounded-bl-sm bg-[#DBEAFE] px-4 text-[#1E40AF]">
          <ChatCircleDots className="h-5 w-5" weight="fill" />
          <span className="font-mono text-xs font-semibold">Draft ready</span>
        </div>
        <span className="inline-flex items-center gap-1 rounded-full bg-[#ECFDF5] px-2.5 py-1 text-xs font-semibold text-[#047857]">
          <CheckCircle className="h-3.5 w-3.5" weight="fill" />
          URL safe
        </span>
      </div>
    );
  }

  if (kind === "toggle") {
    return (
      <div className="mb-6 flex items-center">
        <div className="relative flex h-11 w-[74px] items-center rounded-full bg-[#1D4ED8] px-1.5 shadow-inner">
          <motion.span
            initial={{ x: 0 }}
            whileInView={{ x: 30 }}
            viewport={{ once: true, amount: 0.6 }}
            transition={{ type: "spring", stiffness: 260, damping: 24, delay: 0.15 }}
            className="h-8 w-8 rounded-full bg-white shadow-md"
          />
        </div>
        <svg viewBox="0 0 92 40" fill="none" className="-ml-1 h-10 w-[92px]" aria-hidden="true">
          <motion.path
            d="M0 20 C26 20 50 10 88 4"
            stroke="#60A5FA"
            strokeWidth="2"
            strokeLinecap="round"
            initial={{ pathLength: 0 }}
            whileInView={{ pathLength: 1 }}
            viewport={{ once: true, amount: 0.6 }}
            transition={{ duration: 0.7, delay: 0.25, ease: EDITORIAL_EASE }}
          />
          <motion.path
            d="M0 20 C30 20 56 22 86 20"
            stroke="#1D4ED8"
            strokeWidth="2"
            strokeLinecap="round"
            initial={{ pathLength: 0 }}
            whileInView={{ pathLength: 1 }}
            viewport={{ once: true, amount: 0.6 }}
            transition={{ duration: 0.7, delay: 0.35, ease: EDITORIAL_EASE }}
          />
          <motion.path
            d="M0 20 C26 20 48 30 78 36"
            stroke="#34D399"
            strokeWidth="2"
            strokeLinecap="round"
            initial={{ pathLength: 0 }}
            whileInView={{ pathLength: 1 }}
            viewport={{ once: true, amount: 0.6 }}
            transition={{ duration: 0.7, delay: 0.45, ease: EDITORIAL_EASE }}
          />
        </svg>
      </div>
    );
  }

  return (
    <div className="mb-6 flex items-center gap-3">
      <span className="h-9 w-9 rounded-xl bg-[#BFDBFE]" />
      <span className="h-9 w-9 rounded-xl bg-[#6EE7B7]" />
      <span className="inline-flex items-center gap-1.5 rounded-xl bg-[#0F1117] px-3 py-2 font-mono text-xs text-white">
        <TerminalWindow className="h-3.5 w-3.5 text-[#60A5FA]" />
        npx inboxhog
      </span>
    </div>
  );
}

/**
 * Mirrors Fruitful frames 23–24:
 * Sticky left headline + vertical scroll-drawing Cobalt track with 01–04 nodes
 * + 4 generous right-hand white cards.
 */
export function TurnItOnTimeline() {
  const ref = useRef<HTMLDivElement>(null);
  const { scrollYProgress } = useScroll({
    target: ref,
    offset: ["start 65%", "end 65%"],
  });

  const smooth = useSpring(scrollYProgress, {
    stiffness: 32,
    damping: 24,
    mass: 1.25,
  });
  const lineScaleY = useTransform(smooth, [0, 1], [0.06, 1]);

  return (
    <section
      ref={ref}
      className="relative overflow-x-clip bg-white px-5 pb-24 pt-12 md:px-8 md:pb-32 md:pt-16"
    >
      <div className="mx-auto grid max-w-[1220px] gap-12 lg:grid-cols-12 lg:items-start lg:gap-10">
        {/* Sticky Left Column */}
        <div className="lg:sticky lg:top-32 lg:col-span-5">
          <h2 className="font-display text-[clamp(2.5rem,4.4vw,3.65rem)] font-medium leading-[1.06] tracking-[-0.035em] text-[#0B0D12]">
            It&apos;s all built for you.
            <span className="block text-[#64748B]">
              Just turn it on,
              <br />
              and watch it work.
            </span>
          </h2>
          <a
            href="#pricing"
            className="mt-7 inline-flex items-center justify-center rounded-full bg-[#1D4ED8] px-7 py-3.5 text-sm font-semibold text-white shadow-[0_10px_28px_rgba(29,78,216,0.24)] transition-all duration-200 hover:bg-[#1E40AF] active:scale-[0.98]"
          >
            Get Started
          </a>
        </div>

        {/* Center Cobalt Vertical Line + Right Cards */}
        <div className="relative lg:col-span-7">
          <div
            aria-hidden="true"
            className="absolute bottom-8 left-[17px] top-4 hidden w-[3px] overflow-hidden rounded-full bg-[#E4E7EC] sm:block"
          >
            <motion.div
              style={{ scaleY: lineScaleY, transformOrigin: "top" }}
              className="h-full w-full rounded-full bg-[#1D4ED8]"
            />
          </div>

          <div className="space-y-6">
            {STEPS.map((step) => (
              <motion.div
                key={step.num}
                initial={{ opacity: 0, y: 24 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.35 }}
                transition={{ duration: 0.65, ease: EDITORIAL_EASE }}
                className="relative flex items-start gap-6 sm:pl-14"
              >
                {/* Numbered Node */}
                <motion.span
                  initial={{ backgroundColor: "#E2E8F0", color: "#475569" }}
                  whileInView={{ backgroundColor: "#1D4ED8", color: "#FFFFFF" }}
                  viewport={{ once: true, amount: 0.5 }}
                  transition={{ duration: 0.45 }}
                  className="left-0 top-8 hidden h-9 w-9 shrink-0 items-center justify-center rounded-full font-mono text-xs font-bold shadow-sm sm:absolute sm:flex"
                >
                  {step.num}
                </motion.span>

                {/* White Elevated Step Card */}
                <div className="w-full rounded-[26px] border border-[#E4E7EC]/80 bg-white p-8 shadow-[0_12px_38px_rgba(15,23,42,0.06)]">
                  <span className="mb-3 inline-flex h-7 w-7 items-center justify-center rounded-full bg-[#1D4ED8] font-mono text-[0.68rem] font-bold text-white sm:hidden">
                    {step.num}
                  </span>
                  <StepGraphic kind={step.graphic} />
                  <h3 className="font-display text-[1.65rem] font-medium tracking-[-0.025em] text-[#0B0D12]">
                    {step.title}
                  </h3>
                  <p className="mt-2 max-w-md text-[1.03125rem] leading-[1.6] text-[#475569]">
                    {step.body}
                  </p>
                </div>
              </motion.div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
