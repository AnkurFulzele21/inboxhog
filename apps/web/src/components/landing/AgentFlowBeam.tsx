"use client";

import * as React from "react";
import {
  Bot,
  Cpu,
  Globe,
  Instagram,
  LayoutDashboard,
  MessageSquareCode,
  Terminal,
  Webhook,
} from "lucide-react";
import { AnimatedBeam } from "@/components/ui/animated-beam";
import { cn } from "@/lib/utils";

function HogHubMark({ size = 34 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 28 28"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      className="shrink-0"
    >
      <path
        d="M6.5 8.5L4.5 4.8L9.6 6.7C10.9 6.3 12.4 6 14 6C15.6 6 17.1 6.3 18.4 6.7L23.5 4.8L21.5 8.5C23.1 10.1 24 12.2 24 14.6V17.5C24 21.1 21.1 24 17.5 24H10.5C6.9 24 4 21.1 4 17.5V14.6C4 12.2 4.9 10.1 6.5 8.5Z"
        fill="#FFFFFF"
      />
      <rect x="9.5" y="13.2" width="9" height="5.6" rx="2.8" fill="#1D4ED8" />
      <circle cx="12.2" cy="16" r="1.05" fill="#FFFFFF" />
      <circle cx="15.8" cy="16" r="1.05" fill="#FFFFFF" />
    </svg>
  );
}

const ENTRY_NODES = [
  { label: "Claude", icon: Bot },
  { label: "ChatGPT", icon: MessageSquareCode },
  { label: "Antigravity", icon: Cpu },
  { label: "CLI (npx)", icon: Terminal },
  { label: "n8n / API", icon: Webhook },
  { label: "Web Studio", icon: LayoutDashboard },
] as const;

const CURVES = [68, 42, 14, -14, -42, -68] as const;

/**
 * Interactive Agent → InboxHog MCP Hub → Instagram data-flow visualization
 * styled in Monid Cobalt Clean for the dark developer section.
 */
