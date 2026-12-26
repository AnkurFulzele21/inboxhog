"use client";

import { motion, useReducedMotion } from "motion/react";
import {
  CalendarCheck,
  Cpu,
  EnvelopeSimple,
  FilmReel,
  Hash,
  UserPlus,
  UsersThree,
} from "@phosphor-icons/react";

const EDITORIAL_EASE: [number, number, number, number] = [0.22, 1, 0.36, 1];

const CREATOR_ROWS = [
  { icon: CalendarCheck, label: "Visual Reel calendar", meta: "Local timezone" },
  { icon: UserPlus, label: "Follow-to-unlock DM flow", meta: null },
  { icon: Hash, label: "Comment keyword: GUIDE", meta: null },
  { icon: EnvelopeSimple, label: "Auto email & lead capture", meta: null },
] as const;

const AGENCY_STEPS = [
  "Switch client accounts in one click",
  "Approve AI Closer drafts with brand links",
  "Export hot leads to CSV, JSON, or CRM",
] as const;

const AGENT_EVENTS = [
  {
    logo: "/logos/claude.webp",
    alt: "Claude",
    title: "Scheduled 3 launch Reels",
    subtitle: "Queued via Claude · OAuth 2.1 MCP",
  },
  {
    logo: "/logos/chatgpt.webp",
    alt: "ChatGPT",
    title: "Approved 9 hot lead drafts",
    subtitle: "Sent via ChatGPT · draft_approve",
  },
  {
    logo: "/logos/n8n.webp",
    alt: "n8n",
    title: "Synced 48 leads to CRM",
    subtitle: "Exported via npx inboxhog & n8n",
  },
] as const;

