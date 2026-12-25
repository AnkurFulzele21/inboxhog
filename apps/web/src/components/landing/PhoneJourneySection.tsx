"use client";

import { useEffect, useRef, useState } from "react";
import {
  AnimatePresence,
  motion,
  useMotionValueEvent,
  useReducedMotion,
  useScroll,
  useSpring,
  useTransform,
} from "motion/react";
import {
  ArrowDown,
  ChatCircleDots,
  Check,
  CheckCircle,
  Clock,
  EnvelopeSimple,
  PaperPlaneTilt,
  Robot,
  ShieldCheck,
} from "@phosphor-icons/react";
import { cn } from "@/lib/utils";

const EDITORIAL_EASE: [number, number, number, number] = [0.22, 1, 0.36, 1];

interface WorkflowOption {
  id: number;
  label: string;
  viewIndex: 0 | 1 | 2 | 3;
  icon: typeof ChatCircleDots;
}

const WORKFLOW_OPTIONS: WorkflowOption[] = [
  { id: 0, label: "Comment → DM", viewIndex: 0, icon: ChatCircleDots },
  { id: 1, label: "Multi-Step Flows", viewIndex: 1, icon: ShieldCheck },
  { id: 2, label: "Capture CRM Leads", viewIndex: 2, icon: EnvelopeSimple },
  { id: 3, label: "Agent CLI & MCP", viewIndex: 3, icon: Robot },
];

/* ───────────────────── Realistic iPhone 16 Pro Shell ───────────────────── */
function Iphone16ProFrame({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "relative flex h-[540px] w-[280px] flex-col rounded-[46px] border-[6px] border-[#0F172A] bg-[#FBFDFE] ring-1 ring-[#334155]/30 shadow-[0_32px_80px_-14px_rgba(11,19,43,0.28)] sm:h-[580px] sm:w-[300px]",
        className
      )}
    >
      {/* Hardware Side Buttons */}
      <span
        aria-hidden="true"
        className="absolute -left-[8px] top-24 h-6 w-[2.5px] rounded-l-full bg-[#334155]"
      />
      <span
        aria-hidden="true"
        className="absolute -left-[8px] top-36 h-11 w-[2.5px] rounded-l-full bg-[#334155]"
      />
      <span
        aria-hidden="true"
        className="absolute -left-[8px] top-50 h-11 w-[2.5px] rounded-l-full bg-[#334155]"
      />
      <span
        aria-hidden="true"
        className="absolute -right-[8px] top-38 h-14 w-[2.5px] rounded-r-full bg-[#334155]"
      />

      <div className="flex h-full flex-col overflow-hidden rounded-[40px] bg-[#FBFDFE]">
        {/* iOS Status Bar + Dynamic Island */}
        <div className="relative flex h-10 shrink-0 items-center justify-between px-6 pt-1 text-[10.5px] font-semibold text-[#0B0D12]">
          <span className="tabular-nums">9:41</span>
          <div
            aria-hidden="true"
            className="absolute left-1/2 top-2 flex h-[22px] w-[82px] -translate-x-1/2 items-center justify-end rounded-full bg-[#0B0D12] pr-2"
          >
            <span className="h-2.5 w-2.5 rounded-full bg-[#1E293B] ring-1 ring-[#334155]/60" />
          </div>
          <div className="flex items-center gap-1" aria-hidden="true">
            <span className="text-[9.5px] font-bold tracking-tight">5G</span>
            <span className="inline-flex h-2.5 w-[18px] items-center rounded-[3px] border border-[#0B0D12]/60 p-[1px]">
              <span className="h-full w-3 rounded-[1px] bg-[#0B0D12]" />
            </span>
          </div>
        </div>

        {/* Active Screen */}
        <div className="min-h-0 flex-1 overflow-hidden">{children}</div>

        {/* Home Indicator */}
        <div className="flex h-5 shrink-0 items-center justify-center" aria-hidden="true">
          <span className="h-1 w-24 rounded-full bg-[#0B0D12]/20" />
        </div>
      </div>
    </div>
  );
}

