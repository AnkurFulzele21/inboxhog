"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { ArrowRight, TerminalWindow } from "@phosphor-icons/react";
import { InteractiveDashboardShowcase } from "./InteractiveDashboardShowcase";

const EDITORIAL_EASE: [number, number, number, number] = [0.22, 1, 0.36, 1];

const HERO_AGENTS = [
  "AI agents",
  "Claude",
  "ChatGPT",
  "Antigravity",
  "Web Studio",
] as const;

const PROOF_STATS = [
  { value: "90 sec", label: "Instagram setup via Meta Login" },
  { value: "3–15s", label: "Configurable queued DM delay" },
  { value: "Unlimited", label: "Contacts on every plan" },
  { value: "24/7", label: "AI replies & lead capture" },
] as const;

const AGENT_PLATFORMS: Array<{ name: string; logo?: string }> = [
  { name: "Claude", logo: "/logos/claude.webp" },
  { name: "ChatGPT", logo: "/logos/chatgpt.webp" },
  { name: "n8n", logo: "/logos/n8n.webp" },
  { name: "Make", logo: "/logos/make.webp" },
  { name: "Zapier", logo: "/logos/zapier.webp" },
  { name: "CLI" },
];

export function ScrollInsetHero() {
  const prefersReducedMotion = useReducedMotion();
  const [agentIdx, setAgentIdx] = useState(0);

  useEffect(() => {
    if (prefersReducedMotion) return;
    const id = window.setInterval(() => {
      setAgentIdx((prev) => (prev + 1) % HERO_AGENTS.length);
    }, 2600);
    return () => window.clearInterval(id);
  }, [prefersReducedMotion]);

  return (
    <div id="hero" className="relative overflow-x-clip bg-white">
      <section
        className="relative px-3.5 pb-10 pt-24 sm:px-4 sm:pb-12 sm:pt-32 md:px-8 md:pb-16 md:pt-36"
        style={{
          background:
            "linear-gradient(180deg, #EAF3FB 0%, #D9EBF9 42%, #EEF5FC 74%, #FFFFFF 100%)",
        }}
      >
        {/* Subtle luminous radial sky highlight */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute left-1/2 top-16 h-[560px] w-[1080px] -translate-x-1/2 rounded-full bg-white/55 blur-3xl"
        />

        {/* Stationary ambient depth cards (zero scroll movement) */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 hidden overflow-hidden md:block"
        >
          <div className="absolute -left-10 top-32 w-64 rounded-3xl border border-white/70 bg-white/70 p-5 opacity-60 shadow-lg blur-[11px]">
            <div className="h-3 w-24 rounded-full bg-[#1D4ED8]/50" />
            <div className="mt-3.5 h-3.5 w-44 rounded-full bg-[#94A3B8]/50" />
            <div className="mt-2.5 h-3 w-36 rounded-full bg-[#CBD5E1]/60" />
          </div>

          <div className="absolute left-6 top-[46%] w-64 rounded-3xl border border-white/70 bg-white/75 p-5 opacity-55 shadow-lg blur-[11px]">
            <div className="flex items-center gap-2.5">
              <span className="h-8 w-8 rounded-full bg-[#1D4ED8]/40" />
              <span className="h-3 w-28 rounded-full bg-[#94A3B8]/50" />
            </div>
            <div className="mt-3.5 h-12 w-full rounded-xl bg-[#BFDBFE]/55" />
          </div>

          <div className="absolute right-6 top-28 w-68 rounded-3xl border border-white/70 bg-white/70 p-5 opacity-60 shadow-lg blur-[11px]">
            <div className="flex items-center justify-between">
              <span className="h-3.5 w-24 rounded-full bg-[#1D4ED8]/50" />
              <span className="h-6 w-14 rounded-full bg-[#60A5FA]/50" />
            </div>
            <div className="mt-3.5 h-3.5 w-48 rounded-full bg-[#94A3B8]/45" />
          </div>

          <div className="absolute -right-8 top-[42%] w-72 rounded-3xl border border-white/70 bg-[#DBEAFE]/75 p-5 opacity-60 shadow-lg blur-[11px]">
            <div className="h-9 w-28 rounded-xl bg-[#1D4ED8]/45" />
            <div className="mt-3.5 h-3 w-40 rounded-full bg-[#64748B]/45" />
          </div>

          <div className="absolute bottom-24 right-[10%] w-64 rounded-3xl border border-white/70 bg-white/75 p-5 opacity-55 shadow-lg blur-[11px]">
            <div className="h-3.5 w-28 rounded-full bg-[#60A5FA]/40" />
            <div className="mt-3 h-3 w-44 rounded-full bg-[#CBD5E1]/70" />
          </div>
        </div>

        {/* Top Editorial Header */}
        <div className="relative z-10 mx-auto max-w-5xl px-1 text-center sm:px-6">
          <h1 className="font-display mx-auto mt-1 max-w-[960px] text-[1.85rem] font-semibold leading-[1.1] tracking-[-0.04em] text-[#0B0D12] [text-wrap:balance] sm:mt-2 sm:text-[3.05rem] lg:text-[4.05rem]">
            Run your Instagram{" "}
            <span className="font-editorial-serif font-normal italic tracking-[-0.015em] text-[#1D4ED8]">
              Reels &amp; DMs
            </span>{" "}
            on autopilot with{" "}
            <span className="mt-1 inline-flex min-w-[155px] items-center justify-center rounded-full border border-[#BFDBFE] bg-[#EFF6FF]/95 px-3 py-0.5 align-baseline font-editorial-serif font-normal italic tracking-[-0.015em] text-[#1D4ED8] shadow-[0_6px_22px_-8px_rgba(29,78,216,0.28)] sm:min-w-[240px] sm:px-4">
              <AnimatePresence mode="wait" initial={false}>
                <motion.span
                  key={HERO_AGENTS[agentIdx]}
                  initial={prefersReducedMotion ? false : { opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: -10 }}
                  transition={{ duration: 0.24, ease: EDITORIAL_EASE }}
                >
                  {HERO_AGENTS[agentIdx]}
                </motion.span>
              </AnimatePresence>
            </span>
          </h1>

          <p className="mx-auto mt-3.5 max-w-[640px] text-[0.94rem] leading-[1.52] text-[#475569] sm:mt-5 sm:text-[1.08rem]">
            Schedule Reels, automate Comment-to-DM flows, and turn inbound DMs into leads around the clock — with unlimited contacts.
          </p>

          <div className="mx-auto mt-5 flex flex-row flex-wrap items-center justify-center gap-2 sm:mt-7 sm:gap-3">
            <Link
              href="/login?mode=signup"
              className="inline-flex h-10 items-center justify-center gap-1.5 rounded-full bg-[#1D4ED8] px-4 text-xs font-semibold text-white shadow-[0_8px_22px_rgba(29,78,216,0.24)] transition-all hover:bg-[#1E40AF] active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1D4ED8] sm:h-12 sm:gap-2 sm:px-6 sm:text-[0.95rem]"
            >
              <span>Start 7-day free trial</span>
              <ArrowRight className="h-3.5 w-3.5 sm:h-4 sm:w-4" weight="bold" />
            </Link>
            <a
              href="#pricing"
              className="inline-flex h-10 items-center justify-center gap-1.5 rounded-full border border-[#E4E7EC] bg-white px-4 text-xs font-medium text-[#0B0D12] shadow-[0_2px_8px_rgba(11,13,18,0.04)] transition-colors hover:bg-[#F8FAFC] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1D4ED8] sm:h-12 sm:px-5 sm:text-[0.95rem]"
            >
              See pricing
            </a>
          </div>

          <p className="mt-3 text-[11px] font-medium text-[#64748B] sm:text-xs">
            7-day free trial · Instant setup · Cancel anytime
          </p>
        </div>

        {/* Stationary Cobalt Meadow Stage + Live Code-Driven Dashboard Tutorial */}
        <div className="relative z-10 mx-auto mt-8 max-w-[1220px] px-0 sm:mt-12 sm:px-6">
          <div className="relative overflow-hidden rounded-[22px] border border-[#DBEAFE] bg-[#0B132B] px-2.5 pb-5 pt-4 shadow-[0_24px_64px_-20px_rgba(11,19,43,0.26)] sm:rounded-[34px] sm:px-8 sm:pb-12 sm:pt-8 md:px-12 md:pb-14 md:pt-10">
            {/* Stationary Painterly Cobalt Hills & Wildflower Meadow Backdrop */}
            <img
              src="/images/hero-cobalt-meadow.jpg"
              alt=""
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 h-full w-full select-none object-cover object-center"
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-0 top-0 h-[32%] bg-gradient-to-b from-white/75 via-[#EFF6FF]/25 to-transparent"
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-0 bottom-0 h-[34%] bg-gradient-to-t from-[#0B132B]/45 via-transparent to-transparent"
            />

            <InteractiveDashboardShowcase />
          </div>
        </div>
      </section>

      {/* Compact Agent Proof + 4-Metric Strip */}
      <section className="bg-white px-4 pb-12 pt-8 sm:px-6 md:px-8 md:pb-20 md:pt-12">
        <div className="mx-auto max-w-[1040px] text-center">
          <p className="text-sm text-[#525866]">
            Everything you see here, your AI agent can do too.{" "}
            <Link
              href="/docs#mcp"
              className="font-semibold text-[#1D4ED8] hover:underline"
            >
              See how &rarr;
            </Link>
          </p>
          <div className="mt-3.5 flex flex-wrap items-center justify-center gap-2">
            {AGENT_PLATFORMS.map((item) => (
              <span
                key={item.name}
                className="inline-flex items-center gap-2 rounded-full border border-[#E4ECFA] bg-white px-3.5 py-1.5 text-xs font-semibold text-[#334155] shadow-[0_2px_8px_rgba(11,13,18,0.03)]"
              >
                {item.logo ? (
                  <img
                    src={item.logo}
                    alt={item.name}
                    className="h-4 w-4 rounded-[4px] object-contain"
                  />
                ) : (
                  <TerminalWindow className="h-4 w-4 text-[#1D4ED8]" weight="duotone" />
                )}
                <span>{item.name}</span>
              </span>
            ))}
          </div>

          <div className="mt-10 grid grid-cols-2 gap-3 sm:gap-5 md:grid-cols-4 md:gap-6">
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
    </div>
  );
}
