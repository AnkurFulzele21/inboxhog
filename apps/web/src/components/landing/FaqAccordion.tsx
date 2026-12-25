"use client";

import { useState } from "react";
import { motion, useReducedMotion } from "motion/react";
import { CaretDown } from "@phosphor-icons/react";
import { cn } from "@/lib/utils";

const FAQS = [
  {
    q: "What is InboxHog and what does it automate?",
    a: "InboxHog is an agentic Instagram scheduling and inbound DM platform built on the Instagram Platform API. Schedule Reels on a visual calendar, build custom multi-step Comment-to-DM automations with optional Follow-Gate checks, capture emails, qualify leads with a safe AI Closer, and operate everything from Web Studio, CLI, or Claude & ChatGPT over Remote MCP.",
  },
  {
    q: "How do you keep AI replies safe and on-brand?",
    a: "Every new automation defaults to Draft & Approve mode. Even in Auto-Send mode, a strict approved-URL whitelist blocks any link not explicitly added by you, manual replies pause AI automatically, and Meta's 24-hour messaging window is always enforced.",
  },
  {
    q: "Which Instagram accounts can I connect?",
    a: "Any Instagram Professional account (Creator or Business) connects cleanly through Instagram / Meta Login in about 90 seconds, with instant account switching and one-click disconnect anytime.",
  },
  {
    q: "How do Claude, ChatGPT, and Antigravity connect securely?",
    a: "No API keys ever need to be pasted into chat. Both our Remote MCP endpoint (/api/mcp) and the npx inboxhog CLI use browser OAuth 2.1 with PKCE and revocable scoped sessions.",
  },
  {
    q: "Are contacts really unlimited on every plan?",
    a: "Yes. Store unlimited leads and emails across Starter, Pro, and Agency with flat monthly or yearly billing — export clean CSV or JSON anytime with zero lock-in.",
  },
  {
    q: "Can I self-host InboxHog on my own server?",
    a: "Yes. For engineering teams that prefer running their own infrastructure, InboxHog's source code is available under GNU AGPL-3.0 with Docker Compose setup instructions in our API docs.",
  },
] as const;

/**
 * Rounded #F7F8FA accordion with all answers kept in the SSR DOM via CSS grid-rows
 * so both mobile animations and non-JS AI/search crawlers stay smooth and complete.
 */
export function FaqAccordion() {
  const prefersReducedMotion = useReducedMotion();
  const [openIndex, setOpenIndex] = useState<number | null>(0);

  return (
    <section id="faq" className="relative overflow-x-clip bg-white px-4 py-14 sm:px-5 md:px-8 md:py-28">
      <div className="relative mx-auto max-w-5xl">
        <h2 className="font-display text-center text-[2rem] font-medium leading-[1.08] tracking-[-0.035em] text-[#0B0D12] sm:text-[clamp(2.5rem,4.8vw,3.85rem)]">
          Frequently asked questions
        </h2>

        <div className="mt-8 grid items-center gap-8 sm:mt-12 lg:grid-cols-12">
          <div className="space-y-2.5 sm:space-y-3 lg:col-span-9">
            {FAQS.map((item, idx) => {
              const isOpen = openIndex === idx;
              return (
                <div
                  key={item.q}
                  className="overflow-hidden rounded-2xl bg-[var(--color-bg-subtle)] transition-colors"
                >
                  <button
                    type="button"
                    onClick={() => setOpenIndex(isOpen ? null : idx)}
                    aria-expanded={isOpen}
                    className="flex w-full items-center justify-between gap-4 px-5 py-4 text-left text-[0.9375rem] font-semibold text-[var(--color-text-primary)] focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[var(--color-accent-solid)] sm:px-6 sm:py-5 sm:text-[0.96875rem]"
                  >
                    <span>{item.q}</span>
                    <motion.span
                      animate={{ rotate: isOpen ? 180 : 0 }}
                      transition={{
                        duration: prefersReducedMotion ? 0 : 0.24,
                        ease: [0.22, 1, 0.36, 1],
                      }}
                      className="shrink-0 text-[var(--color-text-muted)]"
                    >
                      <CaretDown className="h-4 w-4" weight="bold" />
                    </motion.span>
                  </button>
                  <div
                    className={cn(
                      "grid transition-[grid-template-rows,opacity] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]",
                      isOpen ? "grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0"
                    )}
                  >
                    <div className="overflow-hidden">
                      <p className="px-5 pb-4 text-[0.95rem] leading-[1.65] text-[var(--color-text-muted)] sm:px-6 sm:pb-5">
                        {item.a}
                      </p>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          <div className="hidden items-center justify-center lg:col-span-3 lg:flex">
            <img
              src="/images/faq-thinking-hog.webp"
              alt="InboxHog thinking mascot"
              loading="lazy"
              className="w-52 max-w-full select-none mix-blend-multiply xl:w-60"
            />
          </div>
        </div>
      </div>
    </section>
  );
}