/* ───────────────────── Screen 0: Reel → Lead Funnel Split ───────────────────── */
function PhoneScreenSplit() {
  return (
    <div className="flex h-full flex-col justify-between px-4 pb-3 pt-2 text-center">
      <div>
        <img
          src="/logos/inboxhog.webp"
          alt="InboxHog"
          className="mx-auto h-7 w-7 rounded-lg bg-white object-contain p-0.5 shadow-[0_2px_8px_rgba(11,19,43,0.1)] ring-1 ring-[#E4ECFA]"
        />
        <h4 className="font-editorial-serif mt-2 text-[1.5rem] leading-[1.06] text-[#0B0D12]">
          Give every Reel an automation
        </h4>
        <p className="mt-1 text-[0.7rem] text-[#525866]">
          Your categorized comment split
        </p>

        {/* Top Reel Published Node (Monid Cobalt Mist) */}
        <div className="mx-auto mt-4 inline-flex flex-col items-center rounded-xl border border-[#BFDBFE] bg-[#EFF6FF] px-5 py-2 text-[#1D4ED8] shadow-[0_4px_14px_-6px_rgba(29,78,216,0.22)]">
          <span className="text-[10px] font-medium text-[#1E40AF]">
            Reel Published
          </span>
          <span className="font-display text-sm font-bold tabular-nums text-[#0B0D12]">
            12,480 views
          </span>
        </div>

        {/* Smooth curved branching Cobalt SVG connectors */}
        <svg
          viewBox="0 0 220 44"
          fill="none"
          className="mx-auto h-11 w-full max-w-[220px]"
          aria-hidden="true"
        >
          <path
            d="M110 0V14C110 22 40 16 40 44"
            stroke="#93C5FD"
            strokeWidth="2.5"
            strokeLinecap="round"
          />
          <path d="M110 0V44" stroke="#3B82F6" strokeWidth="2.5" strokeLinecap="round" />
          <path
            d="M110 0V14C110 22 180 16 180 44"
            stroke="#1D4ED8"
            strokeWidth="2.5"
            strokeLinecap="round"
          />
          <circle cx="110" cy="18" r="7" fill="#1D4ED8" />
          <circle cx="110" cy="18" r="2.5" fill="#FFFFFF" />
        </svg>

        {/* 3 Vertical Cobalt Tinted Funnel Bars */}
        <div className="grid grid-cols-3 items-end gap-2">
          <div className="flex h-36 flex-col justify-between rounded-2xl border border-[#DBEAFE] bg-[#EFF6FF] p-2.5 text-[#1E40AF]">
            <span className="font-display text-[0.8rem] font-bold tabular-nums text-[#0B0D12]">
              418
            </span>
            <span className="text-[0.65rem] font-medium">Comments</span>
          </div>
          <div className="flex h-32 flex-col justify-between rounded-2xl border border-[#BFDBFE] bg-[#DBEAFE] p-2.5 text-[#1E40AF]">
            <span className="font-display text-[0.8rem] font-bold tabular-nums text-[#0B0D12]">
              392
            </span>
            <span className="text-[0.65rem] font-medium">Private DMs</span>
          </div>
          <div className="flex h-28 flex-col justify-between rounded-2xl bg-[#1D4ED8] p-2.5 text-white shadow-[0_8px_20px_-8px_rgba(29,78,216,0.45)]">
            <span className="font-display text-[0.8rem] font-bold tabular-nums">
              124
            </span>
            <span className="text-[0.65rem] font-medium text-white/90">Hot Leads</span>
          </div>
        </div>
      </div>

      <div className="mt-3 flex items-center justify-between border-t border-[#E4ECFA] pt-2.5 text-[0.65rem] text-[#525866]">
        <span>3–15s natural pacing</span>
        <span className="font-semibold text-[#1D4ED8]">24h safe</span>
      </div>
    </div>
  );
}

