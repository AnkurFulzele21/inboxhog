"use client";

import { useRef, useState } from "react";
import { AnimatePresence, motion, useScroll, useSpring, useTransform } from "motion/react";
import {
  ArrowUp,
  ChatCircleDots,
  Check,
  CheckCircle,
  Clock,
  Copy,
  EnvelopeSimple,
  FilmSlate,
  LockKey,
  PaperPlaneTilt,
  Play,
  Robot,
  ShieldCheck,
  Sparkle,
  TerminalWindow,
  X,
} from "@phosphor-icons/react";
import { cn } from "@/lib/utils";
import { InboxHogLogo } from "./InboxHogLogo";

const EDITORIAL_EASE: [number, number, number, number] = [0.22, 1, 0.36, 1];
const CLI_CMD = "npx inboxhog login";

interface QuickGoal {
  id: string;
  label: string;
  prompt: string;
  trigger: string;
  goal: string;
  safety: string;
  tutorialStep: 0 | 1 | 2;
  icon: typeof FilmSlate;
}

const QUICK_GOALS: QuickGoal[] = [
  {
    id: "reels",
    label: "Schedule Reels",
    prompt: "Schedule 4 Reels this week with Playbooks attached",
    trigger: "On Reel publish + comment",
    goal: "Attach R2 MP4 & send launch resource",
    safety: "draft_approve · 24h window safe",
    tutorialStep: 0,
    icon: FilmSlate,
  },
  {
    id: "comments",
    label: "Auto-reply",
    prompt: 'Reply when someone comments "VIBE" and send the link',
    trigger: 'Comment includes "VIBE"',
    goal: "Rotate public reply + send private DM",
    safety: "3–15s anti-ban jitter enabled",
    tutorialStep: 1,
    icon: ChatCircleDots,
  },
  {
    id: "emails",
    label: "Capture emails",
    prompt: "Collect creator emails from DMs and sync to CRM",
    trigger: "DM reply or Story reply",
    goal: "Deliver PDF guide and ask for best email",
    safety: "URL whitelist enforced",
    tutorialStep: 2,
    icon: EnvelopeSimple,
  },
  {
    id: "mcp",
    label: "Claude MCP",
    prompt: "Connect Claude Desktop or ChatGPT over Remote MCP",
    trigger: "OAuth 2.1 /api/mcp",
    goal: "Let agents draft replies & export Hot leads",
    safety: "Zero API keys pasted in chat",
    tutorialStep: 2,
    icon: Robot,
  },
  {
    id: "selfhost",
    label: "Self-host",
    prompt: "Deploy InboxHog free with Docker Compose",
    trigger: "GNU AGPL-3.0 repo",
    goal: "Run on your own Meta App, Supabase & LLM key",
    safety: "Cloud Proxy optional for MCP",
    tutorialStep: 2,
    icon: TerminalWindow,
  },
];

const TUTORIAL_STEPS = [
  { id: 0 as const, short: "01 Schedule + Playbook", rail: "Reels" },
  { id: 1 as const, short: "02 Comment → DM", rail: "Playbooks" },
  { id: 2 as const, short: "03 Approve & Sync", rail: "Inbox (2)" },
];

const RAIL_ITEMS = [
  { label: "Reels", step: 0 as const, icon: FilmSlate },
  { label: "Playbooks", step: 1 as const, icon: ChatCircleDots },
  { label: "Inbox (2)", step: 2 as const, icon: EnvelopeSimple },
  { label: "Leads CRM", step: 2 as const, icon: CheckCircle },
  { label: "CLI & MCP", step: 2 as const, icon: Robot },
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
      <ellipse cx="10" cy="16" rx="4.2" ry="2.1" transform="rotate(28 10 16)" fill="currentColor" opacity="0.8" />
      <ellipse cx="15" cy="9" rx="3.8" ry="1.9" transform="rotate(48 15 9)" fill="currentColor" opacity="0.85" />
      <ellipse cx="15.5" cy="46" rx="3.8" ry="1.8" transform="rotate(-65 15.5 46)" fill="currentColor" opacity="0.55" />
      <ellipse cx="13" cy="37" rx="3.6" ry="1.8" transform="rotate(-55 13 37)" fill="currentColor" opacity="0.6" />
      <ellipse cx="13.5" cy="27" rx="3.4" ry="1.7" transform="rotate(-40 13.5 27)" fill="currentColor" opacity="0.65" />
    </svg>
  );
}

