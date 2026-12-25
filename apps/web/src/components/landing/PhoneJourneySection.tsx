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
  { id: 1, label: "Draft & Approve", viewIndex: 1, icon: ShieldCheck },
  { id: 2, label: "Capture CRM Leads", viewIndex: 2, icon: EnvelopeSimple },
  { id: 3, label: "Agent CLI & MCP", viewIndex: 3, icon: Robot },
];

function PhoneScreenSplit() {
  return (
    <div className="flex h-full flex-col justify-between px-4 pb-5 pt-3 text-center">
      <div>
        <div className="mx-auto flex h-6 w-6 items-center justify-center rounded-lg bg-[#EFF6FF] text-[0.65rem] font-bold text-[#1D4ED8]">
          IH
        </div>
        <h4 className="font-editorial-serif mt-2 text-[1.55rem] leading-[1.06] text-[#0B0D12]">
          Give every Reel an automation
        </h4>
        <p className="mt-1 text-[0.68rem] text-[#64748B]">
          Your categorized comment split
        </p>

        {/* Top Reel Published Node */}
        <div className="mx-auto mt-4 inline-flex flex-col items-center rounded-xl bg-[#FEF3C7] px-5 py-2 text-[#78350F] shadow-sm">
          <span className="text-[10px] font-medium opacity-80">
            Reel Published
          </span>
          <span className="font-mono text-sm font-bold tabular-nums">12,480 views</span>
        </div>

        {/* Smooth curved branching SVG connector */}
        <svg viewBox="0 0 220 44" fill="none" className="mx-auto h-11 w-full max-w-[220px]" aria-hidden="true">
          <path d="M110 0V14C110 22 40 16 40 44" stroke="#93C5FD" strokeWidth="2.5" strokeLinecap="round" />
          <path d="M110 0V44" stroke="#34D399" strokeWidth="2.5" strokeLinecap="round" />
          <path d="M110 0V14C110 22 180 16 180 44" stroke="#818CF8" strokeWidth="2.5" strokeLinecap="round" />
          <circle cx="110" cy="18" r="7" fill="#1D4ED8" />
          <circle cx="110" cy="18" r="2.5" fill="#FFFFFF" />
        </svg>

        {/* 3 Vertical Tinted Funnel Bars */}
        <div className="grid grid-cols-3 items-end gap-2">
          <div className="flex h-36 flex-col justify-between rounded-2xl bg-[#DBEAFE] p-2.5 text-[#1E3A8A]">
            <span className="font-mono text-[0.72rem] font-bold tabular-nums">418</span>
            <span className="text-[0.65rem] font-medium">Comments</span>
          </div>
          <div className="flex h-28 flex-col justify-between rounded-2xl bg-[#D1FAE5] p-2.5 text-[#065F46]">
            <span className="font-mono text-[0.72rem] font-bold tabular-nums">392</span>
            <span className="text-[0.65rem] font-medium">Private DMs</span>
          </div>
          <div className="flex h-32 flex-col justify-between rounded-2xl bg-[#E0E7FF] p-2.5 text-[#312E81]">
            <span className="font-mono text-[0.72rem] font-bold tabular-nums">124</span>
            <span className="text-[0.65rem] font-medium">Hot Leads</span>
          </div>
        </div>
      </div>

      <div className="mt-4 flex items-center justify-between border-t border-[#E4E7EC] pt-2.5 text-[0.62rem] text-[#64748B]">
        <span>3–15s anti-ban jitter</span>
        <span className="font-mono font-semibold text-[#047857]">24h safe</span>
      </div>
    </div>
  );
}

