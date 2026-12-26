"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import {
  ArrowLeft,
  ArrowRight,
  CalendarBlank,
  ChatCircleDots,
  Check,
  Copy,
  FilmSlate,
  HandPalm,
  Robot,
  Sparkle,
  TerminalWindow,
  X,
} from "@phosphor-icons/react";
import { InboxHogLogo } from "@/components/landing/InboxHogLogo";
import { AnimatedBeam } from "@/components/ui/animated-beam";
import {
  isTopOverlay,
  popOverlay,
  pushOverlay,
} from "@/components/ui/overlay-stack";
import { cn } from "@/lib/utils";
import { notifyDashboard } from "./DashboardNotifications";

type TourStepId = "automation" | "calendar" | "ai" | "agents";

const TOUR_STEPS: Array<{
  id: TourStepId;
  title: string;
  short: string;
  subtitle: string;
  ctaLabel: string;
  ctaHref: string;
  icon: typeof ChatCircleDots;
}> = [
  {
    id: "automation",
    title: "Comment → Instant DM",
    short: "Automations",
    subtitle: "Tap a keyword to preview how a Reel comment becomes a public reply and DM thread.",
    ctaLabel: "Open Automations",
    ctaHref: "/dashboard/schedule",
    icon: ChatCircleDots,
  },
  {
    id: "calendar",
    title: "Visual Reel Calendar",
    short: "Calendar",
    subtitle: "Click any open day below to schedule a Reel with an attached Comment-to-DM rule.",
    ctaLabel: "Open Calendar",
    ctaHref: "/dashboard/schedule?tab=calendar",
    icon: CalendarBlank,
  },
  {
    id: "ai",
    title: "InboxHog AI & Takeover",
    short: "InboxHog AI",
    subtitle: "Generate a grounded reply from your FAQs, approve it, or switch to human takeover.",
    ctaLabel: "Open InboxHog AI",
    ctaHref: "/dashboard/ai",
    icon: Robot,
  },
  {
    id: "agents",
    title: "Agent Connect & MCP",
    short: "Agents",
    subtitle: "Connect Claude, ChatGPT, or the CLI to schedule Reels and manage leads from a prompt.",
    ctaLabel: "Open Agent Connect",
    ctaHref: "/dashboard/agents",
    icon: TerminalWindow,
  },
];

const KEYWORD_DEMOS = {
  GUIDE: {
    comment: "GUIDE please!",
    publicReply: "Check your DMs — just sent the guide.",
    dmIntro: "Hey! Thanks for commenting GUIDE. Tap below to unlock the checklist.",
    button: "Send me the checklist",
    dmFollowUp: "Sent! Here's your link: yourbrand.com/guide",
  },
  PRICE: {
    comment: "PRICE?",
    publicReply: "Dropped our plans in your inbox.",
    dmIntro: "Hi! Plans start at \$29/mo with unlimited contacts. Want the full breakdown?",
    button: "View plans",
    dmFollowUp: "Here you go: yourbrand.com/pricing",
  },
  LINK: {
    comment: "LINK!",
    publicReply: "Just sent the link over to your DMs.",
    dmIntro: "Here's the link from today's Reel. Let me know if you have any questions.",
    button: "Open link",
    dmFollowUp: "Unlocked! Check yourbrand.com/offer",
  },
} as const;

const MINI_DAYS = [
  { key: "mon", label: "Mon", date: "12" },
  { key: "tue", label: "Tue", date: "13" },
  { key: "wed", label: "Wed", date: "14" },
  { key: "thu", label: "Thu", date: "15" },
  { key: "fri", label: "Fri", date: "16" },
  { key: "sat", label: "Sat", date: "17" },
  { key: "sun", label: "Sun", date: "18" },
];

const AGENT_PROMPTS = {
  claude: {
    name: "Claude",
    logo: "/logos/claude.webp",
    prompt:
      "Schedule my launch Reel for tomorrow at 6 PM and attach the GUIDE comment-to-DM automation.",
    result: "Queued Launch-Reel-01.mp4 · Wed 6:00 PM · Trigger: GUIDE",
  },
  chatgpt: {
    name: "ChatGPT",
    logo: "/logos/chatgpt.webp",
    prompt:
      "Pull my top 5 hot leads from this week and draft short, friendly DM follow-ups.",
    result: "Fetched 5 hot leads · 5 safe drafts ready in Inbox",
  },
  cli: {
    name: "CLI",
    logo: null,
    prompt:
      'npx inboxhog reels:schedule --file ./launch.mp4 --at "2026-12-27T18:00:00+05:30"',
    result: "Uploaded to R2 · Scheduled job queued via QStash",
  },
} as const;

