"use client";

import { useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import {
  ArrowRight,
  ChatCenteredDots,
  CheckCircle,
  Desktop,
  Robot,
  TerminalWindow,
} from "@phosphor-icons/react";
import { cn } from "@/lib/utils";

type ActionChannel = "claude" | "chatgpt" | "studio" | "cli";

const CHANNELS: Record<
  ActionChannel,
  {
    label: string;
    icon?: typeof Desktop;
    logo?: string;
    badge: string;
    promptTitle: string;
    prompt: string;
    isCode?: boolean;
    outcomeTitle: string;
    steps: Array<{ label: string; detail: string }>;
  }
> = {
  claude: {
    label: "Via Claude",
    logo: "/logos/claude.webp",
    badge: "One-click secure connect",
    promptTitle: "Your prompt in Claude",
    prompt:
      "“Schedule my launch Reel for tomorrow at 6:00 PM IST, attach keyword GUIDE with a follow check, and send me today’s hot leads.”",
    outcomeTitle: "Handled automatically in InboxHog",
    steps: [
      { label: "Reel scheduled", detail: "Queued for 6:00 PM IST · Feed + Reels" },
      { label: "Automation attached", detail: "Keyword GUIDE · Follow check on · Review before send" },
      { label: "Hot leads summarized", detail: "12 new emails captured · 4 ready to follow up" },
    ],
  },
  chatgpt: {
    label: "Via ChatGPT",
    logo: "/logos/chatgpt.webp",
    badge: "No API keys pasted in chat",
    promptTitle: "Your prompt in ChatGPT",
    prompt:
      "“Check my pending Instagram DM drafts from last night’s Reel, approve safe pricing replies, and summarize our 24h conversion rate.”",
    outcomeTitle: "Handled automatically in InboxHog",
    steps: [
      { label: "Pending drafts loaded", detail: "7 active conversations inside Instagram’s reply window" },
      { label: "Safe replies approved", detail: "5 replies queued with natural 3–15s pacing" },
      { label: "Daily report ready", detail: "148 comments caught · 139 DMs delivered" },
    ],
  },
  studio: {
    label: "Via Web Studio",
    icon: Desktop,
    badge: "Visual Calendar + Live Preview",
    promptTitle: "Inside your InboxHog dashboard",
    prompt:
      "Drag a video into the Reel Composer, pick your local publish time, customize your multi-step button flow, and preview every tap on a real Instagram screen.",
    outcomeTitle: "Running automatically while you create",
    steps: [
      { label: "Direct HD Reel upload", detail: "Scheduled cleanly in your local timezone" },
      { label: "Custom multi-step button flow", detail: "“Send me the access” → Follow check → Link" },
      { label: "Human takeover guard", detail: "AI pauses instantly whenever you reply on mobile" },
    ],
  },
  cli: {
    label: "Via CLI & n8n",
    logo: "/logos/n8n.webp",
    badge: "Terminal & workflow ready",
    promptTitle: "From your terminal or workflow",
    prompt: `npx inboxhog reels:schedule --video ./launch.mp4 \\
  --caption "Comment GUIDE" --at 2026-12-26T12:30:00Z
npx inboxhog leads:export --intent hot --format csv`,
    isCode: true,
    outcomeTitle: "Synced straight to your stack",
    steps: [
      { label: "Instant browser sign-in", detail: "Secure session stored locally on your machine" },
      { label: "Push hot leads to n8n, Make & Zapier", detail: "Trigger your CRM or email flow the moment a lead replies" },
      { label: "One-click CRM & CSV export", detail: "Clean lead lists ready for spreadsheets or newsletters" },
    ],
  },
};

const CHANNEL_ORDER: ActionChannel[] = ["claude", "chatgpt", "studio", "cli"];

export function SeeInActionSection() {
  const prefersReducedMotion = useReducedMotion();
  const [channel, setChannel] = useState<ActionChannel>("claude");
  const current = CHANNELS[channel];

  return (
    <section
      id="in-action"
      className="relative overflow-x-clip bg-white px-4 py-14 sm:px-6 md:px-8 md:py-24"
    >
      <div className="mx-auto max-w-[1160px]">
        <div className="mx-auto max-w-2xl text-center">
          <p className="font-sans text-sm font-medium text-[#1D4ED8]">
            One platform, every workflow
          </p>
          <h2 className="font-display mt-2.5 text-[2rem] font-semibold leading-[1.06] tracking-[-0.035em] text-[#0B0D12] [text-wrap:balance] sm:text-[2.85rem]">
            See InboxHog{" "}
            <span className="font-editorial-serif font-normal italic text-[#1D4ED8]">
              in action.
            </span>
          </h2>
          <p className="mt-3 text-[0.96rem] leading-[1.6] text-[#525866] sm:text-[1rem]">
            Prompt your favorite AI agent, use our visual Web Studio, or plug directly into n8n and your terminal.
          </p>
        </div>

        {/* Pure CSS Pill Tabs (zero layoutId teleport bug) */}
        <div className="mt-7 flex justify-center sm:mt-8">
          <div
            role="tablist"
            aria-label="Choose how you run InboxHog"
            className="inline-flex max-w-full flex-wrap items-center justify-center gap-1 rounded-3xl border border-[#E4ECFA] bg-[#F4F8FF]/80 p-1.5 sm:rounded-full"
          >
            {CHANNEL_ORDER.map((id) => {
              const item = CHANNELS[id];
              const Icon = item.icon;
              const active = channel === id;
              return (
                <button
                  key={id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setChannel(id)}
                  className={cn(
                    "inline-flex items-center gap-2 rounded-full px-3.5 py-2 text-xs font-semibold transition-colors duration-200 sm:px-4 sm:text-sm",
                    active
                      ? "bg-[#1D4ED8] text-white shadow-[0_6px_18px_rgba(29,78,216,0.26)]"
                      : "text-[#475569] hover:text-[#0B0D12]"
                  )}
                >
                  {item.logo ? (
                    <img
                      src={item.logo}
                      alt=""
                      aria-hidden="true"
                      className="h-4 w-4 rounded-[4px] bg-white object-contain"
                    />
                  ) : Icon ? (
                    <Icon className="h-4 w-4" weight={active ? "fill" : "regular"} />
                  ) : null}
                  <span>{item.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={channel}
            initial={prefersReducedMotion ? false : { opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: -8 }}
            transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
            className="mt-7 grid gap-5 sm:mt-8 lg:grid-cols-12"
          >
            {/* Left: Prompt / Action Card */}
            <div className="flex min-w-0 flex-col justify-between rounded-[26px] border border-[#E4ECFA] bg-[#F4F8FF]/70 p-5 sm:p-8 lg:col-span-6">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-[#1D4ED8]">
                    {current.promptTitle}
                  </span>
                  <span className="rounded-full border border-[#DCE6F7] bg-white px-2.5 py-0.5 text-[11px] font-medium text-[#475569]">
                    {current.badge}
                  </span>
                </div>

                {current.isCode ? (
                  <pre className="mt-5 max-w-full overflow-x-auto whitespace-pre-wrap break-words rounded-2xl border border-[#DCE6F7] bg-white p-4 font-mono text-[12px] leading-relaxed text-[#0B0D12] sm:whitespace-pre">
                    <code>{current.prompt}</code>
                  </pre>
                ) : (
                  <p className="font-editorial-serif mt-5 text-[1.4rem] font-normal leading-[1.35] text-[#0B0D12] sm:text-[1.7rem]">
                    {current.prompt}
                  </p>
                )}
              </div>

              <div className="mt-7 pt-4">
                <Link
                  href="/login?mode=signup"
                  className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#1D4ED8] hover:underline"
                >
                  Try it free for 7 days
                  <ArrowRight className="h-4 w-4" weight="bold" />
                </Link>
              </div>
            </div>

            {/* Right: Live Outcome Card */}
            <div className="min-w-0 rounded-[26px] border border-[#E4ECFA] bg-white p-5 shadow-[0_18px_48px_-24px_rgba(11,19,43,0.14)] sm:p-8 lg:col-span-6">
              <p className="flex items-center gap-2 text-xs font-semibold text-[#1D4ED8]">
                <CheckCircle className="h-4 w-4" weight="fill" />
                <span>{current.outcomeTitle}</span>
              </p>

              <div className="mt-5 space-y-3">
                {current.steps.map((step) => (
                  <div
                    key={step.label}
                    className="rounded-2xl border border-[#E4ECFA] bg-[#F8FAFC] px-4 py-3.5"
                  >
                    <p className="text-sm font-semibold text-[#0B0D12]">
                      {step.label}
                    </p>
                    <p className="mt-1 text-xs leading-relaxed text-[#525866]">
                      {step.detail}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          </motion.div>
        </AnimatePresence>
      </div>
    </section>
  );
}
