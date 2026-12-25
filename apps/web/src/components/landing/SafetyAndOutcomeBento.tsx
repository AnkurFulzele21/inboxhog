"use client";

import { useState } from "react";
import { motion, useReducedMotion } from "motion/react";
import { Check, CheckCircle, PaperPlaneTilt } from "@phosphor-icons/react";

const EDITORIAL_EASE: [number, number, number, number] = [0.22, 1, 0.36, 1];

export function SafetyAndOutcomeBento() {
  const prefersReducedMotion = useReducedMotion();
  const [approved, setApproved] = useState(false);

  return (
    <section
      id="features"
      className="relative overflow-x-clip bg-white px-4 py-16 sm:px-6 md:px-8 md:py-24"
    >
      <div className="mx-auto max-w-[1160px]">
        <div className="mx-auto max-w-2xl text-center">
          <p className="font-sans text-sm font-medium text-[#1D4ED8]">
            Built for trust &amp; conversion
          </p>
          <h2 className="font-display mt-2.5 text-[2.05rem] font-semibold leading-[1.06] tracking-[-0.035em] text-[#0B0D12] [text-wrap:balance] sm:text-[2.85rem]">
            Every reply safe, human, and{" "}
            <span className="font-editorial-serif font-normal italic text-[#1D4ED8]">
              on your terms.
            </span>
          </h2>
        </div>

        <div className="mt-12 grid gap-6 md:grid-cols-2">
          {/* Plate 1 — Follow-Gate Conversion Flow */}
          <motion.article
            initial={prefersReducedMotion ? false : { opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.18 }}
            transition={{ duration: 0.5, ease: EDITORIAL_EASE }}
            className="flex flex-col justify-between rounded-[28px] border border-[#E4ECFA] bg-[#F4F8FF]/65 p-7 sm:p-9"
          >
            <div>
              <h3 className="font-display text-[1.6rem] font-semibold leading-[1.15] tracking-[-0.025em] text-[#0B0D12]">
                Grow followers before unlocking the link
              </h3>
              <p className="mt-2.5 text-[0.98rem] leading-[1.6] text-[#525866]">
                Turn one-tap comment keywords into real opt-in conversations with an optional follow check inside Instagram DMs.
              </p>
            </div>

            <div className="mt-7 space-y-2.5 rounded-2xl border border-[#E4ECFA] bg-white p-5 shadow-[0_12px_32px_-20px_rgba(11,13,18,0.12)]">
              <div className="ml-auto w-fit rounded-2xl rounded-tr-sm bg-[#1D4ED8] px-4 py-2 text-sm font-semibold text-white">
                GUIDE
              </div>
              <div className="max-w-[88%] rounded-2xl rounded-tl-sm bg-[#F4F8FF] px-4 py-2.5 text-sm text-[#0B0D12]">
                Tap below and I&apos;ll send your free guide right over.
                <div className="mt-2 rounded-xl border border-[#DCE6F7] bg-white px-3 py-1.5 text-center text-xs font-semibold text-[#1D4ED8]">
                  Send me the access
                </div>
              </div>
              <div className="flex items-center gap-2 pt-1 text-xs font-semibold text-[#047857]">
                <CheckCircle className="h-4 w-4" weight="fill" />
                <span>Follower verified · Link unlocked</span>
              </div>
            </div>
          </motion.article>

          {/* Plate 2 — Interactive Draft & Approve AI Closer */}
          <motion.article
            initial={prefersReducedMotion ? false : { opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.18 }}
            transition={{ duration: 0.5, delay: 0.05, ease: EDITORIAL_EASE }}
            className="flex flex-col justify-between rounded-[28px] border border-[#E4ECFA] bg-[#F4F8FF]/65 p-7 sm:p-9"
          >
            <div>
              <h3 className="font-display text-[1.6rem] font-semibold leading-[1.15] tracking-[-0.025em] text-[#0B0D12]">
                Review AI replies in one click
              </h3>
              <p className="mt-2.5 text-[0.98rem] leading-[1.6] text-[#525866]">
                Every new automation defaults to Draft &amp; Approve. Only URLs you approve can ever be sent, and manual replies pause AI automatically.
              </p>
            </div>

            <div className="mt-7 space-y-3 rounded-2xl border border-[#E4ECFA] bg-white p-5 shadow-[0_12px_32px_-20px_rgba(11,13,18,0.12)]">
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
                  Yes — you get 3 ready-made templates plus your approved link at yourbrand.com/guide.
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
            className="flex flex-col justify-between rounded-[28px] border border-[#E4ECFA] bg-white p-7 shadow-[0_14px_40px_-26px_rgba(11,13,18,0.12)] sm:p-9"
          >
            <div>
              <h3 className="font-display text-[1.6rem] font-semibold leading-[1.15] tracking-[-0.025em] text-[#0B0D12]">
                Account-safe pacing by design
              </h3>
              <p className="mt-2.5 text-[0.98rem] leading-[1.6] text-[#525866]">
                Built exclusively on the official Instagram Platform API — never browser scraping or password sharing.
              </p>
            </div>

            <ul className="mt-7 space-y-3 text-sm text-[#0B0D12]">
              {[
                "3–15s natural staggered pacing on viral spikes",
                "Rotating public comment replies to avoid repetition",
                "Strict 24-hour messaging window enforcement",
                "Instant one-click account disconnect anytime",
              ].map((item) => (
                <li key={item} className="flex items-start gap-2.5">
                  <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#ECFDF5] text-[#047857]">
                    <Check className="h-3 w-3" weight="bold" />
                  </span>
                  <span className="leading-snug">{item}</span>
                </li>
              ))}
            </ul>
          </motion.article>

          {/* Plate 4 — Unlimited Contacts & Lead Ownership */}
          <motion.article
            initial={prefersReducedMotion ? false : { opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.18 }}
            transition={{ duration: 0.5, delay: 0.12, ease: EDITORIAL_EASE }}
            className="flex flex-col justify-between rounded-[28px] border border-[#E4ECFA] bg-white p-7 shadow-[0_14px_40px_-26px_rgba(11,13,18,0.12)] sm:p-9"
          >
            <div>
              <h3 className="font-display text-[1.6rem] font-semibold leading-[1.15] tracking-[-0.025em] text-[#0B0D12]">
                Own every email &amp; hot lead
              </h3>
              <p className="mt-2.5 text-[0.98rem] leading-[1.6] text-[#525866]">
                Unlimited contacts on every plan. Search by keyword or intent, sync via webhooks, or export clean CSV/JSON anytime.
              </p>
            </div>

            <div className="mt-7 divide-y divide-[#E4ECFA] overflow-hidden rounded-2xl border border-[#E4ECFA]">
              {[
                { handle: "@maya.builds", email: "maya@studio.example", tag: "Hot" },
                { handle: "@arjun.ships", email: "arjun@shipfast.example", tag: "Hot" },
                { handle: "@sara.growth", email: "sara@agency.example", tag: "Warm" },
              ].map((lead) => (
                <div
                  key={lead.handle}
                  className="flex items-center justify-between gap-3 bg-[#F8FAFC]/70 px-4 py-3 text-sm"
                >
                  <div className="min-w-0">
                    <p className="truncate font-semibold text-[#0B0D12]">
                      {lead.handle}
                    </p>
                    <p className="truncate text-xs text-[#525866]">{lead.email}</p>
                  </div>
                  <span className="shrink-0 rounded-full bg-[#EFF6FF] px-3 py-1 text-xs font-semibold text-[#1D4ED8]">
                    {lead.tag}
                  </span>
                </div>
              ))}
            </div>
          </motion.article>
        </div>
      </div>
    </section>
  );
}