export function AgentFlowBeam({ className }: { className?: string }) {
  const containerRef = React.useRef<HTMLDivElement>(null);
  const hubRef = React.useRef<HTMLDivElement>(null);
  const igRef = React.useRef<HTMLDivElement>(null);
  const r0 = React.useRef<HTMLDivElement>(null);
  const r1 = React.useRef<HTMLDivElement>(null);
  const r2 = React.useRef<HTMLDivElement>(null);
  const r3 = React.useRef<HTMLDivElement>(null);
  const r4 = React.useRef<HTMLDivElement>(null);
  const r5 = React.useRef<HTMLDivElement>(null);
  const entryRefs = [r0, r1, r2, r3, r4, r5];

  return (
    <div
      className={cn(
        "relative overflow-hidden rounded-[26px] border border-white/12 bg-[#0F172A]/85 px-4 py-7 shadow-[0_24px_70px_-20px_rgba(0,0,0,0.48)] sm:px-8 sm:py-9",
        className
      )}
    >
      {/* Subtle cobalt ambient dot matrix */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 opacity-25 [background-image:radial-gradient(rgba(147,197,253,0.45)_1px,transparent_1px)] [background-size:22px_22px] [mask-image:radial-gradient(ellipse_at_center,black_30%,transparent_75%)]"
      />

      <div className="relative mb-6 flex flex-wrap items-center justify-between gap-2 text-xs">
        <span className="inline-flex items-center gap-2 font-sans font-medium text-[#CBD5E1]">
          <Globe className="h-3.5 w-3.5 text-[#60A5FA]" />
          Live Agent-to-Instagram flow
        </span>
        <span className="font-mono text-[11px] text-[#93C5FD]">
          OAuth 2.1 + PKCE · Instagram Platform API
        </span>
      </div>

      <div
        ref={containerRef}
        className="relative flex w-full items-center justify-between gap-3 sm:gap-8"
      >
        {/* Left: 6 AI Agent & Entry Points */}
        <div className="relative z-10 flex flex-col gap-2.5 sm:gap-3">
          {ENTRY_NODES.map(({ label, icon: Icon }, i) => (
            <div key={label} className="flex items-center gap-2.5">
              <div
                ref={entryRefs[i]}
                title={label}
                className="flex size-10 shrink-0 items-center justify-center rounded-full border border-white/18 bg-[#111C35] text-[#DBEAFE] shadow-[0_6px_20px_-6px_rgba(1,50,205,0.45)] transition-transform duration-200 hover:scale-105 hover:border-[#60A5FA] sm:size-11"
              >
                <Icon className="h-[17px] w-[17px] sm:h-[18px] sm:w-[18px]" />
                <span className="sr-only">{label}</span>
              </div>
              <span className="hidden font-sans text-xs font-medium text-[#CBD5E1] sm:inline">
                {label}
              </span>
            </div>
          ))}
        </div>

        {/* Center: InboxHog MCP Hub */}
        <div className="relative z-10 flex flex-col items-center gap-2.5">
          <div
            ref={hubRef}
            className="flex size-16 items-center justify-center rounded-[20px] border border-[#93C5FD]/50 bg-[#1D4ED8] shadow-[inset_0_1px_0_rgba(255,255,255,0.28),0_14px_40px_-8px_rgba(29,78,216,0.75)] sm:size-[76px]"
          >
            <HogHubMark size={38} />
          </div>
          <div className="text-center">
            <p className="font-display text-xs font-semibold text-white sm:text-sm">
              InboxHog MCP
            </p>
            <p className="font-mono text-[10.5px] text-[#93C5FD]">
              8 tools · guardrails
            </p>
          </div>
        </div>

        {/* Right: Instagram Platform */}
        <div className="relative z-10 flex flex-col items-center gap-2.5">
          <div
            ref={igRef}
            className="flex size-16 items-center justify-center rounded-[20px] border border-white/22 bg-white text-[#0B132B] shadow-[0_14px_40px_-10px_rgba(255,255,255,0.2)] sm:size-[76px]"
          >
            <Instagram className="h-7 w-7 text-[#1D4ED8] sm:h-8 sm:w-8" />
          </div>
          <div className="text-center">
            <p className="font-display text-xs font-semibold text-white sm:text-sm">
              Instagram
            </p>
            <p className="font-mono text-[10.5px] text-[#94A3B8]">
              Reels · DMs · Leads
            </p>
          </div>
        </div>

        {/* 6 Beams from Agents/Tools → InboxHog Hub */}
        {entryRefs.map((ref, i) => (
          <AnimatedBeam
            key={ENTRY_NODES[i].label}
            containerRef={containerRef}
            fromRef={ref}
            toRef={hubRef}
            curvature={CURVES[i]}
            duration={3.1}
            delay={i * 0.34}
            repeatDelay={0.9}
            pathColor="#60A5FA"
            pathOpacity={0.22}
            gradientStartColor="#93C5FD"
            gradientStopColor="#1D4ED8"
            pathWidth={2}
          />
        ))}

        {/* Forward beam: InboxHog → Instagram (Publish Reels & Send DMs) */}
        <AnimatedBeam
          containerRef={containerRef}
          fromRef={hubRef}
          toRef={igRef}
          curvature={24}
          duration={2.8}
          delay={0.6}
          repeatDelay={1.0}
          pathColor="#93C5FD"
          pathOpacity={0.28}
          gradientStartColor="#60A5FA"
          gradientStopColor="#FFFFFF"
          pathWidth={2.2}
        />

        {/* Reverse beam: Instagram → InboxHog (Comments & Qualified Leads) */}
        <AnimatedBeam
          containerRef={containerRef}
          fromRef={hubRef}
          toRef={igRef}
          curvature={-24}
          reverse
          duration={2.8}
          delay={1.9}
          repeatDelay={1.0}
          pathColor="#93C5FD"
          pathOpacity={0.28}
          gradientStartColor="#FFFFFF"
          gradientStopColor="#3B82F6"
          pathWidth={2.2}
        />
      </div>
    </div>
  );
}