function LaurelRight() {
  return (
    <div className="scale-x-[-1]">
      <LaurelLeft />
    </div>
  );
}

export function ScrollInsetHero() {
  const heroRef = useRef<HTMLDivElement>(null);
  const [goalInput, setGoalInput] = useState("");
  const [selectedGoal, setSelectedGoal] = useState<QuickGoal | null>(null);
  const [tutorialStep, setTutorialStep] = useState<0 | 1 | 2>(0);
  const [draftApproved, setDraftApproved] = useState(false);
  const [walkthroughOpen, setWalkthroughOpen] = useState(false);
  const [copied, setCopied] = useState(false);

  const { scrollYProgress } = useScroll({
    target: heroRef,
    offset: ["start start", "end start"],
  });

  const smooth = useSpring(scrollYProgress, {
    stiffness: 32,
    damping: 24,
    mass: 1.25,
  });

  // Gentle depth-of-field drift on blurred ambient cards + laptop rise (transform only)
  const driftUpSlow = useTransform(smooth, [0, 1], [0, -72]);
  const driftDownSlow = useTransform(smooth, [0, 1], [0, 62]);
  const driftUpFast = useTransform(smooth, [0, 1], [0, -104]);
  const laptopScale = useTransform(smooth, [0, 1], [1, 0.96]);
  const laptopY = useTransform(smooth, [0, 1], [0, 32]);

  const activePreview: QuickGoal | null = selectedGoal;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const text = goalInput.trim();
    if (!text) {
      handlePickGoal(QUICK_GOALS[1]);
      return;
    }
    const lower = text.toLowerCase();
    const matched =
      QUICK_GOALS.find(
        (g) =>
          lower.includes(g.id) ||
          g.label.toLowerCase().split(" ").some((w) => w.length > 3 && lower.includes(w))
      ) ?? {
        id: "custom",
        label: "Custom Playbook",
        prompt: text,
        trigger: "Comment or Story reply matching your keyword",
        goal: text,
        safety: "draft_approve · URL whitelist guard",
        tutorialStep: 0 as const,
        icon: ChatCircleDots,
      };
    setSelectedGoal(matched);
    setTutorialStep(matched.tutorialStep);
  };

  const handlePickGoal = (goal: QuickGoal) => {
    setGoalInput(goal.prompt);
    setSelectedGoal(goal);
    setTutorialStep(goal.tutorialStep);
  };

  const handleCopyCli = async (cmd = CLI_CMD) => {
    try {
      await navigator.clipboard.writeText(cmd);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  };

  return (
    <div id="hero" ref={heroRef} className="relative overflow-x-clip">
      {/* Luminous Ice-Blue Hero Stage with Centered Copy + Goal Bar + Interactive MacBook Tutorial */}
      <section
        className="relative px-5 pb-12 pt-28 md:px-10 md:pb-16 md:pt-32"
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

        {/* 5 softly blurred ambient depth cards */}
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 hidden overflow-hidden md:block">
          <motion.div
            style={{ y: driftUpSlow }}
            className="absolute -left-10 top-32 w-64 rounded-3xl border border-white/70 bg-white/70 p-5 opacity-60 shadow-lg blur-[11px]"
          >
            <div className="h-3 w-24 rounded-full bg-[#F59E0B]/70" />
            <div className="mt-3.5 h-3.5 w-44 rounded-full bg-[#94A3B8]/50" />
            <div className="mt-2.5 h-3 w-36 rounded-full bg-[#CBD5E1]/60" />
          </motion.div>

          <motion.div
            style={{ y: driftDownSlow }}
            className="absolute left-6 top-[46%] w-64 rounded-3xl border border-white/70 bg-white/75 p-5 opacity-55 shadow-lg blur-[11px]"
          >
            <div className="flex items-center gap-2.5">
              <span className="h-8 w-8 rounded-full bg-[#1D4ED8]/40" />
              <span className="h-3 w-28 rounded-full bg-[#94A3B8]/50" />
            </div>
            <div className="mt-3.5 h-12 w-full rounded-xl bg-[#BFDBFE]/55" />
          </motion.div>

          <motion.div
            style={{ y: driftDownSlow }}
            className="absolute right-6 top-28 w-68 rounded-3xl border border-white/70 bg-white/70 p-5 opacity-60 shadow-lg blur-[11px]"
          >
            <div className="flex items-center justify-between">
              <span className="h-3.5 w-24 rounded-full bg-[#1D4ED8]/50" />
              <span className="h-6 w-14 rounded-full bg-[#10B981]/50" />
            </div>
            <div className="mt-3.5 h-3.5 w-48 rounded-full bg-[#94A3B8]/45" />
          </motion.div>

          <motion.div
            style={{ y: driftUpFast }}
            className="absolute -right-8 top-[42%] w-72 rounded-3xl border border-white/70 bg-[#DBEAFE]/75 p-5 opacity-60 shadow-lg blur-[11px]"
          >
            <div className="h-9 w-28 rounded-xl bg-[#1D4ED8]/45" />
            <div className="mt-3.5 h-3 w-40 rounded-full bg-[#64748B]/45" />
          </motion.div>

          <motion.div
            style={{ y: driftUpSlow }}
            className="absolute right-[10%] bottom-24 w-64 rounded-3xl border border-white/70 bg-white/75 p-5 opacity-55 shadow-lg blur-[11px]"
          >
            <div className="h-3.5 w-28 rounded-full bg-[#E11D48]/35" />
            <div className="mt-3 h-3 w-44 rounded-full bg-[#CBD5E1]/70" />
          </motion.div>
        </div>

        {/* Centered Hero Copy Stack */}
        <div className="relative z-10 mx-auto w-full max-w-[960px] text-center">
          <motion.h1
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.85, ease: EDITORIAL_EASE }}
            className="font-display mx-auto text-[clamp(3.15rem,5.8vw,5.25rem)] font-medium leading-[1.05] tracking-[-0.04em] text-[#0B0D12]"
          >
            Turn every IG Reel
            <br className="hidden sm:inline" /> into closed DM leads.
          </motion.h1>

          <motion.p
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.8, delay: 0.1, ease: EDITORIAL_EASE }}
            className="mx-auto mt-5 max-w-2xl text-[1.125rem] leading-[1.52] text-[#475569] md:text-[1.225rem] [text-wrap:pretty]"
          >
            Get an open-source, agent-first Instagram engine that turns comments
            into leads. Reels, replies, AI drafts, CRM — all handled.
          </motion.p>

          {/* Wide 740px Fruitful Squircle Goal Prompt Input */}
          <motion.form
            onSubmit={handleSubmit}
            initial={{ opacity: 0, y: 18, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            transition={{ duration: 0.78, delay: 0.2, ease: EDITORIAL_EASE }}
            className="mx-auto mt-9 flex w-full max-w-[740px] items-center gap-3 rounded-[22px] border border-white bg-white py-2.5 pl-7 pr-2.5 shadow-[0_16px_44px_rgba(15,23,42,0.08)]"
          >
            <input
              type="text"
              value={goalInput}
              onChange={(e) => setGoalInput(e.target.value)}
              placeholder="What's your biggest Instagram goal?"
              aria-label="Enter your Instagram growth goal"
              className="w-full min-w-0 bg-transparent text-[1.0625rem] text-[#0B0D12] placeholder:text-[#64748B] focus:outline-none"
            />
            <button
              type="submit"
              aria-label="Generate Playbook preview"
              className="flex h-[52px] w-[52px] shrink-0 items-center justify-center rounded-full bg-[#1D4ED8] text-white transition-all duration-200 hover:bg-[#1E40AF] active:scale-[0.95] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1D4ED8]"
            >
              <ArrowUp className="h-5.5 w-5.5" weight="bold" />
            </button>
          </motion.form>

          {/* Single-Row 5 Quick-Action Pills */}
          <motion.div
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.75, delay: 0.3, ease: EDITORIAL_EASE }}
            className="mx-auto mt-5 flex max-w-[780px] flex-wrap items-center justify-center gap-3"
          >
            {QUICK_GOALS.map((item) => {
              const Icon = item.icon;
              const active = selectedGoal?.id === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handlePickGoal(item)}
                  className={cn(
                    "inline-flex items-center gap-2 whitespace-nowrap rounded-full border px-4.5 py-2.5 text-[0.9375rem] font-medium shadow-[0_4px_14px_rgba(15,23,42,0.04)] transition-all duration-200 hover:-translate-y-0.5 hover:bg-white",
                    active
                      ? "border-[#1D4ED8] bg-white text-[#1E40AF]"
                      : "border-white/90 bg-white/90 text-[#334155]"
                  )}
                >
                  <Icon className="h-4.5 w-4.5 shrink-0 text-[#475569]" weight="regular" />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </motion.div>

          {/* Optional Instant Playbook Preview Strip */}
          <AnimatePresence>
            {activePreview && (
              <motion.div
                key={activePreview.id + activePreview.prompt}
                initial={{ opacity: 0, y: 12, scale: 0.98 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: -8, scale: 0.98 }}
                transition={{ duration: 0.3, ease: EDITORIAL_EASE }}
                className="mx-auto mt-6 max-w-[740px] rounded-[22px] border border-[#BFDBFE] bg-white/96 p-5 text-left shadow-[0_14px_38px_rgba(15,23,42,0.08)] backdrop-blur-md"
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="font-mono text-[0.7rem] font-semibold uppercase tracking-[0.12em] text-[#1E40AF]">
                      Instant 3-field Playbook preview
                    </p>
                    <p className="mt-1 text-sm font-semibold text-[#0B0D12]">
                      {activePreview.prompt}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setSelectedGoal(null)}
                    aria-label="Close preview"
                    className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#F1F5F9] text-[#475569] hover:bg-[#E2E8F0]"
                  >
                    <X className="h-3.5 w-3.5" weight="bold" />
                  </button>
                </div>
                <div className="mt-3 grid gap-2.5 sm:grid-cols-3">
                  <div className="rounded-xl bg-[#F4F7FC] px-3.5 py-2.5">
                    <p className="font-mono text-[0.66rem] text-[#1E40AF]">01 Trigger</p>
                    <p className="mt-0.5 text-xs font-medium text-[#0B0D12]">{activePreview.trigger}</p>
                  </div>
                  <div className="rounded-xl bg-[#F4F7FC] px-3.5 py-2.5">
                    <p className="font-mono text-[0.66rem] text-[#1E40AF]">02 AI Goal</p>
                    <p className="mt-0.5 text-xs font-medium text-[#0B0D12]">{activePreview.goal}</p>
                  </div>
                  <div className="rounded-xl bg-[#F4F7FC] px-3.5 py-2.5">
                    <p className="font-mono text-[0.66rem] text-[#1E40AF]">03 Safety</p>
                    <p className="mt-0.5 text-xs font-medium text-[#0B0D12]">{activePreview.safety}</p>
                  </div>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* Interactive MacBook Pro SaaS Tutorial Mockup */}
        <motion.div
          style={{ scale: laptopScale, y: laptopY }}
          initial={{ opacity: 0, y: 36 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.9, delay: 0.36, ease: EDITORIAL_EASE }}
          className="relative z-10 mx-auto mt-12 flex w-full max-w-[1040px] origin-top flex-col items-center md:mt-14"
        >
          {/* Laptop Lid / Bezel */}
          <div className="relative z-10 w-full overflow-hidden rounded-t-[22px] bg-[#111318] p-2.5 ring-1 ring-black/10 shadow-[0_32px_90px_rgba(15,23,42,0.18)] sm:p-3">
            {/* Camera Dot */}
            <div aria-hidden="true" className="mx-auto mb-1.5 h-2 w-2 rounded-full bg-[#2B303A]" />

            {/* Inner Interactive SaaS Studio Window */}
            <div className="overflow-hidden rounded-t-[12px] bg-white text-left">
              {/* Top Browser / Tutorial Step Chrome */}
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E4E7EC] bg-[#F8FAFC] px-4 py-2.5">
                <div className="flex items-center gap-3">
                  <div className="flex items-center gap-1.5" aria-hidden="true">
                    <span className="h-2.5 w-2.5 rounded-full bg-[#F87171]" />
                    <span className="h-2.5 w-2.5 rounded-full bg-[#FBBF24]" />
                    <span className="h-2.5 w-2.5 rounded-full bg-[#34D399]" />
                  </div>
                  <span className="hidden rounded-lg border border-[#E4E7EC] bg-white px-3 py-1 font-mono text-[0.72rem] text-[#475569] sm:inline-block">
                    app.inboxhog.com/studio/tutorial
                  </span>
                </div>

                {/* Clickable 3-Step Tutorial Switcher */}
                <div className="flex flex-wrap items-center gap-1.5">
                  {TUTORIAL_STEPS.map((step) => {
                    const active = tutorialStep === step.id;
                    return (
                      <button
                        key={step.id}
                        type="button"
                        onClick={() => setTutorialStep(step.id)}
                        className={cn(
                          "relative rounded-full px-3 py-1 text-xs font-medium transition-colors",
                          active
                            ? "text-white"
                            : "bg-white text-[#475569] ring-1 ring-[#E4E7EC] hover:text-[#0B0D12]"
                        )}
                      >
                        {active && (
                          <motion.span
                            layoutId="hero-tutorial-tab"
                            transition={{ type: "spring", stiffness: 320, damping: 28 }}
                            className="absolute inset-0 rounded-full bg-[#1D4ED8]"
                          />
                        )}
                        <span className="relative z-10">{step.short}</span>
                      </button>
                    );
                  })}

                  <button
                    type="button"
                    onClick={() => setWalkthroughOpen(true)}
                    className="ml-1 inline-flex items-center gap-1.5 rounded-full bg-[#0F1117] px-3 py-1 text-xs font-medium text-white transition-colors hover:bg-[#1E293B]"
                  >
                    <Play className="h-3 w-3" weight="fill" />
                    <span className="hidden sm:inline">Play 45s walkthrough</span>
                    <span className="sm:hidden">Watch</span>
                  </button>
                </div>
              </div>

              {/* Studio Layout: Left Sidebar + Right Live Interactive Canvas */}
              <div className="grid min-h-[340px] sm:grid-cols-12">
                {/* Left Mini Rail */}
                <aside className="hidden border-r border-[#E4E7EC] bg-[#F8FAFC] p-4 sm:col-span-3 sm:flex sm:flex-col sm:justify-between">
                  <div>
                    <InboxHogLogo size={20} wordmarkClassName="text-[0.95rem]" />
                    <p className="mt-4 px-2 font-mono text-[0.65rem] font-semibold uppercase tracking-[0.12em] text-[#64748B]">
                      Interactive Guide
                    </p>
                    <ul className="mt-2 space-y-1">
                      {RAIL_ITEMS.map((item) => {
                        const Icon = item.icon;
                        const active =
                          (item.label === "Reels" && tutorialStep === 0) ||
                          (item.label === "Playbooks" && tutorialStep === 1) ||
                          (item.label === "Inbox (2)" && tutorialStep === 2);
                        return (
                          <li key={item.label}>
                            <button
                              type="button"
                              onClick={() => setTutorialStep(item.step)}
                              className={cn(
                                "flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-xs font-medium transition-colors",
                                active
                                  ? "bg-[#EFF6FF] text-[#1E40AF]"
                                  : "text-[#475569] hover:bg-white hover:text-[#0B0D12]"
                              )}
                            >
                              <Icon className="h-3.5 w-3.5" weight={active ? "fill" : "regular"} />
                              <span>{item.label}</span>
                            </button>
                          </li>
                        );
                      })}
                    </ul>
                  </div>

                  <div className="rounded-xl bg-[#0F1117] p-3 text-white">
                    <p className="font-mono text-[0.65rem] text-[#60A5FA]">CLI READY</p>
                    <p className="mt-1 truncate font-mono text-[0.7rem]">$ npx inboxhog</p>
                  </div>
                </aside>

                {/* Right Tutorial Step Canvas */}
                <div className="flex flex-col justify-between p-5 sm:col-span-9 sm:p-7">
                  <AnimatePresence mode="wait">
                    {tutorialStep === 0 && (
                      <motion.div
                        key="step-0"
                        initial={{ opacity: 0, y: 12 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -10 }}
                        transition={{ duration: 0.28, ease: EDITORIAL_EASE }}
                      >
                        <div className="flex flex-wrap items-center justify-between gap-3">
                          <div className="flex items-center gap-3">
                            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#0F1117] text-white">
                              <FilmSlate className="h-5 w-5" />
                            </div>
                            <div>
                              <p className="text-sm font-semibold text-[#0B0D12]">
                                reel-launch-demo.mp4
                              </p>
                              <p className="font-mono text-xs text-[#64748B]">
                                Direct Cloudflare R2 · Scheduled Tue 14:00
                              </p>
                            </div>
                          </div>
                          <span className="rounded-full bg-[#EFF6FF] px-3 py-1 text-xs font-semibold text-[#1E40AF]">
                            Ready to publish
                          </span>
                        </div>

                        <div className="mt-6 grid gap-3 sm:grid-cols-3">
                          <div className="rounded-2xl border border-[#E4E7EC] bg-[#F8FAFC] p-4">
                            <p className="font-mono text-[0.7rem] font-semibold text-[#1E40AF]">
                              01 · Trigger
                            </p>
                            <p className="mt-1.5 text-sm font-medium text-[#0B0D12]">
                              Comment includes &ldquo;VIBE&rdquo; or Story reply
                            </p>
                          </div>
                          <div className="rounded-2xl border border-[#E4E7EC] bg-[#F8FAFC] p-4">
                            <p className="font-mono text-[0.7rem] font-semibold text-[#1E40AF]">
                              02 · Goal &amp; Approved URL
                            </p>
                            <p className="mt-1.5 text-sm font-medium text-[#0B0D12]">
                              Deliver guide link &amp; ask for best email
                            </p>
                          </div>
                          <div className="rounded-2xl border border-[#E4E7EC] bg-[#F8FAFC] p-4">
                            <p className="font-mono text-[0.7rem] font-semibold text-[#1E40AF]">
                              03 · Safety Mode
                            </p>
                            <p className="mt-1.5 text-sm font-medium text-[#0B0D12]">
                              Draft &amp; Approve (review before sending)
                            </p>
                          </div>
                        </div>
                      </motion.div>
                    )}

                    {tutorialStep === 1 && (
                      <motion.div
                        key="step-1"
                        initial={{ opacity: 0, y: 12 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -10 }}
                        transition={{ duration: 0.28, ease: EDITORIAL_EASE }}
                        className="space-y-3.5"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[#E4E7EC] bg-[#F8FAFC] px-4 py-3">
                          <div className="flex items-center gap-2 text-xs text-[#0B0D12]">
                            <LockKey className="h-4 w-4 text-[#1D4ED8]" weight="fill" />
                            <span className="font-mono font-semibold">POST /api/webhooks/meta</span>
                            <span className="hidden text-[#64748B] sm:inline">
                              · HMAC-SHA256 verified
                            </span>
                          </div>
                          <span className="rounded-full bg-[#ECFDF5] px-2.5 py-0.5 font-mono text-[0.7rem] font-semibold text-[#047857]">
                            200 OK · &lt;200ms
                          </span>
                        </div>

                        <div className="rounded-2xl border border-[#E4E7EC] bg-white p-4">
                          <p className="flex items-center gap-1.5 text-xs font-medium text-[#64748B]">
                            <ChatCircleDots className="h-4 w-4 text-[#1D4ED8]" weight="fill" />
                            Rotated public comment reply · 8s human jitter
                          </p>
                          <p className="mt-2 rounded-xl bg-[#F4F7FC] px-4 py-2.5 text-sm font-medium text-[#0B0D12]">
                            Just sent the full checklist to your DMs.
                          </p>
                        </div>

                        <div className="rounded-2xl bg-[#0F1117] p-4 text-white">
                          <div className="flex items-center justify-between font-mono text-[0.72rem] text-[#60A5FA]">
                            <span>Private Reply DM</span>
                            <span>Queue #14 · QStash</span>
                          </div>
                          <p className="mt-1.5 text-sm text-[#E2E8F0]">
                            Hey — here is the setup guide you commented for. Want the Docker Compose file too?
                          </p>
                        </div>
                      </motion.div>
                    )}

                    {tutorialStep === 2 && (
                      <motion.div
                        key="step-2"
                        initial={{ opacity: 0, y: 12 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -10 }}
                        transition={{ duration: 0.28, ease: EDITORIAL_EASE }}
                        className="space-y-4"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E4E7EC] pb-3">
                          <div className="flex items-center gap-2.5">
                            <img
                              src="/images/creator-card-1.jpg"
                              alt="@maya.builds"
                              className="h-9 w-9 rounded-full object-cover object-top"
                            />
                            <div>
                              <p className="font-mono text-xs font-semibold text-[#0B0D12]">@maya.builds</p>
                              <p className="text-[0.72rem] text-[#64748B]">Hot lead · maya@studio.example</p>
                            </div>
                          </div>
                          <div className="flex items-center gap-2">
                            <span className="inline-flex items-center gap-1 rounded-full bg-[#F1F5F9] px-2.5 py-1 font-mono text-[0.7rem] text-[#475569] tabular-nums">
                              <Clock className="h-3 w-3" /> 23h 58m
                            </span>
                            <span className="inline-flex items-center gap-1 rounded-full bg-[#ECFDF5] px-2.5 py-1 text-[0.7rem] font-semibold text-[#047857]">
                              <ShieldCheck className="h-3.5 w-3.5" weight="fill" /> URL whitelist passed
                            </span>
                          </div>
                        </div>

                        <div
                          className={cn(
                            "rounded-2xl border p-4 transition-colors",
                            draftApproved
                              ? "border-[#1D4ED8] bg-[#1D4ED8] text-white"
                              : "border-[#BFDBFE] bg-[#EFF6FF] text-[#0B0D12]"
                          )}
                        >
                          <p className="flex items-center gap-1.5 text-xs font-semibold">
                            <Sparkle className="h-4 w-4" weight="fill" />
                            {draftApproved ? "Sent via Meta Graph API · Hot lead synced to CRM" : "Pending AI Draft"}
                          </p>
                          <p className="mt-1.5 text-sm leading-relaxed">
                            Sent the Docker Compose file and Playbook template right over! Reply here anytime if setup gets stuck.
                          </p>
                          <div className="mt-3 flex flex-wrap items-center gap-2">
                            {!draftApproved ? (
                              <button
                                type="button"
                                onClick={() => setDraftApproved(true)}
                                className="inline-flex items-center gap-1.5 rounded-full bg-[#1D4ED8] px-4 py-1.5 text-xs font-semibold text-white hover:bg-[#1E40AF]"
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

                        <div className="flex items-center justify-between gap-3 rounded-xl bg-[#0F1117] px-4 py-2.5 font-mono text-xs text-white">
                          <span className="truncate">
                            <span className="text-[#CBD5E1]">$</span> npx inboxhog leads:export
                          </span>
                          <button
                            type="button"
                            onClick={() => handleCopyCli("npx inboxhog leads:export")}
                            className="inline-flex shrink-0 items-center gap-1 rounded-md bg-white/12 px-2.5 py-1 text-[0.7rem] text-white hover:bg-white/20"
                          >
                            {copied ? <Check className="h-3 w-3 text-[#60A5FA]" weight="bold" /> : <Copy className="h-3 w-3" />}
                            {copied ? "Copied" : "Copy"}
                          </button>
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>

                  {/* Bottom Step Progress Bar */}
                  <div className="mt-6 flex items-center justify-between border-t border-[#E4E7EC] pt-3.5 text-xs text-[#64748B]">
                    <span>Illustrative studio preview — click any step above</span>
                    <button
                      type="button"
                      onClick={() => setTutorialStep(((tutorialStep + 1) % 3) as 0 | 1 | 2)}
                      className="font-semibold text-[#1E40AF] hover:underline"
                    >
                      Next step →
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Realistic Tapered Aluminum MacBook Base */}
          <div
            aria-hidden="true"
            className="relative z-20 flex h-4 w-[105%] items-start justify-center rounded-b-[18px] bg-gradient-to-b from-[#E5E7EB] via-[#D1D5DB] to-[#9CA3AF] shadow-[0_18px_40px_rgba(11,13,18,0.16)] sm:h-5"
          >
            <div className="h-1.5 w-20 rounded-b-lg bg-[#9CA3AF]/90 sm:w-28" />
          </div>
        </motion.div>

        {/* Bottom Avatar Proof */}
        <div className="relative z-10 mt-12 flex flex-col items-center">
          <div className="flex -space-x-2.5">
            {[
              "/images/creator-card-1.jpg",
              "/images/creator-card-2.jpg",
              "/images/video-hero-poster.jpg",
            ].map((src, i) => (
              <img
                key={src}
                src={src}
                alt={`Sample creator workflow ${i + 1}`}
                className="h-10 w-10 rounded-full border-2 border-white object-cover object-top shadow-sm"
              />
            ))}
            <span className="flex h-10 w-10 items-center justify-center rounded-full border-2 border-white bg-[#0F1117] font-mono text-[0.7rem] font-semibold text-white shadow-sm">
              MCP
            </span>
          </div>
          <p className="mt-3 text-[0.95rem] font-medium text-[#0B0D12]">
            Built for Creators &amp; AI Agents · GNU AGPL-3.0
          </p>
        </div>
      </section>

      {/* Monochrome Laurel Badges Revealed Cleanly Below the Hero */}
      <section className="bg-white px-5 pb-16 pt-10 md:px-10 md:pb-20 md:pt-12">
        <div className="mx-auto grid w-full max-w-5xl gap-10 sm:grid-cols-3">
          {[
            { top: "Official", mid: "Meta Graph API", sub: "24h Window Safe" },
            { top: "Flat Pricing", mid: "Unlimited Contacts", sub: "Zero Viral Overage" },
            { top: "Agent-First", mid: "CLI + Remote MCP", sub: "Open Source AGPL" },
          ].map((badge) => (
            <div key={badge.mid} className="flex items-center justify-center gap-3">
              <LaurelLeft />
              <div className="text-center">
                <p className="text-xs font-medium uppercase tracking-[0.09em] text-[#475569]">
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

      {/* 45s Walkthrough Modal */}
      <AnimatePresence>
        {walkthroughOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setWalkthroughOpen(false)}
            className="fixed inset-0 z-50 flex items-center justify-center bg-[#0B0D12]/60 p-4 backdrop-blur-sm"
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 16 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: 10 }}
              transition={{ duration: 0.28, ease: EDITORIAL_EASE }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-2xl overflow-hidden rounded-[28px] bg-white shadow-2xl"
            >
              <div className="relative aspect-[16/9] w-full bg-[#0F1117]">
                <img
                  src="/images/video-hero-poster.jpg"
                  alt="InboxHog 45-second founder walkthrough preview"
                  className="h-full w-full object-cover object-center opacity-90"
                />
                <button
                  type="button"
                  onClick={() => setWalkthroughOpen(false)}
                  aria-label="Close walkthrough"
                  className="absolute right-4 top-4 flex h-9 w-9 items-center justify-center rounded-full bg-white/90 text-[#0B0D12] hover:bg-white"
                >
                  <X className="h-4 w-4" weight="bold" />
                </button>
                <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/75 via-black/30 to-transparent p-6 text-white">
                  <p className="font-mono text-xs uppercase tracking-[0.12em] text-[#93C5FD]">
                    Product walkthrough coming soon
                  </p>
                  <p className="mt-1 text-lg font-semibold">
                    The full 45-second Instagram Reel → DM demo video drops at beta launch.
                  </p>
                </div>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
