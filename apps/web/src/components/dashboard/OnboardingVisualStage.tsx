"use client";

import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import {
  ArrowRight,
  CalendarBlank,
  CaretLeft,
  CaretRight,
  ChatCircleDots,
  ChatCircleText,
  Check,
  FilmSlate,
  InstagramLogo,
  PaperPlaneTilt,
  ShieldCheck,
  TerminalWindow,
  UserCircle,
} from "@phosphor-icons/react";
import { InboxHogLogo } from "@/components/landing/InboxHogLogo";
import { AnimatedBeam } from "@/components/ui/animated-beam";
import { cn } from "@/lib/utils";

export type OnboardingGoalId =
  | "comment-dm"
  | "schedule-reels"
  | "ai-inbox"
  | "ai-agents";

const GOAL_BADGES: Record<OnboardingGoalId, string> = {
  "comment-dm": "Comment-to-DM flow",
  "schedule-reels": "Reel scheduler",
  "ai-inbox": "Safe AI Inbox",
  "ai-agents": "Agent Connect · MCP",
};

const WEEKDAY_LABELS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"] as const;

function dateKey(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

function addDays(base: Date, offset: number): Date {
  const next = new Date(base.getFullYear(), base.getMonth(), base.getDate() + offset);
  return next;
}

function LiveCalendarPreview({
  prefersReducedMotion,
}: {
  prefersReducedMotion: boolean;
}) {
  const [today, setToday] = useState<Date | null>(null);
  const [timeZone, setTimeZone] = useState("Local time");
  const [viewMode, setViewMode] = useState<"month" | "week">("month");
  const [monthOffset, setMonthOffset] = useState(0);
  const [selectedSlot, setSelectedSlot] = useState<0 | 1>(0);

  useEffect(() => {
    const now = new Date();
    setToday(new Date(now.getFullYear(), now.getMonth(), now.getDate()));
    try {
      const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
      if (tz) setTimeZone(tz.replace(/_/g, " "));
    } catch {
      setTimeZone("Local time");
    }
  }, []);

  if (!today) {
    return (
      <div className="rounded-2xl border border-[#E4E7EC] bg-white p-4 shadow-[0_12px_30px_-16px_rgba(11,13,18,0.12)]">
        <div className="flex items-center justify-between pb-3 border-b border-[#F2F4F7]">
          <div className="h-4 w-28 rounded bg-[#F2F4F7]" />
          <div className="h-6 w-24 rounded-full bg-[#F2F4F7]" />
        </div>
        <div className="mt-3 grid grid-cols-7 gap-1">
          {Array.from({ length: 35 }).map((_, i) => (
            <div key={i} className="h-9 rounded-lg bg-[#F8FAFC]" />
          ))}
        </div>
        <div className="mt-3 h-11 rounded-xl bg-[#F4F8FF]" />
      </div>
    );
  }

  const slots = [
    {
      date: addDays(today, 1),
      file: "Launch_Reel.mp4",
      time: "6:00 PM",
      keyword: "GUIDE",
    },
    {
      date: addDays(today, 3),
      file: "Behind_Scenes.mp4",
      time: "11:30 AM",
      keyword: "LINK",
    },
  ] as const;

  const slotByKey = new Map<string, 0 | 1>([
    [dateKey(slots[0].date), 0],
    [dateKey(slots[1].date), 1],
  ]);

  const activeMonthDate = new Date(today.getFullYear(), today.getMonth() + monthOffset, 1);
  const monthLabel = activeMonthDate.toLocaleDateString("en-US", {
    month: "long",
    year: "numeric",
  });
  const todayKey = dateKey(today);

  // Build month grid (Sun–Sat rows covering active month)
  const firstDayOfWeek = activeMonthDate.getDay();
  const daysInMonth = new Date(
    activeMonthDate.getFullYear(),
    activeMonthDate.getMonth() + 1,
    0
  ).getDate();
  const totalCells = Math.ceil((firstDayOfWeek + daysInMonth) / 7) * 7;
  const monthCells = Array.from({ length: totalCells }, (_, i) => {
    const d = new Date(
      activeMonthDate.getFullYear(),
      activeMonthDate.getMonth(),
      i - firstDayOfWeek + 1
    );
    return {
      date: d,
      key: dateKey(d),
      inMonth: d.getMonth() === activeMonthDate.getMonth(),
    };
  });

  // Build current week (Sun–Sat containing today)
  const weekStart = addDays(today, -today.getDay());
  const weekCells = Array.from({ length: 7 }, (_, i) => {
    const d = addDays(weekStart, i);
    return { date: d, key: dateKey(d), inMonth: true };
  });

  const activeSlot = slots[selectedSlot];
  const activeSlotDateLabel = activeSlot.date.toLocaleDateString("en-US", {
    weekday: "short",
    month: "short",
    day: "numeric",
  });

  return (
    <div className="rounded-2xl border border-[#E4E7EC] bg-white p-4 shadow-[0_14px_34px_-18px_rgba(11,13,18,0.14)]">
      {/* Mirrors Automations Studio Calendar toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#F2F4F7] pb-3">
        <div className="flex items-center gap-1.5">
          <CalendarBlank className="h-4 w-4 shrink-0 text-[#1D4ED8]" weight="duotone" />
          <span className="font-display text-xs font-semibold text-[#0B0D12]">
            {monthLabel}
          </span>
          <div className="ml-0.5 flex items-center gap-0.5">
            <button
              type="button"
              aria-label="Previous month"
              onClick={() => setMonthOffset((prev) => prev - 1)}
              className="flex h-5.5 w-5.5 items-center justify-center rounded-md text-[#667085] transition-colors hover:bg-[#F2F4F7] hover:text-[#0B0D12]"
            >
              <CaretLeft className="h-3 w-3" weight="bold" />
            </button>
            <button
              type="button"
              onClick={() => {
                setMonthOffset(0);
                setViewMode("month");
              }}
              className="rounded-md px-1.5 py-0.5 text-[10px] font-medium text-[#475467] transition-colors hover:bg-[#F2F4F7] hover:text-[#0B0D12]"
            >
              Today
            </button>
            <button
              type="button"
              aria-label="Next month"
              onClick={() => setMonthOffset((prev) => prev + 1)}
              className="flex h-5.5 w-5.5 items-center justify-center rounded-md text-[#667085] transition-colors hover:bg-[#F2F4F7] hover:text-[#0B0D12]"
            >
              <CaretRight className="h-3 w-3" weight="bold" />
            </button>
          </div>
        </div>

        <div className="flex items-center gap-1.5">
          <span
            title={timeZone}
            className="hidden max-w-[116px] truncate rounded-full bg-[#F8FAFC] px-2 py-0.5 text-[10px] font-medium text-[#475467] ring-1 ring-[#EAECF0] sm:inline-block"
          >
            {timeZone}
          </span>
          <div
            role="tablist"
            aria-label="Calendar view mode"
            className="inline-flex rounded-full bg-[#F2F4F7] p-0.5 text-[10px] font-semibold"
          >
            {(["month", "week"] as const).map((mode) => {
              const active = viewMode === mode;
              return (
                <button
                  key={mode}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setViewMode(mode)}
                  className={cn(
                    "rounded-full px-2 py-0.5 capitalize transition-colors",
                    active
                      ? "bg-white text-[#0B0D12] shadow-[0_1px_2px_rgba(16,24,40,0.08)]"
                      : "text-[#667085] hover:text-[#0B0D12]"
                  )}
                >
                  {mode}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Weekday headers */}
      <div className="mt-2.5 grid grid-cols-7 text-center">
        {WEEKDAY_LABELS.map((wd) => (
          <span key={wd} className="pb-1 text-[10px] font-medium text-[#667085]">
            {wd}
          </span>
        ))}
      </div>

      {/* Month or Week grid */}
      <AnimatePresence mode="wait">
        {viewMode === "month" ? (
          <motion.div
            key={`month-${monthOffset}`}
            initial={prefersReducedMotion ? false : { opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.14 }}
            className="grid grid-cols-7 border-t border-l border-[#EAECF0] rounded-lg overflow-hidden"
          >
            {monthCells.map((cell) => {
              const isToday = cell.key === todayKey;
              const slotIdx = slotByKey.get(cell.key);
              const isSelected = slotIdx !== undefined && slotIdx === selectedSlot;
              return (
                <button
                  key={cell.key}
                  type="button"
                  disabled={slotIdx === undefined}
                  onClick={() => {
                    if (slotIdx !== undefined) setSelectedSlot(slotIdx);
                  }}
                  className={cn(
                    "flex h-10 flex-col items-start justify-between border-r border-b border-[#EAECF0] p-1 text-left transition-colors",
                    !cell.inMonth ? "bg-[#F9FAFB] text-[#98A2B3]" : "bg-white text-[#0B0D12]",
                    slotIdx !== undefined && "cursor-pointer hover:bg-[#EFF6FF]/60",
                    isSelected && "bg-[#EFF6FF]/85 ring-1 ring-inset ring-[#1D4ED8]/40",
                    slotIdx === undefined && "cursor-default"
                  )}
                >
                  <span
                    className={cn(
                      "flex h-4.5 min-w-[18px] items-center justify-center rounded-full px-1 text-[10px] font-semibold tabular-nums",
                      isToday
                        ? "bg-[#1D4ED8] text-white"
                        : cell.inMonth
                          ? "text-[#344054]"
                          : "text-[#98A2B3]"
                    )}
                  >
                    {cell.date.getDate()}
                  </span>
                  {slotIdx !== undefined && (
                    <span className="flex w-full items-center gap-0.5 truncate rounded bg-[#1D4ED8]/10 px-1 py-0.5 text-[8.5px] font-semibold leading-none text-[#1D4ED8]">
                      <span className="h-1 w-1 shrink-0 rounded-full bg-[#1D4ED8]" />
                      Reel
                    </span>
                  )}
                </button>
              );
            })}
          </motion.div>
        ) : (
          <motion.div
            key="week"
            initial={prefersReducedMotion ? false : { opacity: 0, y: 4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.14 }}
            className="grid grid-cols-7 gap-1.5"
          >
            {weekCells.map((cell) => {
              const isToday = cell.key === todayKey;
              const slotIdx = slotByKey.get(cell.key);
              const slot = slotIdx !== undefined ? slots[slotIdx] : null;
              const isSelected = slotIdx !== undefined && slotIdx === selectedSlot;
              return (
                <button
                  key={cell.key}
                  type="button"
                  disabled={!slot}
                  onClick={() => {
                    if (slotIdx !== undefined) setSelectedSlot(slotIdx);
                  }}
                  className={cn(
                    "flex h-24 flex-col items-center justify-between rounded-xl border p-1.5 transition-colors",
                    isSelected
                      ? "border-[#1D4ED8] bg-[#EFF6FF]"
                      : slot
                        ? "border-[#BFDBFE] bg-[#F4F8FF] hover:bg-[#EFF6FF]"
                        : "border-[#EAECF0] bg-[#F8FAFC]",
                    !slot && "cursor-default"
                  )}
                >
                  <span
                    className={cn(
                      "flex h-6 w-6 items-center justify-center rounded-full text-[11px] font-semibold tabular-nums",
                      isToday ? "bg-[#1D4ED8] text-white" : "text-[#0B0D12]"
                    )}
                  >
                    {cell.date.getDate()}
                  </span>
                  {slot ? (
                    <div className="flex w-full flex-col items-center gap-0.5 rounded-md bg-[#1D4ED8] px-1 py-1 text-white">
                      <FilmSlate className="h-3 w-3" weight="fill" />
                      <span className="text-[8.5px] font-semibold leading-none tabular-nums">
                        {slot.time.split(" ")[0]}
                      </span>
                    </div>
                  ) : (
                    <span className="h-1.5 w-1.5 rounded-full bg-[#D0D5DD]" />
                  )}
                </button>
              );
            })}
          </motion.div>
        )}
      </AnimatePresence>

      {/* Selected Reel Queue Strip */}
      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#DBEAFE] bg-[#F4F8FF] px-3 py-2 text-xs">
        <div className="flex min-w-0 items-center gap-2">
          <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-[#1D4ED8] text-white">
            <FilmSlate className="h-3.5 w-3.5" weight="fill" />
          </span>
          <div className="min-w-0">
            <p className="truncate text-[11.5px] font-semibold text-[#0B0D12]">
              {activeSlot.file}
            </p>
            <p className="truncate text-[10px] text-[#475467] tabular-nums">
              {activeSlotDateLabel} &middot; {activeSlot.time}
            </p>
          </div>
        </div>
        <div className="flex shrink-0 items-center gap-1.5">
          <span className="rounded-full bg-white px-2 py-0.5 text-[10px] font-semibold text-[#1E40AF] ring-1 ring-[#BFDBFE]">
            Keyword: {activeSlot.keyword}
          </span>
          <span className="rounded-full bg-[#1D4ED8] px-2 py-0.5 text-[10px] font-semibold text-white">
            Queued
          </span>
        </div>
      </div>
    </div>
  );
}

const META_WALKTHROUGH_STEPS = [
  {
    num: 1,
    pill: "1. Choose login",
    title: "Choose Instagram or Facebook",
    desc: "Meta shows an account chooser so you can sign in with any Instagram Professional account or switch logins freely.",
  },
  {
    num: 2,
    pill: "2. Pick account",
    title: "Select portfolio & Instagram handle",
    desc: "Pick the business portfolio that holds your page and select the exact Instagram Creator or Business handle to link.",
  },
  {
    num: 3,
    pill: "3. Click Save",
    title: "Confirm 4 permissions & click Save",
    desc: "Approve profile, comments, messages, and Reel publishing — Meta redirects you right back to InboxHog.",
  },
] as const;

const ACTIVE_CAPABILITIES = [
  {
    label: "Read your profile & Reels",
    icon: UserCircle,
  },
  {
    label: "Reply to post comments",
    icon: ChatCircleText,
  },
  {
    label: "Send & manage Direct Messages",
    icon: PaperPlaneTilt,
  },
  {
    label: "Publish scheduled Reels",
    icon: FilmSlate,
  },
] as const;

function AgentBeamPreview({
  prefersReducedMotion,
}: {
  prefersReducedMotion: boolean;
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  const claudeRef = useRef<HTMLDivElement>(null);
  const chatgptRef = useRef<HTMLDivElement>(null);
  const cliRef = useRef<HTMLDivElement>(null);
  const hubRef = useRef<HTMLDivElement>(null);
  const igRef = useRef<HTMLDivElement>(null);

  return (
    <motion.div
      initial={prefersReducedMotion ? false : { opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: -8 }}
      transition={{ duration: 0.22, ease: [0.23, 1, 0.32, 1] }}
      className="space-y-4"
    >
      <div
        ref={containerRef}
        className="relative flex items-center justify-between gap-3 rounded-2xl border border-[#E4E7EC] bg-white px-4 py-7 shadow-[0_6px_24px_-12px_rgba(11,13,18,0.08)] sm:px-6"
      >
        <div className="relative z-10 flex flex-col gap-3.5">
          <div className="flex flex-col items-center gap-1">
            <div
              ref={claudeRef}
              className="flex h-11 w-11 items-center justify-center rounded-xl border border-[#E4E7EC] bg-white p-2 shadow-[0_2px_8px_rgba(11,13,18,0.06)]"
            >
              <img
                src="/logos/claude.webp"
                alt="Claude"
                className="h-full w-full object-contain"
              />
            </div>
            <span className="text-[10.5px] font-medium text-[#475467]">
              Claude
            </span>
          </div>

          <div className="flex flex-col items-center gap-1">
            <div
              ref={chatgptRef}
              className="flex h-11 w-11 items-center justify-center rounded-xl border border-[#E4E7EC] bg-white p-2 shadow-[0_2px_8px_rgba(11,13,18,0.06)]"
            >
              <img
                src="/logos/chatgpt.webp"
                alt="ChatGPT"
                className="h-full w-full object-contain"
              />
            </div>
            <span className="text-[10.5px] font-medium text-[#475467]">
              ChatGPT
            </span>
          </div>

          <div className="flex flex-col items-center gap-1">
            <div
              ref={cliRef}
              className="flex h-11 w-11 items-center justify-center rounded-xl border border-[#E4E7EC] bg-[#F8FAFC] text-[#0B0D12] shadow-[0_2px_8px_rgba(11,13,18,0.06)]"
            >
              <TerminalWindow className="h-5 w-5 text-[#1D4ED8]" weight="duotone" />
            </div>
            <span className="text-[10.5px] font-medium text-[#475467]">CLI</span>
          </div>
        </div>

        <div className="relative z-10 flex flex-col items-center gap-1.5">
          <div
            ref={hubRef}
            className="flex h-16 w-16 items-center justify-center rounded-2xl border border-[#BFDBFE] bg-[#EFF6FF] shadow-[0_10px_28px_-10px_rgba(29,78,216,0.35)]"
          >
            <InboxHogLogo size={36} withWordmark={false} />
          </div>
          <span className="rounded-full border border-[#DBEAFE] bg-[#EFF6FF] px-2.5 py-0.5 text-[10.5px] font-semibold text-[#1D4ED8]">
            OAuth 2.1 MCP
          </span>
        </div>

        <div className="relative z-10 flex flex-col items-center gap-1.5">
          <div
            ref={igRef}
            className="flex h-13 w-13 items-center justify-center overflow-hidden rounded-2xl border border-[#E4E7EC] bg-white shadow-[0_6px_18px_-8px_rgba(11,13,18,0.14)]"
          >
            <img
              src="/logos/instagram.webp"
              alt="Instagram"
              className="h-full w-full object-cover"
            />
          </div>
          <span className="text-[10.5px] font-medium text-[#475467]">
            Instagram
          </span>
        </div>

        <AnimatedBeam
          containerRef={containerRef}
          fromRef={claudeRef}
          toRef={hubRef}
          curvature={28}
          duration={2.8}
          delay={0}
          repeatDelay={0.6}
          pathColor="#BFDBFE"
          gradientStartColor="#93C5FD"
          gradientStopColor="#1D4ED8"
        />
        <AnimatedBeam
          containerRef={containerRef}
          fromRef={chatgptRef}
          toRef={hubRef}
          curvature={0}
          duration={2.8}
          delay={0.45}
          repeatDelay={0.6}
          pathColor="#BFDBFE"
          gradientStartColor="#93C5FD"
          gradientStopColor="#1D4ED8"
        />
        <AnimatedBeam
          containerRef={containerRef}
          fromRef={cliRef}
          toRef={hubRef}
          curvature={-28}
          duration={2.8}
          delay={0.9}
          repeatDelay={0.6}
          pathColor="#BFDBFE"
          gradientStartColor="#93C5FD"
          gradientStopColor="#1D4ED8"
        />
        <AnimatedBeam
          containerRef={containerRef}
          fromRef={hubRef}
          toRef={igRef}
          curvature={0}
          duration={2.6}
          delay={0.7}
          repeatDelay={0.7}
          pathColor="#BFDBFE"
          gradientStartColor="#60A5FA"
          gradientStopColor="#1D4ED8"
        />
      </div>

      <div className="rounded-xl border border-[#E4E7EC] bg-white px-3.5 py-2.5 font-mono text-[11.5px] text-[#344054]">
        <span className="text-[#1D4ED8]">$</span> npx inboxhog login
        <span className="ml-2 text-[#667085]"># Zero API keys in chat</span>
      </div>
    </motion.div>
  );
}

function ConnectionBridge({
  connectedCount,
  cleanHandle,
  prefersReducedMotion,
}: {
  connectedCount: number;
  cleanHandle: string | null;
  prefersReducedMotion: boolean;
}) {
  const bridgeRef = useRef<HTMLDivElement>(null);
  const leftRef = useRef<HTMLDivElement>(null);
  const rightRef = useRef<HTMLDivElement>(null);
  const isConnected = connectedCount > 0;

  return (
    <div className="rounded-2xl border border-[#E4E7EC] bg-white p-5 shadow-[0_6px_24px_-12px_rgba(11,13,18,0.08)]">
      <div
        ref={bridgeRef}
        className="relative flex items-center justify-between gap-4 px-2 py-2"
      >
        <div className="relative z-10 flex flex-col items-center gap-1.5">
          <div
            ref={leftRef}
            className="flex h-13 w-13 items-center justify-center rounded-2xl border border-[#DBEAFE] bg-[#EFF6FF] shadow-[0_6px_16px_-8px_rgba(29,78,216,0.3)]"
          >
            <InboxHogLogo size={30} withWordmark={false} />
          </div>
          <span className="text-[11px] font-medium text-[#344054]">
            InboxHog
          </span>
        </div>

        <div className="relative z-10 flex flex-col items-center gap-1">
          <span
            className={cn(
              "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[10.5px] font-semibold",
              isConnected
                ? "border-[#BFDBFE] bg-[#EFF6FF] text-[#1D4ED8]"
                : "border-[#E4E7EC] bg-[#F8FAFC] text-[#475467]"
            )}
          >
            {isConnected ? (
              <>
                <Check className="h-3 w-3 text-[#1D4ED8]" weight="bold" />
                Connected
              </>
            ) : (
              <>
                <span
                  aria-hidden="true"
                  className={cn(
                    "h-1.5 w-1.5 rounded-full bg-[#1D4ED8]",
                    !prefersReducedMotion && "animate-pulse"
                  )}
                />
                Ready to link
              </>
            )}
          </span>
        </div>

        <div className="relative z-10 flex flex-col items-center gap-1.5">
          <div
            ref={rightRef}
            className="flex h-13 w-13 items-center justify-center overflow-hidden rounded-2xl border border-[#E4E7EC] bg-white shadow-[0_6px_16px_-8px_rgba(11,13,18,0.14)]"
          >
            <img
              src="/logos/instagram.webp"
              alt="Instagram"
              className="h-full w-full object-cover"
            />
          </div>
          <span className="max-w-[100px] truncate text-[11px] font-medium text-[#344054]">
            {isConnected ? `@${cleanHandle || "instagram"}` : "Instagram"}
          </span>
        </div>

        <AnimatedBeam
          containerRef={bridgeRef}
          fromRef={leftRef}
          toRef={rightRef}
          curvature={-18}
          duration={2.4}
          repeatDelay={0.4}
          pathColor="#DBEAFE"
          gradientStartColor="#93C5FD"
          gradientStopColor="#1D4ED8"
        />
        <AnimatedBeam
          containerRef={bridgeRef}
          fromRef={rightRef}
          toRef={leftRef}
          curvature={-18}
          duration={2.4}
          delay={1.1}
          repeatDelay={0.4}
          pathColor="#DBEAFE"
          gradientStartColor="#60A5FA"
          gradientStopColor="#1E40AF"
        />
      </div>

      {isConnected && (
        <div className="mt-3 flex items-center justify-between border-t border-[#F2F4F7] pt-3 text-xs">
          <span className="flex items-center gap-1.5 font-medium text-[#0B0D12]">
            <ShieldCheck className="h-4 w-4 text-[#1D4ED8]" weight="fill" />
            @{cleanHandle || "instagram"} linked
          </span>
          <span className="tabular-nums text-[#475467]">
            {connectedCount} {connectedCount === 1 ? "account" : "accounts"}
          </span>
        </div>
      )}
    </div>
  );
}

export function OnboardingVisualStage({
  step,
  goalId,
  workspaceName,
  planLabel,
  connectedCount,
  cleanHandle,
}: {
  step: 1 | 2 | 3;
  goalId: OnboardingGoalId;
  workspaceName: string;
  planLabel: string;
  connectedCount: number;
  cleanHandle: string | null;
}) {
  const prefersReducedMotion = Boolean(useReducedMotion());
  const [walkthroughIdx, setWalkthroughIdx] = useState(0);
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    if (step !== 2 || paused || prefersReducedMotion) return;
    const timer = window.setInterval(() => {
      setWalkthroughIdx((prev) => (prev + 1) % META_WALKTHROUGH_STEPS.length);
    }, 3500);
    return () => window.clearInterval(timer);
  }, [step, paused, prefersReducedMotion]);

  const activeMetaStep = META_WALKTHROUGH_STEPS[walkthroughIdx];
  const displayWorkspace = workspaceName.trim() || "My Studio";

  return (
    <aside
      aria-label="Live workspace preview"
      className="relative flex flex-col justify-between overflow-hidden rounded-[24px] border border-[#DBEAFE] bg-[#F4F8FF] p-5 sm:p-7"
      style={{
        backgroundImage:
          "radial-gradient(rgba(29, 78, 216, 0.12) 1px, transparent 1px)",
        backgroundSize: "20px 20px",
      }}
    >
      {/* Top Studio Context Bar */}
      <div className="relative z-10 flex items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-2 rounded-full border border-[#DBEAFE] bg-white px-3 py-1.5 shadow-[0_1px_2px_rgba(16,24,40,0.04)]">
          <span className="flex h-2 w-2 shrink-0 rounded-full bg-[#1D4ED8]" />
          <span className="truncate font-display text-xs font-semibold text-[#0B0D12]">
            {displayWorkspace}
          </span>
        </div>
        <span className="shrink-0 rounded-full border border-[#BFDBFE] bg-[#EFF6FF] px-2.5 py-1 text-[11px] font-medium text-[#1E40AF]">
          {step === 1
            ? GOAL_BADGES[goalId]
            : step === 2
              ? "Meta Unified Login"
              : `${planLabel} workspace`}
        </span>
      </div>

      {/* Main Dynamic Stage */}
      <div className="relative z-10 my-6 flex flex-1 flex-col justify-center">
        <AnimatePresence mode="wait">
          {step === 1 && (
            <motion.div
              key={`stage-1-${goalId}`}
              initial={prefersReducedMotion ? false : { opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: -6 }}
              transition={{ duration: 0.2, ease: [0.23, 1, 0.32, 1] }}
            >
              {goalId === "comment-dm" && (
                <div className="space-y-3">
                  {/* Viewer Comment Card */}
                  <motion.div
                    initial={prefersReducedMotion ? false : { opacity: 0, x: -8 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ duration: 0.22, ease: [0.23, 1, 0.32, 1] }}
                    className="rounded-2xl border border-[#E4E7EC] bg-white p-4 shadow-[0_6px_20px_-10px_rgba(11,13,18,0.08)]"
                  >
                    <div className="flex items-center gap-2.5">
                      <span className="flex h-7 w-7 items-center justify-center rounded-full bg-[#EFF6FF] text-[#1D4ED8]">
                        <ChatCircleDots className="h-4 w-4" weight="fill" />
                      </span>
                      <div className="min-w-0">
                        <p className="text-xs font-semibold text-[#0B0D12]">
                          New Reel comment
                        </p>
                        <p className="text-[11px] text-[#475467]">
                          Keyword match triggered
                        </p>
                      </div>
                    </div>
                    <div className="mt-3 flex items-center justify-between rounded-xl bg-[#F8FAFC] px-3 py-2 text-xs text-[#0B0D12]">
                      <span className="font-medium">&ldquo;GUIDE&rdquo;</span>
                      <span className="rounded-full bg-[#EFF6FF] px-2 py-0.5 text-[10.5px] font-semibold text-[#1D4ED8]">
                        Matched
                      </span>
                    </div>
                  </motion.div>

                  {/* Vertical Cobalt Signal Connector */}
                  <div className="ml-7 flex items-center gap-2">
                    <span className="h-5 w-0.5 rounded-full bg-[#1D4ED8]/40" />
                    <span className="text-[11px] font-medium text-[#1E40AF]">
                      Instant public reply + private DM
                    </span>
                  </div>

                  {/* Public Reply Card */}
                  <motion.div
                    initial={prefersReducedMotion ? false : { opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: 0.08, duration: 0.22, ease: [0.23, 1, 0.32, 1] }}
                    className="rounded-2xl border border-[#DBEAFE] bg-white p-3.5 shadow-[0_6px_20px_-12px_rgba(29,78,216,0.16)]"
                  >
                    <p className="text-[11px] font-medium text-[#475467]">
                      Public reply
                    </p>
                    <p className="mt-0.5 text-xs font-medium text-[#0B0D12]">
                      Sent! Check your DMs for the link.
                    </p>
                  </motion.div>

                  {/* Interactive DM Card */}
                  <motion.div
                    initial={prefersReducedMotion ? false : { opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: 0.16, duration: 0.24, ease: [0.23, 1, 0.32, 1] }}
                    className="rounded-2xl border border-[#E4E7EC] bg-white p-4 shadow-[0_12px_28px_-14px_rgba(11,13,18,0.12)]"
                  >
                    <div className="flex items-center justify-between text-[11px] text-[#475467]">
                      <span className="flex items-center gap-1.5 font-medium text-[#0B0D12]">
                        <PaperPlaneTilt className="h-3.5 w-3.5 text-[#1D4ED8]" weight="fill" />
                        Direct Message preview
                      </span>
                      <span className="rounded-full bg-[#F2F4F7] px-2 py-0.5 text-[10.5px] font-medium text-[#344054]">
                        Draft &amp; Approve
                      </span>
                    </div>
                    <p className="mt-2.5 text-xs leading-relaxed text-[#344054]">
                      Hey! Here&apos;s the resource you asked for from our Reel. Tap below to open it.
                    </p>
                    <div className="mt-3 flex h-9 w-full items-center justify-center gap-1.5 rounded-xl bg-[#1D4ED8] text-xs font-semibold text-white">
                      <span>Send me the access</span>
                      <ArrowRight className="h-3.5 w-3.5" weight="bold" />
                    </div>
                  </motion.div>
                </div>
              )}

              {goalId === "schedule-reels" && (
                <LiveCalendarPreview prefersReducedMotion={prefersReducedMotion} />
              )}

              {goalId === "ai-inbox" && (
                <div className="space-y-3">
                  <motion.div
                    initial={prefersReducedMotion ? false : { opacity: 0, x: -8 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ duration: 0.22, ease: [0.23, 1, 0.32, 1] }}
                    className="max-w-[88%] rounded-2xl rounded-tl-md border border-[#E4E7EC] bg-white p-4 shadow-[0_6px_18px_-12px_rgba(11,13,18,0.08)]"
                  >
                    <p className="text-[11px] font-medium text-[#475467]">
                      Incoming DM
                    </p>
                    <p className="mt-1 text-xs leading-relaxed text-[#0B0D12]">
                      Where can I see your packages and book a quick call?
                    </p>
                  </motion.div>

                  <motion.div
                    initial={prefersReducedMotion ? false : { opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: 0.1, duration: 0.24, ease: [0.23, 1, 0.32, 1] }}
                    className="ml-auto w-[92%] rounded-2xl rounded-tr-md border border-[#BFDBFE] bg-white p-4 shadow-[0_12px_28px_-14px_rgba(29,78,216,0.2)]"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-[11px] font-semibold text-[#1D4ED8]">
                        AI-drafted reply
                      </span>
                      <span className="inline-flex items-center gap-1 rounded-full bg-[#EFF6FF] px-2 py-0.5 text-[10.5px] font-semibold text-[#1E40AF]">
                        <ShieldCheck className="h-3 w-3 text-[#1D4ED8]" weight="fill" />
                        Approved link verified
                      </span>
                    </div>
                    <p className="mt-2 text-xs leading-relaxed text-[#344054]">
                      Happy to share! You can compare our plans and pick a time on our approved pricing page.
                    </p>
                    <div className="mt-3 flex items-center justify-end gap-2">
                      <span className="rounded-full border border-[#E4E7EC] px-3 py-1 text-[11px] font-medium text-[#475467]">
                        Edit
                      </span>
                      <span className="inline-flex items-center gap-1 rounded-full bg-[#1D4ED8] px-3 py-1 text-[11px] font-semibold text-white">
                        <Check className="h-3 w-3" weight="bold" />
                        Approve &amp; send
                      </span>
                    </div>
                  </motion.div>
                </div>
              )}

              {goalId === "ai-agents" && (
                <AgentBeamPreview prefersReducedMotion={prefersReducedMotion} />
              )}
            </motion.div>
          )}

          {step === 2 && (
            <motion.div
              key="stage-2"
              initial={prefersReducedMotion ? false : { opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: -6 }}
              transition={{ duration: 0.2, ease: [0.23, 1, 0.32, 1] }}
              className="space-y-4"
            >
              <ConnectionBridge
                connectedCount={connectedCount}
                cleanHandle={cleanHandle}
                prefersReducedMotion={prefersReducedMotion}
              />

              {/* Interactive 3-Step Meta Walkthrough Card */}
              <div
                onMouseEnter={() => setPaused(true)}
                onMouseLeave={() => setPaused(false)}
                className="rounded-2xl border border-[#E4E7EC] bg-white p-4 shadow-[0_10px_28px_-14px_rgba(11,13,18,0.1)]"
              >
                <p className="text-[11px] font-semibold text-[#475467]">
                  What to expect on Meta&apos;s screen
                </p>

                <div
                  role="tablist"
                  aria-label="Meta connection steps preview"
                  className="mt-2.5 grid grid-cols-3 gap-1.5"
                >
                  {META_WALKTHROUGH_STEPS.map((item, idx) => {
                    const active = walkthroughIdx === idx;
                    return (
                      <button
                        key={item.num}
                        type="button"
                        role="tab"
                        aria-selected={active}
                        onClick={() => {
                          setWalkthroughIdx(idx);
                          setPaused(true);
                        }}
                        className={cn(
                          "rounded-lg px-2 py-1.5 text-[10.5px] font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1D4ED8]",
                          active
                            ? "bg-[#1D4ED8] text-white"
                            : "bg-[#F8FAFC] text-[#475467] hover:bg-[#EFF6FF] hover:text-[#1D4ED8]"
                        )}
                      >
                        {item.pill}
                      </button>
                    );
                  })}
                </div>

                <div className="mt-3.5 min-h-[116px] rounded-xl border border-[#EAECEF] bg-[#F8FAFC] p-3.5">
                  <AnimatePresence mode="wait">
                    <motion.div
                      key={activeMetaStep.num}
                      initial={prefersReducedMotion ? false : { opacity: 0, y: 5 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: -4 }}
                      transition={{ duration: 0.16, ease: [0.23, 1, 0.32, 1] }}
                      className="space-y-2.5"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <p className="font-display text-xs font-semibold text-[#0B0D12]">
                          {activeMetaStep.title}
                        </p>
                        <span className="shrink-0 rounded-full bg-white px-2 py-0.5 text-[10px] font-semibold text-[#1D4ED8] ring-1 ring-[#DBEAFE] tabular-nums">
                          {activeMetaStep.num}/3
                        </span>
                      </div>
                      <p className="text-[11.5px] leading-relaxed text-[#475467]">
                        {activeMetaStep.desc}
                      </p>

                      {activeMetaStep.num === 1 && (
                        <div className="grid grid-cols-2 gap-1.5 pt-0.5">
                          <div className="flex items-center gap-1.5 rounded-lg border border-[#DBEAFE] bg-white px-2.5 py-1.5 text-[10.5px] font-medium text-[#0B0D12]">
                            <InstagramLogo className="h-3.5 w-3.5 text-[#1D4ED8]" weight="fill" />
                            Instagram login
                          </div>
                          <div className="flex items-center gap-1.5 rounded-lg border border-[#E4E7EC] bg-white px-2.5 py-1.5 text-[10.5px] font-medium text-[#475467]">
                            <UserCircle className="h-3.5 w-3.5 text-[#475467]" weight="duotone" />
                            Switch account
                          </div>
                        </div>
                      )}

                      {activeMetaStep.num === 2 && (
                        <div className="space-y-1.5 pt-0.5">
                          <div className="flex items-center justify-between rounded-lg border border-[#E4E7EC] bg-white px-2.5 py-1.5 text-[10.5px]">
                            <span className="text-[#475467]">Business portfolio</span>
                            <span className="font-semibold text-[#0B0D12]">Select yours</span>
                          </div>
                          <div className="flex items-center justify-between rounded-lg border border-[#DBEAFE] bg-white px-2.5 py-1.5 text-[10.5px]">
                            <span className="text-[#475467]">Instagram account</span>
                            <span className="font-semibold text-[#1D4ED8]">Pick handle</span>
                          </div>
                        </div>
                      )}

                      {activeMetaStep.num === 3 && (
                        <div className="flex items-center justify-between rounded-lg border border-[#DBEAFE] bg-white px-2.5 py-2 text-[10.5px]">
                          <span className="flex items-center gap-1.5 font-medium text-[#0B0D12]">
                            <ShieldCheck className="h-3.5 w-3.5 text-[#1D4ED8]" weight="fill" />
                            4 permissions ready
                          </span>
                          <span className="rounded-md bg-[#1D4ED8] px-2 py-0.5 font-semibold text-white">
                            Save
                          </span>
                        </div>
                      )}
                    </motion.div>
                  </AnimatePresence>
                </div>
              </div>
            </motion.div>
          )}

          {step === 3 && (
            <motion.div
              key="stage-3"
              initial={prefersReducedMotion ? false : { opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: -6 }}
              transition={{ duration: 0.22, ease: [0.23, 1, 0.32, 1] }}
              className="overflow-hidden rounded-[20px] border border-[#DBEAFE] bg-white shadow-[0_18px_40px_-20px_rgba(29,78,216,0.24)]"
            >
              <div className="flex items-start justify-between gap-3 border-b border-[#EBF2FE] bg-gradient-to-br from-[#EFF6FF] via-[#F7FAFF] to-white px-5 py-4">
                <div className="flex min-w-0 items-center gap-3">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[12px] bg-white shadow-[0_6px_14px_-6px_rgba(29,78,216,0.3)] ring-1 ring-[#DBEAFE]">
                    <InboxHogLogo size={30} withWordmark={false} />
                  </span>
                  <div className="min-w-0">
                    <p className="truncate font-display text-sm font-semibold text-[#0B0D12]">
                      {displayWorkspace}
                    </p>
                    <p className="text-[11.5px] text-[#475467]">Workspace pass</p>
                  </div>
                </div>
                <span className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full bg-white px-2.5 py-1 text-[11px] font-semibold text-[#1D4ED8] shadow-[0_1px_2px_rgba(16,24,40,0.04)] ring-1 ring-[#BFDBFE]">
                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" aria-hidden="true" />
                  {planLabel}
                </span>
              </div>

              <div className="space-y-4 p-5">
                <div className="flex items-center justify-between gap-3 rounded-xl border border-[#E4E7EC] bg-white p-3 shadow-[0_2px_8px_-4px_rgba(11,13,18,0.08)]">
                  <div className="flex min-w-0 items-center gap-2.5">
                    <img
                      src="/logos/instagram.webp"
                      alt="Instagram"
                      className="h-9 w-9 shrink-0 rounded-[10px] object-cover ring-1 ring-[#EAECF0]"
                    />
                    <div className="min-w-0">
                      <p className="truncate text-xs font-semibold text-[#0B0D12]">
                        {cleanHandle ? `@${cleanHandle}` : "Instagram · Ready to link"}
                      </p>
                      <p className="text-[11px] text-[#525866]">
                        {cleanHandle ? "Live & ready for automations" : "Connect anytime in Accounts"}
                      </p>
                    </div>
                  </div>
                  <span
                    className={cn(
                      "shrink-0 whitespace-nowrap rounded-full px-2.5 py-0.5 text-[10.5px] font-semibold",
                      cleanHandle
                        ? "bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200"
                        : "bg-[#F2F4F7] text-[#475467] ring-1 ring-[#E4E7EC]"
                    )}
                  >
                    {cleanHandle ? "Connected" : "Connect later"}
                  </span>
                </div>

                <div className="rounded-xl border border-[#EAECF0] bg-[#F8FAFC] p-3.5">
                  <ul className="space-y-2.5">
                    {ACTIVE_CAPABILITIES.map((cap, idx) => {
                      const Icon = cap.icon;
                      return (
                        <motion.li
                          key={cap.label}
                          initial={prefersReducedMotion ? false : { opacity: 0, x: -6 }}
                          animate={{ opacity: 1, x: 0 }}
                          transition={{
                            delay: prefersReducedMotion ? 0 : idx * 0.05,
                            duration: 0.18,
                            ease: [0.23, 1, 0.32, 1],
                          }}
                          className="flex items-center justify-between gap-2 text-xs text-[#344054]"
                        >
                          <span className="flex items-center gap-2.5">
                            <Icon className="h-4 w-4 shrink-0 text-[#1D4ED8]" weight="duotone" />
                            <span>{cap.label}</span>
                          </span>
                          <span className="flex h-4.5 w-4.5 shrink-0 items-center justify-center rounded-full bg-white text-[#1D4ED8] ring-1 ring-[#DBEAFE]">
                            <Check className="h-2.5 w-2.5" weight="bold" />
                          </span>
                        </motion.li>
                      );
                    })}
                  </ul>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Bottom Reassurance Footer */}
      <p className="relative z-10 flex items-center gap-2 text-[11.5px] text-[#475467]">
        <ShieldCheck className="h-4 w-4 shrink-0 text-[#1D4ED8]" weight="fill" />
        <span>
          Built on the Instagram Platform API &middot; Disconnect anytime in one click.
        </span>
      </p>
    </aside>
  );
}
