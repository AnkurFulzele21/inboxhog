"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { AnimatePresence, motion, useInView, useReducedMotion } from "motion/react";
import {
  ArrowClockwise,
  ArrowLeft,
  CalendarBlank,
  Camera,
  CaretLeft,
  CaretRight,
  ChartBar,
  ChatCircleDots,
  Check,
  CheckCircle,
  Clock,
  ClockCounterClockwise,
  DeviceMobile,
  DownloadSimple,
  FilmSlate,
  GearSix,
  House,
  Image as ImageIcon,
  Lightning,
  LockKey,
  MagnifyingGlass,
  Microphone,
  PaperPlaneTilt,
  Pause,
  Phone,
  Play,
  Plus,
  Robot,
  ShieldCheck,
  SquaresFour,
  UserCheck,
  Users,
  VideoCamera,
  X,
} from "@phosphor-icons/react";
import { cn } from "@/lib/utils";
import { InboxHogLogo } from "./InboxHogLogo";

const EDITORIAL_EASE: [number, number, number, number] = [0.22, 1, 0.36, 1];

type SceneId = "automations" | "schedule" | "inbox" | "analytics" | "contacts";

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
    durationMs: 10500,
    icon: Lightning,
    sidebarKey: "Automations",
  },
  {
    id: "schedule",
    label: "Schedule",
    url: "inboxhog.com/dashboard/schedule?tab=calendar",
    durationMs: 8500,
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
    id: "contacts",
    label: "Contacts",
    url: "inboxhog.com/dashboard/leads",
    durationMs: 8500,
    icon: Users,
    sidebarKey: "Contacts",
  },
  {
    id: "analytics",
    label: "Analytics",
    url: "inboxhog.com/dashboard/analytics",
    durationMs: 6500,
    icon: ChartBar,
    sidebarKey: "Analytics",
  },
];

