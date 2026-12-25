"use client";

import { useEffect, useRef, useState } from "react";
import {
  AnimatePresence,
  motion,
  useInView,
  useReducedMotion,
  useScroll,
  useTransform,
} from "motion/react";
import {
  ArrowUpRight,
  ArrowsClockwise,
  Check,
  ClockCountdown,
  DownloadSimple,
  LinkBreak,
  PaperPlaneTilt,
  ShieldCheck,
  Timer,
  UserCheck,
} from "@phosphor-icons/react";
import { cn } from "@/lib/utils";

const EDITORIAL_EASE: [number, number, number, number] = [0.22, 1, 0.36, 1];

/* ─────────── Interactive Card 1: Follow-Gate DM Flow ─────────── */
const FOLLOW_STEPS = [
  { id: 0, label: "1. Comment" },
  { id: 1, label: "2. Follow check" },
  { id: 2, label: "3. Link unlocked" },
] as const;

function FollowGateInteractivePreview({
  inView,
  reduced,
}: {
  inView: boolean;
  reduced: boolean;
}) {
  const [step, setStep] = useState(0);
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    if (reduced || !inView || paused) return;
    const id = window.setInterval(() => {
      setStep((s) => (s + 1) % 3);
    }, 3200);
    return () => window.clearInterval(id);
  }, [inView, paused, reduced]);

  const handleSelect = (idx: number) => {
    setPaused(true);
    setStep(idx);
  };

  return (
    <div className="mt-6 flex min-h-[238px] flex-col justify-between overflow-hidden rounded-2xl border border-[#DCE6F7] bg-white p-4 shadow-[0_12px_32px_-20px_rgba(11,13,18,0.12)] sm:p-5">
      {/* Interactive Step Pills */}
      <div className="flex flex-wrap items-center gap-1.5">
        {FOLLOW_STEPS.map((item) => {
          const active = step === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => handleSelect(item.id)}
              className={cn(
                "rounded-full px-2.5 py-1 text-[11px] font-medium transition-colors",
                active
                  ? "bg-[#1D4ED8] text-white"
                  : "bg-[#F4F8FF] text-[#525866] hover:bg-[#EFF6FF] hover:text-[#1D4ED8]"
              )}
            >
              {item.label}
            </button>
          );
        })}
      </div>

      {/* Animated Live Flow Stage */}
      <div className="relative mt-4 min-h-[150px]">
        <AnimatePresence mode="wait">
          {step === 0 && (
            <motion.div
              key="fg-step-0"
              initial={reduced ? false : { opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={reduced ? { opacity: 0 } : { opacity: 0, y: -8 }}
              transition={{ duration: 0.28, ease: EDITORIAL_EASE }}
              className="space-y-3"
            >
              <div className="flex items-center gap-2.5 rounded-2xl border border-[#E4ECFA] bg-[#F8FAFC] px-3 py-2.5">
                <img
                  src="/images/creator-card-1.jpg"
                  alt=""
                  aria-hidden="true"
                  className="h-9 w-9 shrink-0 rounded-full object-cover object-top"
                />
                <div className="min-w-0 flex-1 text-xs">
                  <p className="font-semibold text-[#0B0D12]">@maya.studio</p>
                  <p className="truncate text-[#525866]">
                    Commented{" "}
                    <span className="rounded bg-[#EFF6FF] px-1.5 py-0.5 font-mono font-semibold text-[#1D4ED8]">
                      GUIDE
                    </span>
                  </p>
                </div>
                <span className="text-[10px] text-[#667085]">now</span>
              </div>

              <div className="rounded-2xl border border-[#BFDBFE] bg-[#EFF6FF] p-3 text-xs text-[#0B0D12]">
                <p className="leading-snug">
                  Hey! Glad you&apos;re here — tap below and I&apos;ll send your access right away.
                </p>
                <button
                  type="button"
                  onClick={() => handleSelect(1)}
                  className="mt-2.5 inline-flex items-center gap-1.5 rounded-full bg-[#1D4ED8] px-3.5 py-1.5 text-[11px] font-semibold text-white transition-colors hover:bg-[#1E40AF]"
                >
                  Send me the access
                  <ArrowUpRight className="h-3 w-3" weight="bold" />
                </button>
              </div>
            </motion.div>
          )}

          {step === 1 && (
            <motion.div
              key="fg-step-1"
              initial={reduced ? false : { opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={reduced ? { opacity: 0 } : { opacity: 0, y: -8 }}
              transition={{ duration: 0.28, ease: EDITORIAL_EASE }}
              className="space-y-3"
            >
              <div className="flex items-center gap-2 rounded-2xl border border-[#DCE6F7] bg-[#F4F8FF] px-3.5 py-2.5 text-xs text-[#1D4ED8]">
                <span className="h-2 w-2 animate-pulse rounded-full bg-[#1D4ED8]" />
                <span className="font-medium">Checking follower status…</span>
              </div>

              <div className="flex items-center justify-between gap-3 rounded-2xl border border-[#BFDBFE] bg-[#EFF6FF] px-3.5 py-3">
                <div className="flex items-center gap-2.5">
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[#1D4ED8] text-white">
                    <UserCheck className="h-4 w-4" weight="fill" />
                  </span>
                  <div className="text-xs">
                    <p className="font-semibold text-[#0B0D12]">
                      Following @ankur_mp4 verified
                    </p>
                    <p className="text-[11px] text-[#525866]">
                      Checked inside Instagram DMs
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => handleSelect(2)}
                  className="shrink-0 rounded-full bg-white px-3 py-1 text-[11px] font-semibold text-[#1D4ED8] ring-1 ring-[#BFDBFE] hover:bg-[#F8FAFC]"
                >
                  Unlock
                </button>
              </div>
            </motion.div>
          )}

          {step === 2 && (
            <motion.div
              key="fg-step-2"
              initial={reduced ? false : { opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={reduced ? { opacity: 0 } : { opacity: 0, y: -8 }}
              transition={{ duration: 0.28, ease: EDITORIAL_EASE }}
              className="space-y-3"
            >
              <div className="ml-auto w-fit rounded-2xl rounded-br-sm bg-[#1D4ED8] px-3.5 py-2 text-xs font-medium text-white">
                I&apos;m following
              </div>

              <div className="rounded-2xl border border-[#DCE6F7] bg-[#F8FAFC] p-3">
                <div className="flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <p className="truncate text-xs font-semibold text-[#0B0D12]">
                      Creator Launch Kit
                    </p>
                    <p className="truncate text-[11px] text-[#525866]">
                      yourbrand.com/guide
                    </p>
                  </div>
                  <span className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#EFF6FF] text-[#1D4ED8]">
                    <Check className="h-3.5 w-3.5" weight="bold" />
                  </span>
                </div>
                <p className="mt-2 inline-flex items-center gap-1 rounded-full bg-[#EFF6FF] px-2.5 py-0.5 text-[10.5px] font-medium text-[#1D4ED8]">
                  Link unlocked · lead captured
                </p>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}

/* ─────────── Interactive Card 2: Review AI Replies ─────────── */
const REVIEW_QUESTION = "Do you include templates for launch Reels?";
const DRAFT_VARIANTS = {
  friendly:
    "Yes! You get ready-made launch templates plus our walkthrough at yourbrand.com/guide.",
  direct:
    "Included — grab the launch Reel templates directly at yourbrand.com/guide.",
};

function AiReviewInteractivePreview({
  inView,
  reduced,
}: {
  inView: boolean;
  reduced: boolean;
}) {
  const [typedLen, setTypedLen] = useState(reduced ? REVIEW_QUESTION.length : 0);
  const [phase, setPhase] = useState<"typing" | "drafting" | "ready" | "approved">(
    reduced ? "ready" : "typing"
  );
  const [tone, setTone] = useState<"friendly" | "direct">("friendly");
  const [userInteracted, setUserInteracted] = useState(false);

  useEffect(() => {
    if (reduced) {
      setTypedLen(REVIEW_QUESTION.length);
      setPhase("ready");
      return;
    }
    if (!inView || userInteracted) return;

    let cancelled = false;
    const timers: number[] = [];

    const run = () => {
      if (cancelled) return;
      setPhase("typing");
      setTypedLen(0);
      for (let i = 1; i <= REVIEW_QUESTION.length; i++) {
        timers.push(
          window.setTimeout(() => {
            if (!cancelled) setTypedLen(i);
          }, 180 + i * 28)
        );
      }
      const afterType = 180 + REVIEW_QUESTION.length * 28 + 220;
      timers.push(window.setTimeout(() => !cancelled && setPhase("drafting"), afterType));
      timers.push(window.setTimeout(() => !cancelled && setPhase("ready"), afterType + 950));
      timers.push(window.setTimeout(() => !cancelled && setPhase("approved"), afterType + 3200));
      timers.push(window.setTimeout(() => !cancelled && run(), afterType + 5600));
    };

    run();
    return () => {
      cancelled = true;
      timers.forEach((t) => window.clearTimeout(t));
    };
  }, [inView, reduced, userInteracted]);

  const handleApprove = () => {
    setUserInteracted(true);
    setTypedLen(REVIEW_QUESTION.length);
    setPhase("approved");
  };

  const handleToneToggle = () => {
    setUserInteracted(true);
    setTypedLen(REVIEW_QUESTION.length);
    setTone((t) => (t === "friendly" ? "direct" : "friendly"));
    setPhase("ready");
  };

  const handleReplay = () => {
    setUserInteracted(false);
    setTypedLen(0);
    setPhase("typing");
  };

  return (
    <div className="mt-6 flex min-h-[238px] flex-col justify-between space-y-3 rounded-2xl border border-[#E4ECFA] bg-white p-4 shadow-[0_12px_32px_-20px_rgba(11,13,18,0.12)] sm:p-5">
      {/* Live-Typed Incoming Follower Message */}
      <div className="rounded-2xl rounded-tl-sm bg-[#F4F8FF] px-4 py-2.5 text-sm text-[#0B0D12]">
        <span>&ldquo;{REVIEW_QUESTION.slice(0, typedLen)}</span>
        {phase === "typing" && (
          <span className="ml-0.5 inline-block h-3.5 w-[2px] animate-pulse bg-[#1D4ED8] align-middle" />
        )}
        <span>&rdquo;</span>
      </div>

      {/* Drafting Shimmer or Ready / Approved Card */}
      <AnimatePresence mode="wait">
        {phase === "drafting" ? (
          <motion.div
            key="ai-drafting"
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            className="flex items-center gap-2 rounded-2xl border border-[#DCE6F7] bg-[#F8FAFC] px-4 py-3 text-xs text-[#525866]"
          >
            <span className="h-2 w-2 animate-pulse rounded-full bg-[#1D4ED8]" />
            <span>Drafting safe reply against your approved links…</span>
          </motion.div>
        ) : (
          <motion.div
            key={phase === "approved" ? "ai-approved" : "ai-ready"}
            initial={reduced ? false : { opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.25, ease: EDITORIAL_EASE }}
            className={cn(
              "rounded-2xl p-3.5 text-sm transition-colors",
              phase === "approved"
                ? "ml-auto max-w-[94%] rounded-tr-sm bg-[#1D4ED8] text-white"
                : "border border-[#BFDBFE] bg-[#EFF6FF] text-[#0B0D12]"
            )}
          >
            <p className="text-[13px] leading-snug">{DRAFT_VARIANTS[tone]}</p>

            <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
              {phase === "approved" ? (
                <>
                  <span className="inline-flex items-center gap-1.5 text-xs font-medium text-white/95">
                    <Check className="h-3.5 w-3.5" weight="bold" />
                    Approved &amp; sent cleanly
                  </span>
                  <button
                    type="button"
                    onClick={handleReplay}
                    className="rounded-full bg-white/15 px-3 py-1 text-[11px] font-medium text-white hover:bg-white/25"
                  >
                    Replay
                  </button>
                </>
              ) : (
                <>
                  <span className="inline-flex items-center gap-1 text-[11px] font-medium text-[#1D4ED8]">
                    <ShieldCheck className="h-3.5 w-3.5" weight="fill" />
                    URL whitelist verified
                  </span>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={handleToneToggle}
                      className="rounded-full border border-[#BFDBFE] bg-white px-3 py-1 text-[11px] font-medium text-[#1D4ED8] hover:bg-[#F4F8FF]"
                    >
                      {tone === "friendly" ? "Make direct" : "Make friendly"}
                    </button>
                    <button
                      type="button"
                      onClick={handleApprove}
                      className="inline-flex items-center gap-1 rounded-full bg-[#1D4ED8] px-3.5 py-1 text-[11px] font-semibold text-white hover:bg-[#1E40AF]"
                    >
                      <PaperPlaneTilt className="h-3 w-3" weight="fill" />
                      Approve &amp; Send
                    </button>
                  </div>
                </>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

/* ─────────── Card 3: Account-Safe Staggered Pacing Stream ─────────── */
const PACING_QUEUE = [
  { handle: "@arjun", delay: "+3s" },
  { handle: "@sara", delay: "+7s" },
  { handle: "@kiran", delay: "+12s" },
];

function PacingStreamPreview({
  inView,
  reduced,
}: {
  inView: boolean;
  reduced: boolean;
}) {
  return (
    <div className="mt-5 overflow-hidden rounded-2xl border border-[#E4ECFA] bg-[#F4F8FF]/70 px-3.5 py-3">
      <div className="flex items-center justify-between text-[10.5px] font-medium text-[#1D4ED8]">
        <span className="inline-flex items-center gap-1.5">
          <span className="h-1.5 w-1.5 rounded-full bg-[#1D4ED8]" />
          Live pacing queue
        </span>
        <span className="text-[#525866]">24h window active</span>
      </div>

      <div className="relative mt-2.5 flex items-center justify-between gap-2">
        <div
          aria-hidden="true"
          className="absolute inset-x-2 top-1/2 h-[2px] -translate-y-1/2 bg-[#DBEAFE]"
        />
        {!reduced && inView && (
          <motion.div
            aria-hidden="true"
            animate={{ x: ["-10%", "110%"] }}
            transition={{ duration: 3.2, repeat: Infinity, ease: "linear" }}
            className="absolute top-1/2 h-[2px] w-1/3 -translate-y-1/2 rounded-full bg-gradient-to-r from-transparent via-[#1D4ED8] to-transparent"
          />
        )}
        {PACING_QUEUE.map((item, idx) => (
          <motion.div
            key={item.handle}
            animate={
              reduced || !inView
                ? undefined
                : { y: [0, -2, 0] }
            }
            transition={{
              duration: 2.2,
              repeat: Infinity,
              delay: idx * 0.4,
              ease: "easeInOut",
            }}
            className="relative z-10 inline-flex items-center gap-1 rounded-full border border-[#BFDBFE] bg-white px-2.5 py-1 text-[10.5px] font-medium text-[#0B0D12] shadow-sm"
          >
            <span>{item.handle}</span>
            <span className="font-mono text-[9.5px] text-[#1D4ED8] tabular-nums">
              {item.delay}
            </span>
          </motion.div>
        ))}
      </div>
    </div>
  );
}

/* ─────────── Interactive Card 4: Live Flowing Leads Dashboard ─────────── */
const CAPTURED_LEADS = [
  { email: "aria@studio.co", tag: "Hot", time: "2m ago" },
  { email: "dev@creator.io", tag: "Hot", time: "4m ago" },
  { email: "rohan@brand.in", tag: "Qualified", time: "7m ago" },
  { email: "nina@growth.co", tag: "Hot", time: "11m ago" },
];

function LiveLeadsDashboardPreview({
  inView,
  reduced,
}: {
  inView: boolean;
  reduced: boolean;
}) {
  const [exported, setExported] = useState(false);
  const [offset, setOffset] = useState(0);

  useEffect(() => {
    if (reduced || !inView) return;
    const id = window.setInterval(() => {
      setOffset((o) => (o + 1) % CAPTURED_LEADS.length);
    }, 2800);
    return () => window.clearInterval(id);
  }, [inView, reduced]);

  const visibleLeads = [0, 1, 2].map(
    (i) => CAPTURED_LEADS[(offset + i) % CAPTURED_LEADS.length]
  );

  const handleExport = () => {
    setExported(true);
    window.setTimeout(() => setExported(false), 2400);
  };

  return (
    <div className="mt-6 flex min-h-[238px] flex-col justify-between overflow-hidden rounded-2xl border border-[#DCE6F7] bg-[#F8FAFC] p-4 shadow-[0_12px_32px_-20px_rgba(11,13,18,0.12)] sm:p-5">
      {/* Top KPI + Export Row */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-3 text-[11px] tabular-nums">
          <span>
            <strong className="font-semibold text-[#0B0D12]">418</strong>{" "}
            <span className="text-[#525866]">Comments</span>
          </span>
          <span>
            <strong className="font-semibold text-[#0B0D12]">392</strong>{" "}
            <span className="text-[#525866]">DMs</span>
          </span>
          <span>
            <strong className="font-semibold text-[#1D4ED8]">124</strong>{" "}
            <span className="text-[#525866]">Emails</span>
          </span>
        </div>

        <button
          type="button"
          onClick={handleExport}
          className={cn(
            "inline-flex items-center gap-1 rounded-full px-3 py-1 text-[10.5px] font-semibold transition-colors",
            exported
              ? "bg-[#EFF6FF] text-[#1D4ED8] ring-1 ring-[#BFDBFE]"
              : "bg-[#1D4ED8] text-white hover:bg-[#1E40AF]"
          )}
        >
          {exported ? (
            <>
              <Check className="h-3 w-3" weight="bold" />
              124 exported
            </>
          ) : (
            <>
              <DownloadSimple className="h-3 w-3" weight="bold" />
              Export CSV
            </>
          )}
        </button>
      </div>

      {/* Animated Flowing Monid Cobalt Growth Curve */}
      <div className="relative mt-2 h-[54px] w-full overflow-hidden rounded-xl bg-white px-2 pt-2 ring-1 ring-[#E4ECFA]">
        <svg
          viewBox="0 0 320 52"
          fill="none"
          className="h-full w-full"
          preserveAspectRatio="none"
          aria-hidden="true"
        >
          <defs>
            <linearGradient id="ih-leads-fill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#1D4ED8" stopOpacity="0.18" />
              <stop offset="100%" stopColor="#1D4ED8" stopOpacity="0" />
            </linearGradient>
          </defs>
          <path
            d="M0 44 C 48 40, 72 34, 118 32 C 164 30, 198 18, 246 14 C 276 11, 298 8, 314 6 L 314 52 L 0 52 Z"
            fill="url(#ih-leads-fill)"
          />
          <motion.path
            d="M0 44 C 48 40, 72 34, 118 32 C 164 30, 198 18, 246 14 C 276 11, 298 8, 314 6"
            stroke="#1D4ED8"
            strokeWidth={2.5}
            strokeLinecap="round"
            initial={reduced ? { pathLength: 1 } : { pathLength: 0 }}
            whileInView={{ pathLength: 1 }}
            viewport={{ once: true, amount: 0.3 }}
            transition={{ duration: 1.2, ease: EDITORIAL_EASE }}
          />
          <circle cx="314" cy="6" r="4" fill="#1D4ED8" />
          {!reduced && inView && (
            <motion.circle
              cx="314"
              cy="6"
              r="7"
              fill="#3B82F6"
              animate={{ opacity: [0.45, 0], scale: [1, 1.9] }}
              transition={{ duration: 1.6, repeat: Infinity, ease: "easeOut" }}
            />
          )}
        </svg>
      </div>

      {/* Streaming Captured Leads List */}
      <div className="mt-3 space-y-1.5">
        <AnimatePresence mode="popLayout" initial={false}>
          {visibleLeads.map((lead) => (
            <motion.div
              key={lead.email}
              layout
              initial={reduced ? false : { opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={reduced ? { opacity: 0 } : { opacity: 0, y: -6 }}
              transition={{ duration: 0.28, ease: EDITORIAL_EASE }}
              className="flex items-center justify-between gap-2 rounded-xl border border-[#E4ECFA] bg-white px-3 py-1.5 text-[11px]"
            >
              <span className="min-w-0 truncate font-medium text-[#0B0D12]">
                {lead.email}
              </span>
              <div className="flex shrink-0 items-center gap-2">
                <span className="rounded-full bg-[#EFF6FF] px-2 py-0.5 text-[10px] font-semibold text-[#1D4ED8]">
                  {lead.tag}
                </span>
                <span className="text-[10px] text-[#667085] tabular-nums">
                  {lead.time}
                </span>
              </div>
            </motion.div>
          ))}
        </AnimatePresence>
      </div>
    </div>
  );
}

/* ─────────── Main Section with Fruitful Scroll-Drawn Cobalt Line ─────────── */
export function SafetyAndOutcomeBento() {
  const prefersReducedMotion = Boolean(useReducedMotion());
  const sectionRef = useRef<HTMLElement>(null);
  const inView = useInView(sectionRef, { amount: 0.12 });

  const { scrollYProgress } = useScroll({
    target: sectionRef,
    offset: ["start 78%", "end 62%"],
  });

  const topLineProgress = useTransform(scrollYProgress, [0.02, 0.28], [0, 1]);
  const midLineProgress = useTransform(scrollYProgress, [0.34, 0.56], [0, 1]);
  const bottomLineProgress = useTransform(scrollYProgress, [0.58, 0.84], [0, 1]);
  const endDotScale = useTransform(scrollYProgress, [0.78, 0.88], [0, 1]);

  return (
    <section
      id="features"
      ref={sectionRef}
      className="relative overflow-x-clip bg-white px-4 py-14 sm:px-6 md:px-8 md:py-24"
    >
      <div className="mx-auto max-w-[1160px]">
        {/* Section Heading */}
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

        {/* Desktop Top Flowing Monid Cobalt Branch (Heading → Row 1 Cards) */}
        <div aria-hidden="true" className="hidden md:block">
          <svg
            viewBox="0 0 1000 92"
            fill="none"
            className="mx-auto block h-[80px] w-full"
            preserveAspectRatio="none"
          >
            {/* Ghost tracks */}
            <path
              d="M500 10 L500 44 Q500 54 490 54 L255 54 Q245 54 245 64 L245 92"
              stroke="#DBEAFE"
              strokeWidth={2.5}
              strokeLinecap="round"
            />
            <path
              d="M500 10 L500 44 Q500 54 510 54 L745 54 Q755 54 755 64 L755 92"
              stroke="#DBEAFE"
              strokeWidth={2.5}
              strokeLinecap="round"
            />
            {/* Scroll-drawn Monid Cobalt paths */}
            <motion.path
              d="M500 10 L500 44 Q500 54 490 54 L255 54 Q245 54 245 64 L245 92"
              stroke="#1D4ED8"
              strokeWidth={2.5}
              strokeLinecap="round"
              style={{ pathLength: prefersReducedMotion ? 1 : topLineProgress }}
            />
            <motion.path
              d="M500 10 L500 44 Q500 54 510 54 L745 54 Q755 54 755 64 L755 92"
              stroke="#1D4ED8"
              strokeWidth={2.5}
              strokeLinecap="round"
              style={{ pathLength: prefersReducedMotion ? 1 : topLineProgress }}
            />
            {/* Origin dot */}
            <circle cx="500" cy="10" r="8" fill="#DBEAFE" />
            <circle cx="500" cy="10" r="4.5" fill="#1D4ED8" />
          </svg>
        </div>

        {/* Mobile Top Vertical Connector */}
        <div aria-hidden="true" className="flex flex-col items-center py-2 md:hidden">
          <span className="h-2.5 w-2.5 rounded-full bg-[#1D4ED8] ring-4 ring-[#DBEAFE]" />
          <span className="h-6 w-[2.5px] rounded-full bg-[#1D4ED8]" />
        </div>

        {/* ROW 1 */}
        <div className="grid gap-0 md:grid-cols-2 md:gap-6">
          {/* Card 1 — Live Interactive Follow-Gate */}
          <motion.article
            initial={prefersReducedMotion ? false : { opacity: 0, y: 18 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.16 }}
            transition={{ duration: 0.48, ease: EDITORIAL_EASE }}
            className="flex min-w-0 flex-col justify-between rounded-[28px] border border-[#E4ECFA] bg-[#F4F8FF]/65 p-6 sm:p-9"
          >
            <div>
              <h3 className="font-display text-[1.45rem] font-semibold leading-[1.15] tracking-[-0.025em] text-[#0B0D12] sm:text-[1.6rem]">
                Grow followers before unlocking the link
              </h3>
              <p className="mt-2.5 text-[0.95rem] leading-[1.6] text-[#525866] sm:text-[0.98rem]">
                Turn one-tap comment keywords into real opt-in conversations with an optional follow check inside Instagram DMs.
              </p>
            </div>
            <FollowGateInteractivePreview
              inView={inView}
              reduced={prefersReducedMotion}
            />
          </motion.article>

          {/* Mobile Connector 1 → 2 */}
          <div aria-hidden="true" className="flex justify-center md:hidden">
            <span className="h-7 w-[2.5px] bg-[#1D4ED8]" />
          </div>

          {/* Card 2 — Live Typing + Interactive Review AI Replies */}
          <motion.article
            initial={prefersReducedMotion ? false : { opacity: 0, y: 18 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.16 }}
            transition={{ duration: 0.48, delay: 0.05, ease: EDITORIAL_EASE }}
            className="flex min-w-0 flex-col justify-between rounded-[28px] border border-[#E4ECFA] bg-[#F4F8FF]/65 p-6 sm:p-9"
          >
            <div>
              <h3 className="font-display text-[1.45rem] font-semibold leading-[1.15] tracking-[-0.025em] text-[#0B0D12] sm:text-[1.6rem]">
                Review AI replies in one click
              </h3>
              <p className="mt-2.5 text-[0.95rem] leading-[1.6] text-[#525866] sm:text-[0.98rem]">
                Every new automation defaults to Draft &amp; Approve. Only URLs you approve can ever be sent, and manual replies pause AI automatically.
              </p>
            </div>
            <AiReviewInteractivePreview
              inView={inView}
              reduced={prefersReducedMotion}
            />
          </motion.article>
        </div>

        {/* Desktop Middle Vertical Connectors (Row 1 → Row 2) */}
        <div aria-hidden="true" className="hidden md:block">
          <svg
            viewBox="0 0 1000 56"
            fill="none"
            className="mx-auto block h-[52px] w-full"
            preserveAspectRatio="none"
          >
            <line x1="245" y1="0" x2="245" y2="56" stroke="#DBEAFE" strokeWidth={2.5} />
            <line x1="755" y1="0" x2="755" y2="56" stroke="#DBEAFE" strokeWidth={2.5} />
            <motion.line
              x1="245"
              y1="0"
              x2="245"
              y2="56"
              stroke="#1D4ED8"
              strokeWidth={2.5}
              style={{ pathLength: prefersReducedMotion ? 1 : midLineProgress }}
            />
            <motion.line
              x1="755"
              y1="0"
              x2="755"
              y2="56"
              stroke="#1D4ED8"
              strokeWidth={2.5}
              style={{ pathLength: prefersReducedMotion ? 1 : midLineProgress }}
            />
          </svg>
        </div>

        {/* Mobile Connector 2 → 3 */}
        <div aria-hidden="true" className="flex justify-center md:hidden">
          <span className="h-7 w-[2.5px] bg-[#1D4ED8]" />
        </div>

        {/* ROW 2 */}
        <div className="grid gap-0 md:grid-cols-2 md:gap-6">
          {/* Card 3 — Account-Safe Pacing Stream */}
          <motion.article
            initial={prefersReducedMotion ? false : { opacity: 0, y: 18 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.16 }}
            transition={{ duration: 0.48, delay: 0.08, ease: EDITORIAL_EASE }}
            className="flex min-w-0 flex-col justify-between rounded-[28px] border border-[#E4ECFA] bg-white p-6 shadow-[0_14px_40px_-26px_rgba(11,13,18,0.12)] sm:p-9"
          >
            <div>
              <h3 className="font-display text-[1.45rem] font-semibold leading-[1.15] tracking-[-0.025em] text-[#0B0D12] sm:text-[1.6rem]">
                Account-safe pacing by design
              </h3>
              <p className="mt-2.5 text-[0.95rem] leading-[1.6] text-[#525866] sm:text-[0.98rem]">
                Built exclusively on the Instagram Platform API — never browser scraping or password sharing.
              </p>
            </div>

            <div>
              <PacingStreamPreview inView={inView} reduced={prefersReducedMotion} />
              <ul className="mt-5 space-y-2.5 text-sm text-[#0B0D12]">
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
            </div>
          </motion.article>

          {/* Mobile Connector 3 → 4 */}
          <div aria-hidden="true" className="flex justify-center md:hidden">
            <span className="h-7 w-[2.5px] bg-[#1D4ED8]" />
          </div>

          {/* Card 4 — Live Flowing Leads Dashboard */}
          <motion.article
            initial={prefersReducedMotion ? false : { opacity: 0, y: 18 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.16 }}
            transition={{ duration: 0.48, delay: 0.12, ease: EDITORIAL_EASE }}
            className="flex min-w-0 flex-col justify-between rounded-[28px] border border-[#E4ECFA] bg-white p-6 shadow-[0_14px_40px_-26px_rgba(11,13,18,0.12)] sm:p-9"
          >
            <div>
              <h3 className="font-display text-[1.45rem] font-semibold leading-[1.15] tracking-[-0.025em] text-[#0B0D12] sm:text-[1.6rem]">
                Own every email &amp; hot lead
              </h3>
              <p className="mt-2.5 text-[0.95rem] leading-[1.6] text-[#525866] sm:text-[0.98rem]">
                Unlimited contacts on every plan. Search by keyword or intent, sync to your tools, or export clean CSV anytime.
              </p>
            </div>
            <LiveLeadsDashboardPreview
              inView={inView}
              reduced={prefersReducedMotion}
            />
          </motion.article>
        </div>

        {/* Desktop Bottom Merge Connector → Terminal Stop Dot */}
        <div aria-hidden="true" className="hidden md:block">
          <svg
            viewBox="0 0 1000 100"
            fill="none"
            className="mx-auto block h-[88px] w-full"
            preserveAspectRatio="none"
          >
            {/* Ghost tracks */}
            <path
              d="M245 0 L245 36 Q245 46 255 46 L490 46 Q500 46 500 56 L500 84"
              stroke="#DBEAFE"
              strokeWidth={2.5}
              strokeLinecap="round"
            />
            <path
              d="M755 0 L755 36 Q755 46 745 46 L510 46 Q500 46 500 56 L500 84"
              stroke="#DBEAFE"
              strokeWidth={2.5}
              strokeLinecap="round"
            />
            {/* Scroll-drawn Monid Cobalt merge paths */}
            <motion.path
              d="M245 0 L245 36 Q245 46 255 46 L490 46 Q500 46 500 56 L500 84"
              stroke="#1D4ED8"
              strokeWidth={2.5}
              strokeLinecap="round"
              style={{ pathLength: prefersReducedMotion ? 1 : bottomLineProgress }}
            />
            <motion.path
              d="M755 0 L755 36 Q755 46 745 46 L510 46 Q500 46 500 56 L500 84"
              stroke="#1D4ED8"
              strokeWidth={2.5}
              strokeLinecap="round"
              style={{ pathLength: prefersReducedMotion ? 1 : bottomLineProgress }}
            />
            {/* Terminal Stop Dot */}
            <motion.circle
              cx="500"
              cy="84"
              r="9"
              fill="#DBEAFE"
              style={{ scale: prefersReducedMotion ? 1 : endDotScale }}
            />
            <motion.circle
              cx="500"
              cy="84"
              r="4.5"
              fill="#1D4ED8"
              style={{ scale: prefersReducedMotion ? 1 : endDotScale }}
            />
          </svg>
        </div>

        {/* Mobile Bottom Terminal Stop Dot */}
        <div aria-hidden="true" className="flex flex-col items-center pt-1 md:hidden">
          <span className="h-7 w-[2.5px] bg-[#1D4ED8]" />
          <span className="h-3 w-3 rounded-full bg-[#1D4ED8] ring-4 ring-[#DBEAFE]" />
        </div>
      </div>
    </section>
  );
}
