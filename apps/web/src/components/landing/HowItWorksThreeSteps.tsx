"use client";

import Link from "next/link";
import { motion, useReducedMotion } from "motion/react";
import { ArrowRight } from "@phosphor-icons/react";

const EDITORIAL_EASE: [number, number, number, number] = [0.22, 1, 0.36, 1];

const STEPS = [
  {
    num: "01",
    title: "Schedule Reels visually or from your agent",
    body: "Connect any Instagram Professional account in 90 seconds, then queue Reels from the Web Calendar, terminal CLI, or Claude & ChatGPT.",
    image: "/images/screens/schedule.jpg",
    alt: "InboxHog visual Reel scheduling calendar",
  },
  {
    num: "02",
    title: "Build custom multi-step DM flows",
    body: "Pick your comment keyword, stack as many button steps and Follow-Gate checks as you need, and preview every tap before going live.",
    image: "/images/screens/automations.jpg",
    alt: "InboxHog multi-step automation builder with live Instagram preview",
  },
  {
    num: "03",
    title: "Close leads & own every contact",
    body: "Every comment gets a natural reply and instant DM. AI Closer answers follow-up questions, captures emails, and exports cleanly to CSV.",
    image: "/images/screens/home.jpg",
    alt: "InboxHog live overview with captured leads and reply rate",
  },
] as const;

export function HowItWorksThreeSteps() {
  const prefersReducedMotion = useReducedMotion();

  return (
    <section
      id="how-it-works"
      className="relative overflow-x-clip border-y border-[#E4ECFA] bg-[#F4F8FF]/55 px-4 py-14 sm:px-6 md:px-8 md:py-24"
    >
      <div className="mx-auto max-w-[1160px]">
        <div className="flex flex-col items-center justify-between gap-5 text-center md:flex-row md:items-end md:text-left">
          <div className="max-w-2xl">
            <p className="font-sans text-sm font-medium text-[#1D4ED8]">
              How it works
            </p>
            <h2 className="font-display mt-2.5 text-[2rem] font-semibold leading-[1.06] tracking-[-0.035em] text-[#0B0D12] [text-wrap:balance] sm:text-[2.85rem]">
              Run scheduling &amp; inbound DMs{" "}
              <span className="font-editorial-serif font-normal italic text-[#1D4ED8]">
                your way.
              </span>
            </h2>
          </div>

          <Link
            href="/login?mode=signup"
            className="inline-flex h-11 shrink-0 items-center justify-center gap-2 rounded-full bg-[#1D4ED8] px-6 text-sm font-semibold text-white shadow-[0_8px_22px_rgba(29,78,216,0.22)] transition-all hover:bg-[#1E40AF] active:scale-[0.98] sm:h-12"
          >
            Start 7-day free trial
            <ArrowRight className="h-4 w-4" weight="bold" />
          </Link>
        </div>

        <div className="mt-10 grid gap-6 sm:mt-12 md:grid-cols-3 md:gap-8">
          {STEPS.map((step, idx) => (
            <motion.article
              key={step.num}
              initial={prefersReducedMotion ? false : { opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.2 }}
              transition={{ duration: 0.5, delay: idx * 0.06, ease: EDITORIAL_EASE }}
              className="flex flex-col justify-between rounded-[26px] border border-[#E4ECFA] bg-white p-6 shadow-[0_14px_40px_-24px_rgba(11,13,18,0.1)] sm:p-7"
            >
              <div>
                <span className="font-editorial-serif text-5xl font-normal italic leading-none text-[#1D4ED8]">
                  {step.num}
                </span>
                <h3 className="font-display mt-4 text-[1.38rem] font-semibold leading-[1.18] tracking-[-0.025em] text-[#0B0D12] sm:mt-5 sm:text-[1.45rem]">
                  {step.title}
                </h3>
                <p className="mt-2.5 text-[0.95rem] leading-[1.6] text-[#525866] sm:mt-3 sm:text-[0.97rem]">
                  {step.body}
                </p>
              </div>
              <div className="mt-6 overflow-hidden rounded-2xl border border-[#DCE6F7] bg-[#F8FAFC] shadow-[0_10px_28px_-16px_rgba(11,19,43,0.16)]">
                <img
                  src={step.image}
                  alt={step.alt}
                  loading="lazy"
                  className="aspect-[16/10] w-full object-cover object-top"
                />
              </div>
            </motion.article>
          ))}
        </div>
      </div>
    </section>
  );
}
