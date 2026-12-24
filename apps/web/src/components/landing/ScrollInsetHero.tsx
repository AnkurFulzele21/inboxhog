"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  AnimatePresence,
  motion,
  useReducedMotion,
  useScroll,
  useSpring,
  useTransform,
} from "motion/react";
import {
  ArrowRight,
  CalendarBlank,
  ChartLineUp,
  ChatCircleDots,
  Check,
  Clock,
  Copy,
  FilmSlate,
  Lightning,
  LockKey,
  PaperPlaneTilt,
  Pause,
  Play,
  Robot,
  ShieldCheck,
  TerminalWindow,
} from "@phosphor-icons/react";
import { cn } from "@/lib/utils";
import { InboxHogLogo } from "./InboxHogLogo";

const EDITORIAL_EASE: [number, number, number, number] = [0.22, 1, 0.36, 1];

interface HeadlineSlide {
  id: string;
  accent: string;
  connector: string;
  badgeText?: string;
  badgeBg: string;
  badgeKind: "text" | "mcp" | "oss";
  subject: string;
}

const HEADLINE_SLIDES: HeadlineSlide[] = [
  {
    id: "manychat",
    accent: "80% cheaper",
    connector: "than",
    badgeText: "MC",
    badgeBg: "#0084FF",
    badgeKind: "text",
    subject: "ManyChat",
  },
  {
    id: "linkdm",
    accent: "70% cheaper",
    connector: "than",
    badgeText: "LD",
    badgeBg: "#7C3AED",
    badgeKind: "text",
    subject: "LinkDM",
  },
  {
    id: "inro",
    accent: "80% cheaper",
    connector: "than",
    badgeText: "IN",
    badgeBg: "#10B981",
    badgeKind: "text",
    subject: "Inrō",
  },
  {
    id: "agents",
    accent: "straight from",
    connector: "",
    badgeBg: "#1D4ED8",
    badgeKind: "mcp",
    subject: "AI agents",
  },
  {
    id: "oss",
    accent: "100% free",
    connector: "&",
    badgeBg: "#0B132B",
    badgeKind: "oss",
    subject: "self-hosted",
  },
];

type TabId = "playbooks" | "schedule" | "inbox" | "leads" | "agents";

interface TutorialTab {
  id: TabId;
  label: string;
  url: string;
  icon: typeof Lightning;
}

const TUTORIAL_TABS: TutorialTab[] = [
  {
    id: "playbooks",
    label: "Automations",
    url: "inboxhog.com/dashboard/schedule",
    icon: Lightning,
  },
  {
    id: "schedule",
    label: "Schedule",
    url: "inboxhog.com/dashboard/schedule",
    icon: CalendarBlank,
  },
  {
    id: "inbox",
    label: "Inbox",
    url: "inboxhog.com/dashboard/inbox",
    icon: ChatCircleDots,
  },
  {
    id: "leads",
    label: "Leads",
    url: "inboxhog.com/dashboard/leads",
    icon: ChartLineUp,
  },
  {
    id: "agents",
    label: "Agents & MCP",
    url: "inboxhog.com/dashboard/agents",
    icon: Robot,
  },
];

interface KeywordPreset {
  keyword: string;
  publicReply: string;
  dmText: string;
  approvedUrl: string;
}

const KEYWORD_PRESETS: KeywordPreset[] = [
  {
    keyword: "GUIDE",
    publicReply: "Just sent the full setup guide to your DMs!",
    dmText: "Hey! Here is the InboxHog guide you asked for. Want the Docker Compose template too?",
    approvedUrl: "https://inboxhog.com/guide",
  },
  {
    keyword: "LINK",
    publicReply: "Check your DMs — dropped the direct link.",
    dmText: "Here is the direct link to the live playbook checklist. Reply with your email for updates.",
    approvedUrl: "https://inboxhog.com/docs",
  },
  {
    keyword: "TEMPLATE",
    publicReply: "Sent our 3-field Playbook template right over!",
    dmText: "Here is the exact Reel-to-DM Playbook template we use on launch videos.",
    approvedUrl: "https://inboxhog.com/templates",
  },
  {
    keyword: "PRICE",
    publicReply: "DM'd you the flat pricing breakdown (no viral overage).",
    dmText: "InboxHog Cloud starts at $29/mo with unlimited contacts — or self-host free under AGPL-3.0.",
    approvedUrl: "https://inboxhog.com/pricing",
  },
];

const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"] as const;
const TIMES = ["9:00 AM", "12:00 PM", "3:00 PM", "6:00 PM"] as const;

type LeadFilter = "all" | "hot" | "email";

interface SampleLead {
  handle: string;
  keyword: string;
  email: string | null;
  intent: "Hot" | "Warm";
  status: string;
}

const SAMPLE_LEADS: SampleLead[] = [
  {
    handle: "@maya.builds",
    keyword: "GUIDE",
    email: "maya@studio.example",
    intent: "Hot",
    status: "Synced to CRM",
  },
  {
    handle: "@dev.arjun",
    keyword: "TEMPLATE",
    email: "arjun@shipfast.example",
    intent: "Hot",
    status: "Replied · 2m ago",
  },
  {
    handle: "@sara.growth",
    keyword: "PRICE",
    email: "sara@agency.example",
    intent: "Warm",
    status: "Link delivered",
  },
  {
    handle: "@kyle.ships",
    keyword: "LINK",
    email: null,
    intent: "Warm",
    status: "Awaiting email",
  },
];

type AgentMode = "mcp" | "cli" | "n8n";

const AGENT_SNIPPETS: Record<
  AgentMode,
  { label: string; caption: string; command: string }
> = {
  mcp: {
    label: "Remote MCP",
    caption: "Streamable HTTP · Zero-key OAuth 2.1",
    command: `claude mcp add inboxhog --transport http \\
  https://inboxhog.com/api/mcp`,
  },
  cli: {
    label: "CLI (npx)",
    caption: "Operate Playbooks, Reels & CRM from terminal",
    command: `npx inboxhog login
npx inboxhog leads export --intent hot --format csv`,
  },
  n8n: {
    label: "n8n / Zapier",
    caption: "Revocable ih_live_ API key · SHA-256 hashed at rest",
    command: `curl "https://inboxhog.com/api/v1/stats/daily" \\
  -H "X-API-Key: ih_live_your_workspace_key"`,
  },
};

const MCP_TOOLS = [
  "list_playbooks",
  "create_or_update_playbook",
  "presign_media_upload",
  "schedule_instagram_reel",
  "list_inbox_conversations",
  "approve_or_send_dm",
  "list_leads",
  "get_daily_lead_report",
];

