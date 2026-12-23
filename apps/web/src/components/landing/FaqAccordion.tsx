"use client";

import { useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { CaretDown } from "@phosphor-icons/react";

const FAQS = [
  {
    q: "What makes InboxHog different from ManyChat?",
    a: "Instead of a 40-box node canvas and contact-based bills that spike when a Reel goes viral, InboxHog pairs direct Reel scheduling with a 3-field Playbook, Draft & Approve AI replies, flat pricing, and native CLI + Remote MCP agent support.",
  },
  {
    q: "Can I self-host InboxHog for free?",
    a: "Yes. InboxHog is licensed under GNU AGPL-3.0. Run it with Docker Compose using your own Meta Developer App, Supabase database, Upstash QStash, Cloudflare R2 bucket, and LLM key.",
  },
  {
    q: "How do you prevent the AI from sending bad links or spam?",
    a: "Every new Playbook defaults to Draft & Approve mode. Even in Auto-Send mode, a code-level URL whitelist validator (validateApprovedLinks) blocks any URL not explicitly approved in the Playbook, pauses on human takeover, and enforces Meta's 24-hour reply window.",
  },
  {
    q: "Do I have to paste my API keys into ChatGPT or Claude?",
    a: "No. The npx inboxhog CLI uses browser OAuth PKCE storing scoped tokens locally outside chat context, and our Remote MCP endpoint (/api/mcp) uses OAuth 2.1 with Dynamic Client Registration.",
  },
  {
    q: "Does self-hosting work with the official ChatGPT & Claude MCP connector?",
    a: "Yes. During OAuth consent, toggle 'Use my self-hosted instance' to relay tool calls through InboxHog Cloud's encrypted proxy — zero manual connector config required.",
  },
  {
    q: "How does Meta App Review affect early users?",
    a: "Developers self-hosting on their own Meta Dev App and invited Tester accounts can run every endpoint immediately in Development Mode. Public 1-click Cloud OAuth opens once Meta Business Verification, App Review, and Tech Provider verification clear.",
  },
] as const;

/**
 * Mirrors Fruitful November's clean rounded #F7F8FA accordion (`11027eea`)
 * flanked by our crisp black-ink monoline spot illustration.
 */
export function FaqAccordion() {
  const [openIndex, setOpenIndex] = useState<number | null>(0);

  return (
    <section id="faq" className="relative overflow-x-clip bg-white px-5 py-20 md:px-8 md:py-28">
      <div className="relative mx-auto max-w-5xl">
        <h2 className="font-display text-center text-[clamp(2.5rem,4.8vw,3.85rem)] font-medium tracking-[-0.035em] text-[#0B0D12]">
          Frequently asked Questions
        </h2>

        <div className="mt-12 grid items-center gap-8 lg:grid-cols-12">
          <div className="space-y-3 lg:col-span-9">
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
                    className="flex w-full items-center justify-between gap-4 px-6 py-5 text-left text-[0.96875rem] font-semibold text-[var(--color-text-primary)] focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[var(--color-accent-solid)]"
                  >
                    <span>{item.q}</span>
                    <motion.span
                      animate={{ rotate: isOpen ? 180 : 0 }}
                      transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
                      className="shrink-0 text-[var(--color-text-muted)]"
                    >
                      <CaretDown className="h-4 w-4" weight="bold" />
                    </motion.span>
                  </button>
                  <AnimatePresence initial={false}>
                    {isOpen && (
                      <motion.div
                        initial={{ opacity: 0, height: 0 }}
                        animate={{ opacity: 1, height: "auto" }}
                        exit={{ opacity: 0, height: 0 }}
                        transition={{ duration: 0.32, ease: [0.22, 1, 0.36, 1] }}
                      >
                        <p className="px-6 pb-5 text-sm leading-[1.65] text-[var(--color-text-muted)]">
                          {item.a}
                        </p>
                      </motion.div>
                    )}
                  </AnimatePresence>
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
