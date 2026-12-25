"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { AnimatePresence, motion, useInView, useReducedMotion } from "motion/react";
import {
  ArrowClockwise,
  CalendarBlank,
  ChartBar,
  ChatCircleDots,
  Check,
  Clock,
  DeviceMobile,
  FilmSlate,
  FlowArrow,
  GearSix,
  House,
  InstagramLogo,
  Lightning,
  LockKey,
  PaperPlaneTilt,
  Pause,
  Play,
  Robot,
  ShieldCheck,
  SquaresFour,
  UserCheck,
  Users,
} from "@phosphor-icons/react";
import { cn } from "@/lib/utils";
import { InboxHogLogo } from "./InboxHogLogo";

const EDITORIAL_EASE: [number, number, number, number] = [0.22, 1, 0.36, 1];

type SceneId = "automations" | "schedule" | "inbox" | "analytics" | "flows";

interface SceneMeta {
  id: SceneId;
  label: string;
  url: string;
  durationMs: number;
  icon: typeof Lightning;
  sidebarKey: string;
}

const SCENES: SceneMeta[] = [
  {
    id: "automations",
    label: "Automations",
    url: "inboxhog.com/dashboard/schedule",
    durationMs: 8500,
    icon: Lightning,
    sidebarKey: "Automations",
  },
  {
    id: "schedule",
    label: "Schedule",
    url: "inboxhog.com/dashboard/schedule?tab=calendar",
    durationMs: 6500,
    icon: CalendarBlank,
    sidebarKey: "Automations",
  },
  {
    id: "inbox",
    label: "Inbox",
    url: "inboxhog.com/dashboard/inbox",
    durationMs: 7000,
    icon: ChatCircleDots,
    sidebarKey: "Inbox",
  },
  {
    id: "analytics",
    label: "Analytics",
    url: "inboxhog.com/dashboard/analytics",
    durationMs: 6500,
    icon: ChartBar,
    sidebarKey: "Analytics",
  },
  {
    id: "flows",
    label: "Flows",
    url: "inboxhog.com/dashboard/schedule?view=flow",
    durationMs: 7500,
    icon: FlowArrow,
    sidebarKey: "Automations",
  },
];

const SIDEBAR_GROUPS = [
  {
    heading: "Workspace",
    items: [
      { label: "Home", icon: House, scene: null as SceneId | null },
      { label: "Contacts", icon: Users, scene: null as SceneId | null },
      { label: "Automations", icon: FilmSlate, scene: "automations" as SceneId },
      { label: "InboxHog AI", icon: Robot, scene: "flows" as SceneId },
      { label: "Inbox", icon: ChatCircleDots, scene: "inbox" as SceneId },
      { label: "Analytics", icon: ChartBar, scene: "analytics" as SceneId },
    ],
  },
  {
    heading: "Platform",
    items: [
      { label: "Agent Connect", icon: SquaresFour, scene: null as SceneId | null },
      { label: "Settings", icon: GearSix, scene: null as SceneId | null },
    ],
  },
];

const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"] as const;
const TIMES = ["9:00 AM", "12:00 PM", "3:00 PM", "6:00 PM"] as const;

// 7 columns (Mon..Sun) x 4 rows (9a..6p) engagement intensity
const HEATMAP_OPACITY = [
  [0.18, 0.25, 0.32, 0.45, 0.35, 0.22, 0.2],
  [0.24, 0.42, 0.38, 0.58, 0.46, 0.3, 0.26],
  [0.3, 0.48, 0.55, 0.72, 0.52, 0.36, 0.28],
  [0.28, 0.5, 0.66, 1.0, 0.68, 0.44, 0.34],
];

const KEYWORD_TARGET = "GUIDE";
const REPLY_TARGET = "Just sent the full guide to your DMs!";