function LaurelLeft() {
  return (
    <svg
      width="28"
      height="66"
      viewBox="0 0 24 58"
      fill="none"
      aria-hidden="true"
      className="shrink-0 text-[#94A3B8]"
    >
      <path d="M18 54C9 44 6 30 14 10" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
      <ellipse cx="9" cy="43" rx="4.5" ry="2.2" transform="rotate(-38 9 43)" fill="currentColor" opacity="0.65" />
      <ellipse cx="6.5" cy="34" rx="4.5" ry="2.2" transform="rotate(-18 6.5 34)" fill="currentColor" opacity="0.7" />
      <ellipse cx="7" cy="25" rx="4.5" ry="2.2" transform="rotate(8 7 25)" fill="currentColor" opacity="0.75" />
      <ellipse cx="9.5" cy="17" rx="4.2" ry="2.1" transform="rotate(28 9.5 17)" fill="currentColor" opacity="0.8" />
    </svg>
  );
}

function LaurelRight() {
  return (
    <svg
      width="28"
      height="66"
      viewBox="0 0 24 58"
      fill="none"
      aria-hidden="true"
      className="shrink-0 -scale-x-100 text-[#94A3B8]"
    >
      <path d="M18 54C9 44 6 30 14 10" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
      <ellipse cx="9" cy="43" rx="4.5" ry="2.2" transform="rotate(-38 9 43)" fill="currentColor" opacity="0.65" />
      <ellipse cx="6.5" cy="34" rx="4.5" ry="2.2" transform="rotate(-18 6.5 34)" fill="currentColor" opacity="0.7" />
      <ellipse cx="7" cy="25" rx="4.5" ry="2.2" transform="rotate(8 7 25)" fill="currentColor" opacity="0.75" />
      <ellipse cx="9.5" cy="17" rx="4.2" ry="2.1" transform="rotate(28 9.5 17)" fill="currentColor" opacity="0.8" />
    </svg>
  );
}