/* ───────────────────── Screen 1: Multi-Step Flow System ───────────────────── */
function PhoneScreenSystem() {
  return (
    <div className="flex h-full flex-col justify-between px-4 pb-3 pt-2 text-center">
      <div>
        <img
          src="/logos/inboxhog.webp"
          alt="InboxHog"
          className="mx-auto h-7 w-7 rounded-lg bg-white object-contain p-0.5 shadow-[0_2px_8px_rgba(11,19,43,0.1)] ring-1 ring-[#E4ECFA]"
        />
        <h4 className="font-editorial-serif mt-2 text-[1.5rem] leading-[1.06] text-[#0B0D12]">
          Give every Reel an automation
        </h4>
        <p className="mt-1 text-[0.7rem] text-[#525866]">
          Your multi-step DM flow
        </p>

        <div className="mt-4 space-y-2.5 text-left">
          <div className="rounded-2xl border border-[#E4ECFA] bg-[#F4F8FF] p-3">
            <div className="flex items-center justify-between">
              <span className="font-sans text-[11px] font-semibold text-[#1D4ED8]">
                01 · Trigger
              </span>
              <span className="rounded-full bg-white px-2 py-0.5 text-[0.6rem] font-semibold text-[#1D4ED8] ring-1 ring-[#DBEAFE]">
                Active
              </span>
            </div>
            <p className="mt-1 text-xs font-semibold text-[#0B0D12]">
              Comment &ldquo;GUIDE&rdquo;
            </p>
            <p className="mt-0.5 text-[0.66rem] text-[#525866]">
              Instant comment reply + DM trigger
            </p>
          </div>

          <div className="rounded-2xl border border-[#BFDBFE] bg-[#EFF6FF] p-3">
            <div className="flex items-center justify-between">
              <span className="font-sans text-[11px] font-semibold text-[#1E40AF]">
                02 · Multi-Step Flow
              </span>
              <span className="rounded-full bg-white px-2 py-0.5 text-[0.6rem] font-semibold text-[#1E40AF] ring-1 ring-[#BFDBFE]">
                Follow check
              </span>
            </div>
            <p className="mt-1 text-xs font-semibold text-[#0B0D12]">
              Send me the access → Follow check
            </p>
            <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-white">
              <div className="h-full w-4/5 rounded-full bg-[#1D4ED8]" />
            </div>
          </div>

          <div className="rounded-2xl border border-[#1D4ED8]/25 bg-white p-3 shadow-[0_6px_18px_-12px_rgba(29,78,216,0.22)]">
            <div className="flex items-center justify-between">
              <span className="font-sans text-[11px] font-semibold text-[#1D4ED8]">
                03 · Safety Gate
              </span>
              <CheckCircle className="h-3.5 w-3.5 text-[#1D4ED8]" weight="fill" />
            </div>
            <p className="mt-1 text-xs font-semibold text-[#0B0D12]">
              Draft &amp; Approve + URL Whitelist
            </p>
            <p className="mt-0.5 text-[0.66rem] text-[#525866]">
              0 unapproved links allowed
            </p>
          </div>
        </div>
      </div>

      <p className="mt-3 text-[0.65rem] font-medium text-[#525866]">
        Manual replies pause AI automatically
      </p>
    </div>
  );
}