function useCountUp(target: number, active: boolean, durationMs = 1100) {
  const prefersReducedMotion = useReducedMotion();
  const [val, setVal] = useState(prefersReducedMotion ? target : 0);

  useEffect(() => {
    if (prefersReducedMotion || !active) {
      if (prefersReducedMotion) setVal(target);
      return;
    }
    let raf = 0;
    const start = performance.now();
    const tick = (now: number) => {
      const t = Math.min(1, (now - start) / durationMs);
      const eased = 1 - Math.pow(1 - t, 3);
      setVal(Math.round(target * eased));
      if (t < 1) raf = requestAnimationFrame(tick);
    };
    setVal(0);
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [target, active, durationMs, prefersReducedMotion]);

  return val;
}

/* ─────────────────────────── Scene 1: Automations ─────────────────────────── */
function AutomationsScene({
  active,
  playing,
  onUserInteract,
}: {
  active: boolean;
  playing: boolean;
  onUserInteract: () => void;
}) {
  const prefersReducedMotion = useReducedMotion();
  const [kwLen, setKwLen] = useState(prefersReducedMotion ? KEYWORD_TARGET.length : 0);
  const [replyLen, setReplyLen] = useState(prefersReducedMotion ? REPLY_TARGET.length : 0);
  const [stepsShown, setStepsShown] = useState(prefersReducedMotion ? 3 : 0);
  const [phoneOverlay, setPhoneOverlay] = useState(false);
  const [phoneStage, setPhoneStage] = useState(prefersReducedMotion ? 4 : 0);

  useEffect(() => {
    if (!active) return;
    if (prefersReducedMotion) {
      setKwLen(KEYWORD_TARGET.length);
      setReplyLen(REPLY_TARGET.length);
      setStepsShown(3);
      setPhoneStage(4);
      return;
    }
    if (!playing) return;

    setKwLen(0);
    setReplyLen(0);
    setStepsShown(0);
    setPhoneOverlay(false);
    setPhoneStage(0);

    const timers: number[] = [];
    // Type keyword char-by-char
    for (let i = 1; i <= KEYWORD_TARGET.length; i++) {
      timers.push(window.setTimeout(() => setKwLen(i), 220 + i * 95));
    }
    // Type public reply char-by-char
    for (let i = 1; i <= REPLY_TARGET.length; i++) {
      timers.push(window.setTimeout(() => setReplyLen(i), 850 + i * 26));
    }
    // Stagger step cards
    timers.push(window.setTimeout(() => setStepsShown(1), 1750));
    timers.push(window.setTimeout(() => setStepsShown(2), 2250));
    timers.push(window.setTimeout(() => setStepsShown(3), 2750));
    // Slide up iPhone DM overlay
    timers.push(window.setTimeout(() => setPhoneOverlay(true), 3800));
    timers.push(window.setTimeout(() => setPhoneStage(1), 4300));
    timers.push(window.setTimeout(() => setPhoneStage(2), 5100));
    timers.push(window.setTimeout(() => setPhoneStage(3), 6000));
    timers.push(window.setTimeout(() => setPhoneStage(4), 6850));

    return () => timers.forEach((t) => window.clearTimeout(t));
  }, [active, playing, prefersReducedMotion]);

  const handleTogglePhone = () => {
    onUserInteract();
    setPhoneOverlay((prev) => {
      const next = !prev;
      if (next) setPhoneStage(4);
      return next;
    });
  };

  return (
    <div className="relative h-full min-h-[410px] sm:min-h-[455px]">
      {/* Editor Layer */}
      <motion.div
        animate={{
          opacity: phoneOverlay ? 0.25 : 1,
          scale: phoneOverlay ? 0.985 : 1,
        }}
        transition={{ duration: prefersReducedMotion ? 0 : 0.35, ease: EDITORIAL_EASE }}
        className={cn("space-y-3.5", phoneOverlay && "pointer-events-none select-none")}
      >
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E4E7EC] pb-3">
          <div className="min-w-0">
            <p className="truncate text-[11px] font-medium text-[#64748B]">
              Automations &rsaquo;{" "}
              <span className="font-semibold text-[#0B0D12]">Lead magnet drop</span>
            </p>
          </div>
          <div className="flex items-center gap-2">
            <span className="hidden rounded-full border border-[#DBEAFE] bg-[#EFF6FF] px-2.5 py-0.5 text-[10.5px] font-semibold text-[#1D4ED8] sm:inline-flex">
              Draft &amp; Approve
            </span>
            <button
              type="button"
              onClick={handleTogglePhone}
              className="inline-flex items-center gap-1.5 rounded-full bg-[#1D4ED8] px-3 py-1.5 text-[11px] font-semibold text-white shadow-[0_6px_16px_rgba(29,78,216,0.26)] transition-colors hover:bg-[#1E40AF]"
            >
              <DeviceMobile className="h-3.5 w-3.5" weight="bold" />
              Phone preview
            </button>
          </div>
        </div>

        {/* Trigger keyword input */}
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="rounded-xl border border-[#E4E7EC] bg-[#F8FAFC] p-3">
            <p className="text-[10.5px] font-semibold text-[#475569]">
              When someone comments
            </p>
            <div className="mt-2 flex h-9 items-center gap-1.5 rounded-lg border border-[#BFDBFE] bg-white px-3">
              <Lightning className="h-3.5 w-3.5 shrink-0 text-[#1D4ED8]" weight="fill" />
              <span className="font-mono text-xs font-semibold tracking-wide text-[#1D4ED8]">
                {KEYWORD_TARGET.slice(0, kwLen)}
              </span>
              {kwLen < KEYWORD_TARGET.length && (
                <span className="inline-block h-3.5 w-[1.5px] animate-pulse bg-[#1D4ED8]" />
              )}
            </div>
          </div>

          <div className="rounded-xl border border-[#E4E7EC] bg-[#F8FAFC] p-3">
            <p className="text-[10.5px] font-semibold text-[#475569]">
              Rotated public reply
            </p>
            <div className="mt-2 flex min-h-9 items-center rounded-lg border border-[#E4E7EC] bg-white px-3 py-1.5">
              <span className="text-xs leading-snug text-[#0B0D12]">
                {REPLY_TARGET.slice(0, replyLen)}
                {replyLen > 0 && replyLen < REPLY_TARGET.length && (
                  <span className="ml-0.5 inline-block h-3.5 w-[1.5px] animate-pulse bg-[#1D4ED8] align-middle" />
                )}
              </span>
            </div>
          </div>
        </div>

        {/* Staggered Multi-Step Flow Cards */}
        <div className="space-y-2.5 pt-1">
          <p className="text-[10.5px] font-semibold text-[#64748B]">
            Custom multi-step DM sequence
          </p>
          {[
            {
              num: "Step 1",
              title: "Action button",
              detail: 'Send "Tap below for your guide" with button "Send me the access"',
              badge: "Opens 24h DM window",
            },
            {
              num: "Step 2",
              title: "Follow check",
              detail: "Verify whether the viewer follows @ankur_mp4 before unlocking",
              badge: "Auto-nudge if not",
            },
            {
              num: "Step 3",
              title: "Deliver approved link",
              detail: "https://yourbrand.com/guide · AI Closer answers follow-ups",
              badge: "Whitelist enforced",
            },
          ].map((step, i) => {
            const visible = stepsShown >= i + 1 || prefersReducedMotion;
            return (
              <motion.div
                key={step.num}
                initial={false}
                animate={{
                  opacity: visible ? 1 : 0.15,
                  y: visible ? 0 : 10,
                }}
                transition={{ duration: prefersReducedMotion ? 0 : 0.35, ease: EDITORIAL_EASE }}
                className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#E4ECFA] bg-white px-3.5 py-2.5 shadow-[0_6px_18px_-14px_rgba(11,19,43,0.16)]"
              >
                <div className="flex min-w-0 items-center gap-2.5">
                  <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-[#EFF6FF] font-display text-[10.5px] font-bold text-[#1D4ED8]">
                    {i + 1}
                  </span>
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-[#0B0D12]">
                      {step.num} · {step.title}
                    </p>
                    <p className="truncate text-[11px] text-[#525866]">{step.detail}</p>
                  </div>
                </div>
                <span className="shrink-0 rounded-full bg-[#EFF6FF] px-2.5 py-0.5 text-[10px] font-semibold text-[#1D4ED8]">
                  {step.badge}
                </span>
              </motion.div>
            );
          })}
        </div>
      </motion.div>

      {/* Code-rendered iPhone Instagram DM Overlay (MailCheap overlay signature) */}
      <AnimatePresence>
        {phoneOverlay && (
          <motion.div
            initial={prefersReducedMotion ? { opacity: 1 } : { opacity: 0, y: 72, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: 50, scale: 0.97 }}
            transition={{ type: "spring", stiffness: 320, damping: 28 }}
            className="absolute inset-0 z-20 flex flex-col items-center justify-center p-2"
          >
            <div className="w-full max-w-[272px] rounded-[34px] border-[5px] border-[#0B132B] bg-white p-2.5 shadow-[0_28px_70px_-14px_rgba(11,19,43,0.45)]">
              {/* Notch */}
              <div className="mx-auto mb-2 flex h-4 w-20 items-center justify-center rounded-full bg-[#0B132B]">
                <span className="h-1.5 w-1.5 rounded-full bg-[#1E293B]" />
              </div>

              {/* Instagram DM header */}
              <div className="flex items-center justify-between border-b border-[#E4E7EC] px-2 pb-2">
                <div className="flex items-center gap-2">
                  <span className="flex h-6 w-6 shrink-0 items-center justify-center overflow-hidden rounded-full bg-white ring-1 ring-[#E4E7EC]">
                    <img
                      src="/logos/instagram.webp"
                      alt="Instagram"
                      className="h-full w-full object-cover"
                    />
                  </span>
                  <div className="leading-tight">
                    <p className="text-[11px] font-semibold text-[#0B0D12]">ankur_mp4</p>
                    <p className="text-[9px] text-[#64748B]">Instagram DM</p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={handleTogglePhone}
                  className="rounded-full border border-[#E4E7EC] bg-[#F8FAFC] px-2 py-0.5 text-[9.5px] font-semibold text-[#475569] hover:text-[#0B0D12]"
                >
                  Editor
                </button>
              </div>

              {/* DM Messages */}
              <div className="min-h-[255px] space-y-2 px-1.5 py-2.5 text-[10.5px]">
                <motion.div
                  initial={false}
                  animate={{ opacity: phoneStage >= 1 ? 1 : 0, y: phoneStage >= 1 ? 0 : 8 }}
                  className="ml-auto w-fit rounded-2xl rounded-tr-sm bg-[#1D4ED8] px-3 py-1.5 font-semibold text-white"
                >
                  GUIDE
                </motion.div>

                <motion.div
                  initial={false}
                  animate={{ opacity: phoneStage >= 2 ? 1 : 0, y: phoneStage >= 2 ? 0 : 8 }}
                  className="max-w-[90%] rounded-2xl rounded-tl-sm bg-[#F4F8FF] p-2.5 text-[#0B0D12]"
                >
                  <p className="leading-snug">
                    Hey! Tap below and I&apos;ll send your guide right over.
                  </p>
                  <div
                    className={cn(
                      "mt-2 rounded-lg border px-2 py-1 text-center text-[10px] font-semibold transition-colors",
                      phoneStage >= 3
                        ? "border-[#1D4ED8] bg-[#1D4ED8] text-white"
                        : "border-[#BFDBFE] bg-white text-[#1D4ED8]"
                    )}
                  >
                    Send me the access
                  </div>
                </motion.div>

                <motion.div
                  initial={false}
                  animate={{ opacity: phoneStage >= 3 ? 1 : 0, scale: phoneStage >= 3 ? 1 : 0.94 }}
                  className="flex w-fit items-center gap-1 rounded-full border border-[#BFDBFE] bg-[#EFF6FF] px-2.5 py-1 text-[9.5px] font-semibold text-[#1D4ED8]"
                >
                  <UserCheck className="h-3 w-3" weight="fill" />
                  Following verified
                </motion.div>

                <motion.div
                  initial={false}
                  animate={{ opacity: phoneStage >= 4 ? 1 : 0, y: phoneStage >= 4 ? 0 : 8 }}
                  className="max-w-[92%] rounded-2xl rounded-tl-sm bg-[#F4F8FF] p-2.5 text-[#0B0D12]"
                >
                  <p className="leading-snug">
                    Here&apos;s your guide!{" "}
                    <span className="font-semibold text-[#1D4ED8] underline">
                      yourbrand.com/guide
                    </span>
                  </p>
                  <p className="mt-1 text-[9px] text-[#64748B]">
                    Reply with your email for bonus templates.
                  </p>
                </motion.div>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

/* ─────────────────────────── Scene 2: Schedule ─────────────────────────── */
function ScheduleScene({
  active,
  playing,
  onUserInteract,
}: {
  active: boolean;
  playing: boolean;
  onUserInteract: () => void;
}) {
  const prefersReducedMotion = useReducedMotion();
  const [selectedDay, setSelectedDay] = useState<(typeof DAYS)[number]>("Mon");
  const [selectedTime, setSelectedTime] = useState<(typeof TIMES)[number]>("12:00 PM");
  const [scheduled, setScheduled] = useState<boolean>(Boolean(prefersReducedMotion));

  useEffect(() => {
    if (!active) return;
    if (prefersReducedMotion) {
      setSelectedDay("Thu");
      setSelectedTime("6:00 PM");
      setScheduled(true);
      return;
    }
    if (!playing) return;

    setSelectedDay("Mon");
    setSelectedTime("12:00 PM");
    setScheduled(false);

    const timers = [
      window.setTimeout(() => setSelectedDay("Tue"), 900),
      window.setTimeout(() => setSelectedDay("Thu"), 1650),
      window.setTimeout(() => setSelectedTime("3:00 PM"), 2450),
      window.setTimeout(() => setSelectedTime("6:00 PM"), 3150),
      window.setTimeout(() => setScheduled(true), 4150),
    ];
    return () => timers.forEach((t) => window.clearTimeout(t));
  }, [active, playing, prefersReducedMotion]);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E4E7EC] pb-3">
        <div className="flex items-center gap-2.5">
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#EFF6FF] text-[#1D4ED8]">
            <FilmSlate className="h-4 w-4" weight="fill" />
          </span>
          <div>
            <p className="text-xs font-semibold text-[#0B0D12]">reel-launch-demo.mp4</p>
            <p className="text-[10.5px] text-[#64748B]">Feed + Reels · Local timezone</p>
          </div>
        </div>

        <span
          className={cn(
            "inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[11px] font-semibold transition-colors",
            scheduled
              ? "bg-[#1D4ED8] text-white shadow-[0_6px_14px_rgba(29,78,216,0.24)]"
              : "border border-[#E4E7EC] bg-[#F8FAFC] text-[#475569]"
          )}
        >
          {scheduled && <Check className="h-3 w-3" weight="bold" />}
          {scheduled ? `Scheduled · ${selectedDay} ${selectedTime}` : "Draft"}
        </span>
      </div>

      {/* Best-time insight + live engagement dot heatmap */}
      <div className="flex flex-col justify-between gap-4 rounded-2xl border border-[#DCE6F7] bg-[#F4F8FF]/80 p-4 sm:flex-row sm:items-center">
        <div className="min-w-0">
          <p className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#1D4ED8]">
            <Lightning className="h-3.5 w-3.5" weight="fill" />
            Best time to post
          </p>
          <p className="mt-1 text-xs leading-relaxed text-[#334155]">
            Your audience engages most on <strong>Thu around 6:00 PM</strong>.
          </p>
        </div>

        <div className="grid shrink-0 grid-cols-7 gap-1.5" aria-hidden="true">
          {HEATMAP_OPACITY.map((row, ri) =>
            row.map((op, ci) => {
              const isPeak = ri === 3 && ci === 3;
              return (
                <motion.span
                  key={`${ri}-${ci}`}
                  initial={false}
                  animate={{
                    scale: isPeak && selectedDay === "Thu" && selectedTime === "6:00 PM" ? 1.25 : 1,
                    opacity: op,
                  }}
                  transition={{ duration: 0.28 }}
                  className={cn(
                    "h-3 w-3 rounded-[4px] bg-[#1D4ED8]",
                    isPeak && "ring-2 ring-[#1D4ED8]/35"
                  )}
                />
              );
            })
          )}
        </div>
      </div>

      {/* Day picker */}
      <div>
        <p className="text-[11px] font-semibold text-[#475569]">Day</p>
        <div className="mt-2 grid grid-cols-4 gap-1.5 sm:grid-cols-7">
          {DAYS.map((day) => {
            const sel = selectedDay === day;
            return (
              <button
                key={day}
                type="button"
                onClick={() => {
                  onUserInteract();
                  setSelectedDay(day);
                  setScheduled(false);
                }}
                className={cn(
                  "rounded-lg border px-2 py-2 text-xs font-semibold transition-all",
                  sel
                    ? "border-[#1D4ED8] bg-[#1D4ED8] text-white shadow-[0_6px_14px_rgba(29,78,216,0.22)]"
                    : "border-[#E4E7EC] bg-white text-[#475569] hover:border-[#BFDBFE]"
                )}
              >
                {day}
              </button>
            );
          })}
        </div>
      </div>

      {/* Time picker */}
      <div>
        <p className="text-[11px] font-semibold text-[#475569]">Time</p>
        <div className="mt-2 grid grid-cols-2 gap-1.5 sm:grid-cols-4">
          {TIMES.map((time) => {
            const sel = selectedTime === time;
            return (
              <button
                key={time}
                type="button"
                onClick={() => {
                  onUserInteract();
                  setSelectedTime(time);
                  setScheduled(false);
                }}
                className={cn(
                  "rounded-lg border px-2.5 py-2 text-xs font-semibold transition-all",
                  sel
                    ? "border-[#0B132B] bg-[#0B132B] text-white"
                    : "border-[#E4E7EC] bg-white text-[#475569] hover:border-[#BFDBFE]"
                )}
              >
                {time}
              </button>
            );
          })}
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#E4E7EC] pt-3.5">
        <p className="text-xs text-[#525866]">
          Attached: <strong className="text-[#0B0D12]">Lead magnet drop (GUIDE)</strong>
        </p>
        <button
          type="button"
          onClick={() => {
            onUserInteract();
            setScheduled(true);
          }}
          className="inline-flex h-9 items-center gap-1.5 rounded-full bg-[#1D4ED8] px-4 text-xs font-semibold text-white transition-colors hover:bg-[#1E40AF]"
        >
          {scheduled ? <Check className="h-3.5 w-3.5" weight="bold" /> : <CalendarBlank className="h-3.5 w-3.5" weight="bold" />}
          {scheduled ? "Reel scheduled" : "Schedule Reel"}
        </button>
      </div>
    </div>
  );
}

/* ─────────────────────────── Scene 3: Inbox ─────────────────────────── */
function InboxScene({
  active,
  playing,
  onUserInteract,
}: {
  active: boolean;
  playing: boolean;
  onUserInteract: () => void;
}) {
  const prefersReducedMotion = useReducedMotion();
  const [stage, setStage] = useState(prefersReducedMotion ? 5 : 1);
  const [aiPaused, setAiPaused] = useState(false);

  useEffect(() => {
    if (!active) return;
    if (prefersReducedMotion) {
      setStage(5);
      return;
    }
    if (!playing) return;

    setAiPaused(false);
    setStage(1);
    const timers = [
      window.setTimeout(() => setStage(2), 900),
      window.setTimeout(() => setStage(3), 1850),
      window.setTimeout(() => setStage(4), 2850),
      window.setTimeout(() => setStage(5), 4450),
    ];
    return () => timers.forEach((t) => window.clearTimeout(t));
  }, [active, playing, prefersReducedMotion]);

  const approved = stage >= 5;

  return (
    <div className="grid min-h-[380px] gap-3 sm:grid-cols-[175px_minmax(0,1fr)]">
      {/* Left Thread List */}
      <div className="hidden flex-col gap-1.5 border-r border-[#E4E7EC] pr-3 sm:flex">
        <p className="px-1.5 pb-1 text-[10.5px] font-semibold text-[#64748B]">
          Messages · Live
        </p>
        {[
          { handle: "@ankur_fulzele", preview: "I'm following", active: true },
          { handle: "@_samir.ix", preview: "Send link please", active: false },
          { handle: "@gaj8_geek", preview: "GUIDE", active: false },
        ].map((thread) => (
          <div
            key={thread.handle}
            className={cn(
              "rounded-xl px-2.5 py-2 text-left",
              thread.active ? "border border-[#BFDBFE] bg-[#EFF6FF]" : "bg-[#F8FAFC]"
            )}
          >
            <p className="truncate text-[11px] font-semibold text-[#0B0D12]">
              {thread.handle}
            </p>
            <p className="truncate text-[10px] text-[#525866]">{thread.preview}</p>
          </div>
        ))}
      </div>

      {/* Right Chat Thread */}
      <div className="flex min-w-0 flex-col justify-between">
        <div>
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E4E7EC] pb-2.5">
            <div className="flex items-center gap-2">
              <span className="flex h-7 w-7 items-center justify-center rounded-full bg-[#1D4ED8] text-[10px] font-bold text-white">
                AF
              </span>
              <div>
                <p className="text-xs font-semibold text-[#0B0D12]">@ankur_fulzele</p>
                <p className="flex items-center gap-1 text-[10px] text-[#64748B]">
                  <Clock className="h-3 w-3" /> 23h 54m reply window
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                onUserInteract();
                setAiPaused((p) => !p);
              }}
              className="inline-flex items-center gap-1 rounded-full border border-[#E4E7EC] bg-white px-2.5 py-1 text-[10.5px] font-semibold text-[#334155] hover:border-[#BFDBFE] hover:text-[#1D4ED8]"
            >
              {aiPaused ? <Play className="h-3 w-3" weight="fill" /> : <Pause className="h-3 w-3" weight="fill" />}
              {aiPaused ? "Resume AI" : "Pause AI"}
            </button>
          </div>

          <div className="mt-3 space-y-2.5 text-xs">
            <motion.div
              initial={false}
              animate={{ opacity: stage >= 1 ? 1 : 0, y: stage >= 1 ? 0 : 8 }}
              className="w-fit rounded-2xl rounded-tl-sm bg-[#F4F8FF] px-3.5 py-2 text-[#0B0D12]"
            >
              Guide
            </motion.div>

            <motion.div
              initial={false}
              animate={{ opacity: stage >= 2 ? 1 : 0, y: stage >= 2 ? 0 : 8 }}
              className="ml-auto max-w-[85%] rounded-2xl rounded-tr-sm bg-[#1D4ED8] px-3.5 py-2 text-white"
            >
              Tap Follow on our profile so we can unlock your link.
            </motion.div>

            <motion.div
              initial={false}
              animate={{ opacity: stage >= 3 ? 1 : 0, y: stage >= 3 ? 0 : 8 }}
              className="w-fit rounded-2xl rounded-tl-sm bg-[#F4F8FF] px-3.5 py-2 text-[#0B0D12]"
            >
              I&apos;m following! Where is the setup checklist?
            </motion.div>

            {stage >= 4 && !aiPaused && (
              <motion.div
                initial={prefersReducedMotion ? false : { opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                className={cn(
                  "rounded-2xl border p-3.5 transition-colors",
                  approved
                    ? "ml-auto max-w-[92%] border-[#1D4ED8] bg-[#1D4ED8] text-white"
                    : "border-[#BFDBFE] bg-[#EFF6FF] text-[#0B0D12]"
                )}
              >
                <div className="flex flex-wrap items-center justify-between gap-2 text-[10.5px] font-semibold">
                  <span className="inline-flex items-center gap-1">
                    <ShieldCheck className="h-3.5 w-3.5" weight="fill" />
                    {approved ? "Sent cleanly · Lead captured" : "AI Closer draft · URL whitelist passed"}
                  </span>
                </div>
                <p className="mt-1.5 leading-relaxed">
                  Here&apos;s your checklist: yourbrand.com/guide — drop your email if you want our launch templates too!
                </p>
                {!approved && (
                  <button
                    type="button"
                    onClick={() => {
                      onUserInteract();
                      setStage(5);
                    }}
                    className="mt-2.5 inline-flex items-center gap-1.5 rounded-full bg-[#1D4ED8] px-3.5 py-1.5 text-[11px] font-semibold text-white hover:bg-[#1E40AF]"
                  >
                    <PaperPlaneTilt className="h-3 w-3" weight="fill" />
                    Approve &amp; Send
                  </button>
                )}
              </motion.div>
            )}

            {aiPaused && (
              <div className="rounded-xl border border-[#DCE6F7] bg-[#F8FAFC] px-3.5 py-2.5 text-[11px] font-medium text-[#334155]">
                AI paused for this thread — you&apos;re replying manually.
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

/* ─────────────────────────── Scene 4: Analytics ─────────────────────────── */
function AnalyticsScene({ active }: { active: boolean }) {
  const prefersReducedMotion = useReducedMotion();
  const inbound = useCountUp(1284, active, 1000);
  const replyRate = useCountUp(92, active, 900);
  const emails = useCountUp(318, active, 1050);
  const hotLeads = useCountUp(94, active, 950);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E4E7EC] pb-3">
        <p className="text-xs font-semibold text-[#0B0D12]">
          Performance overview · Last 14 days
        </p>
        <span className="rounded-full border border-[#DCE6F7] bg-[#F4F8FF] px-2.5 py-0.5 text-[10.5px] font-semibold text-[#1D4ED8]">
          @ankur_mp4
        </span>
      </div>

      {/* 4 Animated KPI Cards */}
      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
        {[
          { label: "Inbound", value: inbound.toLocaleString(), delta: "+38%" },
          { label: "Reply rate", value: `${replyRate}%`, delta: "Natural pacing" },
          { label: "Emails", value: emails.toLocaleString(), delta: "24.8% conv." },
          { label: "Hot leads", value: hotLeads.toLocaleString(), delta: "Synced" },
        ].map((kpi) => (
          <div
            key={kpi.label}
            className="rounded-2xl border border-[#E4ECFA] bg-[#F8FAFC] p-3"
          >
            <p className="text-[10.5px] font-medium text-[#64748B]">{kpi.label}</p>
            <p className="font-display mt-1 text-xl font-semibold tracking-[-0.03em] text-[#0B0D12] tabular-nums">
              {kpi.value}
            </p>
            <p className="mt-0.5 text-[10px] font-semibold text-[#1D4ED8]">{kpi.delta}</p>
          </div>
        ))}
      </div>

      <div className="grid gap-3 md:grid-cols-[minmax(0,1.3fr)_minmax(0,0.9fr)]">
        {/* Velocity Curve Draw */}
        <div className="rounded-2xl border border-[#E4ECFA] bg-white p-4">
          <div className="flex items-center justify-between">
            <p className="text-xs font-semibold text-[#0B0D12]">Activity velocity</p>
            <span className="text-[10.5px] font-medium text-[#64748B]">14d trend</span>
          </div>
          <svg viewBox="0 0 360 120" className="mt-3 h-[120px] w-full overflow-visible">
            <defs>
              <linearGradient id="ih-curve-fill" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#1D4ED8" stopOpacity="0.22" />
                <stop offset="100%" stopColor="#1D4ED8" stopOpacity="0.01" />
              </linearGradient>
            </defs>
            {[28, 60, 92].map((y) => (
              <line
                key={y}
                x1="0"
                y1={y}
                x2="360"
                y2={y}
                stroke="#E4ECFA"
                strokeWidth="1"
              />
            ))}
            <motion.path
              d="M0 98 C 45 92, 70 76, 110 72 C 155 68, 178 44, 225 38 C 270 32, 305 18, 360 12 L 360 112 L 0 112 Z"
              fill="url(#ih-curve-fill)"
              initial={prefersReducedMotion ? false : { opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ duration: 0.7, delay: 0.35 }}
            />
            <motion.path
              d="M0 98 C 45 92, 70 76, 110 72 C 155 68, 178 44, 225 38 C 270 32, 305 18, 360 12"
              fill="none"
              stroke="#1D4ED8"
              strokeWidth="2.8"
              strokeLinecap="round"
              initial={prefersReducedMotion ? false : { pathLength: 0 }}
              animate={{ pathLength: 1 }}
              transition={{ duration: 1.25, ease: EDITORIAL_EASE }}
            />
            <motion.circle
              cx="360"
              cy="12"
              r="4.5"
              fill="#FFFFFF"
              stroke="#1D4ED8"
              strokeWidth="2.5"
              initial={prefersReducedMotion ? false : { scale: 0, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              transition={{ delay: 1.1, duration: 0.25 }}
            />
          </svg>
        </div>

        {/* Top Reels list */}
        <div className="rounded-2xl border border-[#E4ECFA] bg-[#F8FAFC] p-4">
          <p className="text-xs font-semibold text-[#0B0D12]">Top converting Reels</p>
          <div className="mt-3 space-y-2.5">
            {[
              { name: "reel-launch.mp4", pct: "94%", width: "94%" },
              { name: "dm-funnel-demo.mp4", pct: "89%", width: "89%" },
              { name: "ai-closer-guide.mp4", pct: "91%", width: "91%" },
            ].map((reel, i) => (
              <div key={reel.name} className="space-y-1">
                <div className="flex items-center justify-between text-[11px]">
                  <span className="truncate font-medium text-[#0B0D12]">{reel.name}</span>
                  <span className="font-semibold text-[#1D4ED8] tabular-nums">{reel.pct}</span>
                </div>
                <div className="h-1.5 overflow-hidden rounded-full bg-[#DCE6F7]">
                  <motion.div
                    initial={prefersReducedMotion ? false : { width: 0 }}
                    animate={{ width: reel.width }}
                    transition={{ duration: 0.85, delay: 0.2 + i * 0.14, ease: EDITORIAL_EASE }}
                    className="h-full rounded-full bg-[#1D4ED8]"
                  />
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

/* ─────────────────────────── Scene 5: Flows ─────────────────────────── */
function FlowsScene({
  active,
  playing,
  onUserInteract,
}: {
  active: boolean;
  playing: boolean;
  onUserInteract: () => void;
}) {
  const prefersReducedMotion = useReducedMotion();
  const [nodesVisible, setNodesVisible] = useState(prefersReducedMotion ? 4 : 1);
  const [isOn, setIsOn] = useState<boolean>(Boolean(prefersReducedMotion));

  useEffect(() => {
    if (!active) return;
    if (prefersReducedMotion) {
      setNodesVisible(4);
      setIsOn(true);
      return;
    }
    if (!playing) return;

    setNodesVisible(1);
    setIsOn(false);

    const timers = [
      window.setTimeout(() => setNodesVisible(2), 750),
      window.setTimeout(() => setNodesVisible(3), 1600),
      window.setTimeout(() => setNodesVisible(4), 2450),
      window.setTimeout(() => setIsOn(true), 3700),
    ];
    return () => timers.forEach((t) => window.clearTimeout(t));
  }, [active, playing, prefersReducedMotion]);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E4E7EC] pb-3">
        <div>
          <p className="text-xs font-semibold text-[#0B0D12]">Lead magnet drop · Flow view</p>
        </div>
        <button
          type="button"
          role="switch"
          aria-checked={isOn}
          onClick={() => {
            onUserInteract();
            setIsOn((v) => !v);
          }}
          className="inline-flex items-center gap-2 rounded-full border border-[#E4E7EC] bg-[#F8FAFC] px-3 py-1 text-[11px] font-semibold text-[#0B0D12]"
        >
          <span className={isOn ? "text-[#1D4ED8]" : "text-[#64748B]"}>
            {isOn ? "Active" : "Off"}
          </span>
          <span
            className={cn(
              "relative inline-flex h-4.5 w-8 items-center rounded-full transition-colors",
              isOn ? "bg-[#1D4ED8]" : "bg-[#CBD5E1]"
            )}
          >
            <span
              className={cn(
                "h-3.5 w-3.5 rounded-full bg-white shadow-xs transition-transform",
                isOn ? "translate-x-4" : "translate-x-0.5"
              )}
            />
          </span>
        </button>
      </div>

      {/* Cascading Flow Node Graph */}
      <div className="mx-auto flex max-w-md flex-col items-center">
        {/* Node 1 */}
        <motion.div
          initial={false}
          animate={{ opacity: nodesVisible >= 1 ? 1 : 0, y: nodesVisible >= 1 ? 0 : 12 }}
          className="w-full rounded-xl border border-[#DCE6F7] bg-white px-4 py-2.5 shadow-[0_6px_18px_-14px_rgba(11,19,43,0.18)]"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-semibold text-[#0B0D12]">
              When someone comments <span className="font-mono text-[#1D4ED8]">GUIDE</span>
            </span>
            {isOn && (
              <span className="text-[10px] font-semibold text-[#1D4ED8] tabular-nums">
                1,284 caught
              </span>
            )}
          </div>
        </motion.div>

        <div className="h-5 w-px bg-[#BFDBFE]" />

        {/* Node 2 */}
        <motion.div
          initial={false}
          animate={{ opacity: nodesVisible >= 2 ? 1 : 0.15, y: nodesVisible >= 2 ? 0 : 12 }}
          className="w-full rounded-xl border border-[#DCE6F7] bg-white px-4 py-2.5 shadow-[0_6px_18px_-14px_rgba(11,19,43,0.18)]"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-semibold text-[#0B0D12]">
              Send action button · &ldquo;Send me the access&rdquo;
            </span>
            {isOn && (
              <span className="text-[10px] font-semibold text-[#1D4ED8] tabular-nums">
                1,182 sent
              </span>
            )}
          </div>
        </motion.div>

        <div className="h-5 w-px bg-[#BFDBFE]" />

        {/* Node 3 */}
        <motion.div
          initial={false}
          animate={{ opacity: nodesVisible >= 3 ? 1 : 0.15, y: nodesVisible >= 3 ? 0 : 12 }}
          className="w-full rounded-xl border border-[#BFDBFE] bg-[#EFF6FF] px-4 py-2.5"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-semibold text-[#1D4ED8]">
              Check · Following @ankur_mp4?
            </span>
            {isOn && (
              <span className="text-[10px] font-semibold text-[#1D4ED8] tabular-nums">
                92% verified
              </span>
            )}
          </div>
        </motion.div>

        {/* Branching connector lines */}
        <svg viewBox="0 0 320 26" className="h-[26px] w-full max-w-[320px]" fill="none" aria-hidden="true">
          <path d="M160 0 V12 H80 V26" stroke="#BFDBFE" strokeWidth="1.5" />
          <path d="M160 0 V12 H240 V26" stroke="#BFDBFE" strokeWidth="1.5" />
        </svg>

        {/* Branching Cards */}
        <motion.div
          initial={false}
          animate={{ opacity: nodesVisible >= 4 ? 1 : 0.15, y: nodesVisible >= 4 ? 0 : 12 }}
          className="grid w-full grid-cols-2 gap-2.5"
        >
          <div className="rounded-xl border border-[#1D4ED8] bg-[#EFF6FF] p-3">
            <p className="text-[10.5px] font-semibold text-[#1D4ED8]">Yes · Deliver link</p>
            <p className="mt-1 text-[10px] text-[#334155]">Link + AI Closer active</p>
            {isOn && (
              <p className="mt-1.5 text-[10px] font-semibold text-[#1D4ED8] tabular-nums">
                1,087 unlocked
              </p>
            )}
          </div>
          <div className="rounded-xl border border-[#E4ECFA] bg-[#F8FAFC] p-3">
            <p className="text-[10.5px] font-semibold text-[#0B0D12]">No · Follow nudge</p>
            <p className="mt-1 text-[10px] text-[#525866]">Ask to follow first</p>
            {isOn && (
              <p className="mt-1.5 text-[10px] font-semibold text-[#475569] tabular-nums">
                95 nudged
              </p>
            )}
          </div>
        </motion.div>
      </div>
    </div>
  );
}

/* ─────────────────────────── Main Showcase Shell ─────────────────────────── */
export function InteractiveDashboardShowcase() {
  const prefersReducedMotion = useReducedMotion();
  const containerRef = useRef<HTMLDivElement>(null);
  const inView = useInView(containerRef, { amount: 0.2 });

  const [sceneIdx, setSceneIdx] = useState(0);
  const [autoPlay, setAutoPlay] = useState(true);
  const [cycleKey, setCycleKey] = useState(0);

  const currentScene = SCENES[sceneIdx];
  const isPlaying = inView && autoPlay && !prefersReducedMotion;

  // Auto-advance between scenes while in view & playing
  useEffect(() => {
    if (!isPlaying) return;
    const t = window.setTimeout(() => {
      setSceneIdx((prev) => (prev + 1) % SCENES.length);
      setCycleKey((k) => k + 1);
    }, currentScene.durationMs);
    return () => window.clearTimeout(t);
  }, [isPlaying, sceneIdx, currentScene.durationMs, cycleKey]);

  const handleSelectScene = useCallback((idx: number) => {
    setSceneIdx(idx);
    setCycleKey((k) => k + 1);
  }, []);

  const handleUserInteract = useCallback(() => {
    setAutoPlay(false);
  }, []);

  const handleReplay = useCallback(() => {
    setCycleKey((k) => k + 1);
    setAutoPlay(true);
  }, []);

  return (
    <div ref={containerRef} className="relative z-10 w-full">
      {/* Top 5 Pill Tabs with Progress Line */}
      <div
        role="tablist"
        aria-label="Interactive dashboard walkthrough"
        className="no-scrollbar relative z-10 mx-auto mb-4 flex max-w-full flex-nowrap items-center justify-start gap-1 overflow-x-auto rounded-full border border-white/85 bg-white/90 p-1 shadow-[0_10px_28px_rgba(11,19,43,0.12)] backdrop-blur-md sm:mb-6 sm:w-fit sm:justify-center sm:p-1.5"
      >
        {SCENES.map((scene, idx) => {
          const Icon = scene.icon;
          const isActive = sceneIdx === idx;
          return (
            <button
              key={scene.id}
              type="button"
              role="tab"
              aria-selected={isActive}
              onClick={() => handleSelectScene(idx)}
              className={cn(
                "relative inline-flex shrink-0 items-center gap-1.5 overflow-hidden whitespace-nowrap rounded-full px-3 py-2 text-xs font-semibold transition-colors sm:px-4 sm:text-[0.8125rem]",
                isActive ? "bg-[#1D4ED8] text-white shadow-[0_6px_18px_rgba(29,78,216,0.3)]" : "text-[#334155] hover:text-[#0B0D12]"
              )}
            >
              <Icon className="relative z-10 h-3.5 w-3.5" weight={isActive ? "fill" : "regular"} />
              <span className="relative z-10">{scene.label}</span>
              {isActive && isPlaying && (
                <motion.span
                  key={`prog-${scene.id}-${cycleKey}`}
                  initial={{ scaleX: 0 }}
                  animate={{ scaleX: 1 }}
                  transition={{ duration: scene.durationMs / 1000, ease: "linear" }}
                  className="absolute inset-x-2 bottom-0.5 h-[2px] origin-left rounded-full bg-white/70"
                />
              )}
            </button>
          );
        })}
      </div>

      {/* Stationary Elevated Browser Window (zero scroll tilt/movement) */}
      <div className="mx-auto max-w-[1000px] overflow-hidden rounded-[20px] border border-white/85 bg-white shadow-[0_32px_90px_-16px_rgba(11,19,43,0.44)]">
        {/* Browser Chrome Bar */}
        <div className="flex items-center justify-between gap-2 border-b border-[#E4E7EC] bg-[#F8FAFC] px-3 py-2 sm:px-4 sm:py-2.5">
          <div className="hidden items-center gap-1.5 sm:flex" aria-hidden="true">
            <span className="h-2.5 w-2.5 rounded-full bg-[#CBD5E1]" />
            <span className="h-2.5 w-2.5 rounded-full bg-[#CBD5E1]" />
            <span className="h-2.5 w-2.5 rounded-full bg-[#CBD5E1]" />
          </div>

          <div className="inline-flex min-w-0 max-w-full items-center gap-1.5 rounded-full border border-[#E4E7EC] bg-white px-3 py-1 font-mono text-[10.5px] text-[#475569] sm:text-xs">
            <LockKey className="h-3 w-3 shrink-0 text-[#1D4ED8]" weight="fill" />
            <span className="truncate">{currentScene.url}</span>
          </div>

          <div className="flex shrink-0 items-center gap-1.5">
            <button
              type="button"
              onClick={handleReplay}
              aria-label="Replay current scene"
              className="inline-flex h-7 w-7 items-center justify-center rounded-full border border-[#E4E7EC] bg-white text-[#475569] transition-colors hover:border-[#BFDBFE] hover:text-[#1D4ED8]"
            >
              <ArrowClockwise className="h-3.5 w-3.5" weight="bold" />
            </button>
            <button
              type="button"
              onClick={() => setAutoPlay((p) => !p)}
              aria-label={autoPlay ? "Pause autoplay" : "Resume autoplay"}
              className="inline-flex h-7 items-center gap-1 rounded-full border border-[#BFDBFE] bg-[#EFF6FF] px-2.5 text-[10.5px] font-semibold text-[#1D4ED8] transition-colors hover:bg-[#DBEAFE]"
            >
              {autoPlay ? <Pause className="h-3 w-3" weight="fill" /> : <Play className="h-3 w-3" weight="fill" />}
              <span className="hidden sm:inline">{autoPlay ? "Live tour" : "Paused"}</span>
            </button>
          </div>
        </div>

        {/* Real InboxHog 2-Column App Shell */}
        <div className="grid md:grid-cols-[196px_minmax(0,1fr)]">
          {/* Synced Left Sidebar */}
          <aside className="hidden flex-col justify-between border-r border-[#E4E7EC] bg-[#F8FAFC]/85 p-3.5 md:flex">
            <div>
              <div className="px-2 pb-3 pt-1">
                <InboxHogLogo size={22} wordmarkClassName="text-[0.95rem]" />
              </div>

              <div className="mb-3 flex items-center gap-2 rounded-xl border border-[#E4E7EC] bg-white px-2.5 py-2">
                <span className="flex h-6 w-6 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-white ring-1 ring-[#E4E7EC]">
                  <img
                    src="/logos/instagram.webp"
                    alt="Instagram"
                    className="h-full w-full object-cover"
                  />
                </span>
                <div className="min-w-0">
                  <p className="truncate text-[11px] font-semibold text-[#0B0D12]">
                    @ankur_mp4
                  </p>
                  <p className="text-[9.5px] font-medium text-[#1D4ED8]">Pro plan</p>
                </div>
              </div>

              <nav className="space-y-3" aria-label="Interactive dashboard preview navigation">
                {SIDEBAR_GROUPS.map((group) => (
                  <div key={group.heading}>
                    <p className="px-2.5 pb-1 text-[10px] font-semibold text-[#64748B]">
                      {group.heading}
                    </p>
                    <div className="space-y-0.5">
                      {group.items.map((item) => {
                        const Icon = item.icon;
                        const active = currentScene.sidebarKey === item.label;
                        return (
                          <button
                            key={item.label}
                            type="button"
                            onClick={() => {
                              if (!item.scene) return;
                              const idx = SCENES.findIndex((s) => s.id === item.scene);
                              if (idx >= 0) handleSelectScene(idx);
                            }}
                            className={cn(
                              "flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-left text-[11.5px] font-medium transition-colors",
                              active
                                ? "bg-[#EFF6FF] font-semibold text-[#1D4ED8]"
                                : item.scene
                                  ? "text-[#475569] hover:bg-white hover:text-[#0B0D12]"
                                  : "cursor-default text-[#64748B]"
                            )}
                          >
                            <Icon
                              className={cn("h-3.5 w-3.5 shrink-0", active ? "text-[#1D4ED8]" : "text-[#64748B]")}
                              weight={active ? "fill" : "regular"}
                            />
                            <span className="truncate">{item.label}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </nav>
            </div>
          </aside>

          {/* Right Animated Canvas */}
          <div className="flex min-w-0 flex-col bg-white">
            <div className="min-h-[420px] flex-1 p-4 sm:min-h-[465px] sm:p-6">
              <AnimatePresence mode="wait" initial={false}>
                <motion.div
                  key={`${currentScene.id}-${cycleKey}`}
                  initial={prefersReducedMotion ? false : { opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: -6 }}
                  transition={{ duration: 0.24, ease: EDITORIAL_EASE }}
                  className="h-full"
                >
                  {currentScene.id === "automations" && (
                    <AutomationsScene
                      active={sceneIdx === 0}
                      playing={isPlaying}
                      onUserInteract={handleUserInteract}
                    />
                  )}
                  {currentScene.id === "schedule" && (
                    <ScheduleScene
                      active={sceneIdx === 1}
                      playing={isPlaying}
                      onUserInteract={handleUserInteract}
                    />
                  )}
                  {currentScene.id === "inbox" && (
                    <InboxScene
                      active={sceneIdx === 2}
                      playing={isPlaying}
                      onUserInteract={handleUserInteract}
                    />
                  )}
                  {currentScene.id === "analytics" && (
                    <AnalyticsScene active={sceneIdx === 3} />
                  )}
                  {currentScene.id === "flows" && (
                    <FlowsScene
                      active={sceneIdx === 4}
                      playing={isPlaying}
                      onUserInteract={handleUserInteract}
                    />
                  )}
                </motion.div>
              </AnimatePresence>
            </div>

            {/* Compact footer strip */}
            <div className="flex items-center justify-between border-t border-[#E4E7EC] bg-[#F8FAFC]/70 px-4 py-2.5 text-[11px] text-[#525866] sm:px-6">
              <span className="tabular-nums">
                Step {sceneIdx + 1} of {SCENES.length} · Click any tab to explore
              </span>
              <button
                type="button"
                onClick={() => handleSelectScene((sceneIdx + 1) % SCENES.length)}
                className="font-semibold text-[#1D4ED8] hover:underline"
              >
                Next: {SCENES[(sceneIdx + 1) % SCENES.length].label} &rarr;
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