export function ScrollInsetHero() {
  const prefersReducedMotion = useReducedMotion();
  const heroRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);

  // Rotating MailCheap-style headline
  const [slideIndex, setSlideIndex] = useState(0);
  const [headlinePaused, setHeadlinePaused] = useState(false);

  // Interactive tutorial tabs
  const [activeTab, setActiveTab] = useState<TabId>("playbooks");

  // Tab 1: Playbooks state
  const [selectedKeyword, setSelectedKeyword] = useState<string>("GUIDE");
  const [safetyMode, setSafetyMode] = useState<"draft" | "auto">("draft");
  const [simulated, setSimulated] = useState(false);

  // Tab 2: Schedule state
  const [selectedDay, setSelectedDay] = useState<(typeof DAYS)[number]>("Thu");
  const [selectedTime, setSelectedTime] = useState<(typeof TIMES)[number]>("6:00 PM");
  const [scheduled, setScheduled] = useState(false);

  // Tab 3: Inbox state
  const [aiPaused, setAiPaused] = useState(false);
  const [draftApproved, setDraftApproved] = useState(false);

  // Tab 4: Leads state
  const [leadFilter, setLeadFilter] = useState<LeadFilter>("all");
  const [csvExported, setCsvExported] = useState(false);

  // Tab 5: Agents & MCP state
  const [agentMode, setAgentMode] = useState<AgentMode>("mcp");
  const [copiedKey, setCopiedKey] = useState(false);

  // Smooth Fruitful-style ambient card parallax
  const { scrollYProgress: heroScrollProgress } = useScroll({
    target: heroRef,
    offset: ["start start", "end start"],
  });
  const smoothHeroY = useSpring(heroScrollProgress, {
    stiffness: 120,
    damping: 28,
    mass: 0.25,
  });
  const driftUpSlow = useTransform(smoothHeroY, [0, 1], [0, -70]);
  const driftDownSlow = useTransform(smoothHeroY, [0, 1], [0, 60]);
  const driftUpFast = useTransform(smoothHeroY, [0, 1], [0, -110]);

  // Subtle scroll parallax on the cobalt meadow artwork
  const { scrollYProgress } = useScroll({
    target: stageRef,
    offset: ["start end", "end start"],
  });
  const backdropY = useTransform(scrollYProgress, [0, 1], [-18, 22]);

  useEffect(() => {
    if (prefersReducedMotion || headlinePaused) return;
    const timer = window.setInterval(() => {
      setSlideIndex((prev) => (prev + 1) % HEADLINE_SLIDES.length);
    }, 3400);
    return () => window.clearInterval(timer);
  }, [prefersReducedMotion, headlinePaused]);

  const currentSlide = HEADLINE_SLIDES[slideIndex];
  const currentTabIndex = TUTORIAL_TABS.findIndex((t) => t.id === activeTab);
  const currentTab = TUTORIAL_TABS[currentTabIndex];
  const nextTab = TUTORIAL_TABS[(currentTabIndex + 1) % TUTORIAL_TABS.length];

  const activePreset =
    KEYWORD_PRESETS.find((k) => k.keyword === selectedKeyword) ?? KEYWORD_PRESETS[0];

  const filteredLeads = SAMPLE_LEADS.filter((lead) => {
    if (leadFilter === "hot") return lead.intent === "Hot";
    if (leadFilter === "email") return Boolean(lead.email);
    return true;
  });

  const handleSimulateComment = () => {
    setSimulated(true);
    window.setTimeout(() => setSimulated(false), 3200);
  };

  const handleExportCsv = () => {
    setCsvExported(true);
    window.setTimeout(() => setCsvExported(false), 2500);
  };

  const handleCopyAgentSnippet = async () => {
    try {
      await navigator.clipboard.writeText(AGENT_SNIPPETS[agentMode].command);
      setCopiedKey(true);
      window.setTimeout(() => setCopiedKey(false), 2000);
    } catch {
      setCopiedKey(true);
      window.setTimeout(() => setCopiedKey(false), 2000);
    }
  };

  return (
    <div id="hero" ref={heroRef} className="relative overflow-x-clip bg-white">
      <section
        className="relative px-3.5 pb-10 pt-24 sm:px-4 sm:pb-12 sm:pt-32 md:px-8 md:pb-16 md:pt-36"
        style={{
          background:
            "linear-gradient(180deg, #EAF3FB 0%, #D9EBF9 42%, #EEF5FC 74%, #FFFFFF 100%)",
        }}
      >
        {/* Subtle luminous radial sky highlight */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute left-1/2 top-16 h-[560px] w-[1080px] -translate-x-1/2 rounded-full bg-white/55 blur-3xl"
        />

        {/* 5 softly blurred ambient depth cards (Fruitful sky backdrop) */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 hidden overflow-hidden md:block"
        >
          <motion.div
            style={prefersReducedMotion ? undefined : { y: driftUpSlow }}
            className="absolute -left-10 top-32 w-64 rounded-3xl border border-white/70 bg-white/70 p-5 opacity-60 shadow-lg blur-[11px]"
          >
            <div className="h-3 w-24 rounded-full bg-[#F59E0B]/70" />
            <div className="mt-3.5 h-3.5 w-44 rounded-full bg-[#94A3B8]/50" />
            <div className="mt-2.5 h-3 w-36 rounded-full bg-[#CBD5E1]/60" />
          </motion.div>

          <motion.div
            style={prefersReducedMotion ? undefined : { y: driftDownSlow }}
            className="absolute left-6 top-[46%] w-64 rounded-3xl border border-white/70 bg-white/75 p-5 opacity-55 shadow-lg blur-[11px]"
          >
            <div className="flex items-center gap-2.5">
              <span className="h-8 w-8 rounded-full bg-[#1D4ED8]/40" />
              <span className="h-3 w-28 rounded-full bg-[#94A3B8]/50" />
            </div>
            <div className="mt-3.5 h-12 w-full rounded-xl bg-[#BFDBFE]/55" />
          </motion.div>

          <motion.div
            style={prefersReducedMotion ? undefined : { y: driftDownSlow }}
            className="absolute right-6 top-28 w-68 rounded-3xl border border-white/70 bg-white/70 p-5 opacity-60 shadow-lg blur-[11px]"
          >
            <div className="flex items-center justify-between">
              <span className="h-3.5 w-24 rounded-full bg-[#1D4ED8]/50" />
              <span className="h-6 w-14 rounded-full bg-[#10B981]/50" />
            </div>
            <div className="mt-3.5 h-3.5 w-48 rounded-full bg-[#94A3B8]/45" />
          </motion.div>

          <motion.div
            style={prefersReducedMotion ? undefined : { y: driftUpFast }}
            className="absolute -right-8 top-[42%] w-72 rounded-3xl border border-white/70 bg-[#DBEAFE]/75 p-5 opacity-60 shadow-lg blur-[11px]"
          >
            <div className="h-9 w-28 rounded-xl bg-[#1D4ED8]/45" />
            <div className="mt-3.5 h-3 w-40 rounded-full bg-[#64748B]/45" />
          </motion.div>

          <motion.div
            style={prefersReducedMotion ? undefined : { y: driftUpSlow }}
            className="absolute bottom-24 right-[10%] w-64 rounded-3xl border border-white/70 bg-white/75 p-5 opacity-55 shadow-lg blur-[11px]"
          >
            <div className="h-3.5 w-28 rounded-full bg-[#E11D48]/35" />
            <div className="mt-3 h-3 w-44 rounded-full bg-[#CBD5E1]/70" />
          </motion.div>
        </div>

        {/* Top Editorial Header */}
        <div className="relative z-10 mx-auto max-w-5xl px-1 text-center sm:px-6">
          <a
            href="#pricing"
            className="inline-flex max-w-full items-center gap-2 rounded-full border border-[#DBEAFE] bg-white/88 px-3 py-1.5 text-[11.5px] font-medium text-[#1E40AF] shadow-[0_2px_10px_rgba(29,78,216,0.06)] backdrop-blur-sm transition-colors hover:bg-white sm:px-3.5 sm:text-xs"
          >
            <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-[#1D4ED8]" aria-hidden="true" />
            <span className="truncate">Instagram Platform API · Unlimited contacts</span>
            <ArrowRight className="h-3 w-3 shrink-0" weight="bold" />
          </a>

          <h1 className="font-display mt-5 text-[2.15rem] font-semibold leading-[1.06] tracking-[-0.04em] text-[#0B0D12] sm:mt-6 sm:text-[3.1rem] lg:text-[4.25rem]">
            <span className="block">Run your Instagram DMs</span>

            <span
              className="mt-1 flex min-h-[2.35em] cursor-pointer select-none items-center justify-center sm:mt-0.5 sm:min-h-[1.22em]"
              onMouseEnter={() => setHeadlinePaused(true)}
              onMouseLeave={() => setHeadlinePaused(false)}
              onFocus={() => setHeadlinePaused(true)}
              onBlur={() => setHeadlinePaused(false)}
              onClick={() => setSlideIndex((prev) => (prev + 1) % HEADLINE_SLIDES.length)}
              role="button"
              tabIndex={0}
              aria-label={`Comparison highlight: ${currentSlide.accent} ${currentSlide.connector} ${currentSlide.subject}. Click to cycle.`}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  setSlideIndex((prev) => (prev + 1) % HEADLINE_SLIDES.length);
                }
              }}
            >
              <AnimatePresence mode="wait" initial={false}>
                <motion.span
                  key={currentSlide.id}
                  initial={
                    prefersReducedMotion
                      ? { opacity: 1 }
                      : { opacity: 0, y: 10 }
                  }
                  animate={
                    prefersReducedMotion
                      ? { opacity: 1 }
                      : { opacity: 1, y: 0 }
                  }
                  exit={
                    prefersReducedMotion
                      ? { opacity: 0 }
                      : { opacity: 0, y: -10 }
                  }
                  transition={{ duration: 0.34, ease: EDITORIAL_EASE }}
                  className="inline-flex flex-wrap items-center justify-center gap-x-[0.22em] gap-y-1"
                >
                  <span className="font-editorial-serif font-normal italic tracking-[-0.015em] text-[#1D4ED8]">
                    {currentSlide.accent}
                  </span>
                  {currentSlide.connector && (
                    <span className="font-display font-semibold text-[#0B0D12]">
                      {currentSlide.connector}
                    </span>
                  )}
                  <span className="inline-flex items-center gap-[0.18em]">
                    <span
                      aria-hidden="true"
                      style={{ backgroundColor: currentSlide.badgeBg }}
                      className="inline-flex h-[0.86em] w-[0.86em] items-center justify-center rounded-[0.22em] align-[-0.08em] font-mono text-[0.36em] font-bold text-white shadow-[0_4px_14px_rgba(11,19,43,0.18)]"
                    >
                      {currentSlide.badgeKind === "text" && currentSlide.badgeText}
                      {currentSlide.badgeKind === "mcp" && (
                        <Robot className="h-[1.55em] w-[1.55em]" weight="fill" />
                      )}
                      {currentSlide.badgeKind === "oss" && (
                        <TerminalWindow className="h-[1.55em] w-[1.55em]" weight="bold" />
                      )}
                    </span>
                    <span className="font-display font-semibold text-[#0B0D12]">
                      {currentSlide.subject}
                    </span>
                  </span>
                </motion.span>
              </AnimatePresence>
            </span>
          </h1>

          <p className="mx-auto mt-4 max-w-[560px] text-[0.98rem] leading-[1.58] text-[#475569] sm:mt-5 sm:text-[1.125rem]">
            Schedule Reels, auto-reply to comments, and close DMs with AI. Flat pricing from $29/mo with unlimited contacts — zero viral overage bills.
          </p>

          <div className="mx-auto mt-6 flex w-full max-w-[340px] flex-col items-stretch justify-center gap-2.5 sm:mt-7 sm:w-auto sm:max-w-none sm:flex-row sm:items-center sm:gap-3">
            <Link
              href="/login?mode=signup"
              className="inline-flex h-12 items-center justify-center gap-2 rounded-full bg-[#1D4ED8] px-6 text-[0.95rem] font-semibold text-white shadow-[0_8px_22px_rgba(29,78,216,0.24)] transition-all hover:bg-[#1E40AF] active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1D4ED8]"
            >
              <span>Get started</span>
              <ArrowRight className="h-4 w-4" weight="bold" />
            </Link>
            <a
              href="#pricing"
              className="inline-flex h-12 items-center justify-center gap-2 rounded-full border border-[#E4E7EC] bg-white px-5 text-[0.95rem] font-medium text-[#0B0D12] shadow-[0_2px_8px_rgba(11,13,18,0.04)] transition-colors hover:bg-[#F8FAFC] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1D4ED8]"
            >
              See pricing
            </a>
          </div>
        </div>

        {/* Folio-Topaz Scenic Cobalt Meadow Showcase Frame + Interactive Browser Window */}
        <div
          ref={stageRef}
          className="relative z-10 mx-auto mt-8 max-w-[1220px] px-0 sm:mt-12 sm:px-6"
        >
          <div className="relative overflow-hidden rounded-[22px] border border-[#DBEAFE] bg-[#0B132B] px-2.5 pb-5 pt-4 shadow-[0_24px_64px_-20px_rgba(11,19,43,0.26)] sm:rounded-[34px] sm:px-8 sm:pb-12 sm:pt-8 md:px-12 md:pb-14 md:pt-10">
            {/* Bespoke Painterly Cobalt Hills & Wildflower Meadow Backdrop */}
            <motion.img
              style={prefersReducedMotion ? undefined : { y: backdropY, scale: 1.06 }}
              src="/images/hero-cobalt-meadow.jpg"
              alt=""
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 h-full w-full select-none object-cover object-center"
            />
            {/* Top atmospheric mist fade so pill tabs stay effortlessly crisp */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-0 top-0 h-[32%] bg-gradient-to-b from-white/75 via-[#EFF6FF]/25 to-transparent"
            />
            {/* Subtle bottom vignette framing the wildflower meadow */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-0 bottom-0 h-[34%] bg-gradient-to-t from-[#0B132B]/45 via-transparent to-transparent"
            />

            {/* Single-row swipeable mobile pill tab bar */}
            <div
              role="tablist"
              aria-label="Interactive product walkthrough"
              className="no-scrollbar relative z-10 mx-auto mb-4 flex max-w-full flex-nowrap items-center justify-start gap-1 overflow-x-auto rounded-full border border-white/85 bg-white/88 p-1 shadow-[0_10px_28px_rgba(11,19,43,0.12)] backdrop-blur-md sm:mb-6 sm:w-fit sm:justify-center sm:p-1.5"
            >
              {TUTORIAL_TABS.map((tab) => {
                const Icon = tab.icon;
                const isActive = activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    aria-selected={isActive}
                    onClick={() => setActiveTab(tab.id)}
                    className={cn(
                      "relative inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full px-3 py-2 text-xs font-semibold transition-colors sm:px-4 sm:text-[0.8125rem]",
                      isActive ? "text-white" : "text-[#334155] hover:text-[#0B0D12]"
                    )}
                  >
                    {isActive && (
                      <motion.span
                        layoutId="hero-tutorial-tab"
                        transition={{ type: "spring", stiffness: 420, damping: 32 }}
                        className="absolute inset-0 rounded-full bg-[#1D4ED8] shadow-[0_6px_18px_rgba(29,78,216,0.34)]"
                      />
                    )}
                    <Icon
                      className="relative z-10 h-3.5 w-3.5"
                      weight={isActive ? "fill" : "regular"}
                    />
                    <span className="relative z-10">{tab.label}</span>
                  </button>
                );
              })}
            </div>

            {/* Elevated Interactive Browser Window */}
            <div className="relative z-10 mx-auto max-w-[980px] overflow-hidden rounded-[20px] border border-white/85 bg-white shadow-[0_32px_90px_-14px_rgba(11,19,43,0.48)]">
              {/* Browser Top Bar */}
              <div className="flex items-center justify-center gap-3 border-b border-[#E4E7EC] bg-[#F8FAFC] px-3 py-2 sm:justify-between sm:px-4 sm:py-2.5">
                <div className="hidden items-center gap-1.5 sm:flex" aria-hidden="true">
                  <span className="h-2.5 w-2.5 rounded-full bg-[#CBD5E1]" />
                  <span className="h-2.5 w-2.5 rounded-full bg-[#CBD5E1]" />
                  <span className="h-2.5 w-2.5 rounded-full bg-[#CBD5E1]" />
                </div>

                <div className="inline-flex max-w-full min-w-0 items-center gap-1.5 rounded-full border border-[#E4E7EC] bg-white px-3 py-1 font-mono text-[11px] text-[#475569] sm:px-3.5 sm:text-xs">
                  <LockKey className="h-3 w-3 shrink-0 text-[#047857]" weight="fill" />
                  <span className="truncate">{currentTab.url}</span>
                </div>

                <span className="hidden items-center gap-1.5 rounded-full bg-[#EFF6FF] px-2.5 py-1 text-[11px] font-semibold text-[#1E40AF] sm:inline-flex">
                  <span className="relative flex h-1.5 w-1.5">
                    <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[#1D4ED8] opacity-60" />
                    <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-[#1D4ED8]" />
                  </span>
                  Interactive demo
                </span>
              </div>

              {/* 2-Column App Shell */}
              <div className="grid md:grid-cols-[196px_1fr]">
                {/* Synced Left Sidebar */}
                <aside className="hidden flex-col justify-between border-r border-[#E4E7EC] bg-[#F8FAFC]/80 p-3.5 md:flex">
                  <div>
                    <div className="px-2 pb-4 pt-1">
                      <InboxHogLogo size={22} wordmarkClassName="text-[0.95rem]" />
                    </div>
                    <nav className="space-y-1" aria-label="Demo app navigation">
                      {TUTORIAL_TABS.map((item) => {
                        const Icon = item.icon;
                        const active = activeTab === item.id;
                        return (
                          <button
                            key={item.id}
                            type="button"
                            onClick={() => setActiveTab(item.id)}
                            className={cn(
                              "flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-xs font-medium transition-colors",
                              active
                                ? "bg-[#EFF6FF] font-semibold text-[#1D4ED8]"
                                : "text-[#475569] hover:bg-white hover:text-[#0B0D12]"
                            )}
                          >
                            <Icon
                              className="h-3.5 w-3.5 shrink-0"
                              weight={active ? "fill" : "regular"}
                            />
                            <span className="truncate">{item.label}</span>
                          </button>
                        );
                      })}
                    </nav>
                  </div>

                  <div className="rounded-xl border border-[#E4E7EC] bg-white p-2.5">
                    <div className="flex items-center gap-2">
                      <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#0B132B] text-[10px] font-bold text-white">
                        CS
                      </div>
                      <div className="min-w-0">
                        <p className="truncate font-mono text-[11px] font-semibold text-[#0B0D12]">
                          @creator.studio
                        </p>
                        <p className="flex items-center gap-1 text-[10px] font-medium text-[#047857]">
                          <span className="h-1.5 w-1.5 rounded-full bg-[#047857]" />
                          Meta API Live
                        </p>
                      </div>
                    </div>
                  </div>
                </aside>

                {/* Right Interactive Canvas */}
                <div className="flex min-h-[340px] flex-col justify-between bg-white sm:min-h-[450px]">
                  <div className="flex-1 p-4 sm:p-6">
                    <AnimatePresence mode="wait">
                      {activeTab === "playbooks" && (
                        <motion.div
                          key="panel-playbooks"
                          initial={{ opacity: 0, y: 10 }}
                          animate={{ opacity: 1, y: 0 }}
                          exit={{ opacity: 0, y: -8 }}
                          transition={{ duration: 0.24, ease: EDITORIAL_EASE }}
                          className="space-y-4"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E4E7EC] pb-3.5">
                            <div>
                              <p className="text-[11px] font-medium text-[#64748B]">
                                Playbooks &rsaquo; <span className="font-semibold text-[#0B0D12]">Reel Launch Funnel</span>
                              </p>
                            </div>
                            <div className="flex flex-wrap items-center gap-2">
                              <div className="inline-flex rounded-full border border-[#E4E7EC] bg-[#F8FAFC] p-0.5 text-[11px] font-semibold">
                                <button
                                  type="button"
                                  onClick={() => setSafetyMode("draft")}
                                  className={cn(
                                    "rounded-full px-2.5 py-1 transition-colors",
                                    safetyMode === "draft"
                                      ? "bg-white text-[#0B0D12] shadow-xs"
                                      : "text-[#64748B] hover:text-[#0B0D12]"
                                  )}
                                >
                                  Draft &amp; Approve
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setSafetyMode("auto")}
                                  className={cn(
                                    "rounded-full px-2.5 py-1 transition-colors",
                                    safetyMode === "auto"
                                      ? "bg-[#1D4ED8] text-white"
                                      : "text-[#64748B] hover:text-[#0B0D12]"
                                  )}
                                >
                                  Auto-Send
                                </button>
                              </div>
                              <button
                                type="button"
                                onClick={handleSimulateComment}
                                className="inline-flex items-center gap-1.5 rounded-full bg-[#0B0D12] px-3 py-1.5 text-[11px] font-semibold text-white transition-colors hover:bg-[#1D4ED8]"
                              >
                                <Play className="h-3 w-3" weight="fill" />
                                Simulate comment
                              </button>
                            </div>
                          </div>

                          {simulated && (
                            <div className="flex items-center gap-2 rounded-xl border border-[#A7F3D0] bg-[#ECFDF5] px-3.5 py-2 text-xs font-medium text-[#047857]">
                              <Check className="h-3.5 w-3.5 shrink-0" weight="bold" />
                              <span>
                                Caught <span className="font-mono font-semibold">@alex.dev</span> comment{" "}
                                <span className="font-mono font-semibold">&lsquo;{selectedKeyword}&rsquo;</span> &rarr;{" "}
                                {safetyMode === "draft"
                                  ? "draft queued for approval in 180ms"
                                  : "DM queued in 180ms"}
                              </span>
                            </div>
                          )}

                          <div>
                            <p className="text-xs font-semibold text-[#475569]">
                              01 · Trigger Keyword (click to test)
                            </p>
                            <div className="mt-2 flex flex-wrap gap-2">
                              {KEYWORD_PRESETS.map((preset) => {
                                const isSel = preset.keyword === selectedKeyword;
                                return (
                                  <button
                                    key={preset.keyword}
                                    type="button"
                                    onClick={() => setSelectedKeyword(preset.keyword)}
                                    className={cn(
                                      "rounded-lg border px-3 py-1.5 font-mono text-xs font-semibold transition-colors",
                                      isSel
                                        ? "border-[#1D4ED8] bg-[#EFF6FF] text-[#1D4ED8]"
                                        : "border-[#E4E7EC] bg-white text-[#475569] hover:border-[#94A3B8]"
                                    )}
                                  >
                                    {preset.keyword}
                                  </button>
                                );
                              })}
                            </div>
                          </div>

                          <div className="grid gap-3 sm:grid-cols-2">
                            <div className="rounded-xl border border-[#E4E7EC] bg-[#F8FAFC] p-3.5">
                              <p className="flex items-center gap-1.5 text-[11px] font-semibold text-[#475569]">
                                <ChatCircleDots className="h-3.5 w-3.5 text-[#1D4ED8]" weight="fill" />
                                Rotated public reply
                              </p>
                              <p className="mt-2 text-xs leading-relaxed text-[#0B0D12]">
                                {activePreset.publicReply}
                              </p>
                            </div>
                            <div className="rounded-xl bg-[#0F1117] p-3.5 text-white">
                              <div className="flex items-center justify-between text-[11px] font-semibold text-[#93C5FD]">
                                <span>Private DM preview</span>
                                <span>{safetyMode === "draft" ? "Review" : "Auto-send"}</span>
                              </div>
                              <p className="mt-2 text-xs leading-relaxed text-[#E2E8F0]">
                                {activePreset.dmText}
                              </p>
                            </div>
                          </div>

                          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#E4E7EC] bg-white px-3.5 py-2.5">
                            <div className="min-w-0">
                              <p className="text-[11px] font-semibold text-[#475569]">
                                Approved URL Whitelist
                              </p>
                              <p className="truncate font-mono text-xs text-[#0B0D12]">
                                {activePreset.approvedUrl}
                              </p>
                            </div>
                            <span className="inline-flex items-center gap-1 rounded-full bg-[#ECFDF5] px-2.5 py-1 text-[11px] font-semibold text-[#047857]">
                              <ShieldCheck className="h-3.5 w-3.5" weight="fill" />
                              Whitelist enforced
                            </span>
                          </div>
                        </motion.div>
                      )}

                      {activeTab === "schedule" && (
                        <motion.div
                          key="panel-schedule"
                          initial={{ opacity: 0, y: 10 }}
                          animate={{ opacity: 1, y: 0 }}
                          exit={{ opacity: 0, y: -8 }}
                          transition={{ duration: 0.24, ease: EDITORIAL_EASE }}
                          className="space-y-4"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E4E7EC] pb-3.5">
                            <div className="flex items-center gap-2.5">
                              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#0B132B] text-white">
                                <FilmSlate className="h-4 w-4" />
                              </div>
                              <div>
                                <p className="text-xs font-semibold text-[#0B0D12]">
                                  Reels &rsaquo; reel-launch-demo.mp4
                                </p>
                              </div>
                            </div>
                            <div className="flex items-center gap-2">
                              <span className="rounded-full bg-[#F1F5F9] px-2.5 py-1 font-mono text-[10px] font-semibold text-[#475569]">
                                Direct R2 MP4
                              </span>
                              <button
                                type="button"
                                onClick={() => setScheduled(true)}
                                className="inline-flex items-center gap-1.5 rounded-full bg-[#1D4ED8] px-3 py-1.5 text-[11px] font-semibold text-white transition-colors hover:bg-[#1E40AF]"
                              >
                                <CalendarBlank className="h-3 w-3" weight="bold" />
                                Schedule Reel
                              </button>
                            </div>
                          </div>

                          <div className="mx-auto max-w-lg rounded-2xl border border-[#E4E7EC] bg-[#F8FAFC]/70 p-4 sm:p-5">
                            <div className="rounded-xl border border-[#DBEAFE] bg-[#EFF6FF] px-3.5 py-2.5 text-xs text-[#1E40AF]">
                              <span className="inline-flex items-center gap-1.5 font-semibold">
                                <Lightning className="h-3.5 w-3.5" weight="fill" />
                                Best time to post:
                              </span>{" "}
                              Your followers engage most on Thu around 6:00 PM
                            </div>

                            <div className="mt-4">
                              <p className="text-[11px] font-semibold text-[#525866]">Day</p>
                              <div className="mt-2 grid grid-cols-4 gap-1.5 sm:flex sm:flex-wrap">
                                {DAYS.map((day) => {
                                  const active = selectedDay === day;
                                  return (
                                    <button
                                      key={day}
                                      type="button"
                                      onClick={() => {
                                        setSelectedDay(day);
                                        setScheduled(false);
                                      }}
                                      className={cn(
                                        "rounded-lg border px-2 py-2 text-xs font-semibold transition-colors sm:px-2.5 sm:py-1.5",
                                        active
                                          ? "border-[#1D4ED8] bg-[#1D4ED8] text-white"
                                          : "border-[#E4E7EC] bg-white text-[#475569] hover:border-[#94A3B8]"
                                      )}
                                    >
                                      {day}
                                    </button>
                                  );
                                })}
                              </div>
                            </div>

                            <div className="mt-4">
                              <p className="text-[11px] font-semibold text-[#525866]">Time</p>
                              <div className="mt-2 grid grid-cols-2 gap-1.5 sm:flex sm:flex-wrap">
                                {TIMES.map((time) => {
                                  const active = selectedTime === time;
                                  return (
                                    <button
                                      key={time}
                                      type="button"
                                      onClick={() => {
                                        setSelectedTime(time);
                                        setScheduled(false);
                                      }}
                                      className={cn(
                                        "rounded-lg border px-3 py-2 text-xs font-semibold transition-colors sm:py-1.5",
                                        active
                                          ? "border-[#0B0D12] bg-[#0B0D12] text-white"
                                          : "border-[#E4E7EC] bg-white text-[#475569] hover:border-[#94A3B8]"
                                      )}
                                    >
                                      {time}
                                    </button>
                                  );
                                })}
                              </div>
                            </div>

                            <div className="mt-4 flex items-center gap-2 rounded-lg border border-[#E4E7EC] bg-white px-3 py-2 text-xs text-[#334155]">
                              <Lightning className="h-3.5 w-3.5 shrink-0 text-[#1D4ED8]" weight="fill" />
                              <span className="truncate">
                                Attached Playbook:{" "}
                                <strong className="text-[#0B0D12]">Reel Launch Funnel (GUIDE)</strong>
                              </span>
                            </div>

                            <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-[#E4E7EC] pt-3.5">
                              <p className="font-mono text-xs text-[#475569]">
                                {selectedDay}, {selectedTime} · QStash Worker
                              </p>
                              {scheduled ? (
                                <div className="flex items-center gap-2">
                                  <span className="inline-flex items-center gap-1 rounded-full bg-[#ECFDF5] px-3 py-1.5 text-xs font-semibold text-[#047857]">
                                    <Check className="h-3.5 w-3.5" weight="bold" />
                                    Scheduled for {selectedDay}, {selectedTime}
                                  </span>
                                  <button
                                    type="button"
                                    onClick={() => setScheduled(false)}
                                    className="text-xs font-medium text-[#525866] hover:text-[#0B0D12] hover:underline"
                                  >
                                    Edit time
                                  </button>
                                </div>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => setScheduled(true)}
                                  className="inline-flex items-center gap-1.5 rounded-full bg-[#0B0D12] px-4 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-[#1D4ED8]"
                                >
                                  <CalendarBlank className="h-3.5 w-3.5" weight="bold" />
                                  Schedule Reel
                                </button>
                              )}
                            </div>
                          </div>
                        </motion.div>
                      )}

                      {activeTab === "inbox" && (
                        <motion.div
                          key="panel-inbox"
                          initial={{ opacity: 0, y: 10 }}
                          animate={{ opacity: 1, y: 0 }}
                          exit={{ opacity: 0, y: -8 }}
                          transition={{ duration: 0.24, ease: EDITORIAL_EASE }}
                          className="space-y-4"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E4E7EC] pb-3.5">
                            <div className="flex items-center gap-2.5">
                              <img
                                src="/images/creator-card-1.jpg"
                                alt="@maya.builds"
                                className="h-8 w-8 rounded-full object-cover object-top"
                              />
                              <div>
                                <p className="text-xs font-semibold text-[#0B0D12]">
                                  Inbox &rsaquo; <span className="font-mono">@maya.builds</span>
                                </p>
                              </div>
                            </div>
                            <div className="flex items-center gap-2">
                              <span className="inline-flex items-center gap-1 rounded-full bg-[#F1F5F9] px-2.5 py-1 font-mono text-[10px] font-semibold text-[#475569] tabular-nums">
                                <Clock className="h-3 w-3" />
                                23h 54m Meta window
                              </span>
                              <button
                                type="button"
                                onClick={() => setAiPaused((p) => !p)}
                                className={cn(
                                  "inline-flex items-center gap-1 rounded-full border px-3 py-1 text-[11px] font-semibold transition-colors",
                                  aiPaused
                                    ? "border-[#FCD34D] bg-[#FFFBEB] text-[#92400E]"
                                    : "border-[#E4E7EC] bg-white text-[#334155] hover:bg-[#F8FAFC]"
                                )}
                              >
                                {aiPaused ? (
                                  <>
                                    <Play className="h-3 w-3" weight="fill" />
                                    Resume AI
                                  </>
                                ) : (
                                  <>
                                    <Pause className="h-3 w-3" weight="fill" />
                                    Pause AI
                                  </>
                                )}
                              </button>
                            </div>
                          </div>

                          <div className="rounded-xl border border-[#E4E7EC] bg-[#F8FAFC] p-4">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <span className="font-mono text-xs font-semibold text-[#0B0D12]">
                                @maya.builds
                              </span>
                              <span className="rounded-full bg-[#EFF6FF] px-2.5 py-0.5 font-mono text-[10px] font-semibold text-[#1D4ED8]">
                                maya@studio.example
                              </span>
                            </div>
                            <p className="mt-2 text-sm leading-relaxed text-[#334155]">
                              &ldquo;Does InboxHog work with Claude MCP and Docker self-hosting?&rdquo;
                            </p>
                          </div>

                          {aiPaused ? (
                            <div className="rounded-2xl border border-[#FCD34D] bg-[#FFFBEB] p-4 text-[#92400E]">
                              <p className="flex items-center gap-1.5 text-xs font-semibold">
                                <Pause className="h-4 w-4" weight="fill" />
                                AI paused for this thread — manual takeover active
                              </p>
                              <p className="mt-1.5 text-xs leading-relaxed">
                                InboxHog will wait for your manual reply before resuming automated AI Closer drafts.
                              </p>
                              <button
                                type="button"
                                onClick={() => setAiPaused(false)}
                                className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-[#92400E] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[#78350F]"
                              >
                                <Play className="h-3 w-3" weight="fill" />
                                Resume AI
                              </button>
                            </div>
                          ) : (
                            <div
                              className={cn(
                                "rounded-2xl border p-4 transition-colors",
                                draftApproved
                                  ? "border-[#1D4ED8] bg-[#1D4ED8] text-white"
                                  : "border-[#BFDBFE] bg-[#EFF6FF] text-[#0B0D12]"
                              )}
                            >
                              <div className="flex flex-wrap items-center justify-between gap-2">
                                <p className="flex items-center gap-1.5 text-xs font-semibold">
                                  <Lightning className="h-4 w-4" weight="fill" />
                                  {draftApproved
                                    ? "Delivered via Meta Graph API · Lead synced"
                                    : "Pending AI Closer Draft"}
                                </p>
                                <span
                                  className={cn(
                                    "inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[10px] font-semibold",
                                    draftApproved
                                      ? "bg-white/20 text-white"
                                      : "bg-[#ECFDF5] text-[#047857]"
                                  )}
                                >
                                  <ShieldCheck className="h-3 w-3" weight="fill" />
                                  URL whitelist passed
                                </span>
                              </div>
                              <p className="mt-2 text-sm leading-relaxed">
                                Yes! Connect Claude Desktop over Remote MCP (/api/mcp) and self-host free with Docker Compose: https://inboxhog.com/docs
                              </p>
                              <div className="mt-3 flex flex-wrap items-center gap-2">
                                {!draftApproved ? (
                                  <button
                                    type="button"
                                    onClick={() => setDraftApproved(true)}
                                    className="inline-flex items-center gap-1.5 rounded-full bg-[#1D4ED8] px-4 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-[#1E40AF]"
                                  >
                                    <PaperPlaneTilt className="h-3.5 w-3.5" weight="fill" />
                                    Approve &amp; Send
                                  </button>
                                ) : (
                                  <button
                                    type="button"
                                    onClick={() => setDraftApproved(false)}
                                    className="rounded-full bg-white/20 px-3 py-1 text-xs font-medium text-white hover:bg-white/30"
                                  >
                                    Reset demo
                                  </button>
                                )}
                              </div>
                            </div>
                          )}
                        </motion.div>
                      )}

                      {activeTab === "leads" && (
                        <motion.div
                          key="panel-leads"
                          initial={{ opacity: 0, y: 10 }}
                          animate={{ opacity: 1, y: 0 }}
                          exit={{ opacity: 0, y: -8 }}
                          transition={{ duration: 0.24, ease: EDITORIAL_EASE }}
                          className="space-y-4"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E4E7EC] pb-3.5">
                            <p className="text-xs font-semibold text-[#0B0D12]">
                              Leads CRM &rsaquo; <span className="tabular-nums">1,284 contacts</span>
                            </p>
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="rounded-full bg-[#ECFDF5] px-2.5 py-1 text-[10px] font-semibold text-[#047857]">
                                $0 viral overage
                              </span>
                              <button
                                type="button"
                                onClick={handleExportCsv}
                                className="inline-flex items-center gap-1.5 rounded-full border border-[#E4E7EC] bg-white px-3 py-1.5 text-[11px] font-semibold text-[#0B0D12] transition-colors hover:bg-[#F8FAFC]"
                              >
                                {csvExported ? (
                                  <>
                                    <Check className="h-3 w-3 text-[#047857]" weight="bold" />
                                    <span className="text-[#047857]">Exported formula-safe CSV</span>
                                  </>
                                ) : (
                                  <span>Export CSV</span>
                                )}
                              </button>
                            </div>
                          </div>

                          <div className="flex flex-wrap items-center gap-1.5">
                            {(
                              [
                                { id: "all", label: "All" },
                                { id: "hot", label: "Hot Intent" },
                                { id: "email", label: "Has Email" },
                              ] as Array<{ id: LeadFilter; label: string }>
                            ).map((filter) => {
                              const active = leadFilter === filter.id;
                              return (
                                <button
                                  key={filter.id}
                                  type="button"
                                  onClick={() => setLeadFilter(filter.id)}
                                  className={cn(
                                    "rounded-full px-3 py-1 text-xs font-semibold transition-colors",
                                    active
                                      ? "bg-[#EFF6FF] text-[#1D4ED8]"
                                      : "bg-[#F8FAFC] text-[#525866] hover:text-[#0B0D12]"
                                  )}
                                >
                                  {filter.label}
                                </button>
                              );
                            })}
                          </div>

                          <div className="overflow-x-auto rounded-xl border border-[#E4E7EC]">
                            <table className="w-full min-w-[460px] text-left text-xs">
                              <thead className="bg-[#F8FAFC] text-[11px] font-semibold text-[#475569]">
                                <tr>
                                  <th className="px-3.5 py-2.5">Handle</th>
                                  <th className="px-3.5 py-2.5">Keyword</th>
                                  <th className="px-3.5 py-2.5">Email</th>
                                  <th className="px-3.5 py-2.5">Intent</th>
                                  <th className="px-3.5 py-2.5">Status</th>
                                </tr>
                              </thead>
                              <tbody className="divide-y divide-[#E4E7EC] bg-white">
                                {filteredLeads.map((lead) => (
                                  <tr key={lead.handle} className="hover:bg-[#F8FAFC]/60">
                                    <td className="px-3.5 py-2.5 font-mono font-semibold text-[#0B0D12]">
                                      {lead.handle}
                                    </td>
                                    <td className="px-3.5 py-2.5">
                                      <span className="rounded bg-[#F1F5F9] px-1.5 py-0.5 font-mono text-[10px] font-semibold text-[#334155]">
                                        {lead.keyword}
                                      </span>
                                    </td>
                                    <td className="px-3.5 py-2.5 font-mono text-[#475569]">
                                      {lead.email ?? "—"}
                                    </td>
                                    <td className="px-3.5 py-2.5">
                                      <span
                                        className={cn(
                                          "rounded-full px-2 py-0.5 text-[10px] font-semibold",
                                          lead.intent === "Hot"
                                            ? "bg-[#EFF6FF] text-[#1D4ED8]"
                                            : "bg-[#F1F5F9] text-[#475569]"
                                        )}
                                      >
                                        {lead.intent}
                                      </span>
                                    </td>
                                    <td className="px-3.5 py-2.5 text-[#525866]">{lead.status}</td>
                                  </tr>
                                ))}
                              </tbody>
                            </table>
                          </div>
                        </motion.div>
                      )}

                      {activeTab === "agents" && (
                        <motion.div
                          key="panel-agents"
                          initial={{ opacity: 0, y: 10 }}
                          animate={{ opacity: 1, y: 0 }}
                          exit={{ opacity: 0, y: -8 }}
                          transition={{ duration: 0.24, ease: EDITORIAL_EASE }}
                          className="space-y-4"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E4E7EC] pb-3.5">
                            <p className="text-xs font-semibold text-[#0B0D12]">
                              Agent Connect &rsaquo; Zero-Key OAuth 2.1
                            </p>
                            <div className="flex items-center gap-2">
                              <span className="rounded-full bg-[#EFF6FF] px-2.5 py-1 text-[10px] font-semibold text-[#1D4ED8]">
                                8 MCP tools
                              </span>
                              <button
                                type="button"
                                onClick={handleCopyAgentSnippet}
                                className="inline-flex items-center gap-1 rounded-full border border-[#E4E7EC] bg-white px-3 py-1 text-[11px] font-semibold text-[#0B0D12] hover:bg-[#F8FAFC]"
                              >
                                {copiedKey ? (
                                  <>
                                    <Check className="h-3 w-3 text-[#047857]" weight="bold" />
                                    <span className="text-[#047857]">Copied</span>
                                  </>
                                ) : (
                                  <>
                                    <Copy className="h-3 w-3" />
                                    Copy
                                  </>
                                )}
                              </button>
                            </div>
                          </div>

                          <div className="inline-flex flex-wrap gap-1 rounded-xl border border-[#E4E7EC] bg-[#F8FAFC] p-1">
                            {(Object.keys(AGENT_SNIPPETS) as AgentMode[]).map((mode) => {
                              const active = agentMode === mode;
                              return (
                                <button
                                  key={mode}
                                  type="button"
                                  onClick={() => {
                                    setAgentMode(mode);
                                    setCopiedKey(false);
                                  }}
                                  className={cn(
                                    "rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors",
                                    active
                                      ? "bg-white text-[#1D4ED8] shadow-xs"
                                      : "text-[#525866] hover:text-[#0B0D12]"
                                  )}
                                >
                                  {AGENT_SNIPPETS[mode].label}
                                </button>
                              );
                            })}
                          </div>

                          <div className="rounded-2xl bg-[#0F1117] p-4 text-white">
                            <div className="flex items-center justify-between gap-2 pb-2.5 font-mono text-[10px] text-[#60A5FA]">
                              <span>{AGENT_SNIPPETS[agentMode].caption}</span>
                              <span>Live</span>
                            </div>
                            <pre className="overflow-x-auto font-mono text-[11px] leading-relaxed text-[#E2E8F0] sm:text-xs">
                              <code>{AGENT_SNIPPETS[agentMode].command}</code>
                            </pre>
                          </div>

                          <div>
                            <p className="text-[11px] font-semibold text-[#475569]">
                              Available Remote MCP Tools
                            </p>
                            <div className="mt-2 flex flex-wrap gap-1.5">
                              {MCP_TOOLS.map((tool) => (
                                <span
                                  key={tool}
                                  className="rounded-md border border-[#E4E7EC] bg-[#F8FAFC] px-2.5 py-1 font-mono text-[11px] font-medium text-[#334155]"
                                >
                                  {tool}
                                </span>
                              ))}
                            </div>
                          </div>
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </div>

                  {/* Window Footer Strip */}
                  <div className="flex items-center justify-between border-t border-[#E4E7EC] bg-[#F8FAFC]/60 px-5 py-3 text-xs text-[#525866]">
                    <span className="tabular-nums">
                      Interactive preview · {currentTabIndex + 1} of {TUTORIAL_TABS.length}
                    </span>
                    <button
                      type="button"
                      onClick={() => setActiveTab(nextTab.id)}
                      className="font-semibold text-[#1D4ED8] hover:underline"
                    >
                      Next: {nextTab.label} &rarr;
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Monochrome Laurel Proof Strip */}
      <section className="bg-white px-5 pb-12 pt-8 md:px-10 md:pb-20 md:pt-12">
        <div className="mx-auto grid w-full max-w-5xl gap-6 sm:grid-cols-3 sm:gap-10">
          {[
            { top: "Built on", mid: "Instagram API", sub: "24h Window Safe" },
            { top: "Flat Pricing", mid: "Unlimited Contacts", sub: "Zero Viral Overage" },
            { top: "Agent-First", mid: "CLI + Remote MCP", sub: "Open Source AGPL" },
          ].map((badge) => (
            <div key={badge.mid} className="flex items-center justify-center gap-3">
              <LaurelLeft />
              <div className="text-center">
                <p className="font-display text-xs font-medium text-[#475569]">
                  {badge.top}
                </p>
                <p className="font-display mt-1 text-[1.25rem] font-semibold leading-tight tracking-[-0.025em] text-[#0B0D12]">
                  {badge.mid}
                </p>
                <p className="mt-1 text-sm text-[#64748B]">{badge.sub}</p>
              </div>
              <LaurelRight />
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
