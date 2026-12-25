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
    icon: typeof Robot;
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
    icon: Robot,
    badge: "Remote MCP · OAuth 2.1",
    promptTitle: "Your prompt in Claude",
    prompt:
      "“Schedule my launch Reel for tomorrow at 6:00 PM IST, attach keyword GUIDE with a follow check, and send me today’s hot leads.”",
    outcomeTitle: "Executed live via InboxHog MCP",
    steps: [
      { label: "schedule_instagram_reel", detail: "Queued for 6:00 PM IST · Feed + Reels" },
      { label: "create_or_update_playbook", detail: "Keyword GUIDE · Follow-Gate ON · Draft & Approve" },
      { label: "list_leads", detail: "12 new emails captured · 4 marked Hot intent" },
    ],
  },
  chatgpt: {
    label: "Via ChatGPT",
    icon: ChatCenteredDots,
    badge: "Remote MCP · Zero API keys in chat",
    promptTitle: "Your prompt in ChatGPT",
    prompt:
      "“Check my pending Instagram DM drafts from last night’s Reel, approve safe pricing replies, and summarize our 24h conversion rate.”",
    outcomeTitle: "Executed live via InboxHog MCP",
    steps: [
      { label: "list_inbox_conversations", detail: "7 threads inside Meta’s 24h reply window" },
      { label: "approve_or_send_dm", detail: "5 approved replies queued (3–15s anti-ban pacing)" },
      { label: "get_daily_lead_report", detail: "148 comments caught · 139 DMs delivered" },
    ],
  },
  studio: {
    label: "Via Web Studio",
    icon: Desktop,
    badge: "Visual Calendar + Live iPhone Preview",
    promptTitle: "Inside your InboxHog dashboard",
    prompt:
      "Drag a video into the Reel Composer, pick your local publish time, toggle the 3-step button flow, and preview every tap on a real Instagram mockup.",
    outcomeTitle: "Running automatically while you create",
    steps: [
      { label: "Direct HD Reel upload", detail: "Scheduled cleanly in your local timezone" },
      { label: "Interactive button flow", detail: "“Send me the access” → Follow check → Link" },
      { label: "Human takeover guard", detail: "AI pauses instantly whenever you reply on mobile" },
    ],
  },
  cli: {
    label: "Via CLI & n8n",
    icon: TerminalWindow,
    badge: "npx inboxhog · Signed webhooks",
    promptTitle: "From your terminal or workflow",
    prompt: `npx inboxhog reels:schedule --video ./launch.mp4 \\
  --caption "Comment GUIDE" --at 2026-12-26T12:30:00Z
npx inboxhog leads:export --intent hot --format csv`,
    isCode: true,
    outcomeTitle: "Synced straight to your stack",
    steps: [
      { label: "OAuth 2.1 browser login", detail: "Scoped session stored locally (never leaked)" },
      { label: "Signed lead.hot webhook", detail: "Dispatched instantly to n8n, Make, or Zapier" },
      { label: "Formula-safe CSV export", detail: "Ready for your CRM or newsletter sequence" },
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
      className="relative overflow-x-clip bg-white px-4 py-16 sm:px-6 md:px-8 md:py-24"
    >
      <div className="mx-auto max-w-[1160px]">
        <div className="mx-auto max-w-2xl text-center">
          <p className="font-sans text-sm font-medium text-[#1D4ED8]">
            One platform, every workflow
          </p>
          <h2 className="font-display mt-2.5 text-[2.05rem] font-semibold leading-[1.06] tracking-[-0.035em] text-[#0B0D12] [text-wrap:balance] sm:text-[2.85rem]">
            See InboxHog{" "}
            <span className="font-editorial-serif font-normal italic text-[#1D4ED8]">
              in action.
            </span>
          </h2>
          <p className="mt-3 text-[1rem] leading-[1.6] text-[#525866]">
            Prompt your favorite AI agent, use our visual Web Studio, or plug directly into n8n and your terminal.
          </p>
        </div>

        {/* Pure CSS Pill Tabs (zero layoutId teleport bug) */}
        <div className="mt-8 flex justify-center">
          <div
            role="tablist"
            aria-label="Choose how you run InboxHog"
            className="inline-flex max-w-full flex-wrap items-center justify-center gap-1 rounded-full border border-[#E4ECFA] bg-[#F4F8FF]/80 p-1.5"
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
                    "inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-semibold transition-colors duration-200 sm:text-sm",
                    active
                      ? "bg-[#1D4ED8] text-white shadow-[0_6px_18px_rgba(29,78,216,0.26)]"
                      : "text-[#475569] hover:text-[#0B0D12]"
                  )}
                >
                  <Icon className="h-4 w-4" weight={active ? "fill" : "regular"} />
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
            className="mt-8 grid gap-5 lg:grid-cols-12"
          >
            {/* Left: Prompt / Action Card */}
            <div className="flex flex-col justify-between rounded-[26px] border border-[#E4ECFA] bg-[#F4F8FF]/70 p-6 sm:p-8 lg:col-span-6">
              <div>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-[#1D4ED8]">
                    {current.promptTitle}
                  </span>
                  <span className="rounded-full border border-[#DCE6F7] bg-white px-2.5 py-0.5 text-[11px] font-medium text-[#475569]">
                    {current.badge}
                  </span>
                </div>

                {current.isCode ? (
                  <pre className="mt-5 overflow-x-auto rounded-2xl border border-white/10 bg-[#0B132B] p-5 font-mono text-[12.5px] leading-relaxed text-[#E2E8F0]">
                    <code>{current.prompt}</code>
                  </pre>
                ) : (
                  <p className="font-editorial-serif mt-5 text-[1.45rem] font-normal leading-[1.35] text-[#0B0D12] sm:text-[1.7rem]">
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
            <div className="rounded-[26px] border border-[#E4ECFA] bg-white p-6 shadow-[0_18px_48px_-24px_rgba(11,19,43,0.14)] sm:p-8 lg:col-span-6">
              <p className="flex items-center gap-2 text-xs font-semibold text-[#047857]">
                <CheckCircle className="h-4 w-4" weight="fill" />
                <span>{current.outcomeTitle}</span>
              </p>

              <div className="mt-5 space-y-3">
                {current.steps.map((step) => (
                  <div
                    key={step.label}
                    className="rounded-2xl border border-[#E4ECFA] bg-[#F8FAFC] px-4 py-3.5"
                  >
                    <p
                      className={cn(
                        "text-sm font-semibold text-[#0B0D12]",
                        step.label.includes("_") && "font-mono text-[13px] text-[#1D4ED8]"
                      )}
                    >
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