export function WhoIsItForSection() {
  const prefersReducedMotion = useReducedMotion();

  const cardMotion = (delay: number) => ({
    initial: prefersReducedMotion ? false : { opacity: 0, y: 20 },
    whileInView: { opacity: 1, y: 0 },
    viewport: { once: true, amount: 0.2 },
    transition: { duration: 0.55, delay, ease: EDITORIAL_EASE },
  });

  return (
    <section
      id="who-its-for"
      className="relative overflow-x-clip bg-white px-4 py-16 sm:px-6 md:px-8 md:py-24"
    >
      <div className="mx-auto max-w-[1160px]">
        <div className="max-w-2xl text-left">
          <p className="font-sans text-sm font-medium text-[#1D4ED8]">
            Built for how you work
          </p>
          <h2 className="font-display mt-2 text-[2.15rem] font-semibold leading-[1.04] tracking-[-0.035em] text-[#0B0D12] [text-wrap:balance] sm:text-[3rem]">
            Who is InboxHog{" "}
            <span className="font-editorial-serif font-normal italic text-[#1D4ED8]">
              for?
            </span>
          </h2>
          <p className="mt-3 max-w-xl text-[1rem] leading-[1.6] text-[#525866]">
            One clean workspace for solo creators, growing agencies, and AI-agent teams running Instagram on autopilot.
          </p>
        </div>

        <div className="mt-10 grid grid-cols-1 gap-5 lg:grid-cols-[1.06fr_1fr]">
          {/* Card 1: Creators & Coaches (Tall Left Hero Card) */}
          <motion.article
            {...cardMotion(0)}
            className="relative flex flex-col justify-between overflow-hidden rounded-[28px] border border-[#DCE7FB] bg-gradient-to-b from-[#EDF4FF] via-[#F5F9FF] to-[#EBF2FF] p-6 pb-0 shadow-[0_14px_40px_-28px_rgba(29,78,216,0.18)] sm:p-8 sm:pb-0 lg:row-span-2"
          >
            <div>
              <div
                className="flex h-12 w-12 items-center justify-center rounded-[14px] text-white"
                style={{
                  background:
                    "linear-gradient(145deg, #3B82F6 0%, #1D4ED8 62%, #1E3A8A 100%)",
                  boxShadow:
                    "inset 0 1.5px 1px rgba(255,255,255,0.45), inset 0 -3px 6px rgba(15,23,42,0.22), 0 10px 22px -6px rgba(29,78,216,0.48)",
                }}
              >
                <FilmReel className="h-6 w-6" weight="fill" />
              </div>

              <h3 className="font-display mt-5 text-[1.45rem] font-semibold leading-[1.15] tracking-[-0.025em] text-[#0B0D12]">
                Creators &amp; Coaches
              </h3>
              <p className="mt-2 max-w-md text-[0.95rem] leading-[1.55] text-[#475569]">
                Turn every Reel into emails, followers &amp; booked calls. Visual Reel calendar and comment-to-DM flows ready in minutes.
              </p>
            </div>

            {/* Layered overlapping UI sheets */}
            <div className="relative mt-8 min-h-[290px] sm:mt-10 sm:min-h-[330px]">
              {/* Back sheet */}
              <div className="w-[92%] rounded-t-[20px] border border-b-0 border-[#DCE5F5] bg-white p-4 pb-16 shadow-[0_10px_30px_-18px_rgba(11,13,18,0.12)] sm:w-[86%] sm:p-5 sm:pb-20">
                <div className="flex flex-wrap items-center gap-2 border-b border-[#F1F5F9] pb-3.5">
                  <span className="font-display text-sm font-semibold text-[#0B0D12]">
                    Creator Studio
                  </span>
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-[#EFF6FF] px-2.5 py-0.5 text-[11px] font-medium text-[#1D4ED8]">
                    <img
                      src="/logos/instagram.webp"
                      alt="Instagram"
                      className="h-3.5 w-3.5 rounded-[3px] object-contain"
                    />
                    Synced with Instagram
                  </span>
                </div>

                <ul className="divide-y divide-[#F1F5F9]">
                  {CREATOR_ROWS.map((row) => {
                    const RowIcon = row.icon;
                    return (
                      <li
                        key={row.label}
                        className="flex items-center justify-between gap-2 py-2.5 text-[13px] text-[#334155]"
                      >
                        <span className="flex items-center gap-2.5 truncate">
                          <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-[#F1F5FE] text-[#1D4ED8]">
                            <RowIcon className="h-3.5 w-3.5" weight="duotone" />
                          </span>
                          <span className="truncate font-medium">{row.label}</span>
                        </span>
                        {row.meta ? (
                          <span className="hidden shrink-0 text-[11px] text-[#94A3B8] sm:inline">
                            {row.meta}
                          </span>
                        ) : null}
                      </li>
                    );
                  })}
                </ul>
              </div>

              {/* Overlapping foreground sheet */}
              <div className="relative z-10 -mt-14 ml-auto w-[92%] rounded-t-[20px] border border-b-0 border-[#D8E4FA] bg-white p-4 shadow-[0_-6px_28px_-12px_rgba(11,13,18,0.14),0_16px_40px_-18px_rgba(29,78,216,0.22)] sm:-mt-24 sm:w-[76%] sm:p-5">
                <p className="font-display text-[1rem] font-semibold tracking-[-0.02em] text-[#0B0D12]">
                  Guide Drop · Reel #14
                </p>
                <p className="mt-1.5 text-[13px] leading-[1.5] text-[#475569]">
                  &ldquo;Comment GUIDE below and I&rsquo;ll send the template straight to your DMs.&rdquo;
                </p>

                <div className="mt-3.5 inline-flex max-w-full items-center gap-2 rounded-xl border border-[#DBEAFE] bg-[#EFF6FF] px-3 py-1.5 text-[11.5px] font-medium text-[#1D4ED8]">
                  <img
                    src="/logos/instagram.webp"
                    alt="Instagram"
                    className="h-3.5 w-3.5 shrink-0 rounded-[3px] object-contain"
                  />
                  <span className="truncate">
                    412 DMs sent · 128 emails captured
                  </span>
                </div>

                <p className="mt-3.5 border-t border-[#F1F5F9] pt-3 text-[12px] leading-relaxed text-[#64748B]">
                  3–15s natural pacing. Replies stay inside Meta&rsquo;s 24h window.
                </p>
              </div>
            </div>
          </motion.article>

          {/* Card 2: Agencies & Teams (Top Right Card) */}
          <motion.article
            {...cardMotion(0.08)}
            className="relative flex flex-col justify-between gap-6 overflow-hidden rounded-[28px] border border-[#DFE3FA] bg-gradient-to-br from-[#EFF1FF] via-[#F6F7FF] to-[#EAEEFF] p-6 shadow-[0_14px_40px_-28px_rgba(67,56,202,0.16)] sm:flex-row sm:items-stretch sm:p-7 sm:pr-0"
          >
            <div className="flex flex-col justify-start sm:w-[44%] sm:pb-2">
              <div
                className="flex h-12 w-12 items-center justify-center rounded-[14px] text-white"
                style={{
                  background:
                    "linear-gradient(145deg, #6366F1 0%, #4338CA 62%, #312E81 100%)",
                  boxShadow:
                    "inset 0 1.5px 1px rgba(255,255,255,0.45), inset 0 -3px 6px rgba(15,23,42,0.24), 0 10px 22px -6px rgba(67,56,202,0.48)",
                }}
              >
                <UsersThree className="h-6 w-6" weight="fill" />
              </div>

              <h3 className="font-display mt-5 text-[1.45rem] font-semibold leading-[1.15] tracking-[-0.025em] text-[#0B0D12]">
                Agencies &amp; Teams
              </h3>
              <p className="mt-2 text-[0.93rem] leading-[1.55] text-[#475569]">
                Scale up to 25 Instagram accounts on one flat bill with team roles and brand-safe AI.
              </p>
            </div>

            <div className="flex flex-col justify-between rounded-2xl border border-[#DFE4F7] bg-white p-4 shadow-[0_14px_34px_-20px_rgba(11,13,18,0.14)] sm:w-[58%] sm:rounded-r-none sm:border-r-0 sm:p-5">
              <div>
                <div className="flex items-center justify-between gap-2 border-b border-[#F1F5F9] pb-3">
                  <span className="font-display text-sm font-semibold text-[#0B0D12]">
                    Client playbooks
                  </span>
                  <span className="inline-flex shrink-0 items-center rounded-full bg-[#ECFDF5] px-2.5 py-0.5 text-[11px] font-medium text-[#047857]">
                    25 accounts · Live
                  </span>
                </div>

                <ol className="mt-3.5 space-y-2.5">
                  {AGENCY_STEPS.map((step, i) => (
                    <li
                      key={step}
                      className="flex items-center gap-2.5 text-[13px] text-[#334155]"
                    >
                      <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#EEF2FF] text-[11px] font-semibold text-[#4338CA]">
                        {i + 1}
                      </span>
                      <span className="leading-snug">{step}</span>
                    </li>
                  ))}
                </ol>
              </div>

              <div className="mt-4 flex items-center gap-2 rounded-xl bg-[#EEF2FF] px-3 py-2 text-[12px] font-medium text-[#3730A3]">
                <img
                  src="/logos/inboxhog.webp"
                  alt="InboxHog"
                  className="h-4 w-4 shrink-0 rounded object-contain"
                />
                <span className="truncate">
                  AI Closer drafted 14 replies for review
                </span>
              </div>
            </div>
          </motion.article>

          {/* Card 3: Builders & AI Teams (Bottom Right Card) */}
          <motion.article
            {...cardMotion(0.14)}
            className="relative flex flex-col justify-between gap-6 overflow-hidden rounded-[28px] border border-[#D4EBF6] bg-gradient-to-br from-[#ECF7FC] via-[#F4FAFD] to-[#E5F3FA] p-6 shadow-[0_14px_40px_-28px_rgba(2,132,199,0.16)] sm:flex-row sm:items-center sm:p-7 sm:pr-0"
          >
            <div className="flex flex-col justify-center sm:w-[44%]">
              <div
                className="flex h-12 w-12 items-center justify-center rounded-[14px] text-white"
                style={{
                  background:
                    "linear-gradient(145deg, #0EA5E9 0%, #0284C7 62%, #075985 100%)",
                  boxShadow:
                    "inset 0 1.5px 1px rgba(255,255,255,0.45), inset 0 -3px 6px rgba(15,23,42,0.22), 0 10px 22px -6px rgba(2,132,199,0.48)",
                }}
              >
                <Cpu className="h-6 w-6" weight="fill" />
              </div>

              <h3 className="font-display mt-5 text-[1.45rem] font-semibold leading-[1.15] tracking-[-0.025em] text-[#0B0D12]">
                Builders &amp; AI Teams
              </h3>
              <p className="mt-2 text-[0.93rem] leading-[1.55] text-[#475569]">
                Operate Instagram directly from Claude, ChatGPT, your CLI, or automation workflows.
              </p>
            </div>

            <div className="flex flex-col gap-2.5 sm:w-[58%]">
              {AGENT_EVENTS.map((ev) => (
                <div
                  key={ev.title}
                  className="flex items-center gap-3 rounded-2xl border border-[#D9ECF6] bg-white px-4 py-3 shadow-[0_8px_22px_-16px_rgba(11,13,18,0.14)] sm:rounded-r-none sm:border-r-0"
                >
                  <img
                    src={ev.logo}
                    alt={ev.alt}
                    className="h-6 w-6 shrink-0 rounded-md object-contain"
                  />
                  <div className="min-w-0">
                    <p className="truncate font-display text-[13px] font-semibold text-[#0B0D12]">
                      {ev.title}
                    </p>
                    <p className="truncate text-[11.5px] text-[#64748B]">
                      {ev.subtitle}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </motion.article>
        </div>
      </div>
    </section>
  );
}
