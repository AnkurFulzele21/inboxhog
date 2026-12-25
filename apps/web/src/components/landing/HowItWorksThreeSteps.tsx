"use client";

import Link from "next/link";
import { motion, useReducedMotion } from "motion/react";
import { ArrowRight, Check } from "@phosphor-icons/react";

const EDITORIAL_EASE: [number, number, number, number] = [0.22, 1, 0.36, 1];

const STEPS = [
  {
    num: "01",
    title: "Schedule Reels visually or from your agent",
    body: "Connect any Instagram Professional account in 90 seconds, then queue Reels from the Web Calendar, npx inboxhog CLI, or Claude & ChatGPT over MCP.",
    preview: (
      <div className="mt-6 flex items-center justify-between rounded-2xl border border-[#E4ECFA] bg-[#F4F8FF]/80 px-4 py-3.5">
        <div className="flex items-center gap-3">
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#1D4ED8] font-display text-xs font-semibold text-white">
            IG
          </span>
          <div>
            <p className="text-sm font-semibold text-[#0B0D12]">@yourbrand</p>
            <p className="text-xs text-[#525866]">Web · CLI · MCP ready</p>
          </div>
        </div>
        <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-[#ECFDF5] text-[#047857]">
          <Check className="h-3.5 w-3.5" weight="bold" />
        </span>
      </div>
    ),
  },
  {
    num: "02",
    title: "Attach a 3-field Inbound Automation",
    body: "Pick your comment keyword (like GUIDE or LINK), toggle an optional Follow-Gate button check, and paste your approved link. Zero flowcharts.",
    preview: (
      <div className="mt-6 space-y-2 rounded-2xl border border-[#E4ECFA] bg-[#F4F8FF]/80 p-4 text-sm">
        <div className="flex items-center justify-between">
          <span className="text-[#525866]">Trigger keyword</span>
          <span className="rounded-lg bg-white px-2.5 py-0.5 font-semibold text-[#1D4ED8] ring-1 ring-[#DCE6F7]">
            GUIDE
          </span>
        </div>
        <div className="flex items-center justify-between">
          <span className="text-[#525866]">Follow check</span>
          <span className="font-medium text-[#047857]">Enabled</span>
        </div>
        <div className="flex items-center justify-between">
          <span className="text-[#525866]">Reply mode</span>
          <span className="font-medium text-[#0B0D12]">Draft &amp; Approve</span>
        </div>
      </div>
    ),
  },
  {
    num: "03",
    title: "Close leads & own every contact",
    body: "Every comment gets a natural reply and instant DM. AI Closer answers follow-up questions, captures emails, and exports cleanly to CSV.",
    preview: (
      <div className="mt-6 flex items-center justify-between rounded-2xl border border-[#E4ECFA] bg-[#F4F8FF]/80 px-4 py-3.5">
        <div>
          <p className="text-sm font-semibold text-[#0B0D12]">lead@creatorstudio.co</p>
          <p className="text-xs text-[#525866]">Captured from Reel comment</p>
        </div>
        <span className="rounded-full bg-[#EFF6FF] px-3 py-1 text-xs font-semibold text-[#1D4ED8]">
          Hot lead
        </span>
      </div>
    ),
  },
] as const;

export function HowItWorksThreeSteps() {
  const prefersReducedMotion = useReducedMotion();

  return (
    <section
      id="how-it-works"
      className="relative overflow-x-clip border-y border-[#E4ECFA] bg-[#F4F8FF]/55 px-4 py-16 sm:px-6 md:px-8 md:py-24"
    >
      <div className="mx-auto max-w-[1160px]">
        <div className="flex flex-col items-start justify-between gap-6 md:flex-row md:items-end">
          <div className="max-w-2xl">
            <p className="font-sans text-sm font-medium text-[#1D4ED8]">
              How it works
            </p>
            <h2 className="font-display mt-2.5 text-[2.05rem] font-semibold leading-[1.06] tracking-[-0.035em] text-[#0B0D12] [text-wrap:balance] sm:text-[2.85rem]">
              Run scheduling &amp; inbound DMs{" "}
              <span className="font-editorial-serif font-normal italic text-[#1D4ED8]">
                your way.
              </span>
            </h2>
          </div>

          <Link
            href="/login?mode=signup"
            className="inline-flex h-12 shrink-0 items-center justify-center gap-2 rounded-full bg-[#1D4ED8] px-6 text-sm font-semibold text-white shadow-[0_8px_22px_rgba(29,78,216,0.22)] transition-all hover:bg-[#1E40AF] active:scale-[0.98]"
          >
            Start 7-day free trial
            <ArrowRight className="h-4 w-4" weight="bold" />
          </Link>
        </div>

        <div className="mt-12 grid gap-6 md:grid-cols-3 md:gap-8">
          {STEPS.map((step, idx) => (
            <motion.article
              key={step.num}
              initial={prefersReducedMotion ? false : { opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.2 }}
              transition={{ duration: 0.5, delay: idx * 0.06, ease: EDITORIAL_EASE }}
              className="flex flex-col justify-between rounded-[26px] border border-[#E4ECFA] bg-white p-7 shadow-[0_14px_40px_-24px_rgba(11,13,18,0.1)]"
            >
              <div>
                <span className="font-editorial-serif text-5xl font-normal italic leading-none text-[#1D4ED8]">
                  {step.num}
                </span>
                <h3 className="font-display mt-5 text-[1.45rem] font-semibold leading-[1.16] tracking-[-0.025em] text-[#0B0D12]">
                  {step.title}
                </h3>
                <p className="mt-3 text-[0.97rem] leading-[1.6] text-[#525866]">
                  {step.body}
                </p>
              </div>
              {step.preview}
            </motion.article>
          ))}
        </div>
      </div>
    </section>
  );
}
