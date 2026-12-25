"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion, useInView, useReducedMotion } from "motion/react";
import {
  ArrowRight,
  ArrowUp,
  BookOpen,
  CalendarBlank,
  ChatCircle,
  Check,
  CodeSimple,
  FolderSimple,
  Lightning,
  MagnifyingGlass,
  Plus,
  ShieldCheck,
  SlidersHorizontal,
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

/* ───────────────────── 1. Via ChatGPT — Authentic Neutral Dark UI ───────────────────── */
function ChatGptDemoWindow({
  inView,
  reduced,
}: {
  inView: boolean;
  reduced: boolean | null;
}) {
  const stage = useLoopingStage([450, 1450, 2600, 3950], 7400, inView, reduced);

  const previewCards = [
    {
      img: "/images/creator-card-1.jpg",
      title: "Launch Reel #1",
      meta: "Dec 26 · 6:00 PM · @ankur_mp4",
      badge: "GUIDE auto-DM",
    },
    {
      img: "/images/creator-card-2.jpg",
      title: "Breakdown Reel #2",
      meta: "Dec 28 · 11:00 AM · @ankur_mp4",
      badge: "Follow check on",
    },
  ];

  return (
    <div className="flex h-[325px] min-w-0 overflow-hidden rounded-[20px] border border-black/10 bg-[#212121] text-[#ECECEC] shadow-[0_24px_56px_-18px_rgba(11,19,43,0.38)] sm:h-[345px]">
      {/* Authentic ChatGPT Left Sidebar (#171717) */}
      <aside className="hidden w-[118px] shrink-0 flex-col justify-between border-r border-white/[0.08] bg-[#171717] p-2.5 text-[10px] text-[#B4B4B4] sm:flex">
        <div className="space-y-2">
          <div className="flex items-center gap-1.5 px-1 py-0.5 font-medium text-[#ECECEC]">
            <img
              src="/logos/chatgpt.webp"
              alt=""
              aria-hidden="true"
              className="h-4 w-4 rounded-full bg-white object-contain p-0.5"
            />
            <span className="truncate">ChatGPT</span>
          </div>
          <nav aria-hidden="true" className="space-y-0.5">
            <div className="flex items-center gap-1.5 rounded-lg bg-white/[0.07] px-2 py-1 text-[#ECECEC]">
              <ChatCircle className="h-3 w-3 shrink-0" />
              <span className="truncate">New chat</span>
            </div>
            <div className="flex items-center gap-1.5 rounded-lg px-2 py-1">
              <MagnifyingGlass className="h-3 w-3 shrink-0 text-[#8E8E8E]" />
              <span className="truncate">Search chats</span>
            </div>
            <div className="flex items-center gap-1.5 rounded-lg px-2 py-1">
              <BookOpen className="h-3 w-3 shrink-0 text-[#8E8E8E]" />
              <span className="truncate">Library</span>
            </div>
            <div className="flex items-center gap-1.5 rounded-lg px-2 py-1">
              <FolderSimple className="h-3 w-3 shrink-0 text-[#8E8E8E]" />
              <span className="truncate">Projects</span>
            </div>
          </nav>
        </div>

        <div className="space-y-1.5 border-t border-white/[0.07] pt-2">
          <div className="px-1.5 text-[9px] font-medium uppercase tracking-wider text-[#6E6E6E]">
            Apps
          </div>
          <div className="flex items-center gap-1.5 rounded-lg px-1.5 py-1 text-[9.5px] text-[#9B9B9B]">
            <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-[#B4B4B4]" />
            <span className="truncate">InboxHog MCP</span>
          </div>
        </div>
      </aside>

      {/* Main Chat Pane (#212121) */}
      <div className="flex min-w-0 flex-1 flex-col justify-between p-3.5 sm:p-4">
        <div className="min-w-0 space-y-2.5 overflow-hidden text-[10.5px]">
          <div className="flex items-center justify-between border-b border-white/[0.06] pb-2">
            <span className="text-[11px] font-medium text-[#ECECEC]">ChatGPT 5</span>
            <span className="inline-flex items-center gap-1 rounded-full bg-white/[0.06] px-2 py-0.5 text-[9px] text-[#B4B4B4]">
              <span className="h-1.5 w-1.5 rounded-full bg-[#D4D4D4]" />
              InboxHog connected
            </span>
          </div>

          <AnimatePresence>
            {stage >= 1 && (
              <motion.div
                initial={reduced ? false : { opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.28, ease: EDITORIAL_EASE }}
                className="ml-auto max-w-[88%] rounded-3xl bg-[#2F2F2F] px-3.5 py-2 text-[10.5px] leading-snug text-[#ECECEC]"
              >
                Schedule 2 launch Reels this week and attach keyword GUIDE with follow check.
              </motion.div>
            )}
          </AnimatePresence>

          {stage === 2 && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              className="flex w-fit items-center gap-1.5 px-1 text-[10px] text-[#9B9B9B]"
            >
              <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-[#ECECEC]" />
              <span>Calling InboxHog…</span>
            </motion.div>
          )}

          {stage >= 3 && (
            <motion.div
              initial={reduced ? false : { opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.3, ease: EDITORIAL_EASE }}
              className="space-y-2"
            >
              <p className="text-[10.5px] leading-snug text-[#E3E3E3]">
                Done — both Reels are queued in InboxHog with auto-DM flows attached:
              </p>
              <div className="grid grid-cols-2 gap-2">
                {previewCards.map((card) => (
                  <div
                    key={card.title}
                    className="min-w-0 overflow-hidden rounded-xl border border-white/[0.08] bg-[#2A2A2A]"
                  >
                    <div className="relative aspect-[16/9] w-full overflow-hidden bg-[#171717]">
                      <img
                        src={card.img}
                        alt={card.title}
                        className="h-full w-full object-cover object-top"
                      />
                      <span className="absolute left-1.5 top-1.5 flex h-4 w-4 items-center justify-center rounded-[4px] bg-white p-[1px] shadow-sm">
                        <img
                          src="/logos/instagram.webp"
                          alt=""
                          aria-hidden="true"
                          className="h-full w-full rounded-[3px] object-cover"
                        />
                      </span>
                    </div>
                    <div className="p-2">
                      <p className="truncate text-[10px] font-medium text-[#ECECEC]">
                        {card.title}
                      </p>
                      <p className="mt-0.5 truncate text-[9px] text-[#9B9B9B]">
                        {card.meta}
                      </p>
                      <span className="mt-1.5 inline-block rounded-full bg-white/[0.08] px-1.5 py-0.5 text-[8.5px] text-[#D4D4D4]">
                        {card.badge}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </motion.div>
          )}

          {stage >= 4 && (
            <motion.p
              initial={reduced ? false : { opacity: 0, y: 5 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.25, ease: EDITORIAL_EASE }}
              className="flex items-center gap-1.5 text-[10px] text-[#B4B4B4]"
            >
              <Check className="h-3 w-3 shrink-0 text-[#ECECEC]" weight="bold" />
              <span className="truncate">
                Synced via OAuth 2.1 — zero API keys pasted in chat.
              </span>
            </motion.p>
          )}
        </div>

        {/* Authentic ChatGPT Pill Composer */}
        <div className="mt-2 flex items-center gap-2 rounded-full border border-white/10 bg-[#2F2F2F] py-1.5 pl-2.5 pr-1.5 text-[10px] text-[#9B9B9B]">
          <Plus className="h-3.5 w-3.5 shrink-0 text-[#B4B4B4]" />
          <span className="min-w-0 flex-1 truncate">Ask anything</span>
          <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-white text-[#171717]">
            <ArrowUp className="h-3 w-3" weight="bold" />
          </span>
        </div>
      </div>
    </div>
  );
}

/* ───────────────────── 2. Via Claude — Authentic Warm-Charcoal UI ───────────────────── */
function ClaudeDemoWindow({
  inView,
  reduced,
}: {
  inView: boolean;
  reduced: boolean | null;
}) {
  const stage = useLoopingStage([450, 1500, 2450, 2950, 3450, 4250], 7800, inView, reduced);

  const cards = [
    {
      label: "Instagram Reel",
      title: "Tue, 6:00 PM",
      sub: "reel-launch.mp4",
      logo: "/logos/instagram.webp",
    },
    {
      label: "DM Automation",
      title: "Keyword GUIDE",
      sub: "Follow check on",
      icon: Lightning,
    },
    {
      label: "Hot Leads",
      title: "12 new emails",
      sub: "Synced to CSV",
      icon: Users,
    },
  ];

  return (
    <div className="flex h-[325px] min-w-0 overflow-hidden rounded-[20px] border border-black/10 bg-[#262624] text-[#EFECE6] shadow-[0_24px_56px_-18px_rgba(11,19,43,0.38)] sm:h-[345px]">
      {/* Authentic Claude Warm Sidebar (#1F1E1D) */}
      <aside className="hidden w-[124px] shrink-0 flex-col justify-between border-r border-white/[0.07] bg-[#1F1E1D] p-2.5 text-[10px] text-[#A6A39B] sm:flex">
        <div className="space-y-2">
          <div className="flex items-center gap-1.5 px-1 py-0.5 font-medium text-[#EFECE6]">
            <img
              src="/logos/claude.webp"
              alt=""
              aria-hidden="true"
              className="h-4 w-4 rounded-[4px] bg-white object-contain p-0.5"
            />
            <span className="truncate">Claude</span>
          </div>
          <nav aria-hidden="true" className="space-y-0.5">
            <div className="flex items-center gap-1.5 rounded-lg bg-white/[0.06] px-2 py-1 text-[#EFECE6]">
              <Plus className="h-2.5 w-2.5 shrink-0 text-[#D97757]" weight="bold" />
              <span className="truncate">New chat</span>
            </div>
            <div className="px-2 py-1">Chats</div>
            <div className="px-2 py-1">Projects</div>
            <div className="px-2 py-1">Artifacts</div>
            <div className="px-2 py-1 text-[#C8C3B9]">Connectors</div>
          </nav>
        </div>

        <div aria-hidden="true" className="space-y-1.5 border-t border-white/[0.06] px-1.5 pt-2">
          <p className="text-[9px] text-[#7D7971]">Recents</p>
          <div className="h-1.5 w-4/5 rounded-full bg-white/[0.08]" />
          <div className="h-1.5 w-3/5 rounded-full bg-white/[0.06]" />
          <div className="h-1.5 w-2/3 rounded-full bg-white/[0.05]" />
        </div>
      </aside>

      {/* Main Claude Pane (#262624 warm charcoal) */}
      <div className="flex min-w-0 flex-1 flex-col justify-between p-3.5 sm:p-4">
        <div className="min-w-0 space-y-3 overflow-hidden">
          {stage >= 1 && (
            <motion.div
              initial={reduced ? false : { opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.28, ease: EDITORIAL_EASE }}
              className="ml-auto max-w-[92%] rounded-2xl bg-[#30302E] px-3.5 py-2 text-[10.5px] leading-snug text-[#EFECE6]"
            >
              Schedule 2 launch Reels this week, attach keyword GUIDE, and pull today&apos;s hot leads.
            </motion.div>
          )}

          {stage >= 2 && (
            <motion.div
              initial={reduced ? false : { opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.26, ease: EDITORIAL_EASE }}
              className="flex items-start gap-2"
            >
              <img
                src="/logos/claude.webp"
                alt=""
                aria-hidden="true"
                className="mt-0.5 h-4 w-4 shrink-0 rounded-[4px] bg-white object-contain p-0.5"
              />
              <p className="text-[10.5px] leading-snug text-[#E8E4DC]">
                I&apos;ll schedule your launch Reels and attach your GUIDE automation in InboxHog:
              </p>
            </motion.div>
          )}

          {/* 3 Staggered Warm Charcoal Cards */}
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
            {cards.map((card, i) => {
              const Icon = card.icon;
              const visible = stage >= 3 + i || Boolean(reduced);
              return (
                <motion.div
                  key={card.label}
                  initial={false}
                  animate={{ opacity: visible ? 1 : 0, y: visible ? 0 : 10 }}
                  transition={{ duration: reduced ? 0 : 0.28, ease: EDITORIAL_EASE }}
                  className="min-w-0 rounded-xl border border-white/[0.08] bg-[#2D2C2A] p-2.5"
                >
                  <div className="flex items-center gap-1.5 text-[9.5px] font-medium text-[#C8C3B9]">
                    {card.logo ? (
                      <img
                        src={card.logo}
                        alt=""
                        aria-hidden="true"
                        className="h-3.5 w-3.5 shrink-0 rounded-[3px] bg-white object-cover"
                      />
                    ) : Icon ? (
                      <Icon className="h-3.5 w-3.5 shrink-0 text-[#D97757]" weight="fill" />
                    ) : null}
                    <span className="truncate">{card.label}</span>
                  </div>
                  <p className="mt-1.5 truncate text-[10.5px] font-semibold text-[#EFECE6]">
                    {card.title}
                  </p>
                  <p className="mt-0.5 truncate text-[9.5px] text-[#9E9A92]">
                    {card.sub}
                  </p>
                </motion.div>
              );
            })}
          </div>

          {stage >= 6 && (
            <motion.p
              initial={reduced ? false : { opacity: 0, y: 5 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.25, ease: EDITORIAL_EASE }}
              className="flex items-center gap-1.5 text-[10.5px] text-[#C8C3B9]"
            >
              <Check className="h-3.5 w-3.5 shrink-0 text-[#D97757]" weight="bold" />
              <span className="truncate">
                All 3 actions are live and synced to InboxHog.
              </span>
            </motion.p>
          )}
        </div>

        {/* Authentic Claude Warm Composer */}
        <div className="mt-2 rounded-2xl border border-white/10 bg-[#30302E] px-3 py-2">
          <div className="flex items-center justify-between gap-2">
            <span className="truncate text-[10px] text-[#9E9A92]">
              Reply to Claude…
            </span>
            <div className="flex shrink-0 items-center gap-2">
              <span className="hidden text-[9.5px] text-[#A6A39B] sm:inline">
                Sonnet 4.6
              </span>
              <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-[#D97757] text-white">
                <ArrowUp className="h-3 w-3" weight="bold" />
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

/* ───────────────────── 3. Via CLI & Terminal — Authentic macOS Terminal / Claude Code ───────────────────── */
const CLI_CMD_1 = 'npx inboxhog reels:schedule --video ./launch.mp4 --caption "Comment GUIDE" --at 2026-12-26T18:00:00Z';
const CLI_CMD_2 = "npx inboxhog leads:export --intent hot --format csv";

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
          }, 220 + i * 22)
        );
      }
      const after1 = 220 + CLI_CMD_1.length * 22 + 240;
      timers.push(window.setTimeout(() => !cancelled && setStep(1), after1));
      timers.push(window.setTimeout(() => !cancelled && setStep(2), after1 + 480));
      timers.push(window.setTimeout(() => !cancelled && setStep(3), after1 + 980));

      const start2 = after1 + 1580;
      for (let i = 1; i <= CLI_CMD_2.length; i++) {
        timers.push(
          window.setTimeout(() => {
            if (!cancelled) {
              setStep(4);
              setTyped2(i);
            }
          }, start2 + i * 24)
        );
      }
      const after2 = start2 + CLI_CMD_2.length * 24 + 300;
      timers.push(window.setTimeout(() => !cancelled && setStep(5), after2));
      timers.push(window.setTimeout(() => !cancelled && runCycle(), after2 + 2600));
    };

    runCycle();
    return () => {
      cancelled = true;
      timers.forEach((t) => window.clearTimeout(t));
    };
  }, [inView, reduced]);

  return (
    <div className="flex h-[325px] min-w-0 flex-col overflow-hidden rounded-[20px] border border-black/15 bg-[#161618] text-[#E5E5E7] shadow-[0_24px_56px_-18px_rgba(11,19,43,0.4)] sm:h-[345px]">
      {/* Authentic macOS Window Header */}
      <div className="flex items-center justify-between border-b border-white/[0.08] bg-[#202023] px-3.5 py-2.5">
        <div className="flex items-center gap-1.5" aria-hidden="true">
          <span className="h-2.5 w-2.5 rounded-full bg-[#FF5F56]" />
          <span className="h-2.5 w-2.5 rounded-full bg-[#FFBD2E]" />
          <span className="h-2.5 w-2.5 rounded-full bg-[#27C93F]" />
        </div>
        <span className="font-mono text-[10px] text-[#9B9BA1]">zsh — inboxhog</span>
        <span className="w-8" aria-hidden="true" />
      </div>

      {/* Terminal Body */}
      <div className="flex-1 space-y-2.5 overflow-hidden p-3.5 font-mono text-[10px] leading-relaxed sm:p-4 sm:text-[10.5px]">
        {/* Claude Code / CLI Welcome Box */}
        <div className="grid grid-cols-1 gap-2 rounded-lg border border-[#D97757]/35 bg-[#1C1B1A] px-3 py-2 text-[9.5px] sm:grid-cols-[1fr_auto]">
          <div className="min-w-0">
            <p className="font-semibold text-[#EFECE6]">InboxHog CLI v0.2.2</p>
            <p className="truncate text-[#A6A39B]">Remote OAuth 2.1 · @ankur_mp4</p>
          </div>
          <div className="hidden border-l border-white/10 pl-3 text-[#9E9A92] sm:block">
            <p className="text-[#D97757]">Tips</p>
            <p>Attach automations inline</p>
          </div>
        </div>

        {/* Command 1 */}
        <div className="break-all text-[#F4F4F5]">
          <span className="mr-1.5 text-[#D97757]">❯</span>
          <span>{CLI_CMD_1.slice(0, typed1)}</span>
          {typed1 < CLI_CMD_1.length && (
            <span className="ml-0.5 inline-block h-3.5 w-[6px] animate-pulse bg-[#D97757] align-middle" />
          )}
        </div>

        {/* Tree-Formatted CLI Output */}
        <div className="space-y-1 pl-0.5 text-[10px]">
          {step >= 1 && (
            <motion.p
              initial={reduced ? false : { opacity: 0, x: -4 }}
              animate={{ opacity: 1, x: 0 }}
              className="text-[#E5E5E7]"
            >
              <span className="mr-1.5 text-[#D97757]">●</span>
              <span className="font-semibold">inboxhog.schedule_instagram_reel</span>
            </motion.p>
          )}
          {step >= 2 && (
            <motion.div
              initial={reduced ? false : { opacity: 0, x: -4 }}
              animate={{ opacity: 1, x: 0 }}
              className="space-y-0.5 pl-2.5 text-[#9B9BA1]"
            >
              <p className="truncate">
                <span className="text-[#5A5A62]">├ </span>Uploading reel-launch.mp4 to @ankur_mp4
              </p>
              <p className="truncate">
                <span className="text-[#5A5A62]">├ </span>Attached GUIDE auto-DM + Follow check
              </p>
            </motion.div>
          )}
          {step >= 3 && (
            <motion.p
              initial={reduced ? false : { opacity: 0, x: -4 }}
              animate={{ opacity: 1, x: 0 }}
              className="pl-2.5 text-[#E5E5E7]"
            >
              <span className="text-[#5A5A62]">└ </span>
              <span className="text-[#86EFAC]">✓</span> Scheduled for Dec 26 · 6:00 PM
            </motion.p>
          )}
        </div>

        {/* Command 2 */}
        {step >= 4 && (
          <div className="pt-1">
            <div className="break-all text-[#F4F4F5]">
              <span className="mr-1.5 text-[#D97757]">❯</span>
              <span>{CLI_CMD_2.slice(0, typed2)}</span>
              {step === 4 && typed2 < CLI_CMD_2.length && (
                <span className="ml-0.5 inline-block h-3.5 w-[6px] animate-pulse bg-[#D97757] align-middle" />
              )}
            </div>
            {step >= 5 && (
              <motion.p
                initial={reduced ? false : { opacity: 0, y: 4 }}
                animate={{ opacity: 1, y: 0 }}
                className="mt-1 pl-2.5 text-[#E5E5E7]"
              >
                <span className="text-[#5A5A62]">└ </span>
                <span className="text-[#86EFAC]">✓</span> Exported 94 hot leads → leads.csv
              </motion.p>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

/* ───────────────────── 4. Via AI Closer & Studio — Desktop App + White Analytics Card ───────────────────── */
const STUDIO_BARS = [38, 56, 48, 72, 66, 94, 82];

function AiStudioDemoWindow({
  inView,
  reduced,
}: {
  inView: boolean;
  reduced: boolean | null;
}) {
  const stage = useLoopingStage([450, 1400, 2450, 3950], 7400, inView, reduced);
  const approved = stage >= 4;

  return (
    <div className="flex h-[325px] min-w-0 flex-col overflow-hidden rounded-[20px] border border-black/15 bg-[#19191C] text-[#F4F4F5] shadow-[0_24px_56px_-18px_rgba(11,19,43,0.38)] sm:h-[345px]">
      {/* Authentic Desktop App Header */}
      <div className="flex items-center justify-between border-b border-white/[0.08] bg-[#222226] px-3.5 py-2.5">
        <div className="flex items-center gap-1.5" aria-hidden="true">
          <span className="h-2.5 w-2.5 rounded-full bg-[#FF5F56]" />
          <span className="h-2.5 w-2.5 rounded-full bg-[#FFBD2E]" />
          <span className="h-2.5 w-2.5 rounded-full bg-[#27C93F]" />
        </div>
        <div className="flex items-center gap-1.5 text-[10.5px] font-medium text-[#E4E4E7]">
          <img
            src="/logos/inboxhog.webp"
            alt=""
            aria-hidden="true"
            className="h-3.5 w-3.5 rounded-[3px] bg-white object-contain p-[1px]"
          />
          <span>InboxHog AI</span>
        </div>
        <span className="w-8" aria-hidden="true" />
      </div>

      {/* Body */}
      <div className="flex flex-1 flex-col justify-between p-3.5 sm:p-4">
        <div className="space-y-2.5 overflow-hidden">
          <motion.div
            initial={false}
            animate={{ opacity: stage >= 1 || reduced ? 1 : 0.25 }}
            className="ml-auto max-w-[92%] rounded-2xl rounded-br-sm bg-[#2B2B30] px-3 py-1.5 text-[10.5px] leading-snug text-[#F4F4F5]"
          >
            Show my top Reel this week and approve safe pricing DM drafts.
          </motion.div>

          {/* Crisp High-Contrast White Performance Card */}
          <div className="rounded-xl bg-white p-3 text-[#0B0D12] shadow-sm">
            <div className="flex items-center justify-between text-[10px]">
              <span className="font-semibold text-[#0B0D12]">Best performer</span>
              <span className="font-semibold text-[#1D4ED8] tabular-nums">
                1,284 comments
              </span>
            </div>
            <div className="mt-2 flex h-[48px] items-end justify-between gap-1.5">
              {STUDIO_BARS.map((pct, i) => (
                <div
                  key={i}
                  className="flex h-full flex-1 items-end overflow-hidden rounded-t-[4px] bg-[#EFF6FF]"
                >
                  <motion.div
                    initial={reduced ? false : { height: "10%" }}
                    animate={{
                      height: stage >= 2 || reduced ? `${pct}%` : "10%",
                    }}
                    transition={{
                      type: "spring",
                      stiffness: 220,
                      damping: 22,
                      delay: i * 0.05,
                    }}
                    className={cn(
                      "w-full rounded-t-[4px]",
                      i === 5 ? "bg-[#1D4ED8]" : "bg-[#60A5FA]"
                    )}
                  />
                </div>
              ))}
            </div>
          </div>

          {/* Safe DM Draft Card */}
          <AnimatePresence>
            {(stage >= 3 || reduced) && (
              <motion.div
                initial={reduced ? false : { opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.28, ease: EDITORIAL_EASE }}
                className="rounded-xl border border-white/10 bg-[#232327] p-2.5"
              >
                <div className="flex items-center justify-between gap-2 text-[9.5px]">
                  <span className="font-medium text-[#F4F4F5]">@ankur_fulzele</span>
                  <span className="inline-flex items-center gap-1 rounded-full bg-white/[0.08] px-2 py-0.5 text-[#D4D4D8]">
                    <ShieldCheck className="h-3 w-3 text-[#60A5FA]" weight="fill" />
                    URL whitelist verified
                  </span>
                </div>
                <p className="mt-1 truncate text-[10px] text-[#B4B4BC]">
                  &ldquo;Here&apos;s your guide and pricing link!&rdquo;
                </p>
                <div className="mt-2 flex items-center justify-between gap-2">
                  <span className="text-[9.5px] text-[#8A8A94]">
                    {approved ? "Sent cleanly" : "Waiting for approval"}
                  </span>
                  <motion.span
                    animate={
                      approved && !reduced ? { scale: [0.95, 1] } : { scale: 1 }
                    }
                    className={cn(
                      "inline-flex items-center gap-1 rounded-full px-3 py-1 text-[9.5px] font-semibold transition-colors",
                      approved
                        ? "bg-white text-[#0B0D12]"
                        : "bg-[#1D4ED8] text-white"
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

        <motion.p
          initial={false}
          animate={{ opacity: approved || reduced ? 1 : 0.3 }}
          className="mt-2 flex items-center gap-1.5 text-[10px] text-[#A1A1AA]"
        >
          <Check className="h-3 w-3 shrink-0 text-[#60A5FA]" weight="bold" />
          <span className="truncate">5 safe replies queued with natural pacing.</span>
        </motion.p>
      </div>
    </div>
  );
}

/* ───────────────────── 5. Automate Everything — Authentic Postman-Style API Client ───────────────────── */
const API_JSON_LINES: Array<{ num: number; keyPart?: string; valPart?: string; raw?: string }> = [
  { num: 1, raw: "{" },
  { num: 2, keyPart: '  "mediaObjectKey":', valPart: ' "reels/ws/launch.mp4",' },
  { num: 3, keyPart: '  "caption":', valPart: ' "Comment GUIDE for the link",' },
  { num: 4, keyPart: '  "scheduledFor":', valPart: ' "2026-12-26T18:00:00Z",' },
  { num: 5, keyPart: '  "playbookId":', valPart: ' "7f3a1c2e-8b4d-4e9a-9c12"' },
  { num: 6, raw: "}" },
];

function ApiBuilderWindow({
  inView,
  reduced,
}: {
  inView: boolean;
  reduced: boolean | null;
}) {
  const stage = useLoopingStage([450, 1150, 1850, 3050, 3450], 7200, inView, reduced);
  const pressing = stage === 4;
  const showResponse = stage >= 5;

  return (
    <div className="relative flex h-[290px] min-w-0 flex-col overflow-hidden rounded-[20px] border border-white/15 bg-[#1C1C1E] text-[#E5E5E7] shadow-[0_28px_64px_-20px_rgba(11,19,43,0.55)] sm:h-[305px]">
      {/* Breadcrumb Bar */}
      <div className="flex items-center justify-between border-b border-white/[0.07] bg-[#242426] px-3.5 py-1.5 text-[9.5px] text-[#9A9AA0]">
        <span className="truncate">
          InboxHog API / <span className="text-[#E5E5E7]">Schedule Reel</span>
        </span>
        <span className="hidden items-center gap-1 sm:inline-flex">
          <SlidersHorizontal className="h-3 w-3" />
          v1
        </span>
      </div>

      {/* Request URL Bar */}
      <div className="flex items-center gap-2 border-b border-white/[0.08] bg-[#1C1C1E] px-3 py-2.5">
        <div className="flex min-w-0 flex-1 items-center gap-2 rounded-lg border border-white/10 bg-[#252528] px-2.5 py-1.5">
          <span className="shrink-0 rounded bg-[#2A2A2E] px-1.5 py-0.5 font-mono text-[9.5px] font-bold tracking-wide text-[#F59E0B]">
            POST
          </span>
          <span className="min-w-0 flex-1 truncate font-mono text-[10px] text-[#E5E5E7]">
            https://inboxhog.com/api/v1/reels/schedule
          </span>
        </div>
        <motion.span
          animate={
            pressing && !reduced
              ? { scale: 0.94, boxShadow: "0 0 0 5px rgba(255,255,255,0.2)" }
              : { scale: 1, boxShadow: "0 0 0 0px rgba(255,255,255,0)" }
          }
          transition={{ duration: 0.2 }}
          className="shrink-0 rounded-lg bg-[#E5E5E7] px-3.5 py-1.5 font-mono text-[10px] font-bold tracking-wide text-[#1C1C1E]"
        >
          SEND
        </motion.span>
      </div>

      {/* Request Tabs */}
      <div className="no-scrollbar flex items-center gap-4 overflow-x-auto border-b border-white/[0.07] px-3.5 py-1.5 text-[9.5px] text-[#9A9AA0]">
        <span>Params</span>
        <span>Authorization</span>
        <span>Headers (2)</span>
        <span className="inline-flex items-center gap-1 border-b-2 border-[#F59E0B] pb-1 font-medium text-[#FFFFFF]">
          <span className="h-1.5 w-1.5 rounded-full bg-[#F59E0B]" />
          Body
        </span>
        <span>Webhooks</span>
      </div>

      {/* Body Format Sub-Bar */}
      <div className="flex items-center gap-3 border-b border-white/[0.06] bg-[#19191B] px-3.5 py-1 font-mono text-[9px] text-[#8E8E93]">
        <span>none</span>
        <span>form-data</span>
        <span className="inline-flex items-center gap-1 text-[#E5E5E7]">
          <span className="h-1.5 w-1.5 rounded-full bg-[#E5E5E7]" />
          raw
        </span>
        <span className="text-[#93C5FD]">JSON</span>
      </div>

      {/* Line-Numbered JSON Editor */}
      <div className="flex-1 overflow-hidden px-3 py-2.5 font-mono text-[10.5px] leading-[1.68]">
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
              key={line.num}
              initial={false}
              animate={{
                opacity: visible && highlighted ? 1 : 0.25,
                x: visible && highlighted ? 0 : -3,
              }}
              transition={{ duration: 0.24, ease: EDITORIAL_EASE }}
              className="flex items-baseline gap-3 whitespace-pre"
            >
              <span className="w-3 shrink-0 select-none text-right text-[9.5px] text-[#5A5A60] tabular-nums">
                {line.num}
              </span>
              {line.keyPart ? (
                <span>
                  <span className="text-[#9CDCFE]">{line.keyPart}</span>
                  <span
                    className={
                      line.valPart?.includes("true")
                        ? "text-[#569CD6]"
                        : "text-[#CE9178]"
                    }
                  >
                    {line.valPart}
                  </span>
                </span>
              ) : (
                <span className="text-[#D4D4D8]">{line.raw}</span>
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
            className="absolute inset-x-0 bottom-0 border-t border-white/15 bg-[#242426] px-4 py-3"
          >
            <div className="mb-1.5 flex items-center justify-between text-[9.5px]">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-2.5 py-0.5 font-mono font-semibold text-[#E5E5E7]">
                <CalendarBlank className="h-2.5 w-2.5 text-[#93C5FD]" weight="fill" />
                201 Created · 142ms
              </span>
              <span className="font-mono text-[#9A9AA0]">JSON</span>
            </div>
            <pre className="overflow-hidden whitespace-pre-wrap break-words font-mono text-[10px] leading-relaxed text-[#E5E5E7]">
              {`{"post": {"id": "d9e1...", "status": "scheduled"}}`}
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
          <div className="flex min-w-0 flex-col justify-between gap-5 overflow-hidden rounded-[28px] border border-[#DCE6F7] bg-gradient-to-br from-[#F4F8FF] via-[#EFF6FF] to-[#E6F0FF] p-5 sm:p-7">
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
          <div className="flex min-w-0 flex-col-reverse justify-between gap-5 overflow-hidden rounded-[28px] border border-[#DCE6F7] bg-gradient-to-br from-[#F4F8FF] via-[#EFF6FF] to-[#E6F0FF] p-5 sm:p-7 lg:flex-col">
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
          <div className="flex min-w-0 flex-col justify-between gap-5 overflow-hidden rounded-[28px] border border-[#DCE6F7] bg-gradient-to-br from-[#F4F8FF] via-[#EFF6FF] to-[#E6F0FF] p-5 sm:p-7">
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
          <div className="flex min-w-0 flex-col-reverse justify-between gap-5 overflow-hidden rounded-[28px] border border-[#DCE6F7] bg-gradient-to-br from-[#F4F8FF] via-[#EFF6FF] to-[#E6F0FF] p-5 sm:p-7 lg:flex-col">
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
          <div className="relative min-w-0 overflow-hidden rounded-[28px] bg-gradient-to-br from-[#1D4ED8] via-[#1E40AF] to-[#172554] p-6 text-white shadow-[0_28px_68px_-22px_rgba(29,78,216,0.45)] sm:p-8 lg:col-span-2 lg:p-10">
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