function PhoneScreenSystem() {
  return (
    <div className="flex h-full flex-col justify-between px-4 pb-5 pt-3 text-center">
      <div>
        <div className="mx-auto flex h-6 w-6 items-center justify-center rounded-lg bg-[#EFF6FF] text-[0.65rem] font-bold text-[#1D4ED8]">
          IH
        </div>
        <h4 className="font-editorial-serif mt-2 text-[1.55rem] leading-[1.06] text-[#0B0D12]">
          Give every Reel an automation
        </h4>
        <p className="mt-1 text-[0.68rem] text-[#64748B]">
          Your automated DM system
        </p>

        <div className="mt-5 space-y-2.5 text-left">
          <div className="rounded-2xl border border-[#FDE68A] bg-[#FFFBEB] p-3">
            <div className="flex items-center justify-between">
              <span className="font-sans text-[11px] font-semibold text-[#92400E]">
                01 · Trigger
              </span>
              <span className="rounded-full bg-white px-2 py-0.5 font-mono text-[0.58rem] font-semibold text-[#92400E]">
                Active
              </span>
            </div>
            <p className="mt-1 text-xs font-semibold text-[#0B0D12]">
              Comment includes &ldquo;VIBE&rdquo;
            </p>
            <p className="mt-0.5 text-[0.65rem] text-[#64748B]">
              Verified Meta webhook · deduplicated
            </p>
          </div>

          <div className="rounded-2xl border border-[#BFDBFE] bg-[#EFF6FF] p-3">
            <div className="flex items-center justify-between">
              <span className="font-sans text-[11px] font-semibold text-[#1E40AF]">
                02 · Queue
              </span>
              <span className="rounded-full bg-white px-2 py-0.5 font-mono text-[0.58rem] font-semibold text-[#1E40AF]">
                7s jitter
              </span>
            </div>
            <p className="mt-1 text-xs font-semibold text-[#0B0D12]">
              Rotated reply + private DM
            </p>
            <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-white">
              <div className="h-full w-4/5 rounded-full bg-[#1D4ED8]" />
            </div>
          </div>

          <div className="rounded-2xl border border-[#A7F3D0] bg-[#ECFDF5] p-3">
            <div className="flex items-center justify-between">
              <span className="font-sans text-[11px] font-semibold text-[#047857]">
                03 · Safety Gate
              </span>
              <CheckCircle className="h-3.5 w-3.5 text-[#047857]" weight="fill" />
            </div>
            <p className="mt-1 text-xs font-semibold text-[#0B0D12]">
              Draft &amp; Approve + URL Whitelist
            </p>
            <p className="mt-0.5 text-[0.65rem] text-[#065F46]">
              0 unapproved links allowed
            </p>
          </div>
        </div>
      </div>

      <p className="mt-4 font-mono text-[0.6rem] text-[#64748B]">
        Manual typing automatically pauses AI
      </p>
    </div>
  );
}