/* ───────────────────── Screen 2: Lead Pipeline & Draft Queue ───────────────────── */
function PhoneScreenPipeline() {
  const [approved, setApproved] = useState(false);

  return (
    <div className="flex h-full flex-col justify-between px-4 pb-3 pt-2 text-center">
      <div>
        <img
          src="/logos/inboxhog.webp"
          alt="InboxHog"
          className="mx-auto h-7 w-7 rounded-lg bg-white object-contain p-0.5 shadow-[0_2px_8px_rgba(11,19,43,0.1)] ring-1 ring-[#E4ECFA]"
        />
        <h4 className="font-editorial-serif mt-2 text-[1.5rem] leading-[1.06] text-[#0B0D12]">
          Capture every lead automatically
        </h4>
        <p className="mt-1 text-[0.7rem] text-[#525866]">
          Lead pipeline &amp; AI draft queue
        </p>

        {/* Upward shaded Cobalt SVG curve */}
        <div className="mt-4 rounded-2xl border border-[#E4ECFA] bg-[#F8FAFC] p-3 text-left">
          <div className="flex items-center justify-between text-[0.65rem] text-[#525866]">
            <span>Captured emails</span>
            <span className="font-semibold text-[#1D4ED8] tabular-nums">+318 emails</span>
          </div>
          <svg viewBox="0 0 220 72" className="mt-2 h-[72px] w-full" aria-hidden="true">
            <defs>
              <linearGradient id="pipelineCobaltFill" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#1D4ED8" stopOpacity="0.24" />
                <stop offset="100%" stopColor="#1D4ED8" stopOpacity="0.01" />
              </linearGradient>
            </defs>
            <path
              d="M0 62 C52 54 84 40 128 26 C166 15 192 9 220 4 L220 72 L0 72 Z"
              fill="url(#pipelineCobaltFill)"
            />
            <path
              d="M0 62 C52 54 84 40 128 26 C166 15 192 9 220 4"
              fill="none"
              stroke="#1D4ED8"
              strokeWidth="2.5"
              strokeLinecap="round"
            />
            <circle cx="128" cy="26" r="3.5" fill="#1D4ED8" />
            <circle cx="220" cy="4" r="3.5" fill="#FFFFFF" stroke="#1D4ED8" strokeWidth="2.2" />
          </svg>
        </div>

        {/* Interactive Draft & Approve card */}
        <div className="mt-3 space-y-2 text-left">
          <div className="rounded-xl border border-[#BFDBFE] bg-[#EFF6FF] p-3">
            <div className="flex items-center justify-between text-[0.64rem]">
              <span className="font-semibold text-[#0B0D12]">@ankur_fulzele</span>
              <span className="inline-flex items-center gap-0.5 text-[#475569] tabular-nums">
                <Clock className="h-3 w-3 text-[#1D4ED8]" /> 23h 41m
              </span>
            </div>
            <p className="mt-1 text-[0.68rem] leading-snug text-[#1E293B]">
              Here&apos;s your guide! Drop your email for our bonus templates.
            </p>
            <button
              type="button"
              onClick={() => setApproved(true)}
              className={cn(
                "mt-2 inline-flex items-center gap-1 rounded-full border px-3 py-1 text-[0.65rem] font-semibold transition-colors",
                approved
                  ? "border-[#BFDBFE] bg-white text-[#1D4ED8]"
                  : "border-[#1D4ED8] bg-[#1D4ED8] text-white hover:bg-[#1E40AF]"
              )}
            >
              {approved ? (
                <>
                  <Check className="h-3 w-3" weight="bold" /> Sent &amp; synced
                </>
              ) : (
                <>
                  <PaperPlaneTilt className="h-3 w-3" weight="fill" /> Approve &amp; Send
                </>
              )}
            </button>
          </div>

          <div className="flex items-center justify-between rounded-xl border border-[#E4ECFA] bg-white px-3 py-2 text-[0.66rem]">
            <span className="font-medium text-[#0B0D12]">@rohan.creates</span>
            <span className="rounded-full bg-[#EFF6FF] px-2 py-0.5 text-[0.6rem] font-semibold text-[#1D4ED8]">
              GUIDE tag
            </span>
          </div>
        </div>
      </div>

      <p className="mt-3 text-[0.65rem] font-medium text-[#525866]">
        CSV &amp; JSON export included
      </p>
    </div>
  );
}

/* ───────────────────── Screen 3: Agent CLI & MCP ───────────────────── */
function PhoneScreenAgent() {
  return (
    <div className="flex h-full flex-col justify-between px-4 pb-3 pt-2 text-left">
      <div>
        <img
          src="/logos/inboxhog.webp"
          alt="InboxHog"
          className="mx-auto h-7 w-7 rounded-lg bg-white object-contain p-0.5 shadow-[0_2px_8px_rgba(11,19,43,0.1)] ring-1 ring-[#E4ECFA]"
        />
        <h4 className="font-editorial-serif mt-2 text-center text-[1.48rem] leading-[1.08] text-[#0B0D12]">
          Run it from any agent
        </h4>
        <p className="mt-1 text-center text-[0.7rem] text-[#525866]">
          Remote OAuth 2.1 MCP &amp; CLI
        </p>

        <div className="mt-4 rounded-2xl bg-[#0B132B] p-3 font-mono text-[0.66rem] leading-relaxed text-[#E2E8F0]">
          <p className="text-[#93C5FD]">$ claude mcp add inboxhog</p>
          <p className="mt-1 break-all text-[#CBD5E1]">https://inboxhog.com/api/mcp</p>
        </div>

        <div className="mt-3 space-y-1.5 text-[0.68rem]">
          {[
            "schedule_instagram_reel",
            "create_or_update_playbook",
            "list_leads",
          ].map((tool) => (
            <div
              key={tool}
              className="flex items-center justify-between gap-2 rounded-xl border border-[#E4ECFA] bg-white px-3 py-2"
            >
              <span className="truncate font-mono font-medium text-[#0B0D12]">
                {tool}
              </span>
              <span className="shrink-0 rounded-full bg-[#EFF6FF] px-2 py-0.5 text-[0.6rem] font-semibold text-[#1D4ED8]">
                Ready
              </span>
            </div>
          ))}
        </div>
      </div>

      <p className="mt-3 text-center text-[0.66rem] font-semibold text-[#1D4ED8]">
        8 MCP tools · Zero keys in chat
      </p>
    </div>
  );
}

