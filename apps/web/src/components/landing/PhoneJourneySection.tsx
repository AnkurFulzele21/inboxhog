"use client";

import { useEffect, useRef, useState } from "react";
import {
  AnimatePresence,
  motion,
  MotionValue,
  useMotionValueEvent,
  useReducedMotion,
  useScroll,
  useSpring,
  useTransform,
} from "motion/react";
import {
  ArrowDown,
  CalendarBlank,
  ChatCircleDots,
  CheckCircle,
  EnvelopeSimple,
  Lightning,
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
  image: string;
  alt: string;
  badgeText: string;
  badgeSub: string;
  badgeIcon: typeof Lightning;
}

const WORKFLOW_OPTIONS: WorkflowOption[] = [
  {
    id: 0,
    label: "Comment → DM",
    viewIndex: 0,
    icon: ChatCircleDots,
    image: "/images/screens/mobile-automations.webp",
    alt: "Real InboxHog mobile Automations studio screen",
    badgeText: "GUIDE · Auto-DM active",
    badgeSub: "Replies & follow check live",
    badgeIcon: Lightning,
  },
  {
    id: 1,
    label: "Schedule Reels",
    viewIndex: 1,
    icon: CalendarBlank,
    image: "/images/screens/mobile-schedule.webp",
    alt: "Real InboxHog mobile Reel Calendar screen",
    badgeText: "Reel scheduled · Dec 26, 6:00 PM",
    badgeSub: "Auto-queued in local timezone",
    badgeIcon: CalendarBlank,
  },
  {
    id: 2,
    label: "Capture CRM Leads",
    viewIndex: 2,
    icon: EnvelopeSimple,
    image: "/images/screens/mobile-contacts.webp",
    alt: "Real InboxHog mobile Contacts CRM screen",
    badgeText: "+1 Hot lead · CSV ready",
    badgeSub: "Unlimited contacts synced",
    badgeIcon: CheckCircle,
  },
  {
    id: 3,
    label: "Agent CLI & MCP",
    viewIndex: 3,
    icon: Robot,
    image: "/images/screens/mobile-agents.webp",
    alt: "Real InboxHog mobile Agent Connect screen",
    badgeText: "OAuth 2.1 · Connected",
    badgeSub: "Claude, ChatGPT & CLI ready",
    badgeIcon: ShieldCheck,
  },
];

/* ───────────────────── Realistic iPhone 16 Pro Shell ───────────────────── */
function Iphone16ProFrame({
  children,
  darkStatusBar = false,
  className,
}: {
  children: React.ReactNode;
  darkStatusBar?: boolean;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "relative flex h-[548px] w-[278px] flex-col rounded-[46px] border-[6px] border-[#0F172A] bg-[#0F172A] ring-1 ring-[#334155]/35 shadow-[0_32px_80px_-14px_rgba(11,19,43,0.3)] sm:h-[588px] sm:w-[298px]",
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

      <div
        className={cn(
          "relative flex h-full flex-col overflow-hidden rounded-[40px] transition-colors duration-300",
          darkStatusBar ? "bg-[#1D4ED8]" : "bg-white"
        )}
      >
        {/* iOS Status Bar + Dynamic Island */}
        <div
          className={cn(
            "relative z-20 flex h-10 shrink-0 items-center justify-between px-6 pt-1 text-[10.5px] font-semibold transition-colors duration-300",
            darkStatusBar ? "text-white" : "text-[#0B0D12]"
          )}
        >
          <span className="tabular-nums">9:41</span>
          <div
            aria-hidden="true"
            className="absolute left-1/2 top-2 flex h-[22px] w-[82px] -translate-x-1/2 items-center justify-end rounded-full bg-[#0B0D12] pr-2"
          >
            <span className="h-2.5 w-2.5 rounded-full bg-[#1E293B] ring-1 ring-[#334155]/60" />
          </div>
          <div className="flex items-center gap-1" aria-hidden="true">
            <span className="text-[9.5px] font-bold tracking-tight">5G</span>
            <span
              className={cn(
                "inline-flex h-2.5 w-[18px] items-center rounded-[3px] border p-[1px]",
                darkStatusBar ? "border-white/75" : "border-[#0B0D12]/60"
              )}
            >
              <span
                className={cn(
                  "h-full w-3 rounded-[1px]",
                  darkStatusBar ? "bg-white" : "bg-[#0B0D12]"
                )}
              />
            </span>
          </div>
        </div>

        {/* Active Screen */}
        <div className="relative min-h-0 flex-1 overflow-hidden">{children}</div>

        {/* Home Indicator */}
        <div
          className={cn(
            "relative z-20 flex h-5 shrink-0 items-center justify-center transition-colors duration-300",
            darkStatusBar ? "bg-[#172554]" : "bg-white"
          )}
          aria-hidden="true"
        >
          <span
            className={cn(
              "h-1 w-24 rounded-full",
              darkStatusBar ? "bg-white/40" : "bg-[#0B0D12]/22"
            )}
          />
        </div>
      </div>
    </div>
  );
}

