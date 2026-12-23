"use client";

import { useRef, useState } from "react";
import { motion, useScroll, useSpring, useTransform } from "motion/react";
import {
  Check,
  Clock,
  MagnifyingGlass,
  PaperPlaneTilt,
  ShieldCheck,
  Sparkle,
} from "@phosphor-icons/react";
import { cn } from "@/lib/utils";

interface ThreadItem {
  id: string;
  handle: string;
  avatar: string;
  preview: string;
  window: string;
  intent: "Hot" | "Warm";
  unread?: boolean;
  inbound: string;
  draft: string;
  email: string;
}

const THREADS: ThreadItem[] = [
  {
    id: "1",
    handle: "@maya.builds",
    avatar: "/images/creator-card-1.jpg",
    preview: "VIBE — send me the Docker setup?",
    window: "23h 58m",
    intent: "Hot",
    unread: true,
    inbound: "VIBE — can you send me the setup guide and self-host Docker file?",
    draft:
      "Sent it right over! Grab the guide at inboxhog.com/guide — reply with your best email if you want the Compose file too.",
    email: "maya@studio.example",
  },
  {
    id: "2",
    handle: "@arjun.ships",
    avatar: "/images/creator-card-2.jpg",
    preview: "Does this work with Claude MCP?",
    window: "21h 14m",
    intent: "Hot",
    inbound: "Saw your Reel — does InboxHog connect to Claude via OAuth MCP?",
    draft:
      "Yes! Remote OAuth 2.1 MCP lives at inboxhog.com/api/mcp, and self-hosters can route through our Cloud Proxy.",
    email: "arjun@indie.example",
  },
  {
    id: "3",
    handle: "@nina.creates",
    avatar: "/images/creator-card-1.jpg",
    preview: "Love the Draft & Approve mode",
    window: "18h 42m",
    intent: "Warm",
    inbound: "I always avoided DM bots because I don't trust AI sending weird links.",
    draft:
      "Same reason we built Draft & Approve by default + a hard URL whitelist that blocks any unapproved link.",
    email: "—",
  },
];

/**
 * Adapted from 21st.dev `saurabh-2607/great-ui-macbook-mockup` aluminum MacBook Pro
 * hardware chassis, re-skinned in Monid Cobalt Clean with InboxHog's live 3-pane Inbox.
 */