/* ───────────────────── Shared Left Selector Panel ───────────────────── */
function WorkflowSelectorPanel({
  selectedOption,
  onSelect,
  showCue = false,
}: {
  selectedOption: number;
  onSelect: (opt: WorkflowOption) => void;
  showCue?: boolean;
}) {
  return (
    <div className="w-full max-w-[490px]">
      <p className="font-sans text-sm font-medium text-[#1D4ED8]">
        How it works
      </p>
      <h2 className="font-display mt-2 text-[2rem] font-semibold leading-[1.06] tracking-[-0.035em] text-[#0B0D12] [text-wrap:balance] sm:text-[2.75rem]">
        Run scheduling &amp; inbound DMs{" "}
        <span className="font-editorial-serif font-normal italic text-[#1D4ED8]">
          your way.
        </span>
      </h2>
      <p className="mt-3.5 text-[0.95rem] leading-[1.6] text-[#525866] sm:text-[1.02rem]">
        Instead of juggling brittle flowcharts and late-night replies, every
        Reel gets a custom multi-step automation that schedules your post,
        checks followers, and qualifies leads automatically.
      </p>

      {/* Elevated White 2x2 Selector Card */}
      <div className="mt-6 rounded-[24px] border border-[#E4ECFA] bg-white p-4 shadow-[0_14px_42px_rgba(11,19,43,0.06)] sm:mt-7 sm:rounded-[26px] sm:p-5">
        <p className="font-display text-[1.02rem] font-semibold tracking-[-0.02em] text-[#0B0D12]">
          Made for your workflow.
        </p>
        <p className="mt-0.5 text-xs text-[#64748B]">
          Scroll or tap to preview each stage.
        </p>

        <div className="mt-4 grid grid-cols-2 gap-2.5 sm:gap-3">
          {WORKFLOW_OPTIONS.map((opt) => {
            const Icon = opt.icon;
            const active = selectedOption === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => onSelect(opt)}
                className={cn(
                  "flex items-center justify-between gap-2 rounded-2xl border px-3 py-2.5 text-left text-[0.8rem] font-medium transition-all duration-200 sm:px-3.5 sm:py-3 sm:text-[0.84rem]",
                  active
                    ? "border-[#1D4ED8] bg-[#EFF6FF]/75 text-[#0B0D12] shadow-xs"
                    : "border-[#E4ECFA] bg-white text-[#334155] hover:border-[#93C5FD]"
                )}
              >
                <span className="flex min-w-0 items-center gap-2">
                  <span
                    className={cn(
                      "flex h-8 w-8 shrink-0 items-center justify-center rounded-xl transition-colors sm:h-9 sm:w-9",
                      active
                        ? "bg-[#1D4ED8] text-white"
                        : "bg-[#F4F8FF] text-[#1D4ED8]"
                    )}
                  >
                    <Icon className="h-4 w-4 sm:h-4.5 sm:w-4.5" weight={active ? "fill" : "regular"} />
                  </span>
                  <span className="truncate">{opt.label}</span>
                </span>
                {active && (
                  <CheckCircle className="hidden h-4 w-4 shrink-0 text-[#1D4ED8] sm:block" weight="fill" />
                )}
              </button>
            );
          })}
        </div>
      </div>

      {showCue && (
        <div className="mt-5 flex items-center gap-1.5 text-xs font-medium text-[#64748B]">
          <span>Keep scrolling</span>
          <ArrowDown className="h-3.5 w-3.5 text-[#1D4ED8]" weight="bold" />
        </div>
      )}
    </div>
  );
}

