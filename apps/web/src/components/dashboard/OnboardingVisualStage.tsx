"use client";

import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import {
  ArrowRight,
  CalendarBlank,
  ChatCircleDots,
  ChatCircleText,
  Check,
  Clock,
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

const MINI_DAYS = [
  { day: "Mon", date: "12" },
  { day: "Tue", date: "13" },
  { day: "Wed", date: "14" },
  { day: "Thu", date: "15" },
  { day: "Fri", date: "16" },
  { day: "Sat", date: "17" },
  { day: "Sun", date: "18" },
] as const;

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
                <div className="space-y-4">
                  <div className="rounded-2xl border border-[#E4E7EC] bg-white p-5 shadow-[0_10px_28px_-14px_rgba(11,13,18,0.12)]">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <CalendarBlank className="h-4 w-4 text-[#1D4ED8]" weight="duotone" />
                        <span className="font-display text-xs font-semibold text-[#0B0D12]">
                          Weekly Reel calendar
                        </span>
                      </div>
                      <span className="inline-flex items-center gap-1 rounded-full bg-[#EFF6FF] px-2.5 py-0.5 text-[10.5px] font-semibold text-[#1D4ED8]">
                        <Clock className="h-3 w-3" weight="bold" />
                        Local timezone
                      </span>
                    </div>

                    <div className="mt-4 grid grid-cols-7 gap-1.5">
                      {MINI_DAYS.map((slot, idx) => {
                        const isTarget = idx === 3;
                        const hasSecondary = idx === 1 || idx === 5;
                        return (
                          <div
                            key={slot.day}
                            className={cn(
                              "flex h-20 flex-col items-center justify-between rounded-xl border p-1.5 transition-colors",
                              isTarget
                                ? "border-[#1D4ED8] bg-[#EFF6FF]"
                                : "border-[#EAECEF] bg-[#F8FAFC]"
                            )}
                          >
                            <div className="text-center">
                              <p className="text-[10px] font-medium text-[#475467]">
                                {slot.day}
                              </p>
                              <p
                                className={cn(
                                  "text-[11px] font-semibold tabular-nums",
                                  isTarget ? "text-[#1D4ED8]" : "text-[#0B0D12]"
                                )}
                              >
                                {slot.date}
                              </p>
                            </div>
                            {isTarget ? (
                              <motion.div
                                initial={
                                  prefersReducedMotion
                                    ? false
                                    : { opacity: 0, y: -12, scale: 0.92 }
                                }
                                animate={{ opacity: 1, y: 0, scale: 1 }}
                                transition={{
                                  duration: 0.28,
                                  ease: [0.23, 1, 0.32, 1],
                                }}
                                className="flex h-7 w-full items-center justify-center rounded-md bg-[#1D4ED8] text-white"
                              >
                                <FilmSlate className="h-3.5 w-3.5" weight="fill" />
                              </motion.div>
                            ) : hasSecondary ? (
                              <span className="h-1.5 w-5 rounded-full bg-[#93C5FD]" />
                            ) : (
                              <span className="h-1.5 w-1.5 rounded-full bg-[#E4E7EC]" />
                            )}
                          </div>
                        );
                      })}
                    </div>

                    <div className="mt-4 flex items-center justify-between rounded-xl border border-[#DBEAFE] bg-[#F4F8FF] px-3.5 py-2.5 text-xs">
                      <div className="flex items-center gap-2">
                        <FilmSlate className="h-4 w-4 text-[#1D4ED8]" weight="fill" />
                        <span className="font-medium text-[#0B0D12]">
                          Launch_Reel.mp4
                        </span>
                      </div>
                      <span className="rounded-full bg-white px-2.5 py-0.5 text-[10.5px] font-semibold text-[#1D4ED8] ring-1 ring-[#BFDBFE]">
                        Queued &middot; Local timezone
                      </span>
                    </div>
                  </div>
                </div>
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
              className="rounded-2xl border border-[#DBEAFE] bg-white p-5 shadow-[0_14px_34px_-16px_rgba(29,78,216,0.22)]"
            >
              <div className="flex items-start justify-between gap-3 border-b border-[#F2F4F7] pb-4">
                <div className="flex min-w-0 items-center gap-3">
                  <InboxHogLogo size={36} withWordmark={false} />
                  <div className="min-w-0">
                    <p className="truncate font-display text-sm font-semibold text-[#0B0D12]">
                      {displayWorkspace}
                    </p>
                    <p className="text-xs text-[#475467]">Launch pass</p>
                  </div>
                </div>
                <span className="shrink-0 rounded-full bg-[#EFF6FF] px-2.5 py-1 text-[11px] font-semibold text-[#1D4ED8]">
                  {planLabel}
                </span>
              </div>

              <div className="mt-4 flex items-center justify-between gap-3 rounded-xl border border-[#E4E7EC] bg-[#F8FAFC] p-3">
                <div className="flex min-w-0 items-center gap-2.5">
                  <img
                    src="/logos/instagram.webp"
                    alt="Instagram"
                    className="h-8 w-8 shrink-0 rounded-lg object-cover"
                  />
                  <div className="min-w-0">
                    <p className="truncate text-xs font-semibold text-[#0B0D12]">
                      {cleanHandle ? `@${cleanHandle}` : "Instagram not linked yet"}
                    </p>
                    <p className="text-[11px] text-[#475467]">
                      {cleanHandle ? "Ready for automations" : "Connect anytime in Accounts"}
                    </p>
                  </div>
                </div>
                <span
                  className={cn(
                    "shrink-0 rounded-full px-2.5 py-0.5 text-[10.5px] font-semibold",
                    cleanHandle
                      ? "bg-[#EFF6FF] text-[#1D4ED8]"
                      : "bg-white text-[#475467] ring-1 ring-[#E4E7EC]"
                  )}
                >
                  {cleanHandle ? "Active" : "Pending"}
                </span>
              </div>

              <ul className="mt-4 space-y-2.5">
                {ACTIVE_CAPABILITIES.map((cap, idx) => {
                  const Icon = cap.icon;
                  return (
                    <motion.li
                      key={cap.label}
                      initial={prefersReducedMotion ? false : { opacity: 0, x: -6 }}
                      animate={{ opacity: 1, x: 0 }}
                      transition={{
                        delay: prefersReducedMotion ? 0 : idx * 0.06,
                        duration: 0.18,
                        ease: [0.23, 1, 0.32, 1],
                      }}
                      className="flex items-center justify-between gap-2 text-xs text-[#344054]"
                    >
                      <span className="flex items-center gap-2">
                        <Icon className="h-4 w-4 shrink-0 text-[#1D4ED8]" weight="duotone" />
                        <span>{cap.label}</span>
                      </span>
                      <span className="flex h-4.5 w-4.5 shrink-0 items-center justify-center rounded-full bg-[#EFF6FF] text-[#1D4ED8]">
                        <Check className="h-3 w-3" weight="bold" />
                      </span>
                    </motion.li>
                  );
                })}
              </ul>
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