function PhoneScreenPipeline() {
  const [approved, setApproved] = useState(false);

  return (
    <div className="flex h-full flex-col justify-between px-4 pb-5 pt-3 text-center">
      <div>
        <div className="mx-auto flex h-6 w-6 items-center justify-center rounded-lg bg-[#EFF6FF] text-[0.65rem] font-bold text-[#1D4ED8]">
          IH
        </div>
        <h4 className="font-editorial-serif mt-2 text-[1.55rem] leading-[1.06] text-[#0B0D12]">
          Give every Reel an automation
        </h4>
        <p className="mt-1 text-[0.68rem] text-[#64748B]">
          Lead pipeline &amp; AI draft queue
        </p>

        {/* Upward shaded SVG curve matching Fruitful frame 19 */}
        <div className="mt-4 rounded-2xl border border-[#E4E7EC] bg-[#F8FAFC] p-3 text-left">
          <div className="flex items-center justify-between text-[0.62rem] text-[#64748B]">
            <span>Captured emails</span>
            <span className="font-mono font-semibold text-[#1E40AF] tabular-nums">+124 leads</span>
          </div>
          <svg viewBox="0 0 220 74" className="mt-2 h-[74px] w-full" aria-hidden="true">
            <defs>
              <linearGradient id="pipelineFill" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#1D4ED8" stopOpacity="0.28" />
                <stop offset="100%" stopColor="#1D4ED8" stopOpacity="0.0" />
              </linearGradient>
            </defs>
            <path
              d="M0 64 C52 56 84 42 128 28 C166 16 192 10 220 4 L220 74 L0 74 Z"
              fill="url(#pipelineFill)"
            />
            <path
              d="M0 64 C52 56 84 42 128 28 C166 16 192 10 220 4"
              fill="none"
              stroke="#1D4ED8"
              strokeWidth="2.5"
              strokeLinecap="round"
            />
            <circle cx="128" cy="28" r="3.5" fill="#1D4ED8" />
            <circle cx="220" cy="4" r="3.5" fill="#1D4ED8" />
          </svg>
        </div>

        {/* Interactive Draft & Approve card */}
        <div className="mt-3 space-y-2 text-left">
          <div className="rounded-xl border border-[#BFDBFE] bg-[#EFF6FF] p-3">
            <div className="flex items-center justify-between text-[0.62rem]">
              <span className="font-mono font-semibold text-[#0B0D12]">@sample.viewer</span>
              <span className="inline-flex items-center gap-0.5 font-mono text-[#475569] tabular-nums">
                <Clock className="h-3 w-3" /> 23h 41m
              </span>
            </div>
            <p className="mt-1 text-[0.68rem] leading-snug text-[#1E293B]">
              Sent the setup guide! Drop your email for the Automation template.
            </p>
            <button
              type="button"
              onClick={() => setApproved(true)}
              className={cn(
                "mt-2 inline-flex items-center gap-1 rounded-full px-3 py-1 text-[0.64rem] font-semibold transition-colors",
                approved
                  ? "bg-[#047857] text-white"
                  : "bg-[#1D4ED8] text-white hover:bg-[#1E40AF]"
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

          <div className="flex items-center justify-between rounded-xl border border-[#E4E7EC] bg-white px-3 py-2 text-[0.66rem]">
            <span className="font-mono font-medium text-[#0B0D12]">@arjun.ships</span>
            <span className="rounded-full bg-[#DBEAFE] px-2 py-0.5 font-mono text-[0.6rem] font-semibold text-[#1E40AF]">
              MCP synced
            </span>
          </div>
        </div>
      </div>

      <p className="mt-3 font-mono text-[0.65rem] text-[#64748B]">
        CSV &amp; JSON export included
      </p>
    </div>
  );
}

function PhoneScreenAgent() {
  return (
    <div className="flex h-full flex-col justify-between px-4 pb-5 pt-3 text-left">
      <div>
        <div className="mx-auto flex h-6 w-6 items-center justify-center rounded-lg bg-[#EFF6FF] text-[0.65rem] font-bold text-[#1D4ED8]">
          IH
        </div>
        <h4 className="font-editorial-serif mt-2 text-center text-[1.45rem] leading-[1.08] text-[#0B0D12]">
          Run it from any agent
        </h4>
        <p className="mt-1 text-center text-[0.7rem] text-[#64748B]">
          Remote OAuth 2.1 MCP &amp; CLI
        </p>

        <div className="mt-4 rounded-2xl bg-[#0B132B] p-3 font-mono text-[0.65rem] leading-relaxed text-[#E2E8F0]">
          <p className="text-[#93C5FD]">$ claude mcp add inboxhog</p>
          <p className="mt-1 text-[#CBD5E1]">https://inboxhog.com/api/mcp</p>
        </div>

        <div className="mt-3 space-y-1.5 text-[0.68rem]">
          {[
            "schedule_instagram_reel",
            "create_or_update_playbook",
            "get_daily_lead_report",
          ].map((tool) => (
            <div
              key={tool}
              className="flex items-center justify-between rounded-xl border border-[#E4E7EC] bg-white px-3 py-2"
            >
              <span className="truncate font-mono font-medium text-[#0B0D12]">
                {tool}
              </span>
              <span className="shrink-0 font-medium text-[#047857]">Ready</span>
            </div>
          ))}
        </div>
      </div>

      <p className="mt-3 text-center text-[0.68rem] font-medium text-[#1D4ED8]">
        8 MCP tools · Zero keys in chat
      </p>
    </div>
  );
}

/**
 * Mirrors Fruitful's signature scroll choreography (frames 14–19):
 * Part A: Centered two-tone statement + rising minimal iPhone overlap.
 * Part B: Sticky split storyteller with left Cobalt progress bar, 2x2 selector card,
 *         and right morphing iPhone screen.
 */
export function PhoneJourneySection() {
  const introRef = useRef<HTMLDivElement>(null);
  const splitRef = useRef<HTMLDivElement>(null);
  const prefersReducedMotion = useReducedMotion();
  const [isDesktop, setIsDesktop] = useState(false);
  const [selectedOption, setSelectedOption] = useState(0);
  const [activeView, setActiveView] = useState<0 | 1 | 2 | 3>(0);

  useEffect(() => {
    const mq = window.matchMedia("(min-width: 1024px)");
    const update = () => setIsDesktop(mq.matches);
    update();
    mq.addEventListener("change", update);
    return () => mq.removeEventListener("change", update);
  }, []);

  const { scrollYProgress: introProgress } = useScroll({
    target: introRef,
    offset: ["start 85%", "end 30%"],
  });
  const introSmooth = useSpring(introProgress, {
    stiffness: 32,
    damping: 24,
    mass: 1.25,
  });
  const statementAccentOpacity = useTransform(introSmooth, [0.15, 0.75], [0.42, 1]);
  const introPhoneY = useTransform(introSmooth, [0, 1], [110, -24]);
  const mobilePhoneY = useTransform(introSmooth, [0, 1], [28, -10]);

  const { scrollYProgress: splitProgress } = useScroll({
    target: splitRef,
    offset: ["start start", "end end"],
  });
  const splitSmooth = useSpring(splitProgress, {
    stiffness: 32,
    damping: 24,
    mass: 1.25,
  });
  const trackScaleY = useTransform(splitSmooth, [0, 1], [0.18, 1]);

  useMotionValueEvent(splitSmooth, "change", (latest) => {
    if (!isDesktop) return;
    const next: 0 | 1 | 2 | 3 =
      latest < 0.25 ? 0 : latest < 0.5 ? 1 : latest < 0.75 ? 2 : 3;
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
    <section className="relative bg-white overflow-x-clip">
      {/* Part A: Centered Two-Tone Statement + Rising iPhone Overlap */}
      <div
        ref={introRef}
        className="mx-auto flex max-w-5xl flex-col items-center px-4 pb-12 pt-14 text-center sm:px-5 md:px-8 md:pb-24 md:pt-28"
      >
        <h2 className="font-display max-w-4xl text-[2.1rem] font-medium leading-[1.06] tracking-[-0.04em] text-[#0B0D12] [text-wrap:balance] sm:text-[clamp(2.65rem,5.2vw,4.5rem)]">
          We don&apos;t just schedule your Reels.{" "}
          <motion.span
            style={prefersReducedMotion ? undefined : { opacity: statementAccentOpacity }}
            className="block text-[#64748B]"
          >
            We close the inbox.
          </motion.span>
        </h2>

        <motion.div
          style={
            prefersReducedMotion
              ? undefined
              : { y: isDesktop ? introPhoneY : mobilePhoneY }
          }
          className="relative z-10 mt-5 md:mt-2"
        >
          <div className="mx-auto h-[500px] w-[262px] overflow-hidden rounded-[44px] border-[7px] border-[#111318] bg-[#FBFDFE] shadow-[24px_34px_70px_rgba(15,23,42,0.16)] sm:h-[528px] sm:w-[276px]">
            <div className="mx-auto mt-2.5 h-1.5 w-16 rounded-full bg-[#CBD5E1]/80" />
            <div className="h-[calc(100%-16px)]">
              <PhoneScreenSplit />
            </div>
          </div>
          <p className="mt-4 text-[0.72rem] text-[#64748B]">
            Examples shown for illustrative purposes only.
          </p>
        </motion.div>
      </div>

      {/* Part B: Sticky Split Storyteller */}
      <div
        id="how-it-works"
        ref={splitRef}
        className="relative px-4 py-12 sm:px-5 md:px-8 lg:min-h-[220vh] lg:py-0"
      >
        <div className="mx-auto grid max-w-[1280px] items-center gap-9 lg:sticky lg:top-20 lg:h-[calc(100vh-5rem)] lg:grid-cols-12 lg:gap-16">
          {/* Left Column: Progress Bar + Heading + 2x2 Selector Card */}
          <div className="flex gap-6 lg:col-span-6">
            <div className="relative hidden w-[3px] shrink-0 overflow-hidden rounded-full bg-[#E4E7EC] sm:block">
              <motion.div
                style={{ scaleY: trackScaleY, transformOrigin: "top" }}
                className="h-full w-full rounded-full bg-[#1D4ED8]"
              />
            </div>

            <div className="w-full max-w-lg">
              <h2 className="font-display text-[2.05rem] font-medium leading-[1.06] tracking-[-0.035em] text-[#0B0D12] sm:text-[clamp(2.5rem,4.2vw,3.65rem)]">
                Never miss a DM again.
              </h2>
              <p className="mt-3 text-[1rem] leading-[1.58] text-[#475569] sm:mt-4 sm:text-[1.125rem] sm:leading-[1.6]">
                Instead of juggling 40-box flowcharts and late-night replies,
                every Reel gets a simple 3-field automation that handles comments, AI
                drafts, and leads automatically.
              </p>

              {/* Elevated White 2x2 Selector Card */}
              <div className="mt-6 rounded-[24px] border border-[#E4E7EC]/80 bg-white p-4 shadow-[0_14px_42px_rgba(15,23,42,0.06)] sm:mt-8 sm:rounded-[26px] sm:p-6">
                <p className="font-display text-[1.05rem] font-medium tracking-[-0.02em] text-[#0B0D12] sm:text-[1.125rem]">
                  Made for your workflow.
                </p>
                <p className="mt-0.5 text-xs text-[#64748B] sm:text-sm">
                  Tap to preview each stage live.
                </p>

                <div className="mt-4 grid grid-cols-2 gap-2.5 sm:mt-5 sm:gap-3">
                  {WORKFLOW_OPTIONS.map((opt) => {
                    const Icon = opt.icon;
                    const active = selectedOption === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => handleSelectOption(opt)}
                        className={cn(
                          "flex items-center justify-between gap-2.5 rounded-2xl border px-3.5 py-3 text-left text-[0.84rem] font-medium transition-all duration-250",
                          active
                            ? "border-[#1D4ED8] bg-[#F5F9FF] text-[#0B0D12] shadow-sm"
                            : "border-[#E4E7EC] bg-white text-[#334155] hover:border-[#93C5FD]"
                        )}
                      >
                        <span className="flex min-w-0 items-center gap-2.5">
                          <span
                            className={cn(
                              "flex h-9 w-9 shrink-0 items-center justify-center rounded-xl transition-colors",
                              active
                                ? "bg-[#1D4ED8] text-white"
                                : "bg-[#F1F5F9] text-[#475569]"
                            )}
                          >
                            <Icon className="h-4.5 w-4.5" weight={active ? "fill" : "regular"} />
                          </span>
                          <span className="truncate">{opt.label}</span>
                        </span>
                        {active && (
                          <CheckCircle className="h-4 w-4 shrink-0 text-[#1D4ED8]" weight="fill" />
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="mt-6 hidden items-center justify-center gap-1.5 text-xs font-medium text-[#64748B] lg:flex">
                <span>Keep scrolling</span>
                <ArrowDown className="h-3.5 w-3.5" weight="bold" />
              </div>
            </div>
          </div>

          {/* Right Column: Morphing iPhone */}
          <motion.div
            initial={prefersReducedMotion ? false : { opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.2 }}
            transition={{ duration: 0.55, ease: EDITORIAL_EASE }}
            className="flex flex-col items-center lg:col-span-6"
          >
            <div className="mx-auto h-[520px] w-[274px] overflow-hidden rounded-[44px] border-[7px] border-[#111318] bg-[#FBFDFE] shadow-[20px_30px_64px_rgba(15,23,42,0.15)] sm:h-[580px] sm:w-[306px] sm:rounded-[46px] sm:shadow-[26px_36px_74px_rgba(15,23,42,0.16)]">
              <div className="mx-auto mt-2.5 h-1.5 w-16 rounded-full bg-[#CBD5E1]/80" />
              <div className="h-[calc(100%-16px)]">
                <AnimatePresence mode="wait">
                  <motion.div
                    key={activeView}
                    initial={{ opacity: 0, y: 12 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -10 }}
                    transition={{ duration: 0.3, ease: EDITORIAL_EASE }}
                    className="h-full"
                  >
                    {activeView === 0 && <PhoneScreenSplit />}
                    {activeView === 1 && <PhoneScreenSystem />}
                    {activeView === 2 && <PhoneScreenPipeline />}
                    {activeView === 3 && <PhoneScreenAgent />}
                  </motion.div>
                </AnimatePresence>
              </div>
            </div>
            <p className="mt-4 text-[0.72rem] text-[#64748B]">
              Examples shown for illustrative purposes only.
            </p>
          </motion.div>
        </div>
      </div>
    </section>
  );
}