const SIDEBAR_GROUPS = [
  {
    heading: "Workspace",
    items: [
      { label: "Home", icon: House, scene: null as SceneId | null },
      { label: "Contacts", icon: Users, scene: "contacts" as SceneId },
      { label: "Automations", icon: FilmSlate, scene: "automations" as SceneId },
      { label: "InboxHog AI", icon: Robot, scene: "inbox" as SceneId },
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
  const [phoneStage, setPhoneStage] = useState(prefersReducedMotion ? 5 : 0);
  const threadRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!active) return;
    if (prefersReducedMotion) {
      setKwLen(KEYWORD_TARGET.length);
      setReplyLen(REPLY_TARGET.length);
      setStepsShown(3);
      setPhoneStage(5);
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
      timers.push(window.setTimeout(() => setKwLen(i), 220 + i * 90));
    }
    // Type public reply char-by-char
    for (let i = 1; i <= REPLY_TARGET.length; i++) {
      timers.push(window.setTimeout(() => setReplyLen(i), 800 + i * 24));
    }
    // Stagger step cards
    timers.push(window.setTimeout(() => setStepsShown(1), 1650));
    timers.push(window.setTimeout(() => setStepsShown(2), 2100));
    timers.push(window.setTimeout(() => setStepsShown(3), 2550));
    // Slide up iPhone DM overlay with real multi-step Instagram flow
    timers.push(window.setTimeout(() => setPhoneOverlay(true), 3550));
    timers.push(window.setTimeout(() => setPhoneStage(1), 4050));
    timers.push(window.setTimeout(() => setPhoneStage(2), 5200));
    timers.push(window.setTimeout(() => setPhoneStage(3), 6300));
    timers.push(window.setTimeout(() => setPhoneStage(4), 7500));
    timers.push(window.setTimeout(() => setPhoneStage(5), 8650));

    return () => timers.forEach((t) => window.clearTimeout(t));
  }, [active, playing, prefersReducedMotion]);

  // Smoothly auto-scroll DM thread upward as later cards arrive
  useEffect(() => {
    if (!phoneOverlay) return;
    const el = threadRef.current;
    if (!el) return;
    const id = window.requestAnimationFrame(() => {
      el.scrollTo({
        top: el.scrollHeight,
        behavior: prefersReducedMotion ? "auto" : "smooth",
      });
    });
    return () => window.cancelAnimationFrame(id);
  }, [phoneOverlay, phoneStage, prefersReducedMotion]);

  const handleTogglePhone = () => {
    onUserInteract();
    setPhoneOverlay((prev) => {
      const next = !prev;
      if (next) setPhoneStage(5);
      return next;
    });
  };

  return (
    <div className="relative h-full min-h-[475px] sm:min-h-[505px]">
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

      {/* Full-proportion iPhone 16 Pro Instagram DM Overlay */}
      <AnimatePresence>
        {phoneOverlay && (
          <motion.div
            initial={prefersReducedMotion ? { opacity: 1 } : { opacity: 0, y: 56, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: 40, scale: 0.97 }}
            transition={{ type: "spring", stiffness: 320, damping: 28 }}
            className="absolute inset-0 z-20 flex flex-col items-center justify-center"
          >
            {/* Floating Back to Editor button outside the phone */}
            <button
              type="button"
              onClick={handleTogglePhone}
              className="absolute right-0 top-0 z-30 inline-flex items-center gap-1.5 rounded-full border border-[#DCE6F7] bg-white/95 px-3 py-1.5 text-[11px] font-semibold text-[#0B0D12] shadow-[0_8px_22px_rgba(11,19,43,0.12)] backdrop-blur-md transition-colors hover:border-[#BFDBFE] hover:text-[#1D4ED8]"
            >
              <ArrowLeft className="h-3.5 w-3.5" weight="bold" />
              Back to editor
            </button>

            {/* Realistic iPhone 16 Pro Frame */}
            <div className="relative flex h-[468px] w-[244px] flex-col rounded-[44px] border-[6px] border-[#0F172A] bg-white ring-1 ring-[#334155]/35 shadow-[0_32px_80px_-14px_rgba(11,19,43,0.48),0_10px_28px_-10px_rgba(29,78,216,0.2)] sm:h-[498px] sm:w-[264px]">
              {/* Side hardware buttons */}
              <span aria-hidden="true" className="absolute -left-[8px] top-20 h-6 w-[2.5px] rounded-l-full bg-[#334155]" />
              <span aria-hidden="true" className="absolute -left-[8px] top-30 h-10 w-[2.5px] rounded-l-full bg-[#334155]" />
              <span aria-hidden="true" className="absolute -left-[8px] top-43 h-10 w-[2.5px] rounded-l-full bg-[#334155]" />
              <span aria-hidden="true" className="absolute -right-[8px] top-32 h-14 w-[2.5px] rounded-r-full bg-[#334155]" />

              <div className="flex h-full flex-col overflow-hidden rounded-[38px] bg-white">
                {/* iOS Status Bar + Dynamic Island */}
                <div className="relative flex h-10 shrink-0 items-center justify-between px-5 pt-1 text-[10px] font-semibold text-[#0B0D12]">
                  <span className="tabular-nums">9:41</span>
                  <div
                    aria-hidden="true"
                    className="absolute left-1/2 top-2 flex h-[22px] w-[78px] -translate-x-1/2 items-center justify-end rounded-full bg-[#0B0D12] pr-2"
                  >
                    <span className="h-2.5 w-2.5 rounded-full bg-[#1E293B] ring-1 ring-[#334155]/60" />
                  </div>
                  <div className="flex items-center gap-1" aria-hidden="true">
                    <span className="text-[9px] font-bold tracking-tight">5G</span>
                    <span className="inline-flex h-2.5 w-4.5 items-center rounded-[3px] border border-[#0B0D12]/60 p-[1px]">
                      <span className="h-full w-3 rounded-[1px] bg-[#0B0D12]" />
                    </span>
                  </div>
                </div>

                {/* Instagram DM Header */}
                <div className="flex shrink-0 items-center justify-between border-b border-[#E4E7EC] px-3 py-2">
                  <div className="flex min-w-0 items-center gap-2">
                    <ArrowLeft className="h-4 w-4 shrink-0 text-[#0B0D12]" />
                    <span className="flex h-7 w-7 shrink-0 items-center justify-center overflow-hidden rounded-full bg-white ring-1 ring-[#E4E7EC]">
                      <img
                        src="/logos/instagram.webp"
                        alt="Instagram"
                        className="h-full w-full object-cover"
                      />
                    </span>
                    <div className="min-w-0 leading-tight">
                      <p className="truncate text-[11px] font-semibold text-[#0B0D12]">
                        ankur_mp4
                      </p>
                      <p className="text-[9px] text-[#64748B]">Active now</p>
                    </div>
                  </div>
                  <div className="flex shrink-0 items-center gap-2.5 text-[#0B0D12]" aria-hidden="true">
                    <Phone className="h-4 w-4" />
                    <VideoCamera className="h-4 w-4" />
                  </div>
                </div>

                {/* Full Multi-Step Real Instagram DM Thread */}
                <div
                  ref={threadRef}
                  className="no-scrollbar flex flex-1 flex-col justify-start space-y-2.5 overflow-y-auto px-3 py-3 text-[10px]"
                >
                  {phoneStage >= 1 && (
                    <motion.p
                      initial={prefersReducedMotion ? false : { opacity: 0, y: 6 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ duration: 0.28, ease: EDITORIAL_EASE }}
                      className="px-2 text-center text-[9px] leading-snug text-[#64748B]"
                    >
                      <span className="font-semibold text-[#0B0D12]">ankur_mp4</span>{" "}
                      messaged you about a comment you made on their post.{" "}
                      <span className="font-semibold text-[#1D4ED8]">See Post</span>
                    </motion.p>
                  )}

                  {/* Creator Card 1: Send me the access */}
                  {phoneStage >= 1 && (
                    <motion.div
                      initial={prefersReducedMotion ? false : { opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ duration: 0.3, ease: EDITORIAL_EASE }}
                      className="flex items-end gap-1.5"
                    >
                      <span className="flex h-5 w-5 shrink-0 items-center justify-center overflow-hidden rounded-full bg-white ring-1 ring-[#E4E7EC]">
                        <img
                          src="/logos/instagram.webp"
                          alt=""
                          aria-hidden="true"
                          className="h-full w-full object-cover"
                        />
                      </span>
                      <div className="max-w-[88%] rounded-2xl rounded-bl-sm border border-[#E4ECFA] bg-[#F4F8FF] p-2.5 text-[#0B0D12]">
                        <p className="leading-snug">
                          Hey! I&apos;m so glad you&apos;re here — thanks for stopping by. Tap below and I&apos;ll send you the access right away.
                        </p>
                        <div
                          className={cn(
                            "mt-2 rounded-xl border px-2 py-1.5 text-center text-[9.5px] font-semibold transition-all duration-200",
                            phoneStage >= 2
                              ? "border-[#1D4ED8] bg-[#1D4ED8] text-white"
                              : "border-[#BFDBFE] bg-white text-[#1D4ED8]"
                          )}
                        >
                          Send me the access
                        </div>
                      </div>
                    </motion.div>
                  )}

                  {/* Viewer Tap 1 */}
                  {phoneStage >= 2 && (
                    <motion.div
                      initial={prefersReducedMotion ? false : { opacity: 0, y: 8, scale: 0.96 }}
                      animate={{ opacity: 1, y: 0, scale: 1 }}
                      transition={{ duration: 0.25, ease: EDITORIAL_EASE }}
                      className="ml-auto w-fit rounded-2xl rounded-br-sm bg-[#1D4ED8] px-3 py-1.5 text-[10px] font-semibold text-white"
                    >
                      Send me the access
                    </motion.div>
                  )}

                  {/* Creator Card 2: Follow check */}
                  {phoneStage >= 3 && (
                    <motion.div
                      initial={prefersReducedMotion ? false : { opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ duration: 0.3, ease: EDITORIAL_EASE }}
                      className="flex items-end gap-1.5"
                    >
                      <span className="flex h-5 w-5 shrink-0 items-center justify-center overflow-hidden rounded-full bg-white ring-1 ring-[#E4E7EC]">
                        <img
                          src="/logos/instagram.webp"
                          alt=""
                          aria-hidden="true"
                          className="h-full w-full object-cover"
                        />
                      </span>
                      <div className="max-w-[88%] rounded-2xl rounded-bl-sm border border-[#E4ECFA] bg-[#F4F8FF] p-2.5 text-[#0B0D12]">
                        <p className="leading-snug">
                          Oops! Looks like you haven&apos;t followed me yet. Visit my profile, hit follow, then tap below!
                        </p>
                        <div className="mt-2 space-y-1.5">
                          <div className="rounded-xl border border-[#BFDBFE] bg-white px-2 py-1.5 text-center text-[9.5px] font-semibold text-[#1D4ED8]">
                            Visit Profile
                          </div>
                          <div
                            className={cn(
                              "flex items-center justify-center gap-1 rounded-xl border px-2 py-1.5 text-center text-[9.5px] font-semibold transition-all duration-200",
                              phoneStage >= 4
                                ? "border-[#1D4ED8] bg-[#1D4ED8] text-white"
                                : "border-[#BFDBFE] bg-white text-[#1D4ED8]"
                            )}
                          >
                            <CheckCircle
                              className="h-3 w-3 shrink-0"
                              weight="fill"
                            />
                            <span>I&apos;m following</span>
                          </div>
                        </div>
                      </div>
                    </motion.div>
                  )}

                  {/* Viewer Tap 2 */}
                  {phoneStage >= 4 && (
                    <motion.div
                      initial={prefersReducedMotion ? false : { opacity: 0, y: 8, scale: 0.96 }}
                      animate={{ opacity: 1, y: 0, scale: 1 }}
                      transition={{ duration: 0.25, ease: EDITORIAL_EASE }}
                      className="ml-auto inline-flex w-fit items-center gap-1 rounded-2xl rounded-br-sm bg-[#1D4ED8] px-3 py-1.5 text-[10px] font-semibold text-white"
                    >
                      <Check className="h-3 w-3 shrink-0" weight="bold" />
                      <span>I&apos;m following</span>
                    </motion.div>
                  )}

                  {/* Creator Card 3: Delivered links */}
                  {phoneStage >= 5 && (
                    <motion.div
                      initial={prefersReducedMotion ? false : { opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ duration: 0.3, ease: EDITORIAL_EASE }}
                      className="flex items-end gap-1.5 pb-1"
                    >
                      <span className="flex h-5 w-5 shrink-0 items-center justify-center overflow-hidden rounded-full bg-white ring-1 ring-[#E4E7EC]">
                        <img
                          src="/logos/instagram.webp"
                          alt=""
                          aria-hidden="true"
                          className="h-full w-full object-cover"
                        />
                      </span>
                      <div className="max-w-[88%] rounded-2xl rounded-bl-sm border border-[#E4ECFA] bg-[#F4F8FF] p-2.5 text-[#0B0D12]">
                        <p className="leading-snug">
                          Appreciate your comment! As promised, here&apos;s your link below:
                        </p>
                        <div className="mt-2 space-y-1.5">
                          {[
                            "Get the Free Guide",
                            "Watch Full Tutorial",
                            "Join Community",
                          ].map((label) => (
                            <div
                              key={label}
                              className="rounded-xl border border-[#BFDBFE] bg-white px-2 py-1.5 text-center text-[9.5px] font-semibold text-[#1D4ED8]"
                            >
                              {label}
                            </div>
                          ))}
                        </div>
                      </div>
                    </motion.div>
                  )}
                </div>

                {/* Instagram DM Bottom Composer */}
                <div className="shrink-0 px-2.5 pb-1.5 pt-1">
                  <div className="flex items-center gap-2 rounded-full border border-[#E4E7EC] bg-[#F8FAFC] p-1 pr-2.5">
                    <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#1D4ED8] text-white">
                      <Camera className="h-3.5 w-3.5" weight="fill" />
                    </span>
                    <span className="flex-1 text-[10px] text-[#94A3B8]">Message...</span>
                    <Microphone className="h-3.5 w-3.5 shrink-0 text-[#475569]" aria-hidden="true" />
                    <ImageIcon className="h-3.5 w-3.5 shrink-0 text-[#475569]" aria-hidden="true" />
                  </div>
                </div>

                {/* iOS Home Indicator */}
                <div className="flex h-4 shrink-0 items-center justify-center" aria-hidden="true">
                  <span className="h-1 w-24 rounded-full bg-[#0B0D12]/25" />
                </div>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

/* ─────────────────── Scene 2: Real Fullscreen Calendar ─────────────────── */
const CAL_WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"] as const;
const CAL_DAYS: Array<{ num: number; muted?: boolean; today?: boolean; target?: boolean }> = [
  { num: 13 }, { num: 14 }, { num: 15 }, { num: 16 }, { num: 17 }, { num: 18 }, { num: 19 },
  { num: 20 }, { num: 21 }, { num: 22 }, { num: 23 }, { num: 24 }, { num: 25, today: true }, { num: 26, target: true },
  { num: 27 }, { num: 28 }, { num: 29 }, { num: 30 }, { num: 31 }, { num: 1, muted: true }, { num: 2, muted: true },
];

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
  // 0: empty calendar, 1: composer drawer open, 2: Schedule pressed,
  // 3: scheduled chip + toast, 4: published live + toast
  const [stage, setStage] = useState<number>(prefersReducedMotion ? 4 : 0);

  useEffect(() => {
    if (!active) return;
    if (prefersReducedMotion) {
      setStage(4);
      return;
    }
    if (!playing) return;

    setStage(0);
    const timers = [
      window.setTimeout(() => setStage(1), 1000),
      window.setTimeout(() => setStage(2), 3000),
      window.setTimeout(() => setStage(3), 3850),
      window.setTimeout(() => setStage(4), 6000),
    ];
    return () => timers.forEach((t) => window.clearTimeout(t));
  }, [active, playing, prefersReducedMotion]);

  const drawerOpen = stage === 1 || stage === 2;
  const isScheduled = stage >= 3;
  const isPublished = stage >= 4;

  const openComposer = () => {
    onUserInteract();
    setStage(1);
  };

  const triggerSchedule = () => {
    onUserInteract();
    setStage(2);
    window.setTimeout(() => setStage(3), 450);
    window.setTimeout(() => setStage(4), 2200);
  };

  return (
    <div className="relative h-full min-h-[455px] overflow-hidden sm:min-h-[490px]">
      {/* Real Automations Studio Header */}
      <div className="flex flex-wrap items-center justify-between gap-2 pb-3">
        <div className="min-w-0">
          <h3 className="font-display text-lg font-semibold tracking-[-0.03em] text-[#0B0D12] sm:text-xl">
            Automations{" "}
            <span className="font-editorial-serif font-normal italic text-[#1D4ED8]">
              studio
            </span>
          </h3>
        </div>
        <button
          type="button"
          onClick={openComposer}
          className="inline-flex h-8 shrink-0 items-center gap-1 rounded-full bg-[#1D4ED8] px-3.5 text-[11px] font-semibold text-white shadow-[0_6px_16px_rgba(29,78,216,0.26)] transition-colors hover:bg-[#1E40AF]"
        >
          <Plus className="h-3 w-3" weight="bold" />
          Schedule Reel
        </button>
      </div>

      {/* Real Studio Segmented Tabs */}
      <div className="no-scrollbar mb-3 flex items-center gap-1 overflow-x-auto pb-0.5 text-[11px] font-semibold">
        <span className="shrink-0 rounded-full px-2.5 py-1 text-[#525866]">
          Automations (2)
        </span>
        <span className="hidden shrink-0 rounded-full px-2.5 py-1 text-[#525866] sm:inline-flex">
          Sequences (0)
        </span>
        <span className="shrink-0 rounded-full bg-[#0B0D12] px-3 py-1 text-white tabular-nums">
          Calendar ({isScheduled ? 1 : 0})
        </span>
        <span className="shrink-0 rounded-full px-2.5 py-1 text-[#525866]">
          Live Feed
        </span>
      </div>

      {/* Real Fullscreen Calendar Card */}
      <div className="overflow-hidden rounded-2xl border border-[#E4E7EC] bg-white shadow-[0_6px_22px_-12px_rgba(11,13,18,0.1)]">
        {/* Stacked DEC/25 Header Bar */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E4E7EC] px-3 py-2.5 sm:px-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 shrink-0 flex-col items-center justify-center overflow-hidden rounded-lg border border-[#BFDBFE] bg-white leading-none">
              <span className="w-full bg-[#1D4ED8] py-0.5 text-center text-[7px] font-bold tracking-wider text-white">
                DEC
              </span>
              <span className="flex flex-1 items-center text-[11.5px] font-bold text-[#0B0D12] tabular-nums">
                25
              </span>
            </div>
            <div className="min-w-0 leading-tight">
              <p className="text-xs font-semibold text-[#0B0D12]">December 2026</p>
              <p className="hidden truncate text-[9.5px] text-[#64748B] sm:block">
                1 Dec – 31 Dec, 2026 · Local timezone
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            <div className="hidden items-center rounded-full border border-[#E4E7EC] bg-white text-[10px] font-medium text-[#344054] sm:inline-flex">
              <span className="px-1.5 py-1 text-[#64748B]"><CaretLeft className="h-3 w-3" /></span>
              <span className="border-x border-[#E4E7EC] px-2 py-0.5">Today</span>
              <span className="px-1.5 py-1 text-[#64748B]"><CaretRight className="h-3 w-3" /></span>
            </div>
            <span className="hidden items-center gap-1 rounded-full border border-[#E4E7EC] bg-white px-2.5 py-1 text-[10px] font-medium text-[#344054] sm:inline-flex">
              <ClockCounterClockwise className="h-3 w-3 text-[#1D4ED8]" />
              Activity
            </span>
            <div className="hidden rounded-full border border-[#E4E7EC] bg-[#F8FAFC] p-0.5 text-[9.5px] font-medium text-[#64748B] sm:inline-flex">
              <span className="rounded-full bg-white px-2 py-0.5 font-semibold text-[#0B0D12] shadow-xs">Month</span>
              <span className="px-2 py-0.5">Week</span>
              <span className="px-2 py-0.5">Agenda</span>
            </div>
          </div>
        </div>

        {/* 7-Column Real Sun-Sat Weekday Row */}
        <div className="grid grid-cols-7 border-b border-[#E4E7EC] bg-[#F8FAFC]/80 text-center text-[9.5px] font-semibold text-[#64748B]">
          {CAL_WEEKDAYS.map((d) => (
            <div key={d} className="border-r border-[#F1F5F9] py-1.5 last:border-r-0">
              {d}
            </div>
          ))}
        </div>

        {/* 3-Week Roomy Calendar Grid (Dec 13 – Jan 2) */}
        <div className="grid grid-cols-7">
          {CAL_DAYS.map((day, idx) => (
            <div
              key={`${day.num}-${idx}`}
              onClick={day.target ? openComposer : undefined}
              className={cn(
                "relative min-h-[82px] border-b border-r border-[#F1F5F9] p-1.5 sm:min-h-[92px] sm:p-2",
                (idx + 1) % 7 === 0 && "border-r-0",
                idx >= 14 && "border-b-0",
                day.muted && "bg-[#F8FAFC]/70",
                day.today && "bg-[#EFF6FF]/45 ring-1 ring-inset ring-[#BFDBFE]/80",
                day.target && "cursor-pointer hover:bg-[#EFF6FF]/35"
              )}
            >
              <span
                className={cn(
                  "inline-flex h-5 w-5 items-center justify-center rounded-full text-[10px] font-semibold tabular-nums",
                  day.today
                    ? "bg-[#1D4ED8] text-white"
                    : day.muted
                      ? "text-[#94A3B8]"
                      : "text-[#0B0D12]"
                )}
              >
                {day.num}
              </span>

              {/* Scheduled / Published Reel Chip on Dec 26 */}
              <AnimatePresence>
                {day.target && isScheduled && (
                  <motion.div
                    initial={prefersReducedMotion ? false : { opacity: 0, scale: 0.88, y: 4 }}
                    animate={{ opacity: 1, scale: 1, y: 0 }}
                    transition={{ type: "spring", stiffness: 360, damping: 24 }}
                    className={cn(
                      "mt-1 rounded-lg border px-1.5 py-1 text-[8.5px] leading-tight transition-colors sm:text-[9px]",
                      isPublished
                        ? "border-[#1D4ED8] bg-[#1D4ED8] text-white shadow-[0_4px_12px_rgba(29,78,216,0.28)]"
                        : "border-[#BFDBFE] bg-[#EFF6FF] text-[#1D4ED8]"
                    )}
                  >
                    <div className="flex items-center gap-1 font-semibold">
                      {isPublished ? (
                        <img
                          src="/logos/instagram.webp"
                          alt=""
                          aria-hidden="true"
                          className="h-2.5 w-2.5 shrink-0 rounded-[2px] bg-white object-cover"
                        />
                      ) : (
                        <Clock className="h-2.5 w-2.5 shrink-0" weight="fill" />
                      )}
                      <span className="truncate">{isPublished ? "Live" : "6:00 PM"}</span>
                    </div>
                    <p
                      className={cn(
                        "mt-0.5 hidden truncate font-medium sm:block",
                        isPublished ? "text-white/90" : "text-[#0B0D12]"
                      )}
                    >
                      reel-launch.mp4
                    </p>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          ))}
        </div>
      </div>

      {/* Real Right-Side Reel Composer Drawer */}
      <AnimatePresence>
        {drawerOpen && (
          <>
            <motion.div
              aria-hidden="true"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: prefersReducedMotion ? 0 : 0.2 }}
              onClick={() => {
                onUserInteract();
                setStage(0);
              }}
              className="absolute inset-0 z-20 rounded-xl bg-[#0B0D12]/20 backdrop-blur-[1.5px]"
            />
            <motion.div
              initial={prefersReducedMotion ? { opacity: 1 } : { x: "100%" }}
              animate={{ x: 0 }}
              exit={prefersReducedMotion ? { opacity: 0 } : { x: "100%" }}
              transition={{ type: "spring", stiffness: 360, damping: 32 }}
              className="absolute inset-y-0 right-0 z-30 flex w-[90%] max-w-[300px] flex-col justify-between rounded-l-2xl border-l border-[#E4E7EC] bg-white p-4 shadow-[-16px_0_48px_rgba(11,19,43,0.18)]"
            >
              <div className="space-y-3">
                <div className="flex items-center justify-between border-b border-[#E4E7EC] pb-2.5">
                  <p className="font-display text-xs font-semibold text-[#0B0D12]">
                    Schedule Reel
                  </p>
                  <button
                    type="button"
                    aria-label="Close composer"
                    onClick={() => {
                      onUserInteract();
                      setStage(0);
                    }}
                    className="rounded-full p-1 text-[#64748B] hover:bg-[#F2F4F7]"
                  >
                    <X className="h-3.5 w-3.5" weight="bold" />
                  </button>
                </div>

                {/* Video thumbnail card */}
                <div className="flex items-center gap-2.5 rounded-xl border border-[#E4ECFA] bg-[#F4F8FF]/80 p-2">
                  <img
                    src="/images/creator-card-1.jpg"
                    alt="Reel preview"
                    className="h-12 w-9 shrink-0 rounded-lg object-cover object-top"
                  />
                  <div className="min-w-0">
                    <p className="truncate text-[11px] font-semibold text-[#0B0D12]">
                      reel-launch-demo.mp4
                    </p>
                    <p className="text-[10px] text-[#1D4ED8] font-medium">
                      0:28 · HD Ready
                    </p>
                  </div>
                </div>

                {/* Caption */}
                <div>
                  <p className="text-[10px] font-semibold text-[#64748B]">Caption</p>
                  <p className="mt-1 rounded-xl border border-[#E4E7EC] bg-[#F8FAFC] px-2.5 py-2 text-[10.5px] leading-snug text-[#0B0D12]">
                    Comment GUIDE for the full setup checklist
                  </p>
                </div>

                {/* Publish time */}
                <div>
                  <p className="text-[10px] font-semibold text-[#64748B]">Publish slot</p>
                  <div className="mt-1 flex items-center justify-between rounded-xl border border-[#BFDBFE] bg-[#EFF6FF] px-2.5 py-2 text-[10.5px] font-semibold text-[#1D4ED8]">
                    <span>Dec 26 · 6:00 PM</span>
                    <CalendarBlank className="h-3.5 w-3.5" weight="fill" />
                  </div>
                </div>

                {/* Attached automation */}
                <div>
                  <p className="text-[10px] font-semibold text-[#64748B]">Attached automation</p>
                  <div className="mt-1 flex items-center gap-1.5 rounded-xl border border-[#E4E7EC] bg-white px-2.5 py-2 text-[10.5px] font-medium text-[#0B0D12]">
                    <Lightning className="h-3.5 w-3.5 shrink-0 text-[#1D4ED8]" weight="fill" />
                    <span className="truncate">Lead magnet drop (GUIDE)</span>
                  </div>
                </div>
              </div>

              <button
                type="button"
                onClick={triggerSchedule}
                className={cn(
                  "mt-3 inline-flex h-9 w-full items-center justify-center gap-1.5 rounded-full text-xs font-semibold text-white transition-all",
                  stage === 2
                    ? "scale-[0.97] bg-[#1E40AF] ring-4 ring-[#BFDBFE]"
                    : "bg-[#1D4ED8] hover:bg-[#1E40AF]"
                )}
              >
                <CalendarBlank className="h-3.5 w-3.5" weight="bold" />
                {stage === 2 ? "Scheduling…" : "Schedule Reel"}
              </button>
            </motion.div>
          </>
        )}
      </AnimatePresence>

      {/* Real Bottom-Right Dashboard Toast Notification */}
      <AnimatePresence>
        {isScheduled && (
          <motion.div
            key={isPublished ? "toast-live" : "toast-scheduled"}
            initial={prefersReducedMotion ? { opacity: 1 } : { opacity: 0, y: 14, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: 8, scale: 0.97 }}
            transition={{ duration: 0.24, ease: EDITORIAL_EASE }}
            className="absolute bottom-2 right-2 z-20 flex max-w-[270px] items-start gap-2 rounded-2xl border border-[#E4E7EC] bg-white px-3.5 py-2.5 text-[11px] text-[#0B0D12] shadow-[0_14px_36px_rgba(11,13,18,0.16)] sm:bottom-3 sm:right-3"
          >
            {isPublished ? (
              <img
                src="/logos/instagram.webp"
                alt="Instagram"
                className="mt-0.5 h-4 w-4 shrink-0 rounded-[4px] object-cover"
              />
            ) : (
              <CheckCircle weight="fill" className="mt-0.5 h-4 w-4 shrink-0 text-[#1D4ED8]" />
            )}
            <div className="min-w-0 leading-snug">
              <p className="font-semibold text-[#0B0D12]">
                {isPublished
                  ? "Reel posted live on @ankur_mp4"
                  : "Reel scheduled for Dec 26, 6:00 PM"}
              </p>
              <p className="mt-0.5 inline-flex items-center gap-1 text-[10px] font-medium text-[#1D4ED8]">
                <ClockCounterClockwise className="h-3 w-3" />
                {isPublished ? 'Watching for "GUIDE"' : "View activity"}
              </p>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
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

/* ─────────────────────────── Scene 5: Contacts ─────────────────────────── */
const BASE_CONTACTS = [
  { handle: "@rohan.creates", name: "Rohan Mehta", email: "rohan@creates.in", intent: "hot" as const, tag: "GUIDE" },
  { handle: "@priya.designs", name: "Priya Nair", email: "priya@nairstudio.co", intent: "hot" as const, tag: "TEMPLATE" },
  { handle: "@dev.arjun", name: "Arjun Rao", email: "arjun@shipfast.dev", intent: "warm" as const, tag: "REEL" },
  { handle: "@neha.vlogs", name: "Neha Kapoor", email: "neha@kapoormedia.in", intent: "warm" as const, tag: "GUIDE" },
];

const NEW_CONTACT = {
  handle: "@ankur_fulzele",
  name: "Ankur Fulzele",
  email: "ankur@buildkar.in",
  intent: "hot" as const,
  tag: "GUIDE",
};

function ContactsScene({
  active,
  playing,
  onUserInteract,
}: {
  active: boolean;
  playing: boolean;
  onUserInteract: () => void;
}) {
  const prefersReducedMotion = useReducedMotion();
  // 0: 4 rows, 1: new lead slides in (1285), 2: top 3 selected + bulk bar,
  // 3: Export CSV depressed, 4: toast confirmed
  const [stage, setStage] = useState<number>(prefersReducedMotion ? 4 : 0);

  useEffect(() => {
    if (!active) return;
    if (prefersReducedMotion) {
      setStage(4);
      return;
    }
    if (!playing) return;

    setStage(0);
    const timers = [
      window.setTimeout(() => setStage(1), 950),
      window.setTimeout(() => setStage(2), 2700),
      window.setTimeout(() => setStage(3), 4400),
      window.setTimeout(() => setStage(4), 5200),
    ];
    return () => timers.forEach((t) => window.clearTimeout(t));
  }, [active, playing, prefersReducedMotion]);

  const hasNewLead = stage >= 1;
  const rowsSelected = stage >= 2;
  const isExporting = stage === 3;
  const isExported = stage >= 4;
  const visibleRows = hasNewLead ? [NEW_CONTACT, ...BASE_CONTACTS] : BASE_CONTACTS;
  const totalCount = hasNewLead ? 1285 : 1284;

  const triggerExport = () => {
    onUserInteract();
    setStage(3);
    window.setTimeout(() => setStage(4), 550);
  };

  return (
    <div className="relative flex h-full min-h-[455px] flex-col sm:min-h-[490px]">
      {/* Real Contacts Header */}
      <div className="flex flex-wrap items-center justify-between gap-2 pb-3">
        <div className="flex items-center gap-2.5">
          <h3 className="font-display text-lg font-semibold tracking-[-0.03em] text-[#0B0D12] sm:text-xl">
            Contacts
          </h3>
          <motion.span
            key={totalCount}
            initial={prefersReducedMotion ? false : { scale: 1.12, backgroundColor: "#DBEAFE" }}
            animate={{ scale: 1, backgroundColor: "#EFF6FF" }}
            transition={{ duration: 0.35, ease: EDITORIAL_EASE }}
            className="inline-flex items-center rounded-full border border-[#BFDBFE] px-2.5 py-0.5 text-[11px] font-semibold text-[#1D4ED8] tabular-nums"
          >
            {totalCount.toLocaleString()}
          </motion.span>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={triggerExport}
            className={cn(
              "inline-flex h-8 shrink-0 items-center gap-1.5 rounded-full border px-3 text-[11px] font-semibold transition-all",
              isExporting
                ? "scale-[0.97] border-[#1D4ED8] bg-[#1D4ED8] text-white ring-4 ring-[#BFDBFE]"
                : isExported
                  ? "border-[#BFDBFE] bg-[#EFF6FF] text-[#1D4ED8]"
                  : "border-[#E4E7EC] bg-white text-[#344054] hover:border-[#BFDBFE] hover:text-[#1D4ED8]"
            )}
          >
            <DownloadSimple className="h-3.5 w-3.5" weight={isExporting || isExported ? "bold" : "regular"} />
            <span>{isExporting ? "Exporting…" : isExported ? "Exported CSV" : "Export CSV"}</span>
          </button>
          <span className="hidden h-8 shrink-0 items-center gap-1 rounded-full bg-[#1D4ED8] px-3 text-[11px] font-semibold text-white sm:inline-flex">
            <Plus className="h-3 w-3" weight="bold" />
            Add contact
          </span>
        </div>
      </div>

      {/* Real Search + Intent Filter Toolbar */}
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div className="relative min-w-0 flex-1 sm:max-w-[230px]">
          <MagnifyingGlass className="pointer-events-none absolute left-3 top-2 h-3.5 w-3.5 text-[#8A94A6]" />
          <div className="flex h-8 items-center rounded-full border border-[#E4E7EC] bg-[#F8FAFC] pl-8 pr-3 text-[11px] text-[#8A94A6]">
            Search contacts…
          </div>
        </div>
        <div className="flex items-center gap-1 text-[10.5px] font-semibold">
          <span className="rounded-full bg-[#0B0D12] px-2.5 py-1 text-white">All</span>
          <span className="rounded-full border border-[#E4E7EC] bg-white px-2.5 py-1 text-[#475569]">Hot</span>
          <span className="hidden rounded-full border border-[#E4E7EC] bg-white px-2.5 py-1 text-[#475569] sm:inline-flex">
            Has email
          </span>
        </div>
      </div>

      {/* Contextual Bulk Action Bar */}
      <AnimatePresence initial={false}>
        {rowsSelected && (
          <motion.div
            initial={prefersReducedMotion ? false : { opacity: 0, height: 0, marginBottom: 0 }}
            animate={{ opacity: 1, height: "auto", marginBottom: 10 }}
            exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, height: 0, marginBottom: 0 }}
            transition={{ duration: 0.25, ease: EDITORIAL_EASE }}
            className="overflow-hidden"
          >
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#BFDBFE] bg-[#EFF6FF] px-3 py-2 text-[11px]">
              <span className="font-semibold text-[#1D4ED8] tabular-nums">
                3 selected
              </span>
              <div className="flex items-center gap-2 text-[10.5px] font-semibold text-[#1E40AF]">
                <span className="rounded-full border border-[#BFDBFE] bg-white px-2.5 py-0.5">
                  Tag: Launch List
                </span>
                <button
                  type="button"
                  onClick={triggerExport}
                  className="rounded-full bg-[#1D4ED8] px-2.5 py-0.5 text-white hover:bg-[#1E40AF]"
                >
                  Export selected
                </button>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Real Contacts CRM Table */}
      <div className="overflow-hidden rounded-2xl border border-[#E4E7EC] bg-white shadow-[0_6px_22px_-12px_rgba(11,13,18,0.08)]">
        <div className="grid grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)_auto] items-center gap-2 border-b border-[#E4E7EC] bg-[#F8FAFC] px-3 py-2 text-[10px] font-semibold text-[#64748B] sm:grid-cols-[24px_minmax(0,1.25fr)_minmax(0,1.25fr)_68px_78px] sm:px-3.5">
          <span className="hidden sm:inline-flex" aria-hidden="true">
            <span className="h-3.5 w-3.5 rounded-[4px] border border-[#CBD5E1] bg-white" />
          </span>
          <span>Contact</span>
          <span className="hidden sm:block">Email</span>
          <span>Intent</span>
          <span className="text-right sm:text-left">Tag</span>
        </div>

        <div className="divide-y divide-[#F1F5F9]">
          <AnimatePresence initial={false}>
            {visibleRows.map((row, idx) => {
              const isNew = row.handle === NEW_CONTACT.handle;
              const checked = rowsSelected && idx < 3;
              return (
                <motion.div
                  key={row.handle}
                  layout={!prefersReducedMotion}
                  initial={
                    prefersReducedMotion
                      ? false
                      : { opacity: 0, y: -14, backgroundColor: "#EFF6FF" }
                  }
                  animate={{
                    opacity: 1,
                    y: 0,
                    backgroundColor: checked
                      ? "#F4F8FF"
                      : isNew && stage === 1
                        ? "#EFF6FF"
                        : "#FFFFFF",
                  }}
                  transition={{
                    type: "spring",
                    stiffness: 340,
                    damping: 28,
                    backgroundColor: { duration: 0.4 },
                  }}
                  className="grid grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)_auto] items-center gap-2 px-3 py-2.5 text-[11px] sm:grid-cols-[24px_minmax(0,1.25fr)_minmax(0,1.25fr)_68px_78px] sm:px-3.5"
                >
                  <span className="hidden sm:inline-flex">
                    <span
                      className={cn(
                        "flex h-3.5 w-3.5 items-center justify-center rounded-[4px] border transition-colors",
                        checked
                          ? "border-[#1D4ED8] bg-[#1D4ED8] text-white"
                          : "border-[#CBD5E1] bg-white"
                      )}
                    >
                      {checked && <Check className="h-2.5 w-2.5" weight="bold" />}
                    </span>
                  </span>

                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <p className="truncate font-semibold text-[#0B0D12]">
                        {row.handle}
                      </p>
                      {isNew && (
                        <span className="shrink-0 rounded-full bg-[#1D4ED8] px-1.5 py-0.5 text-[8.5px] font-bold text-white">
                          New
                        </span>
                      )}
                    </div>
                    <p className="truncate text-[10px] text-[#64748B]">{row.name}</p>
                  </div>

                  <p className="hidden truncate text-[10.5px] text-[#475569] sm:block">
                    {row.email}
                  </p>

                  <span className="inline-flex items-center gap-1.5 text-[10.5px] font-medium capitalize text-[#0B0D12]">
                    <span
                      aria-hidden="true"
                      className={cn(
                        "h-2 w-2 shrink-0 rounded-full",
                        row.intent === "hot" ? "bg-[#0B0D12]" : "bg-[#1D4ED8]"
                      )}
                    />
                    {row.intent}
                  </span>

                  <span className="justify-self-end rounded-full border border-[#DCE6F7] bg-[#F4F8FF] px-2 py-0.5 font-mono text-[9.5px] font-semibold text-[#1D4ED8] sm:justify-self-start">
                    {row.tag}
                  </span>
                </motion.div>
              );
            })}
          </AnimatePresence>
        </div>
      </div>

      {/* Real Bottom-Right Export Toast */}
      <AnimatePresence>
        {isExported && (
          <motion.div
            initial={prefersReducedMotion ? { opacity: 1 } : { opacity: 0, y: 14, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: 8, scale: 0.97 }}
            transition={{ duration: 0.24, ease: EDITORIAL_EASE }}
            className="absolute bottom-2 right-2 z-20 flex max-w-[290px] items-start gap-2.5 rounded-2xl border border-[#E4E7EC] bg-white px-3.5 py-2.5 text-[11px] text-[#0B0D12] shadow-[0_14px_36px_rgba(11,13,18,0.16)] sm:bottom-3 sm:right-3"
          >
            <CheckCircle weight="fill" className="mt-0.5 h-4 w-4 shrink-0 text-[#1D4ED8]" />
            <div className="min-w-0 leading-snug">
              <p className="font-semibold text-[#0B0D12] tabular-nums">
                Exported 1,285 contacts (contacts.csv)
              </p>
              <p className="mt-0.5 text-[10px] font-medium text-[#1D4ED8]">
                Unlimited contacts · Ready for your CRM
              </p>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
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
            <div className="min-h-[490px] flex-1 p-4 sm:min-h-[530px] sm:p-5">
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
                  {currentScene.id === "contacts" && (
                    <ContactsScene
                      active={sceneIdx === 3}
                      playing={isPlaying}
                      onUserInteract={handleUserInteract}
                    />
                  )}
                  {currentScene.id === "analytics" && (
                    <AnalyticsScene active={sceneIdx === 4} />
                  )}
                </motion.div>
              </AnimatePresence>
            </div>

            {/* Compact footer strip */}
            <div className="flex items-center justify-between border-t border-[#E4E7EC] bg-[#F8FAFC]/70 px-4 py-2.5 text-[11px] text-[#525866] sm:px-6">
              <div className="flex items-center gap-1.5" role="tablist" aria-label="Dashboard showcase slides">
                {SCENES.map((scene, idx) => {
                  const active = sceneIdx === idx;
                  return (
                    <button
                      key={scene.id}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      aria-label={`View ${scene.label}`}
                      onClick={() => handleSelectScene(idx)}
                      className={cn(
                        "h-1.5 rounded-full transition-all duration-300",
                        active ? "w-5 bg-[#1D4ED8]" : "w-1.5 bg-[#CBD5E1] hover:bg-[#93C5FD]"
                      )}
                    />
                  );
                })}
              </div>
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