/* ───────────────────── Active Screen Morph Helper ───────────────────── */
function PhoneScreenSwitch({ activeView }: { activeView: 0 | 1 | 2 | 3 }) {
  const prefersReducedMotion = useReducedMotion();

  return (
    <AnimatePresence mode="wait" initial={false}>
      <motion.div
        key={activeView}
        initial={prefersReducedMotion ? false : { opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: -10 }}
        transition={{ duration: 0.28, ease: EDITORIAL_EASE }}
        className="h-full"
      >
        {activeView === 0 && <PhoneScreenSplit />}
        {activeView === 1 && <PhoneScreenSystem />}
        {activeView === 2 && <PhoneScreenPipeline />}
        {activeView === 3 && <PhoneScreenAgent />}
      </motion.div>
    </AnimatePresence>
  );
}

/* ───────────────────── Main Export ───────────────────── */
/**
 * Mirrors Fruitful's signature single-continuous-sticky iPhone choreography:
 * - Phase 0 (0.00–0.18): Intro headline centered while one iPhone rises from below.
 * - Phase 1 (0.18–0.34): Intro fades up, the SAME iPhone glides smoothly to the right,
 *                        and the left "Run scheduling & inbound DMs your way." panel fades in.
 * - Phase 2 (0.34–1.00): Docked iPhone transitions across all 4 Monid Cobalt screens on scroll
 *                        or click.
 */
