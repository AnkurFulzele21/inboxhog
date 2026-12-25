"use client";

import { useState } from "react";
import { motion, useReducedMotion } from "motion/react";
import {
  ArrowsClockwise,
  Check,
  ClockCountdown,
  LinkBreak,
  PaperPlaneTilt,
  Timer,
} from "@phosphor-icons/react";

const EDITORIAL_EASE: [number, number, number, number] = [0.22, 1, 0.36, 1];

export function SafetyAndOutcomeBento() {
  const prefersReducedMotion = useReducedMotion();
  const [approved, setApproved] = useState(false);

  return (
    <section
      id="features"
      className="relative overflow-x-clip bg-white px-4 py-14 sm:px-6 md:px-8 md:py-24"
    >
      <div className="mx-auto max-w-[1160px]">
        <div className="mx-auto max-w-2xl text-center">
          <p className="font-sans text-sm font-medium text-[#1D4ED8]">
            Built for trust &amp; conversion
          </p>
          <h2 className="font-display mt-2.5 text-[2rem] font-semibold leading-[1.06] tracking-[-0.035em] text-[#0B0D12] [text-wrap:balance] sm:text-[2.85rem]">
            Every reply safe, human, and{" "}
            <span className="font-editorial-serif font-normal italic text-[#1D4ED8]">
              on your terms.
            </span>
          </h2>
        </div>

        <div className="mt-10 grid gap-5 sm:mt-12 sm:gap-6 md:grid-cols-2">
          {/* Plate 1 — Real Live Follow-Gate Inbox Screenshot */}
          <motion.article
            initial={prefersReducedMotion ? false : { opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.18 }}
            transition={{ duration: 0.5, ease: EDITORIAL_EASE }}
            className="flex flex-col justify-between rounded-[28px] border border-[#E4ECFA] bg-[#F4F8FF]/65 p-6 sm:p-9"
          >
            <div>
              <h3 className="font-display text-[1.45rem] font-semibold leading-[1.15] tracking-[-0.025em] text-[#0B0D12] sm:text-[1.6rem]">
                Grow followers before unlocking the link
              </h3>
              <p className="mt-2.5 text-[0.95rem] leading-[1.6] text-[#525866] sm:text-[0.98rem]">
                Turn one-tap comment keywords into real opt-in conversations with an optional follow check inside Instagram DMs.
              </p>
            </div>

            <div className="mt-6 overflow-hidden rounded-2xl border border-[#DCE6F7] bg-white shadow-[0_12px_32px_-20px_rgba(11,13,18,0.14)]">
              <img
                src="/images/screens/inbox.jpg"
                alt="Real InboxHog live DM inbox showing a follow-gate verification flow"
                loading="lazy"
                className="aspect-[16/10] w-full object-cover object-top"
              />
            </div>
          </motion.article>

          {/* Plate 2 — Interactive Draft & Approve AI Closer */}
          <motion.article
            initial={prefersReducedMotion ? false : { opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.18 }}
            transition={{ duration: 0.5, delay: 0.05, ease: EDITORIAL_EASE }}
            className="flex flex-col justify-between rounded-[28px] border border-[#E4ECFA] bg-[#F4F8FF]/65 p-6 sm:p-9"
          >
            <div>
              <h3 className="font-display text-[1.45rem] font-semibold leading-[1.15] tracking-[-0.025em] text-[#0B0D12] sm:text-[1.6rem]">
                Review AI replies in one click
              </h3>
              <p className="mt-2.5 text-[0.95rem] leading-[1.6] text-[#525866] sm:text-[0.98rem]">
                Every new automation defaults to Draft &amp; Approve. Only URLs you approve can ever be sent, and manual replies pause AI automatically.
              </p>
            </div>

            <div className="mt-6 space-y-3 rounded-2xl border border-[#E4ECFA] bg-white p-5 shadow-[0_12px_32px_-20px_rgba(11,13,18,0.12)]">
              <p className="rounded-2xl rounded-tl-sm bg-[#F4F8FF] px-4 py-2.5 text-sm text-[#0B0D12]">
                &ldquo;Do you include templates for launch Reels?&rdquo;
              </p>
              <div
                className={
                  approved
                    ? "ml-auto max-w-[92%] rounded-2xl rounded-tr-sm bg-[#1D4ED8] px-4 py-3 text-sm text-white transition-colors"
                    : "rounded-2xl border border-[#BFDBFE] bg-[#EFF6FF] px-4 py-3 text-sm text-[#0B0D12] transition-colors"
                }
              >
                <p>
                  Yes — you get ready-made templates plus your approved link at yourbrand.com/guide.
                </p>
                {approved ? (
                  <p className="mt-2 inline-flex items-center gap-1.5 text-xs font-medium text-white/90">
                    <Check className="h-3.5 w-3.5" weight="bold" />
                    Approved &amp; sent cleanly
                  </p>
                ) : (
                  <button
                    type="button"
                    onClick={() => setApproved(true)}
                    className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-[#1D4ED8] px-4 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-[#1E40AF]"
                  >
                    <PaperPlaneTilt className="h-3.5 w-3.5" weight="fill" />
                    Approve &amp; Send
                  </button>
                )}
              </div>
            </div>
          </motion.article>

          {/* Plate 3 — Meta API Compliance & Anti-Ban Pacing */}
          <motion.article
            initial={prefersReducedMotion ? false : { opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.18 }}
            transition={{ duration: 0.5, delay: 0.08, ease: EDITORIAL_EASE }}
            className="flex flex-col justify-between rounded-[28px] border border-[#E4ECFA] bg-white p-6 shadow-[0_14px_40px_-26px_rgba(11,13,18,0.12)] sm:p-9"
          >
            <div>
              <h3 className="font-display text-[1.45rem] font-semibold leading-[1.15] tracking-[-0.025em] text-[#0B0D12] sm:text-[1.6rem]">
                Account-safe pacing by design
              </h3>
              <p className="mt-2.5 text-[0.95rem] leading-[1.6] text-[#525866] sm:text-[0.98rem]">
                Built exclusively on the Instagram Platform API — never browser scraping or password sharing.
              </p>
            </div>

            <ul className="mt-6 space-y-3 text-sm text-[#0B0D12]">
              {[
                { icon: Timer, text: "3–15s natural staggered pacing on viral spikes" },
                { icon: ArrowsClockwise, text: "Rotating public comment replies to avoid repetition" },
                { icon: ClockCountdown, text: "Strict 24-hour messaging window enforcement" },
                { icon: LinkBreak, text: "Instant one-click account disconnect anytime" },
              ].map((item) => {
                const ItemIcon = item.icon;
                return (
                  <li key={item.text} className="flex items-start gap-3">
                    <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-[#EFF6FF] text-[#1D4ED8] ring-1 ring-[#DBEAFE]">
                      <ItemIcon className="h-3.5 w-3.5" weight="duotone" />
                    </span>
                    <span className="pt-0.5 leading-snug">{item.text}</span>
                  </li>
                );
              })}
            </ul>
          </motion.article>

          {/* Plate 4 — Real Live Dashboard Leads Overview */}
          <motion.article
            initial={prefersReducedMotion ? false : { opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.18 }}
            transition={{ duration: 0.5, delay: 0.12, ease: EDITORIAL_EASE }}
            className="flex flex-col justify-between rounded-[28px] border border-[#E4ECFA] bg-white p-6 shadow-[0_14px_40px_-26px_rgba(11,13,18,0.12)] sm:p-9"
          >
            <div>
              <h3 className="font-display text-[1.45rem] font-semibold leading-[1.15] tracking-[-0.025em] text-[#0B0D12] sm:text-[1.6rem]">
                Own every email &amp; hot lead
              </h3>
              <p className="mt-2.5 text-[0.95rem] leading-[1.6] text-[#525866] sm:text-[0.98rem]">
                Unlimited contacts on every plan. Search by keyword or intent, sync to your tools, or export clean CSV anytime.
              </p>
            </div>

            <div className="mt-6 overflow-hidden rounded-2xl border border-[#DCE6F7] bg-[#F8FAFC] shadow-[0_12px_32px_-20px_rgba(11,13,18,0.12)]">
              <img
                src="/images/screens/home.jpg"
                alt="Real InboxHog dashboard showing live inbound DMs, captured emails, and reply velocity"
                loading="lazy"
                className="aspect-[16/10] w-full object-cover object-top"
              />
            </div>
          </motion.article>
        </div>
      </div>
    </section>
  );
}