function AutomationDemoPane() {
  const [keyword, setKeyword] = useState<keyof typeof KEYWORD_DEMOS>("GUIDE");
  const [buttonTapped, setButtonTapped] = useState(false);
  const demo = KEYWORD_DEMOS[keyword];

  const selectKeyword = (kw: keyof typeof KEYWORD_DEMOS) => {
    setKeyword(kw);
    setButtonTapped(false);
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-xs font-medium text-[#667085]">Try keyword:</span>
        {(Object.keys(KEYWORD_DEMOS) as Array<keyof typeof KEYWORD_DEMOS>).map((kw) => (
          <button
            key={kw}
            type="button"
            onClick={() => selectKeyword(kw)}
            className={cn(
              "rounded-full border px-3.5 py-1 text-xs font-semibold transition-all active:scale-[0.96]",
              keyword === kw
                ? "border-[#1D4ED8] bg-[#1D4ED8] text-white shadow-[0_6px_14px_-6px_rgba(29,78,216,0.45)]"
                : "border-[#E4E7EC] bg-white text-[#344054] hover:border-[#BFDBFE] hover:text-[#1D4ED8]"
            )}
          >
            {kw}
          </button>
        ))}
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        {/* Reel comment side */}
        <div className="rounded-2xl border border-[#E4E7EC] bg-[#F8FAFC] p-4 shadow-[0_8px_20px_-14px_rgba(11,13,18,0.12)]">
          <div className="flex items-center gap-2.5 border-b border-[#E4E7EC] pb-3">
            <img
              src="/logos/instagram.webp"
              alt="Instagram"
              className="h-7 w-7 rounded-lg object-cover"
            />
            <div className="min-w-0">
              <p className="truncate text-xs font-semibold text-[#0B0D12]">
                Reel Comment Thread
              </p>
              <p className="text-[11px] text-[#667085]">Keyword trigger: {keyword}</p>
            </div>
          </div>

          <div className="mt-3.5 space-y-3 text-xs">
            <div className="rounded-xl border border-[#E4E7EC] bg-white p-3">
              <p className="font-semibold text-[#0B0D12]">@maya.creates</p>
              <p className="mt-0.5 text-[#475467]">{demo.comment}</p>
            </div>
            <motion.div
              key={`pub-${keyword}`}
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.2, ease: [0.23, 1, 0.32, 1] }}
              className="ml-4 rounded-xl border border-[#DBEAFE] bg-[#EFF6FF] p-3"
            >
              <p className="text-[11px] font-semibold text-[#1D4ED8]">
                Auto public reply · 4s later
              </p>
              <p className="mt-0.5 text-[#0B0D12]">{demo.publicReply}</p>
            </motion.div>
          </div>
        </div>

        {/* DM side */}
        <div className="rounded-2xl border border-[#E4E7EC] bg-white p-4 shadow-[0_12px_28px_-16px_rgba(11,13,18,0.14)]">
          <div className="flex items-center justify-between border-b border-[#F2F4F7] pb-3">
            <p className="text-xs font-semibold text-[#0B0D12]">Instagram DM</p>
            <span className="rounded-full bg-[#EFF6FF] px-2 py-0.5 text-[10px] font-semibold text-[#1D4ED8]">
              24h window open
            </span>
          </div>

          <div className="mt-3.5 space-y-2.5 text-xs">
            <motion.div
              key={`dm-${keyword}`}
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.22, ease: [0.23, 1, 0.32, 1] }}
              className="rounded-2xl rounded-tl-md bg-[#F2F4F7] p-3 text-[#0B0D12]"
            >
              <p className="leading-relaxed">{demo.dmIntro}</p>
              <button
                type="button"
                onClick={() => setButtonTapped(true)}
                className={cn(
                  "mt-2.5 flex w-full items-center justify-center rounded-xl border px-3 py-2 text-xs font-semibold transition-all active:scale-[0.97]",
                  buttonTapped
                    ? "border-[#1D4ED8] bg-[#EFF6FF] text-[#1D4ED8]"
                    : "border-[#D0D5DD] bg-white text-[#1D4ED8] hover:border-[#1D4ED8]"
                )}
              >
                {buttonTapped ? "Button tapped ✓" : demo.button}
              </button>
            </motion.div>

            <AnimatePresence>
              {buttonTapped && (
                <motion.div
                  initial={{ opacity: 0, y: 6, scale: 0.98 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 0.18, ease: [0.23, 1, 0.32, 1] }}
                  className="rounded-2xl rounded-tl-md bg-[#1D4ED8] p-3 text-white shadow-[0_8px_18px_-8px_rgba(29,78,216,0.5)]"
                >
                  {demo.dmFollowUp}
                </motion.div>
              )}
            </AnimatePresence>
            {!buttonTapped && (
              <p className="text-center text-[11px] text-[#667085]">
                Tap the DM button above to test the next step.
              </p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

function CalendarDemoPane() {
  const [scheduledDay, setScheduledDay] = useState("wed");
  const selected = MINI_DAYS.find((d) => d.key === scheduledDay) ?? MINI_DAYS[2];

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[#DBEAFE] bg-[#EFF6FF] px-4 py-3 text-xs">
        <div className="flex items-center gap-2.5">
          <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-white text-[#1D4ED8] shadow-[0_2px_8px_rgba(29,78,216,0.12)]">
            <FilmSlate className="h-4 w-4" weight="fill" />
          </span>
          <div>
            <p className="font-semibold text-[#0B0D12]">Launch-Reel-01.mp4</p>
            <p className="text-[11px] text-[#475467]">
              Scheduled for {selected.label} {selected.date} · 6:00 PM · Auto-DM attached (GUIDE)
            </p>
          </div>
        </div>
        <span className="rounded-full bg-white px-2.5 py-0.5 text-[10.5px] font-semibold text-[#1D4ED8]">
          Click a day to move
        </span>
      </div>

      <div className="grid grid-cols-7 gap-2">
        {MINI_DAYS.map((day) => {
          const isActive = day.key === scheduledDay;
          return (
            <button
              key={day.key}
              type="button"
              onClick={() => setScheduledDay(day.key)}
              className={cn(
                "flex min-h-[108px] flex-col justify-between rounded-2xl border p-2.5 text-left transition-all duration-150 active:scale-[0.97]",
                isActive
                  ? "border-[#1D4ED8] bg-white shadow-[0_12px_28px_-14px_rgba(29,78,216,0.35)] ring-1 ring-[#1D4ED8]/20"
                  : "border-[#E4E7EC] bg-[#F8FAFC] hover:border-[#BFDBFE] hover:bg-white"
              )}
            >
              <div className="flex items-center justify-between text-[11px]">
                <span className="font-medium text-[#667085]">{day.label}</span>
                <span
                  className={cn(
                    "font-semibold tabular-nums",
                    isActive ? "text-[#1D4ED8]" : "text-[#0B0D12]"
                  )}
                >
                  {day.date}
                </span>
              </div>

              {isActive ? (
                <motion.div
                  layoutId="tour-calendar-chip"
                  transition={{ type: "spring", stiffness: 420, damping: 32 }}
                  className="rounded-xl bg-[#1D4ED8] p-2 text-[10px] font-semibold text-white shadow-[0_6px_14px_-6px_rgba(29,78,216,0.5)]"
                >
                  <span className="block truncate">Launch Reel</span>
                  <span className="mt-0.5 block font-normal text-white/85">6:00 PM</span>
                </motion.div>
              ) : (
                <span className="text-[10px] font-medium text-[#98A2B3]">
                  Open slot
                </span>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}

function AiDemoPane() {
  const [stage, setStage] = useState<"idle" | "drafted" | "sent" | "paused">("idle");

  return (
    <div className="space-y-4">
      <div className="rounded-2xl border border-[#E4E7EC] bg-[#F8FAFC] p-4 shadow-[0_10px_24px_-16px_rgba(11,13,18,0.12)]">
        <div className="flex items-center justify-between border-b border-[#E4E7EC] pb-3">
          <div className="flex items-center gap-2">
            <span className="flex h-7 w-7 items-center justify-center rounded-full bg-[#0B0D12] text-[10px] font-semibold text-white">
              AR
            </span>
            <div>
              <p className="text-xs font-semibold text-[#0B0D12]">@arjun.studio</p>
              <p className="text-[10.5px] text-[#667085]">Asked 1m ago</p>
            </div>
          </div>
          <span
            className={cn(
              "rounded-full px-2.5 py-0.5 text-[10.5px] font-semibold",
              stage === "paused"
                ? "bg-[#F2F4F7] text-[#344054]"
                : "bg-[#EFF6FF] text-[#1D4ED8]"
            )}
          >
            {stage === "paused" ? "AI paused · Human owns chat" : "AI Copilot ready"}
          </span>
        </div>

        <div className="mt-4 space-y-3 text-xs">
          <div className="max-w-[82%] rounded-2xl rounded-tl-md border border-[#E4E7EC] bg-white px-3.5 py-2.5 text-[#0B0D12]">
            &ldquo;Do you support agencies managing 5 Instagram accounts?&rdquo;
          </div>

          <AnimatePresence mode="wait">
            {stage === "drafted" && (
              <motion.div
                key="draft"
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0 }}
                className="ml-auto max-w-[88%] rounded-2xl rounded-tr-md border border-[#BFDBFE] bg-[#EFF6FF] p-3.5 text-[#0B0D12]"
              >
                <p className="flex items-center gap-1.5 text-[10.5px] font-semibold text-[#1D4ED8]">
                  <Sparkle className="h-3 w-3" weight="fill" />
                  Draft grounded in Pricing FAQ
                </p>
                <p className="mt-1 leading-relaxed">
                  Yes! Our Agency plan supports multi-account workspaces with team roles, flat pricing, and zero per-contact fees. Happy to send the link if you&apos;d like.
                </p>
              </motion.div>
            )}

            {stage === "sent" && (
              <motion.div
                key="sent"
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0 }}
                className="ml-auto max-w-[88%] rounded-2xl rounded-tr-md bg-[#1D4ED8] p-3.5 text-white shadow-[0_8px_20px_-8px_rgba(29,78,216,0.5)]"
              >
                <p className="text-[10.5px] font-medium text-white/85">Sent just now ✓</p>
                <p className="mt-1 leading-relaxed">
                  Yes! Our Agency plan supports multi-account workspaces with team roles, flat pricing, and zero per-contact fees.
                </p>
              </motion.div>
            )}

            {stage === "paused" && (
              <motion.div
                key="paused"
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0 }}
                className="rounded-xl border border-[#E4E7EC] bg-white px-3.5 py-2.5 text-[#475467]"
              >
                Automated replies are paused for this contact. You can type a personal reply anytime inside Inbox.
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => setStage("drafted")}
          className="inline-flex h-9 items-center gap-1.5 rounded-full bg-[#1D4ED8] px-4 text-xs font-semibold text-white shadow-[0_6px_16px_-6px_rgba(29,78,216,0.45)] transition-all hover:bg-[#1E40AF] active:scale-[0.97]"
        >
          <Sparkle className="h-3.5 w-3.5" weight="fill" />
          Generate AI draft
        </button>
        <button
          type="button"
          onClick={() => setStage("sent")}
          className="inline-flex h-9 items-center gap-1.5 rounded-full border border-[#DBEAFE] bg-[#EFF6FF] px-4 text-xs font-semibold text-[#1D4ED8] transition-all hover:bg-[#1D4ED8] hover:text-white active:scale-[0.97]"
        >
          <Check className="h-3.5 w-3.5" weight="bold" />
          Approve &amp; send
        </button>
        <button
          type="button"
          onClick={() => setStage("paused")}
          className="inline-flex h-9 items-center gap-1.5 rounded-full border border-[#E4E7EC] bg-white px-4 text-xs font-medium text-[#344054] transition-all hover:bg-[#F8F9FB] active:scale-[0.97]"
        >
          <HandPalm className="h-3.5 w-3.5" />
          Pause AI (take over)
        </button>
      </div>
    </div>
  );
}

function AgentsDemoPane() {
  const [agent, setAgent] = useState<keyof typeof AGENT_PROMPTS>("claude");
  const [copied, setCopied] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const leftRef = useRef<HTMLDivElement>(null);
  const midRef = useRef<HTMLDivElement>(null);
  const rightRef = useRef<HTMLDivElement>(null);
  const current = AGENT_PROMPTS[agent];

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(current.prompt);
      setCopied(true);
      notifyDashboard({ message: "Prompt copied — paste it into your AI agent.", tone: "success" });
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // Ignore clipboard permission errors
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        {(Object.keys(AGENT_PROMPTS) as Array<keyof typeof AGENT_PROMPTS>).map((key) => {
          const item = AGENT_PROMPTS[key];
          return (
            <button
              key={key}
              type="button"
              onClick={() => {
                setAgent(key);
                setCopied(false);
              }}
              className={cn(
                "inline-flex items-center gap-2 rounded-full border px-3.5 py-1.5 text-xs font-semibold transition-all active:scale-[0.97]",
                agent === key
                  ? "border-[#1D4ED8] bg-[#EFF6FF] text-[#1D4ED8]"
                  : "border-[#E4E7EC] bg-white text-[#475467] hover:text-[#0B0D12]"
              )}
            >
              {item.logo ? (
                <img src={item.logo} alt={item.name} className="h-4 w-4 rounded-sm object-contain" />
              ) : (
                <TerminalWindow className="h-3.5 w-3.5" weight="bold" />
              )}
              {item.name}
            </button>
          );
        })}
      </div>

      {/* Animated Beam Flow */}
      <div
        ref={containerRef}
        className="relative flex items-center justify-between rounded-2xl border border-[#DBEAFE]/80 bg-gradient-to-b from-[#EFF6FF]/80 to-[#F8FAFC] px-6 py-6 sm:px-12"
      >
        <div
          ref={leftRef}
          className="relative z-10 flex h-12 w-12 items-center justify-center rounded-2xl border border-[#E4E7EC] bg-white shadow-[0_8px_20px_-10px_rgba(11,13,18,0.18)]"
        >
          {current.logo ? (
            <img src={current.logo} alt={current.name} className="h-6 w-6 object-contain" />
          ) : (
            <TerminalWindow className="h-5 w-5 text-[#0B0D12]" weight="bold" />
          )}
        </div>

        <div
          ref={midRef}
          className="relative z-10 flex h-14 w-14 items-center justify-center rounded-2xl border border-[#BFDBFE] bg-white shadow-[0_12px_26px_-10px_rgba(29,78,216,0.3)]"
        >
          <InboxHogLogo size={30} withWordmark={false} />
        </div>

        <div
          ref={rightRef}
          className="relative z-10 flex h-12 w-12 items-center justify-center overflow-hidden rounded-2xl border border-[#E4E7EC] bg-white shadow-[0_8px_20px_-10px_rgba(11,13,18,0.18)]"
        >
          <img
            src="/logos/instagram.webp"
            alt="Instagram"
            className="h-full w-full object-cover"
          />
        </div>

        <AnimatedBeam
          containerRef={containerRef}
          fromRef={leftRef}
          toRef={midRef}
          duration={2}
          repeatDelay={0.4}
          pathColor="#BFDBFE"
          gradientStartColor="#93C5FD"
          gradientStopColor="#1D4ED8"
        />
        <AnimatedBeam
          containerRef={containerRef}
          fromRef={midRef}
          toRef={rightRef}
          duration={2}
          delay={0.5}
          repeatDelay={0.4}
          pathColor="#BFDBFE"
          gradientStartColor="#60A5FA"
          gradientStopColor="#1D4ED8"
        />
      </div>

      {/* Prompt recipe */}
      <div className="rounded-2xl border border-[#E4E7EC] bg-white p-4 shadow-[0_8px_22px_-16px_rgba(11,13,18,0.12)]">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="text-[11px] font-medium text-[#667085]">
              Example {current.name} prompt
            </p>
            <p
              className={cn(
                "mt-1 text-xs leading-relaxed text-[#0B0D12]",
                agent === "cli" && "font-mono text-[11.5px]"
              )}
            >
              {current.prompt}
            </p>
          </div>
          <button
            type="button"
            onClick={() => void handleCopy()}
            className={cn(
              "inline-flex h-8 shrink-0 items-center gap-1.5 rounded-full border px-3 text-[11px] font-semibold transition-all active:scale-[0.96]",
              copied
                ? "border-[#1D4ED8] bg-[#EFF6FF] text-[#1D4ED8]"
                : "border-[#E4E7EC] bg-[#F8FAFC] text-[#344054] hover:border-[#BFDBFE] hover:text-[#1D4ED8]"
            )}
          >
            {copied ? <Check className="h-3.5 w-3.5" weight="bold" /> : <Copy className="h-3.5 w-3.5" />}
            {copied ? "Copied" : "Copy"}
          </button>
        </div>
        <p className="mt-3 border-t border-[#F2F4F7] pt-2.5 text-[11px] font-medium text-[#1D4ED8]">
          Result → {current.result}
        </p>
      </div>
    </div>
  );
}

export function DashboardTourModal({
  open,
  onClose,
  initialStep,
}: {
  open: boolean;
  onClose: () => void;
  initialStep?: TourStepId;
}) {
  const prefersReducedMotion = Boolean(useReducedMotion());
  const [stepIdx, setStepIdx] = useState(0);
  const overlayIdRef = useRef(Symbol("dashboard-tour-modal"));
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    if (!open) return;
    if (initialStep) {
      const targetIdx = TOUR_STEPS.findIndex((s) => s.id === initialStep);
      if (targetIdx >= 0) setStepIdx(targetIdx);
    }
    const id = overlayIdRef.current;
    pushOverlay(id);
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && isTopOverlay(id)) {
        onCloseRef.current();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      popOverlay(id);
    };
  }, [open, initialStep]);

  const activeStep = TOUR_STEPS[stepIdx] ?? TOUR_STEPS[0];
  const progressPct = Math.round(((stepIdx + 1) / TOUR_STEPS.length) * 100);

  return (
    <AnimatePresence>
      {open && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="dashboard-tour-title"
          className="fixed inset-0 z-[80] flex items-center justify-center p-3 sm:p-5"
        >
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: prefersReducedMotion ? 0 : 0.16 }}
            onClick={onClose}
            className="fixed inset-0 bg-[#0B0D12]/40 backdrop-blur-[3px]"
          />

          <motion.div
            initial={
              prefersReducedMotion
                ? { opacity: 0 }
                : { opacity: 0, scale: 0.96, y: 12 }
            }
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={
              prefersReducedMotion
                ? { opacity: 0 }
                : { opacity: 0, scale: 0.97, y: 8 }
            }
            transition={{ duration: 0.22, ease: [0.23, 1, 0.32, 1] }}
            className="relative z-10 flex max-h-[90dvh] w-full max-w-[920px] flex-col overflow-hidden rounded-[26px] border border-[#E4E7EC] bg-white shadow-[0_32px_90px_-24px_rgba(11,13,18,0.34)] md:flex-row"
          >
            {/* Left Step Rail */}
            <aside className="flex shrink-0 flex-col border-b border-[#E4E7EC] bg-[#F8FAFC] p-4 md:w-[230px] md:border-b-0 md:border-r md:p-5">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <InboxHogLogo size={22} withWordmark={false} />
                  <span className="font-display text-sm font-semibold text-[#0B0D12]">
                    Interactive tour
                  </span>
                </div>
                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Close walkthrough"
                  className="flex h-7 w-7 items-center justify-center rounded-full text-[#667085] hover:bg-white hover:text-[#0B0D12] md:hidden"
                >
                  <X className="h-4 w-4" weight="bold" />
                </button>
              </div>

              <div className="mt-4 flex gap-1.5 overflow-x-auto md:flex-col md:overflow-visible">
                {TOUR_STEPS.map((step, i) => {
                  const Icon = step.icon;
                  const active = i === stepIdx;
                  return (
                    <button
                      key={step.id}
                      type="button"
                      onClick={() => setStepIdx(i)}
                      className={cn(
                        "flex shrink-0 items-center gap-2.5 rounded-xl px-3 py-2.5 text-left text-xs font-medium transition-all active:scale-[0.98]",
                        active
                          ? "bg-white font-semibold text-[#1D4ED8] shadow-[0_4px_12px_-6px_rgba(11,13,18,0.14)] ring-1 ring-[#DBEAFE]"
                          : "text-[#525866] hover:bg-white/70 hover:text-[#0B0D12]"
                      )}
                    >
                      <Icon
                        className={cn(
                          "h-4 w-4 shrink-0",
                          active ? "text-[#1D4ED8]" : "text-[#667085]"
                        )}
                        weight={active ? "fill" : "regular"}
                      />
                      <span className="whitespace-nowrap">{step.short}</span>
                    </button>
                  );
                })}
              </div>

              <div className="mt-auto hidden pt-6 md:block">
                <div className="flex items-center justify-between text-[11px] font-medium text-[#667085] tabular-nums">
                  <span>Progress</span>
                  <span>{progressPct}%</span>
                </div>
                <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-[#E4E7EC]">
                  <div
                    className="h-full rounded-full bg-[#1D4ED8] transition-all duration-300"
                    style={{ width: `${progressPct}%` }}
                  />
                </div>
              </div>
            </aside>

            {/* Right Interactive Stage */}
            <div className="flex min-w-0 flex-1 flex-col overflow-hidden">
              <div className="flex items-start justify-between gap-4 border-b border-[#F2F4F7] px-5 py-4 sm:px-6">
                <div>
                  <h2
                    id="dashboard-tour-title"
                    className="font-display text-lg font-semibold tracking-[-0.02em] text-[#0B0D12]"
                  >
                    {activeStep.title}
                  </h2>
                  <p className="mt-0.5 text-xs leading-relaxed text-[#525866]">
                    {activeStep.subtitle}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Close walkthrough"
                  className="hidden h-8 w-8 shrink-0 items-center justify-center rounded-full border border-[#E4E7EC] bg-white text-[#667085] transition-colors hover:bg-[#F8F9FB] hover:text-[#0B0D12] md:flex"
                >
                  <X className="h-4 w-4" weight="bold" />
                </button>
              </div>

              <div className="min-h-0 flex-1 overflow-y-auto p-5 sm:p-6">
                <AnimatePresence mode="wait">
                  <motion.div
                    key={activeStep.id}
                    initial={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: -6 }}
                    transition={{ duration: 0.18, ease: [0.23, 1, 0.32, 1] }}
                  >
                    {activeStep.id === "automation" && <AutomationDemoPane />}
                    {activeStep.id === "calendar" && <CalendarDemoPane />}
                    {activeStep.id === "ai" && <AiDemoPane />}
                    {activeStep.id === "agents" && <AgentsDemoPane />}
                  </motion.div>
                </AnimatePresence>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#F2F4F7] bg-[#FAFAFB] px-5 py-3.5 sm:px-6">
                <Link
                  href={activeStep.ctaHref}
                  onClick={onClose}
                  className="text-xs font-semibold text-[#1D4ED8] hover:underline"
                >
                  {activeStep.ctaLabel} →
                </Link>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={stepIdx === 0}
                    onClick={() => setStepIdx((i) => Math.max(0, i - 1))}
                    className="inline-flex h-8 items-center gap-1 rounded-full border border-[#E4E7EC] bg-white px-3.5 text-xs font-medium text-[#344054] transition-colors hover:bg-[#F8F9FB] disabled:opacity-40"
                  >
                    <ArrowLeft className="h-3 w-3" />
                    Back
                  </button>
                  {stepIdx < TOUR_STEPS.length - 1 ? (
                    <button
                      type="button"
                      onClick={() => setStepIdx((i) => Math.min(TOUR_STEPS.length - 1, i + 1))}
                      className="inline-flex h-8 items-center gap-1 rounded-full bg-[#1D4ED8] px-4 text-xs font-semibold text-white transition-all hover:bg-[#1E40AF] active:scale-[0.97]"
                    >
                      Next
                      <ArrowRight className="h-3 w-3" weight="bold" />
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={onClose}
                      className="inline-flex h-8 items-center gap-1 rounded-full bg-[#0B0D12] px-4 text-xs font-semibold text-white transition-all hover:bg-[#1D4ED8] active:scale-[0.97]"
                    >
                      Done
                    </button>
                  )}
                </div>
              </div>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