export function PhoneJourneySection() {
  const journeyRef = useRef<HTMLDivElement>(null);
  const prefersReducedMotion = useReducedMotion();
  const [isXl, setIsXl] = useState(false);
  const [selectedOption, setSelectedOption] = useState(0);
  const [activeView, setActiveView] = useState<0 | 1 | 2 | 3>(0);

  useEffect(() => {
    const mq = window.matchMedia("(min-width: 1280px)");
    const update = () => setIsXl(mq.matches);
    update();
    mq.addEventListener("change", update);
    return () => mq.removeEventListener("change", update);
  }, []);

  const { scrollYProgress } = useScroll({
    target: journeyRef,
    offset: ["start start", "end end"],
  });

  const smooth = useSpring(scrollYProgress, {
    stiffness: 70,
    damping: 24,
    mass: 0.9,
  });

  // Phase 0 -> 1: Intro headline fades upward out of the way
  const introOpacity = useTransform(smooth, [0, 0.17, 0.28], [1, 1, 0]);
  const introY = useTransform(smooth, [0.16, 0.28], [0, -36]);

  // Single continuous iPhone: rises from below, pauses centered, glides right
  const phoneY = useTransform(smooth, [0, 0.18, 1], ["40vh", "0vh", "0vh"]);
  const phoneScale = useTransform(smooth, [0, 0.18, 1], [0.92, 1, 1]);
  const phoneX = useTransform(smooth, [0, 0.18, 0.34, 1], [0, 0, isXl ? 280 : 230, isXl ? 280 : 230]);

  // Left storyteller panel glides in as the phone moves right
  const leftOpacity = useTransform(smooth, [0, 0.2, 0.34], [0, 0, 1]);
  const leftY = useTransform(smooth, [0.2, 0.34], [28, 0]);
  const trackScaleY = useTransform(smooth, [0.34, 1], [0.18, 1]);

  useMotionValueEvent(smooth, "change", (latest) => {
    if (prefersReducedMotion) return;
    if (latest < 0.34) {
      if (activeView !== 0) {
        setActiveView(0);
        setSelectedOption(0);
      }
      return;
    }
    const next: 0 | 1 | 2 | 3 =
      latest < 0.46 ? 0 : latest < 0.64 ? 1 : latest < 0.82 ? 2 : 3;
    if (next !== activeView) {
      setActiveView(next);
      setSelectedOption(next);
    }
  });

  const handleSelectOption = (opt: WorkflowOption) => {
    setSelectedOption(opt.id);
    setActiveView(opt.viewIndex);
  };

  return (
    <section
      id="how-it-works"
      className="relative overflow-x-clip border-y border-[#E4ECFA] bg-white"
    >
      {/* Desktop Single-Continuous-Sticky Choreography */}
      {prefersReducedMotion ? (
        <div className="hidden px-6 py-20 lg:block xl:px-10">
          <div className="mx-auto grid max-w-[1160px] items-center gap-14 lg:grid-cols-12">
            <div className="flex gap-6 lg:col-span-6">
              <div className="w-[3px] shrink-0 rounded-full bg-[#1D4ED8]" />
              <WorkflowSelectorPanel
                selectedOption={selectedOption}
                onSelect={handleSelectOption}
              />
            </div>
            <div className="flex flex-col items-center lg:col-span-6">
              <Iphone16ProFrame>
                <PhoneScreenSwitch activeView={activeView} />
              </Iphone16ProFrame>
              <p className="mt-4 text-[0.72rem] text-[#64748B]">
                Examples shown for illustrative purposes only.
              </p>
            </div>
          </div>
        </div>
      ) : (
        <div ref={journeyRef} className="hidden lg:block lg:h-[340vh]">
          <div className="sticky top-0 flex h-screen w-full items-center justify-center overflow-x-clip px-6 md:px-10">
            <div className="relative flex h-full w-full max-w-[1160px] items-center justify-center">
              {/* Phase 0 Intro Headline */}
              <motion.div
                style={{ opacity: introOpacity, y: introY }}
                className="pointer-events-none absolute inset-x-0 top-[9vh] z-10 mx-auto max-w-3xl text-center"
              >
                <h2 className="font-display text-[clamp(2.5rem,4.6vw,4.1rem)] font-semibold leading-[1.06] tracking-[-0.04em] text-[#0B0D12] [text-wrap:balance]">
                  We don&apos;t just schedule your Reels.{" "}
                  <span className="font-editorial-serif block font-normal italic text-[#1D4ED8]">
                    We close the inbox.
                  </span>
                </h2>
              </motion.div>

              {/* Phase 1–2 Left Storyteller Column */}
              <motion.div
                style={{ opacity: leftOpacity, y: leftY }}
                className="absolute left-0 top-1/2 z-20 flex w-[46%] max-w-[500px] -translate-y-1/2 gap-5"
              >
                <div className="relative w-[3px] shrink-0 overflow-hidden rounded-full bg-[#E4ECFA]">
                  <motion.div
                    style={{ scaleY: trackScaleY, transformOrigin: "top" }}
                    className="h-full w-full rounded-full bg-[#1D4ED8]"
                  />
                </div>
                <WorkflowSelectorPanel
                  selectedOption={selectedOption}
                  onSelect={handleSelectOption}
                  showCue
                />
              </motion.div>

              {/* Single Continuous Rising → Gliding iPhone 16 Pro */}
              <motion.div
                style={{ x: phoneX, y: phoneY, scale: phoneScale }}
                className="relative z-10 flex flex-col items-center will-change-transform"
              >
                <Iphone16ProFrame>
                  <PhoneScreenSwitch activeView={activeView} />
                </Iphone16ProFrame>
                <p className="mt-3 text-[0.7rem] text-[#64748B]">
                  Examples shown for illustrative purposes only.
                </p>
              </motion.div>
            </div>
          </div>
        </div>
      )}

      {/* Clean Mobile & Tablet Fallback (zero sticky scroll trap) */}
      <div className="px-4 py-14 sm:px-6 lg:hidden">
        <div className="mx-auto flex max-w-xl flex-col items-center gap-8">
          <WorkflowSelectorPanel
            selectedOption={selectedOption}
            onSelect={handleSelectOption}
          />
          <div className="flex flex-col items-center">
            <Iphone16ProFrame>
              <PhoneScreenSwitch activeView={activeView} />
            </Iphone16ProFrame>
            <p className="mt-3 text-center text-[0.72rem] text-[#64748B]">
              Examples shown for illustrative purposes only.
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