export function MacbookInboxShowcase() {
  const sectionRef = useRef<HTMLDivElement>(null);
  const [selectedId, setSelectedId] = useState("1");
  const [approvedIds, setApprovedIds] = useState<string[]>([]);

  const { scrollYProgress } = useScroll({
    target: sectionRef,
    offset: ["start end", "center center"],
  });

  // Slow, spring-damped physical inertia as the MacBook lid unfolds on scroll
  const smooth = useSpring(scrollYProgress, {
    stiffness: 32,
    damping: 24,
    mass: 1.25,
  });
  const rotateX = useTransform(smooth, [0, 1], [18, 0]);
  const scale = useTransform(smooth, [0, 1], [0.91, 1]);
  const y = useTransform(smooth, [0, 1], [54, 0]);

  const activeThread = THREADS.find((t) => t.id === selectedId) ?? THREADS[0];
  const isApproved = approvedIds.includes(activeThread.id);

  const handleApprove = () => {
    setApprovedIds((prev) =>
      prev.includes(activeThread.id) ? prev : [...prev, activeThread.id]
    );
  };

  return (
    <section
      ref={sectionRef}
      className="overflow-x-clip bg-transparent px-4 py-24 md:px-8 md:py-36"
    >
      <div className="mx-auto max-w-3xl text-center">
        <p className="font-mono text-xs font-semibold uppercase tracking-[0.14em] text-[#60A5FA]">
          Realtime 3-Pane Inbox
        </p>
        <h2 className="mt-3 text-[clamp(2.125rem,4.5vw,3.5rem)] font-semibold leading-[1.06] tracking-[-0.035em] text-white [text-wrap:balance]">
          Approve AI replies like checking email.
        </h2>
        <p className="mx-auto mt-4 max-w-xl text-[1.0625rem] leading-[1.6] text-[#CBD5E1]">
          Click through threads inside the laptop mockup below to test Draft
          &amp; Approve with live 24-hour Meta window tracking.
        </p>
      </div>

      {/* 3D Aluminum MacBook Pro Hardware Frame */}
      <div className="relative mx-auto mt-14 flex w-full max-w-[920px] flex-col items-center [perspective:1400px]">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-8 left-1/2 h-24 w-[76%] -translate-x-1/2 rounded-full bg-[#3B82F6]/20 blur-3xl"
        />
        <motion.div
          style={{ rotateX, scale, y, transformOrigin: "bottom center" }}
          className="relative z-10 flex w-full flex-col overflow-hidden rounded-t-[20px] bg-[#161922] p-2.5 ring-1 ring-white/15 shadow-[0_36px_110px_rgba(0,0,0,0.65)] sm:p-3"
        >
          {/* Camera Notch */}
          <div
            aria-hidden="true"
            className="mx-auto mb-1.5 h-2 w-2 rounded-full bg-[#2b303a]"
          />

          {/* Inner InboxHog App Screen */}
          <div className="grid min-h-[380px] overflow-hidden rounded-t-[10px] border border-white/10 bg-white text-[var(--color-text-primary)] sm:h-[440px] sm:grid-cols-12">
            {/* Left Thread Rail */}
            <div className="flex flex-col border-b border-[var(--color-border-hairline)] bg-[var(--color-bg-subtle)] sm:col-span-4 sm:border-b-0 sm:border-r">
              <div className="flex items-center justify-between border-b border-[var(--color-border-hairline)] px-4 py-3">
                <span className="text-xs font-bold tracking-[-0.01em]">
                  InboxHog · DMs
                </span>
                <span className="rounded-full bg-[var(--color-bg-ice)] px-2 py-0.5 font-mono text-[0.6875rem] font-semibold text-[var(--color-accent-text)] tabular-nums">
                  {THREADS.length - approvedIds.length} drafts
                </span>
              </div>

              <div className="px-3 py-2.5">
                <div className="flex items-center gap-2 rounded-lg border border-[var(--color-border-hairline)] bg-white px-2.5 py-1.5 text-xs text-[var(--color-text-muted)]">
                  <MagnifyingGlass className="h-3.5 w-3.5" />
                  <span>Search handles...</span>
                </div>
              </div>

              <div className="flex-1 divide-y divide-[var(--color-border-hairline)]/60 overflow-y-auto">
                {THREADS.map((thread) => {
                  const selected = thread.id === activeThread.id;
                  const done = approvedIds.includes(thread.id);
                  return (
                    <button
                      key={thread.id}
                      type="button"
                      onClick={() => setSelectedId(thread.id)}
                      className={cn(
                        "flex w-full items-start gap-2.5 px-3.5 py-3 text-left transition-colors",
                        selected ? "bg-white" : "hover:bg-white/60"
                      )}
                    >
                      <img
                        src={thread.avatar}
                        alt={thread.handle}
                        className="h-8 w-8 shrink-0 rounded-full object-cover object-top"
                      />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-1">
                          <span className="truncate font-mono text-[0.72rem] font-semibold">
                            {thread.handle}
                          </span>
                          <span className="shrink-0 font-mono text-[0.65rem] text-[var(--color-text-muted)] tabular-nums">
                            {done ? "Sent" : thread.window}
                          </span>
                        </div>
                        <p className="mt-0.5 truncate text-[0.72rem] text-[var(--color-text-muted)]">
                          {thread.preview}
                        </p>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Right Active Conversation + Pending AI Draft */}
            <div className="flex flex-col justify-between bg-white p-4 sm:col-span-8 sm:p-5">
              <div>
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--color-border-hairline)] pb-3">
                  <div className="flex items-center gap-2.5">
                    <img
                      src={activeThread.avatar}
                      alt={activeThread.handle}
                      className="h-8 w-8 rounded-full object-cover object-top"
                    />
                    <div>
                      <p className="font-mono text-xs font-semibold">
                        {activeThread.handle}
                      </p>
                      <p className="text-[0.7rem] text-[var(--color-text-muted)]">
                        Lead email: <span className="font-mono">{activeThread.email}</span>
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="inline-flex items-center gap-1 rounded-full bg-[var(--color-bg-subtle)] px-2.5 py-1 font-mono text-[0.6875rem] text-[var(--color-text-muted)] tabular-nums">
                      <Clock className="h-3 w-3" />
                      {activeThread.window}
                    </span>
                    <span className="rounded-full bg-[var(--color-bg-ice)] px-2.5 py-1 text-[0.6875rem] font-semibold text-[var(--color-accent-text)]">
                      {activeThread.intent} lead
                    </span>
                  </div>
                </div>

                {/* Inbound Comment / DM */}
                <div className="mt-5 max-w-[85%] rounded-2xl rounded-tl-sm bg-[var(--color-bg-subtle)] px-4 py-3 text-[0.8125rem] leading-relaxed text-[var(--color-text-primary)]">
                  {activeThread.inbound}
                </div>

                {/* Pending Draft or Sent Confirmation */}
                <div
                  className={cn(
                    "mt-4 rounded-2xl border p-4 transition-colors",
                    isApproved
                      ? "ml-auto max-w-[88%] border-[var(--color-accent-solid)] bg-[var(--color-accent-solid)] text-white"
                      : "border-[var(--color-accent-solid)]/35 bg-[var(--color-bg-ice)]/65 text-[var(--color-text-primary)]"
                  )}
                >
                  <div className="flex items-center justify-between gap-2 text-[0.72rem] font-semibold">
                    <span
                      className={cn(
                        "inline-flex items-center gap-1.5",
                        isApproved ? "text-white" : "text-[var(--color-accent-text)]"
                      )}
                    >
                      {isApproved ? (
                        <>
                          <Check className="h-3.5 w-3.5" weight="bold" />
                          Approved &amp; Sent via Meta Graph API
                        </>
                      ) : (
                        <>
                          <Sparkle className="h-3.5 w-3.5" weight="fill" />
                          Pending AI Draft
                        </>
                      )}
                    </span>
                    {!isApproved && (
                      <span className="inline-flex items-center gap-1 font-mono text-[0.6875rem] text-[var(--color-status-ok)]">
                        <ShieldCheck className="h-3.5 w-3.5" weight="fill" />
                        URLs safe
                      </span>
                    )}
                  </div>
                  <p className="mt-2 text-[0.8125rem] leading-relaxed">
                    {activeThread.draft}
                  </p>
                  {!isApproved && (
                    <div className="mt-3 flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={handleApprove}
                        className="inline-flex items-center gap-1.5 rounded-full bg-[var(--color-accent-solid)] px-3.5 py-1.5 text-xs font-semibold text-white transition-transform hover:bg-[var(--color-accent-hover)] active:scale-[0.97]"
                      >
                        <PaperPlaneTilt className="h-3.5 w-3.5" weight="fill" />
                        Approve &amp; Send
                      </button>
                      <span className="rounded-full border border-[var(--color-border-hairline)] bg-white px-3 py-1.5 text-xs font-medium text-[var(--color-text-muted)]">
                        Edit
                      </span>
                    </div>
                  )}
                </div>
              </div>

              <div className="mt-4 flex items-center justify-between border-t border-[var(--color-border-hairline)] pt-3 text-[0.7rem] text-[var(--color-text-muted)]">
                <span>Typing manually automatically pauses AI</span>
                <span className="font-mono">Illustrative inbox preview</span>
              </div>
            </div>
          </div>
        </motion.div>

        {/* Realistic Aluminum MacBook Base (adapted from 21st.dev 23323) */}
        <div
          aria-hidden="true"
          className="relative z-20 flex h-4 w-[106%] max-w-[976px] items-start justify-center rounded-b-[18px] bg-gradient-to-b from-[#E5E7EB] via-[#D1D5DB] to-[#9CA3AF] shadow-[0_18px_40px_rgba(11,13,18,0.16)] sm:h-5"
        >
          <div className="h-1.5 w-20 rounded-b-lg bg-[#9CA3AF]/90 sm:w-28" />
        </div>
      </div>
    </section>
  );
}
