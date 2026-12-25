"use client";

import { useState } from "react";
import { motion, useReducedMotion } from "motion/react";
import { CaretDown } from "@phosphor-icons/react";
import { cn } from "@/lib/utils";

const FAQS = [
  {
    q: "What makes InboxHog different from Postiz and ManyChat?",
    a: "Postiz focuses on outbound scheduling alone, while ManyChat locks you into a 40-box node canvas with contact-based bills that spike when a Reel goes viral. InboxHog unifies both worlds in one agentic platform: schedule Reels, run 3-field Comment-to-DM Automations, close inbound leads with Draft & Approve AI, and control everything from Web Studio, CLI, or Remote MCP at flat pricing.",
  },
  {
    q: "Can I self-host InboxHog for free?",
    a: "Yes. InboxHog is licensed under GNU AGPL-3.0. Run it with Docker Compose using your own Meta Developer App, Postgres database, queue worker, object storage bucket, and LLM key.",
  },
  {
    q: "How do you prevent the AI from sending bad links or spam?",
    a: "Every new automation defaults to Draft & Approve mode. Even in Auto-Send mode, a strict approved-URL whitelist blocks any link not explicitly added by you, pauses automatically on human takeover, and enforces Meta's 24-hour reply window.",
  },
  {
    q: "Do I have to paste my API keys into ChatGPT or Claude?",
    a: "No. The npx inboxhog CLI uses browser OAuth 2.1 with PKCE storing scoped tokens locally outside chat context, and our Remote MCP endpoint (/api/mcp) uses OAuth 2.1 with Dynamic Client Registration.",
  },
  {
    q: "Does self-hosting work with the official ChatGPT & Claude MCP connector?",
    a: "Yes. During OAuth consent, toggle 'Self-hosted' to relay tool calls through InboxHog Cloud's encrypted proxy — zero manual connector config required.",
  },
  {
    q: "Which Instagram accounts can I connect?",
    a: "Any Instagram Professional account (Creator or Business) connects cleanly through Instagram / Meta Login, with instant account switching and one-click disconnect anytime.",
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

          <div className="hidden justify-center lg:col-span-3 lg:flex">
            <img
              src="/images/faq-spot-ink.jpg"
              alt=""
              aria-hidden="true"
              className="w-44 max-w-full mix-blend-multiply opacity-90"
            />
          </div>
        </div>
      </div>
    </section>
  );
}
