"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion, useInView, useReducedMotion } from "motion/react";
import {
  ArrowRight,
  CalendarBlank,
  Check,
  CheckCircle,
  CodeSimple,
  Lightning,
  PaperPlaneTilt,
  Plus,
  ShieldCheck,
  Sparkle,
  TerminalWindow,
  Users,
} from "@phosphor-icons/react";
import { cn } from "@/lib/utils";

const EDITORIAL_EASE: [number, number, number, number] = [0.22, 1, 0.36, 1];

/** Shared looping stage hook — pauses cleanly when offscreen or reduced motion */
function useLoopingStage(
  delays: number[],
  resetMs: number,
  inView: boolean,
  reducedMotion: boolean | null
) {
  const maxStage = delays.length;
  const [stage, setStage] = useState(reducedMotion ? maxStage : 0);

  useEffect(() => {
    if (reducedMotion) {
      setStage(maxStage);
      return;
    }
    if (!inView) return;

    let cancelled = false;
    const timers: number[] = [];

    const runCycle = () => {
      if (cancelled) return;
      setStage(0);
      delays.forEach((ms, idx) => {
        timers.push(
          window.setTimeout(() => {
            if (!cancelled) setStage(idx + 1);
          }, ms)
        );
      });
      timers.push(
        window.setTimeout(() => {
          if (!cancelled) runCycle();
        }, resetMs)
      );
    };

    runCycle();
    return () => {
      cancelled = true;
      timers.forEach((t) => window.clearTimeout(t));
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [inView, reducedMotion]);

  return stage;
}

/* ───────────────────── 1. Via ChatGPT Animated Demo ───────────────────── */
function ChatGptDemoWindow({
  inView,
  reduced,
}: {
  inView: boolean;
  reduced: boolean | null;
}) {
  const stage = useLoopingStage([450, 1500, 2650, 4050], 7200, inView, reduced);

  return (
    <div className="flex h-[310px] overflow-hidden rounded-[20px] border border-[#1E293B] bg-[#0F172A] text-white shadow-[0_24px_56px_-18px_rgba(11,19,43,0.45)] sm:h-[330px]">
      {/* Compact ChatGPT Left Rail */}
      <div className="hidden w-[124px] shrink-0 flex-col justify-between border-r border-white/10 bg-[#0B1220] p-3 text-[10px] text-white/65 sm:flex">
        <div className="space-y-2.5">
          <div className="flex items-center gap-1.5 font-semibold text-white">
            <img
              src="/logos/chatgpt.webp"
              alt=""
              aria-hidden="true"
              className="h-4 w-4 rounded-[4px] bg-white object-contain p-0.5"
            />
            <span>ChatGPT</span>
          </div>
          <div className="space-y-1.5 pt-1">
            <div className="rounded-lg bg-white/8 px-2 py-1 text-white/90">
              New chat
            </div>
            <div className="px-2 py-0.5">Projects</div>
            <div className="px-2 py-0.5">Reel launch</div>
          </div>
        </div>
        <div className="flex items-center gap-1.5 rounded-lg border border-[#2563EB]/40 bg-[#1D4ED8]/20 px-2 py-1.5 text-[9.5px] font-medium text-[#BFDBFE]">
          <span className="h-1.5 w-1.5 rounded-full bg-[#60A5FA]" />
          <span className="truncate">InboxHog MCP</span>
        </div>
      </div>

      {/* Chat Pane */}
      <div className="flex min-w-0 flex-1 flex-col justify-between p-4">
        <div className="space-y-3 overflow-hidden text-[11px]">
          <div className="flex items-center justify-between border-b border-white/8 pb-2 text-[10px] text-white/55">
            <span className="font-medium text-white/85">GPT-5 · InboxHog Connected</span>
            <span className="inline-flex items-center gap-1 text-[#93C5FD]">
              <span className="h-1.5 w-1.5 rounded-full bg-[#60A5FA]" />
              Live
            </span>
          </div>

          <AnimatePresence>
            {stage >= 1 && (
              <motion.div
                initial={reduced ? false : { opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.3, ease: EDITORIAL_EASE }}
                className="ml-auto max-w-[88%] rounded-2xl rounded-br-sm bg-[#1E293B] px-3 py-2 text-[10.5px] leading-snug text-white"
              >
                Schedule my launch Reel for tomorrow at 6 PM and attach keyword{" "}
                <span className="font-mono font-semibold text-[#93C5FD]">GUIDE</span>.
              </motion.div>
            )}
          </AnimatePresence>

          {stage === 2 && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              className="flex w-fit items-center gap-1 rounded-full bg-white/8 px-3 py-1.5 text-[10px] text-[#BFDBFE]"
            >
              <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-[#60A5FA]" />
              <span>Calling InboxHog…</span>
            </motion.div>
          )}

          {stage >= 3 && (
            <motion.div
              initial={reduced ? false : { opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.32, ease: EDITORIAL_EASE }}
              className="rounded-2xl border border-white/10 bg-[#162033] p-2.5"
            >
              <div className="flex items-center gap-2.5">
                <img
                  src="/images/creator-card-1.jpg"
                  alt="Scheduled Reel thumbnail"
                  className="h-16 w-12 shrink-0 rounded-xl object-cover object-top"
                />
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex items-center gap-1.5">
                    <img
                      src="/logos/instagram.webp"
                      alt=""
                      aria-hidden="true"
                      className="h-3.5 w-3.5 rounded-[3px] bg-white object-cover"
                    />
                    <p className="truncate text-[11px] font-semibold text-white">
                      reel-launch.mp4
                    </p>
                  </div>
                  <p className="text-[10px] text-white/65">
                    Dec 26 · 6:00 PM · @ankur_mp4
                  </p>
                  <div className="flex flex-wrap gap-1 pt-0.5">
                    <span className="rounded-full bg-[#1D4ED8]/35 px-2 py-0.5 text-[9px] font-semibold text-[#BFDBFE]">
                      GUIDE auto-DM
                    </span>
                    <span className="rounded-full bg-white/10 px-2 py-0.5 text-[9px] font-medium text-white/80">
                      Follow check
                    </span>
                  </div>
                </div>
              </div>
            </motion.div>
          )}

          {stage >= 4 && (
            <motion.p
              initial={reduced ? false : { opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.28, ease: EDITORIAL_EASE }}
              className="flex items-center gap-1.5 text-[10.5px] font-medium text-[#93C5FD]"
            >
              <CheckCircle className="h-3.5 w-3.5 shrink-0 text-[#60A5FA]" weight="fill" />
              <span className="truncate">
                Your Reel is scheduled and GUIDE auto-DM is live in InboxHog.
              </span>
            </motion.p>
          )}
        </div>

        {/* Bottom Prompt Bar */}
        <div className="mt-2 flex items-center justify-between rounded-full border border-white/12 bg-white/5 px-3 py-1.5 text-[10px] text-white/45">
          <span className="truncate">Message ChatGPT…</span>
          <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#2563EB] text-white">
            <PaperPlaneTilt className="h-2.5 w-2.5" weight="fill" />
          </span>
        </div>
      </div>
    </div>
  );
}

/* ───────────────────── 2. Via Claude Animated Demo ───────────────────── */
function ClaudeDemoWindow({
  inView,
  reduced,
}: {
  inView: boolean;
  reduced: boolean | null;
}) {
  const stage = useLoopingStage([450, 1550, 2600, 3150, 3700, 4500], 7600, inView, reduced);

  const cards = [
    { label: "Reel #1", title: "Tue · 6:00 PM", sub: "reel-launch.mp4", logo: "/logos/instagram.webp" },
    { label: "Automation", title: "Keyword GUIDE", sub: "Follow check on", icon: Lightning },
    { label: "Hot Leads", title: "12 new emails", sub: "Ready for export", icon: Users },
  ];

  return (
    <div className="flex h-[310px] overflow-hidden rounded-[20px] border border-[#1E293B] bg-[#131722] text-white shadow-[0_24px_56px_-18px_rgba(11,19,43,0.45)] sm:h-[330px]">
      {/* Compact Claude Left Rail */}
      <div className="hidden w-[124px] shrink-0 flex-col justify-between border-r border-white/10 bg-[#0D111A] p-3 text-[10px] text-white/65 sm:flex">
        <div className="space-y-2.5">
          <div className="flex items-center gap-1.5 font-semibold text-white">
            <img
              src="/logos/claude.webp"
              alt=""
              aria-hidden="true"
              className="h-4 w-4 rounded-[4px] bg-white object-contain p-0.5"
            />
            <span>Claude</span>
          </div>
          <div className="space-y-1.5 pt-1">
            <div className="flex items-center gap-1 rounded-lg bg-white/8 px-2 py-1 text-white/90">
              <Plus className="h-2.5 w-2.5" />
              <span>New chat</span>
            </div>
            <div className="px-2 py-0.5">Projects</div>
            <div className="px-2 py-0.5">Artifacts</div>
          </div>
        </div>
        <div className="rounded-lg border border-[#2563EB]/40 bg-[#1D4ED8]/20 px-2 py-1.5 text-[9.5px] font-medium text-[#BFDBFE]">
          Connectors · InboxHog
        </div>
      </div>

      {/* Main Claude Pane */}
      <div className="flex min-w-0 flex-1 flex-col justify-between p-4">
        <div className="space-y-3 overflow-hidden">
          {stage >= 1 && (
            <motion.div
              initial={reduced ? false : { opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.3, ease: EDITORIAL_EASE }}
              className="ml-auto max-w-[92%] rounded-2xl rounded-br-sm bg-white/10 px-3 py-2 text-[10.5px] leading-snug text-white"
            >
              Schedule 2 launch Reels this week, attach keyword GUIDE, and pull today&apos;s hot leads.
            </motion.div>
          )}

          {stage >= 2 && (
            <motion.div
              initial={reduced ? false : { opacity: 0, scale: 0.96 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.25, ease: EDITORIAL_EASE }}
              className="inline-flex max-w-full flex-wrap items-center gap-1.5 rounded-full border border-[#2563EB]/40 bg-[#1D4ED8]/20 px-2.5 py-1 font-mono text-[9.5px] text-[#BFDBFE]"
            >
              <Sparkle className="h-3 w-3 shrink-0 text-[#60A5FA]" weight="fill" />
              <span className="truncate">inboxhog · schedule_instagram_reel · list_leads</span>
            </motion.div>
          )}

          {/* 3 Staggered Horizontal Result Cards */}
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
            {cards.map((card, i) => {
              const Icon = card.icon;
              const visible = stage >= 3 + i || Boolean(reduced);
              return (
                <motion.div
                  key={card.label}
                  initial={false}
                  animate={{ opacity: visible ? 1 : 0, y: visible ? 0 : 12 }}
                  transition={{ duration: reduced ? 0 : 0.3, ease: EDITORIAL_EASE }}
                  className="rounded-xl border border-white/10 bg-[#1B2233] p-2.5"
                >
                  <div className="flex items-center gap-1.5 text-[9.5px] font-medium text-[#93C5FD]">
                    {card.logo ? (
                      <img
                        src={card.logo}
                        alt=""
                        aria-hidden="true"
                        className="h-3.5 w-3.5 rounded-[3px] bg-white object-cover"
                      />
                    ) : Icon ? (
                      <Icon className="h-3.5 w-3.5 text-[#60A5FA]" weight="fill" />
                    ) : null}
                    <span>{card.label}</span>
                  </div>
                  <p className="mt-1.5 truncate text-[10.5px] font-semibold text-white">
                    {card.title}
                  </p>
                  <p className="mt-0.5 truncate text-[9.5px] text-white/60">
                    {card.sub}
                  </p>
                </motion.div>
              );
            })}
          </div>

          {stage >= 6 && (
            <motion.p
              initial={reduced ? false : { opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.28, ease: EDITORIAL_EASE }}
              className="flex items-center gap-1.5 text-[10.5px] font-medium text-[#93C5FD]"
            >
              <CheckCircle className="h-3.5 w-3.5 shrink-0 text-[#60A5FA]" weight="fill" />
              <span className="truncate">
                Done! Everything is scheduled and ready in InboxHog.
              </span>
            </motion.p>
          )}
        </div>

        <div className="mt-2 flex items-center justify-between rounded-xl border border-white/10 bg-white/5 px-3 py-1.5 text-[10px] text-white/45">
          <span>Reply to Claude…</span>
          <span className="font-mono text-[9.5px] text-[#93C5FD]">OAuth 2.1</span>
        </div>
      </div>
    </div>
  );
}

/* ───────────────────── 3. Via CLI & Terminal Demo ───────────────────── */
const CLI_CMD_1 = "npx inboxhog reels:schedule --video ./launch.mp4 --keyword GUIDE";
const CLI_CMD_2 = "npx inboxhog leads:export --intent hot";

function CliDemoWindow({
  inView,
  reduced,
}: {
  inView: boolean;
  reduced: boolean | null;
}) {
  const [typed1, setTyped1] = useState(reduced ? CLI_CMD_1.length : 0);
  const [typed2, setTyped2] = useState(reduced ? CLI_CMD_2.length : 0);
  const [step, setStep] = useState(reduced ? 5 : 0);

  useEffect(() => {
    if (reduced) {
      setTyped1(CLI_CMD_1.length);
      setTyped2(CLI_CMD_2.length);
      setStep(5);
      return;
    }
    if (!inView) return;

    let cancelled = false;
    const timers: number[] = [];

    const runCycle = () => {
      if (cancelled) return;
      setTyped1(0);
      setTyped2(0);
      setStep(0);

      for (let i = 1; i <= CLI_CMD_1.length; i++) {
        timers.push(
          window.setTimeout(() => {
            if (!cancelled) setTyped1(i);
          }, 250 + i * 24)
        );
      }
      const after1 = 250 + CLI_CMD_1.length * 24 + 260;
      timers.push(window.setTimeout(() => !cancelled && setStep(1), after1));
      timers.push(window.setTimeout(() => !cancelled && setStep(2), after1 + 520));
      timers.push(window.setTimeout(() => !cancelled && setStep(3), after1 + 1040));

      const start2 = after1 + 1650;
      for (let i = 1; i <= CLI_CMD_2.length; i++) {
        timers.push(
          window.setTimeout(() => {
            if (!cancelled) {
              setStep(4);
              setTyped2(i);
            }
          }, start2 + i * 26)
        );
      }
      const after2 = start2 + CLI_CMD_2.length * 26 + 320;
      timers.push(window.setTimeout(() => !cancelled && setStep(5), after2));
      timers.push(window.setTimeout(() => !cancelled && runCycle(), after2 + 2500));
    };

    runCycle();
    return () => {
      cancelled = true;
      timers.forEach((t) => window.clearTimeout(t));
    };
  }, [inView, reduced]);

  return (
    <div className="flex h-[300px] flex-col overflow-hidden rounded-[20px] border border-[#1E293B] bg-[#0B1020] text-white shadow-[0_24px_56px_-18px_rgba(11,19,43,0.45)] sm:h-[320px]">
      {/* Window Chrome */}
      <div className="flex items-center justify-between border-b border-white/10 bg-[#0F172A] px-3.5 py-2.5">
        <div className="flex items-center gap-1.5" aria-hidden="true">
          <span className="h-2.5 w-2.5 rounded-full bg-white/25" />
          <span className="h-2.5 w-2.5 rounded-full bg-white/25" />
          <span className="h-2.5 w-2.5 rounded-full bg-white/25" />
        </div>
        <span className="inline-flex items-center gap-1.5 rounded-full border border-[#2563EB]/40 bg-[#1D4ED8]/20 px-2.5 py-0.5 font-mono text-[9.5px] font-medium text-[#BFDBFE]">
          <TerminalWindow className="h-3 w-3 text-[#60A5FA]" weight="fill" />
          inboxhog-cli v0.2.1
        </span>
      </div>

      {/* Terminal Output */}
      <div className="flex-1 space-y-2.5 overflow-hidden p-4 font-mono text-[10.5px] leading-relaxed sm:text-[11px]">
        <div className="break-all text-white">
          <span className="mr-1.5 text-[#60A5FA]">$</span>
          <span>{CLI_CMD_1.slice(0, typed1)}</span>
          {typed1 < CLI_CMD_1.length && (
            <span className="ml-0.5 inline-block h-3.5 w-[2px] animate-pulse bg-[#60A5FA] align-middle" />
          )}
        </div>

        <div className="space-y-1.5 pl-1 text-[10.5px]">
          {step >= 1 && (
            <motion.p
              initial={reduced ? false : { opacity: 0, x: -6 }}
              animate={{ opacity: 1, x: 0 }}
              className="text-white/70"
            >
              <span className="mr-1.5 text-[#60A5FA]">▸</span>
              Uploading HD Reel to @ankur_mp4...
            </motion.p>
          )}
          {step >= 2 && (
            <motion.p
              initial={reduced ? false : { opacity: 0, x: -6 }}
              animate={{ opacity: 1, x: 0 }}
              className="text-white/70"
            >
              <span className="mr-1.5 text-[#60A5FA]">▸</span>
              Attached automation GUIDE + Follow check
            </motion.p>
          )}
          {step >= 3 && (
            <motion.p
              initial={reduced ? false : { opacity: 0, x: -6 }}
              animate={{ opacity: 1, x: 0 }}
              className="flex items-center gap-1.5 font-semibold text-[#93C5FD]"
            >
              <Check className="h-3.5 w-3.5 shrink-0 text-[#60A5FA]" weight="bold" />
              <span>Reel scheduled for Dec 26, 6:00 PM</span>
            </motion.p>
          )}
        </div>

        {step >= 4 && (
          <div className="pt-2">
            <div className="break-all text-white">
              <span className="mr-1.5 text-[#60A5FA]">$</span>
              <span>{CLI_CMD_2.slice(0, typed2)}</span>
              {step === 4 && typed2 < CLI_CMD_2.length && (
                <span className="ml-0.5 inline-block h-3.5 w-[2px] animate-pulse bg-[#60A5FA] align-middle" />
              )}
            </div>
            {step >= 5 && (
              <motion.p
                initial={reduced ? false : { opacity: 0, y: 4 }}
                animate={{ opacity: 1, y: 0 }}
                className="mt-1.5 flex items-center gap-1.5 font-semibold text-[#BFDBFE]"
              >
                <Check className="h-3.5 w-3.5 shrink-0 text-[#60A5FA]" weight="bold" />
                <span>Exported 94 hot leads → leads.csv</span>
              </motion.p>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

/* ───────────────────── 4. Via AI Closer & Studio Demo ───────────────────── */
const STUDIO_BARS = [38, 56, 48, 72, 66, 94, 82];

function AiStudioDemoWindow({
  inView,
  reduced,
}: {
  inView: boolean;
  reduced: boolean | null;
}) {
  const stage = useLoopingStage([450, 1400, 2500, 3950], 7200, inView, reduced);
  const approved = stage >= 4;

  return (
    <div className="flex h-[300px] flex-col justify-between overflow-hidden rounded-[20px] border border-[#1E293B] bg-[#0F172A] p-4 text-white shadow-[0_24px_56px_-18px_rgba(11,19,43,0.45)] sm:h-[320px]">
      <div className="space-y-3 overflow-hidden">
        {/* Top user prompt pill */}
        <motion.div
          initial={false}
          animate={{ opacity: stage >= 1 || reduced ? 1 : 0.25 }}
          className="ml-auto max-w-[92%] rounded-2xl rounded-br-sm bg-white/10 px-3 py-2 text-[10.5px] leading-snug text-white"
        >
          Show my top Reel this week and approve the safe pricing DM drafts.
        </motion.div>

        {/* Animated Cobalt Bar Chart Card */}
        <div className="rounded-xl border border-white/10 bg-[#162033] p-3">
          <div className="flex items-center justify-between text-[10px]">
            <span className="font-semibold text-white">Best performer</span>
            <span className="font-semibold text-[#93C5FD] tabular-nums">
              1,284 comments
            </span>
          </div>
          <div className="mt-2.5 flex h-[54px] items-end justify-between gap-2">
            {STUDIO_BARS.map((pct, i) => (
              <div
                key={i}
                className="flex h-full flex-1 items-end overflow-hidden rounded-t-md bg-white/5"
              >
                <motion.div
                  initial={reduced ? false : { height: "8%" }}
                  animate={{
                    height: stage >= 2 || reduced ? `${pct}%` : "8%",
                  }}
                  transition={{
                    type: "spring",
                    stiffness: 220,
                    damping: 22,
                    delay: i * 0.05,
                  }}
                  className={cn(
                    "w-full rounded-t-md",
                    i === 5 ? "bg-[#3B82F6]" : "bg-[#1D4ED8]/80"
                  )}
                />
              </div>
            ))}
          </div>
        </div>

        {/* Live DM Draft Card */}
        <AnimatePresence>
          {(stage >= 3 || reduced) && (
            <motion.div
              initial={reduced ? false : { opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.28, ease: EDITORIAL_EASE }}
              className="rounded-xl border border-[#2563EB]/40 bg-[#162033] p-3"
            >
              <div className="flex items-center justify-between gap-2 text-[10px]">
                <span className="font-semibold text-white">@ankur_fulzele</span>
                <span className="inline-flex items-center gap-1 rounded-full bg-[#1D4ED8]/30 px-2 py-0.5 font-medium text-[#BFDBFE]">
                  <ShieldCheck className="h-3 w-3 text-[#60A5FA]" weight="fill" />
                  URL whitelist passed
                </span>
              </div>
              <p className="mt-1.5 truncate text-[10.5px] text-white/80">
                &ldquo;Here&apos;s your guide and pricing link!&rdquo;
              </p>
              <div className="mt-2.5 flex items-center justify-between gap-2">
                <span className="text-[9.5px] text-white/55">
                  {approved ? "Sent cleanly" : "Waiting for approval"}
                </span>
                <motion.span
                  animate={
                    approved && !reduced ? { scale: [0.95, 1] } : { scale: 1 }
                  }
                  className={cn(
                    "inline-flex items-center gap-1 rounded-full px-3 py-1 text-[10px] font-semibold transition-colors",
                    approved
                      ? "bg-[#EFF6FF] text-[#1D4ED8]"
                      : "bg-[#2563EB] text-white"
                  )}
                >
                  {approved ? (
                    <>
                      <Check className="h-3 w-3" weight="bold" />
                      Approved
                    </>
                  ) : (
                    "Approve & Send"
                  )}
                </motion.span>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Confirmation Pill */}
      <motion.p
        initial={false}
        animate={{ opacity: approved || reduced ? 1 : 0.25 }}
        className="mt-2 flex items-center gap-1.5 text-[10.5px] font-medium text-[#93C5FD]"
      >
        <CheckCircle className="h-3.5 w-3.5 shrink-0 text-[#60A5FA]" weight="fill" />
        <span className="truncate">5 safe replies queued with natural pacing.</span>
      </motion.p>
    </div>
  );
}

/* ───────────────────── 5. Automate Everything API Builder ───────────────────── */
const API_JSON_LINES = [
  "{",
  '  "account": "@ankur_mp4",',
  '  "video": "reel-launch.mp4",',
  '  "keyword": "GUIDE",',
  '  "followGate": true',
  "}",
];

function ApiBuilderWindow({
  inView,
  reduced,
}: {
  inView: boolean;
  reduced: boolean | null;
}) {
  const stage = useLoopingStage([450, 1200, 1950, 3150, 3550], 7200, inView, reduced);
  const pressing = stage === 4;
  const showResponse = stage >= 5;

  return (
    <div className="relative flex h-[280px] flex-col overflow-hidden rounded-[20px] border border-white/15 bg-[#0B1020] text-white shadow-[0_28px_64px_-20px_rgba(11,19,43,0.55)] sm:h-[295px]">
      {/* URL Bar */}
      <div className="flex items-center gap-2 border-b border-white/10 bg-[#0F172A] px-3 py-2.5">
        <span className="shrink-0 rounded-md bg-[#1D4ED8] px-2 py-0.5 font-mono text-[9.5px] font-bold tracking-wide text-white">
          POST
        </span>
        <span className="min-w-0 flex-1 truncate rounded-md border border-white/10 bg-black/25 px-2.5 py-1 font-mono text-[10px] text-white/85">
          https://inboxhog.com/api/v1/reels/schedule
        </span>
        <motion.span
          animate={
            pressing && !reduced
              ? { scale: 0.94, boxShadow: "0 0 0 6px rgba(96,165,250,0.35)" }
              : { scale: 1, boxShadow: "0 0 0 0px rgba(96,165,250,0)" }
          }
          transition={{ duration: 0.2 }}
          className="shrink-0 rounded-md bg-[#2563EB] px-3 py-1 font-mono text-[10px] font-bold tracking-wide text-white"
        >
          SEND
        </motion.span>
      </div>

      {/* Sub-tabs */}
      <div className="no-scrollbar flex items-center gap-3 overflow-x-auto border-b border-white/10 px-3.5 py-1.5 text-[9.5px] font-medium text-white/50">
        <span>Params</span>
        <span>Authorization</span>
        <span>Headers (2)</span>
        <span className="border-b-2 border-[#60A5FA] pb-1 font-semibold text-white">
          Body
        </span>
        <span>Webhooks</span>
      </div>

      {/* JSON Payload */}
      <div className="flex-1 overflow-hidden px-4 py-3 font-mono text-[11px] leading-[1.65]">
        {API_JSON_LINES.map((line, idx) => {
          const visible = stage >= 1 || idx === 0 || Boolean(reduced);
          const highlighted =
            idx === 2
              ? stage >= 2 || reduced
              : idx >= 3
                ? stage >= 3 || reduced
                : true;
          return (
            <motion.div
              key={line}
              initial={false}
              animate={{
                opacity: visible && highlighted ? 1 : 0.22,
                x: visible && highlighted ? 0 : -4,
              }}
              transition={{ duration: 0.26, ease: EDITORIAL_EASE }}
              className="whitespace-pre text-[#E2E8F0]"
            >
              {line.includes(":") ? (
                <>
                  <span className="text-[#93C5FD]">{line.split(":")[0]}:</span>
                  <span className="text-white">{line.split(":").slice(1).join(":")}</span>
                </>
              ) : (
                line
              )}
            </motion.div>
          );
        })}
      </div>

      {/* Sliding Response Drawer */}
      <AnimatePresence>
        {(showResponse || reduced) && (
          <motion.div
            initial={reduced ? false : { y: "100%" }}
            animate={{ y: 0 }}
            exit={reduced ? { opacity: 0 } : { y: "100%" }}
            transition={{ type: "spring", stiffness: 360, damping: 32 }}
            className="absolute inset-x-0 bottom-0 border-t border-[#2563EB]/45 bg-[#111A30] px-4 py-3"
          >
            <div className="mb-1.5 flex items-center justify-between text-[9.5px]">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-[#1D4ED8] px-2.5 py-0.5 font-mono font-bold text-white">
                <CalendarBlank className="h-2.5 w-2.5" weight="fill" />
                200 OK · 142ms
              </span>
              <span className="font-mono text-[#93C5FD]">JSON</span>
            </div>
            <pre className="overflow-hidden whitespace-pre-wrap break-words font-mono text-[10px] leading-relaxed text-[#E2E8F0]">
              {`{"success": true, "message": "Reel scheduled & GUIDE automation active"}`}
            </pre>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

/* ─────────────────────────── Main Section ─────────────────────────── */
export function SeeInActionSection() {
  const prefersReducedMotion = useReducedMotion();
  const sectionRef = useRef<HTMLElement>(null);
  const inView = useInView(sectionRef, { amount: 0.1 });

  return (
    <section
      id="in-action"
      ref={sectionRef}
      className="relative overflow-x-clip bg-white px-4 py-14 sm:px-6 md:px-8 md:py-24"
    >
      <div className="mx-auto max-w-[1160px]">
        <div className="mx-auto max-w-2xl text-center">
          <p className="font-sans text-sm font-medium text-[#1D4ED8]">
            One platform, every workflow
          </p>
          <h2 className="font-display mt-2.5 text-[2rem] font-semibold leading-[1.06] tracking-[-0.035em] text-[#0B0D12] [text-wrap:balance] sm:text-[2.85rem]">
            See InboxHog{" "}
            <span className="font-editorial-serif font-normal italic text-[#1D4ED8]">
              in action.
            </span>
          </h2>
          <p className="mt-3 text-[0.96rem] leading-[1.6] text-[#525866] sm:text-[1rem]">
            Prompt your favorite AI agent, ship from the terminal, or automate everything with our visual studio and API.
          </p>
        </div>

        {/* 2×2 Interactive Motion Demo Bento + Full-Width API Banner */}
        <div className="mt-10 grid gap-5 lg:grid-cols-2">
          {/* Card 1: Via ChatGPT */}
          <div className="flex min-w-0 flex-col justify-between gap-5 rounded-[28px] border border-[#DCE6F7] bg-gradient-to-br from-[#F4F8FF] via-[#EFF6FF] to-[#E6F0FF] p-5 sm:p-7">
            <div>
              <div className="flex items-center gap-2.5">
                <img
                  src="/logos/chatgpt.webp"
                  alt="ChatGPT"
                  className="h-7 w-7 rounded-lg bg-white object-contain p-1 shadow-[0_2px_8px_rgba(11,19,43,0.08)]"
                />
                <h3 className="font-display text-xl font-semibold tracking-[-0.025em] text-[#0B0D12] sm:text-2xl">
                  Via ChatGPT
                </h3>
              </div>
              <p className="mt-2 text-[0.92rem] leading-relaxed text-[#475569]">
                Schedule Instagram Reels and attach keyword DM automations using simple prompts — zero API keys in chat.
              </p>
            </div>
            <ChatGptDemoWindow inView={inView} reduced={prefersReducedMotion} />
          </div>

          {/* Card 2: Via Claude (window on top for alternating rhythm) */}
          <div className="flex min-w-0 flex-col-reverse justify-between gap-5 rounded-[28px] border border-[#DCE6F7] bg-gradient-to-br from-[#F4F8FF] via-[#EFF6FF] to-[#E6F0FF] p-5 sm:p-7 lg:flex-col">
            <ClaudeDemoWindow inView={inView} reduced={prefersReducedMotion} />
            <div>
              <div className="flex items-center gap-2.5">
                <img
                  src="/logos/claude.webp"
                  alt="Claude"
                  className="h-7 w-7 rounded-lg bg-white object-contain p-1 shadow-[0_2px_8px_rgba(11,19,43,0.08)]"
                />
                <h3 className="font-display text-xl font-semibold tracking-[-0.025em] text-[#0B0D12] sm:text-2xl">
                  Via Claude
                </h3>
              </div>
              <p className="mt-2 text-[0.92rem] leading-relaxed text-[#475569]">
                Connect Claude through secure OAuth 2.1 MCP to plan Reels, build follow-check flows, and summarize hot leads.
              </p>
            </div>
          </div>

          {/* Card 3: Via CLI & Terminal */}
          <div className="flex min-w-0 flex-col justify-between gap-5 rounded-[28px] border border-[#DCE6F7] bg-gradient-to-br from-[#F4F8FF] via-[#EFF6FF] to-[#E6F0FF] p-5 sm:p-7">
            <div>
              <div className="flex items-center gap-2.5">
                <img
                  src="/logos/inboxhog.webp"
                  alt="InboxHog CLI"
                  className="h-7 w-7 rounded-lg bg-white object-contain p-1 shadow-[0_2px_8px_rgba(11,19,43,0.08)]"
                />
                <h3 className="font-display text-xl font-semibold tracking-[-0.025em] text-[#0B0D12] sm:text-2xl">
                  Via CLI &amp; Terminal
                </h3>
              </div>
              <p className="mt-2 text-[0.92rem] leading-relaxed text-[#475569]">
                Schedule Reels, attach automations, and export hot leads directly from your terminal with{" "}
                <span className="font-mono text-[0.84rem] font-semibold text-[#1D4ED8]">
                  npx inboxhog
                </span>
                .
              </p>
            </div>
            <CliDemoWindow inView={inView} reduced={prefersReducedMotion} />
          </div>

          {/* Card 4: Via AI Closer & Studio */}
          <div className="flex min-w-0 flex-col-reverse justify-between gap-5 rounded-[28px] border border-[#DCE6F7] bg-gradient-to-br from-[#F4F8FF] via-[#EFF6FF] to-[#E6F0FF] p-5 sm:p-7 lg:flex-col">
            <AiStudioDemoWindow inView={inView} reduced={prefersReducedMotion} />
            <div>
              <div className="flex items-center gap-2.5">
                <img
                  src="/logos/inboxhog.webp"
                  alt="InboxHog Studio"
                  className="h-7 w-7 rounded-lg bg-white object-contain p-1 shadow-[0_2px_8px_rgba(11,19,43,0.08)]"
                />
                <h3 className="font-display text-xl font-semibold tracking-[-0.025em] text-[#0B0D12] sm:text-2xl">
                  Via AI Closer &amp; Studio
                </h3>
              </div>
              <p className="mt-2 text-[0.92rem] leading-relaxed text-[#475569]">
                Spot top-performing Reels, review AI replies with strict URL whitelisting, and approve safe DMs in one click.
              </p>
            </div>
          </div>

          {/* Card 5: Full-Width Automate Everything Banner */}
          <div className="relative overflow-hidden rounded-[28px] bg-gradient-to-br from-[#1D4ED8] via-[#1E40AF] to-[#172554] p-6 text-white shadow-[0_28px_68px_-22px_rgba(29,78,216,0.45)] sm:p-8 lg:col-span-2 lg:p-10">
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -right-24 -top-24 h-72 w-72 rounded-full bg-[#60A5FA]/20 blur-3xl"
            />
            <div className="relative grid items-center gap-7 lg:grid-cols-12">
              <div className="min-w-0 space-y-4 lg:col-span-5">
                <span className="inline-flex h-11 w-11 items-center justify-center rounded-2xl bg-white/15 ring-1 ring-white/20">
                  <CodeSimple className="h-6 w-6 text-white" weight="bold" />
                </span>
                <h3 className="font-display text-[1.85rem] font-semibold leading-[1.08] tracking-[-0.03em] text-white sm:text-[2.25rem]">
                  Automate{" "}
                  <span className="font-editorial-serif font-normal italic text-[#BFDBFE]">
                    everything
                  </span>
                </h3>
                <p className="text-[0.95rem] leading-[1.6] text-white/80">
                  Plug InboxHog straight into your stack using our Public API, Remote MCP server, n8n, Make, or Zapier — and keep every lead synced automatically.
                </p>

                <div className="flex flex-wrap items-center gap-2.5 pt-1">
                  {[
                    { src: "/logos/n8n.webp", alt: "n8n" },
                    { src: "/logos/make.webp", alt: "Make" },
                    { src: "/logos/zapier.webp", alt: "Zapier" },
                    { src: "/logos/instagram.webp", alt: "Instagram" },
                  ].map((logo) => (
                    <span
                      key={logo.alt}
                      className="flex h-9 w-9 items-center justify-center rounded-xl bg-white p-1.5 shadow-[0_6px_16px_rgba(11,19,43,0.22)]"
                    >
                      <img
                        src={logo.src}
                        alt={logo.alt}
                        className="h-full w-full object-contain"
                      />
                    </span>
                  ))}
                </div>

                <div className="pt-2">
                  <Link
                    href="/login?mode=signup"
                    className="inline-flex items-center gap-2 rounded-full bg-white px-5 py-2.5 text-sm font-semibold text-[#1D4ED8] shadow-[0_10px_28px_rgba(11,19,43,0.22)] transition-colors hover:bg-[#EFF6FF]"
                  >
                    <span>Start 7-day free trial</span>
                    <ArrowRight className="h-4 w-4" weight="bold" />
                  </Link>
                </div>
              </div>

              <div className="min-w-0 lg:col-span-7">
                <ApiBuilderWindow inView={inView} reduced={prefersReducedMotion} />
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