/* ───────────────────── Full-Screen InboxHog App Boot Splash ───────────────────── */
function PhoneSplashScreen({
  splashProgress,
}: {
  splashProgress: MotionValue<number>;
}) {
  return (
    <div className="relative flex h-full w-full flex-col items-center justify-center overflow-hidden bg-gradient-to-b from-[#1D4ED8] via-[#1E40AF] to-[#172554] px-6 text-center text-white">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-12 h-56 w-56 rounded-full bg-[#60A5FA]/25 blur-3xl"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-12 h-48 w-48 rounded-full bg-[#93C5FD]/15 blur-3xl"
      />

      <div className="relative flex flex-col items-center">
        <div className="relative flex items-center justify-center">
          <span
            aria-hidden="true"
            className="pointer-events-none absolute h-28 w-28 rounded-full bg-white/16 blur-2xl"
          />
          <svg
            width="88"
            height="88"
            viewBox="0 0 28 28"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
            aria-label="InboxHog app logo"
            className="relative shrink-0 drop-shadow-[0_14px_30px_rgba(11,19,43,0.34)]"
          >
            <path
              d="M6.5 8.5L4.5 4.8L9.6 6.7C10.9 6.3 12.4 6 14 6C15.6 6 17.1 6.3 18.4 6.7L23.5 4.8L21.5 8.5C23.1 10.1 24 12.2 24 14.6V17.5C24 21.1 21.1 24 17.5 24H10.5C6.9 24 4 21.1 4 17.5V14.6C4 12.2 4.9 10.1 6.5 8.5Z"
              fill="#FFFFFF"
            />
            <rect x="9.5" y="13.2" width="9" height="5.6" rx="2.8" fill="#1D4ED8" />
            <circle cx="12.2" cy="16" r="1.05" fill="#FFFFFF" />
            <circle cx="15.8" cy="16" r="1.05" fill="#FFFFFF" />
          </svg>
        </div>

        <p className="font-display mt-5 text-[1.65rem] font-semibold tracking-[-0.03em] text-white">
          InboxHog
        </p>
        <p className="mt-1 text-xs font-medium text-[#BFDBFE]">
          Instagram Studio &amp; AI
        </p>

        {/* Scroll-driven native app loading progress bar */}
        <div className="mt-8 h-1.5 w-36 overflow-hidden rounded-full bg-white/22">
          <motion.div
            style={{ scaleX: splashProgress, transformOrigin: "left" }}
            className="h-full w-full rounded-full bg-white"
          />
        </div>
        <p className="mt-3 text-[10.5px] font-medium text-white/70">
          Opening workspace…
        </p>
      </div>
    </div>
  );
}

/* ───────────────────── Real Mobile Dashboard Screen Viewer ───────────────────── */
function RealMobileScreen({
  option,
}: {
  option: WorkflowOption;
}) {
  const prefersReducedMotion = useReducedMotion();
  const BadgeIcon = option.badgeIcon;

  return (
    <motion.div
      key={option.viewIndex}
      initial={prefersReducedMotion ? false : { opacity: 0, scale: 1.03 }}
      animate={{ opacity: 1, scale: 1 }}
      exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, scale: 0.985 }}
      transition={{ duration: 0.34, ease: EDITORIAL_EASE }}
      className="relative h-full w-full overflow-hidden bg-white"
    >
      <img
        src={option.image}
        alt={option.alt}
        className="h-full w-full object-cover object-top"
        draggable={false}
      />

      {/* Subtle bottom Cobalt live-action toast showing active motion */}
      <motion.div
        initial={prefersReducedMotion ? false : { opacity: 0, y: 14 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.36, delay: 0.14, ease: EDITORIAL_EASE }}
        className="pointer-events-none absolute inset-x-3 bottom-14 z-10 flex items-center gap-2.5 rounded-2xl border border-[#BFDBFE] bg-white/95 px-3 py-2.5 shadow-[0_14px_32px_rgba(11,19,43,0.2)] backdrop-blur-md"
      >
        <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-xl bg-[#1D4ED8] text-white">
          <BadgeIcon className="h-3.5 w-3.5" weight="fill" />
        </span>
        <div className="min-w-0 leading-tight">
          <p className="truncate text-[10.5px] font-semibold text-[#0B0D12]">
            {option.badgeText}
          </p>
          <p className="mt-0.5 truncate text-[9.5px] font-medium text-[#1D4ED8]">
            {option.badgeSub}
          </p>
        </div>
      </motion.div>
    </motion.div>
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
          Scroll or tap to preview each live mobile screen.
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
                    <Icon
                      className="h-4 w-4 sm:h-4.5 sm:w-4.5"
                      weight={active ? "fill" : "regular"}
                    />
                  </span>
                  <span className="truncate">{opt.label}</span>
                </span>
                {active && (
                  <CheckCircle
                    className="hidden h-4 w-4 shrink-0 text-[#1D4ED8] sm:block"
                    weight="fill"
                  />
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

/* ───────────────────── Main Export ───────────────────── */
/**
 * Fruitful-style single-continuous-sticky iPhone journey:
 * - Phase 0 (0.00–0.21): Intro headline centered above with zero overlap while ONE iPhone
 *                        rises from below showing the full-screen InboxHog app boot splash
 *                        and scroll-driven loading bar.
 * - Phase 1 (0.22–0.36): App finishes loading, headline fades out, the SAME iPhone glides
 *                        right, and real mobile-optimized dashboard screens appear live as
 *                        the left storyteller panel slides in.
 * - Phase 2 (0.36–1.00): Docked iPhone transitions smoothly across 4 real mobile dashboard
 *                        screenshots on scroll or click.
 */
export function PhoneJourneySection() {
  const journeyRef = useRef<HTMLDivElement>(null);
  const prefersReducedMotion = useReducedMotion();
  const [isXl, setIsXl] = useState(false);
  const [selectedOption, setSelectedOption] = useState(0);
  const [activeView, setActiveView] = useState<0 | 1 | 2 | 3>(0);
  const [appLoaded, setAppLoaded] = useState(Boolean(prefersReducedMotion));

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

  // Phase 0 intro headline fades completely OUT before phone reaches upper viewport
  const introOpacity = useTransform(smooth, [0, 0.09, 0.16], [1, 1, 0]);
  const introY = useTransform(smooth, [0.08, 0.16], [0, -34]);

  // Single continuous iPhone rises from below showing splash, then glides right
  const phoneY = useTransform(smooth, [0, 0.21, 1], ["54vh", "0vh", "0vh"]);
  const phoneScale = useTransform(smooth, [0, 0.21, 1], [0.92, 1, 1]);
  const phoneX = useTransform(
    smooth,
    [0, 0.22, 0.36, 1],
    [0, 0, isXl ? 280 : 230, isXl ? 280 : 230]
  );

  // Scroll-driven loading bar on splash screen
  const splashProgress = useTransform(smooth, [0.03, 0.21], [0.08, 1]);

  // Left storyteller panel glides in as the phone moves right
  const leftOpacity = useTransform(smooth, [0, 0.23, 0.36], [0, 0, 1]);
  const leftY = useTransform(smooth, [0.23, 0.36], [28, 0]);
  const trackScaleY = useTransform(smooth, [0.36, 1], [0.18, 1]);

  useMotionValueEvent(smooth, "change", (latest) => {
    if (prefersReducedMotion) return;

    if (latest < 0.22) {
      if (appLoaded) setAppLoaded(false);
      if (activeView !== 0) {
        setActiveView(0);
        setSelectedOption(0);
      }
      return;
    }

    if (!appLoaded) setAppLoaded(true);

    const next: 0 | 1 | 2 | 3 =
      latest < 0.48 ? 0 : latest < 0.65 ? 1 : latest < 0.82 ? 2 : 3;
    if (next !== activeView) {
      setActiveView(next);
      setSelectedOption(next);
    }
  });

  const handleSelectOption = (opt: WorkflowOption) => {
    setAppLoaded(true);
    setSelectedOption(opt.id);
    setActiveView(opt.viewIndex);
  };

  const currentOption = WORKFLOW_OPTIONS[activeView];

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
                <RealMobileScreen option={currentOption} />
              </Iphone16ProFrame>
              <p className="mt-4 text-[0.72rem] text-[#64748B]">
                Real InboxHog mobile dashboard
              </p>
            </div>
          </div>
        </div>
      ) : (
        <div ref={journeyRef} className="hidden lg:block lg:h-[360vh]">
          <div className="sticky top-0 flex h-screen w-full items-center justify-center overflow-x-clip px-6 md:px-10">
            <div className="relative flex h-full w-full max-w-[1160px] items-center justify-center">
              {/* Phase 0 Intro Headline (clears completely before phone reaches upper viewport) */}
              <motion.div
                style={{ opacity: introOpacity, y: introY }}
                className="pointer-events-none absolute inset-x-0 top-[6vh] z-10 mx-auto max-w-3xl text-center"
              >
                <h2 className="font-display text-[clamp(2.45rem,4.5vw,3.9rem)] font-semibold leading-[1.06] tracking-[-0.04em] text-[#0B0D12] [text-wrap:balance]">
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

              {/* Single Continuous Rising (App Splash) → Gliding (Real Mobile Dashboard) iPhone 16 Pro */}
              <motion.div
                style={{ x: phoneX, y: phoneY, scale: phoneScale }}
                className="relative z-10 flex flex-col items-center will-change-transform"
              >
                <Iphone16ProFrame darkStatusBar={!appLoaded}>
                  <AnimatePresence mode="wait" initial={false}>
                    {!appLoaded ? (
                      <motion.div
                        key="app-splash"
                        initial={false}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0, scale: 1.04 }}
                        transition={{ duration: 0.34, ease: EDITORIAL_EASE }}
                        className="h-full w-full"
                      >
                        <PhoneSplashScreen splashProgress={splashProgress} />
                      </motion.div>
                    ) : (
                      <RealMobileScreen key={`real-${activeView}`} option={currentOption} />
                    )}
                  </AnimatePresence>
                </Iphone16ProFrame>
                <p className="mt-3 text-[0.7rem] text-[#64748B]">
                  Real InboxHog mobile dashboard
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
              <AnimatePresence mode="wait" initial={false}>
                <RealMobileScreen key={`mob-${activeView}`} option={currentOption} />
              </AnimatePresence>
            </Iphone16ProFrame>
            <p className="mt-3 text-center text-[0.72rem] text-[#64748B]">
              Real InboxHog mobile dashboard
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
