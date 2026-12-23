"use client";

import { useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import {
  ArrowUpRight,
  CaretDown,
  Check,
  CheckCircle,
  Copy,
  Gift,
  Lightning,
  Minus,
  TerminalWindow,
} from "@phosphor-icons/react";
import { cn } from "@/lib/utils";

const EDITORIAL_EASE: [number, number, number, number] = [0.22, 1, 0.36, 1];
const DOCKER_CMD = "docker compose up -d";

interface PlanDef {
  id: "starter" | "pro" | "agency";
  name: string;
  tagline: string;
  monthly: number;
  yearly: number;
  badge?: string;
  focal?: boolean;
  ctaLabel: string;
  features: string[];
}

const PLANS: PlanDef[] = [
  {
    id: "starter",
    name: "Starter",
    tagline: "Solo creator",
    monthly: 29,
    yearly: 23,
    ctaLabel: "Start 7-day trial",
    features: [
      "1 Instagram Professional account",
      "Unlimited contacts & keyword triggers",
      "Direct R2 Reel scheduler + Playbooks",
      "Draft & Approve + URL whitelist guard",
      "AI Closer (OpenAI / Anthropic / Gemini)",
    ],
  },
  {
    id: "pro",
    name: "Pro",
    tagline: "Web UI + CLI + Remote MCP",
    monthly: 79,
    yearly: 63,
    badge: "Most popular · 7-day trial",
    focal: true,
    ctaLabel: "Start 7-day Pro trial",
    features: [
      "5 Instagram Professional accounts",
      "Unlimited contacts & keyword triggers",
      "Everything in Starter",
      "npx inboxhog CLI, SKILL.md & Remote OAuth 2.1 MCP",
      "Signed outgoing webhooks (n8n / CRM)",
    ],
  },
  {
    id: "agency",
    name: "Agency",
    tagline: "Multi-client studios",
    monthly: 199,
    yearly: 159,
    ctaLabel: "Start 7-day trial",
    features: [
      "20 Instagram Professional accounts",
      "Unlimited contacts & keyword triggers",
      "Everything in Pro",
      "Priority Discord support",
      "Multi-workspace readiness",
    ],
  },
];

const COMPARISON_ROWS = [
  {
    name: "Instagram Professional accounts",
    self: "Unlimited (BYO)",
    starter: "1",
    pro: "5",
    agency: "20",
  },
  {
    name: "Contacts & keyword triggers",
    self: "Unlimited",
    starter: "Unlimited",
    pro: "Unlimited",
    agency: "Unlimited",
  },
  {
    name: "Direct R2 Reel scheduler + Playbooks",
    self: true,
    starter: true,
    pro: true,
    agency: true,
  },
  {
    name: "Draft & Approve + URL whitelist guard",
    self: true,
    starter: true,
    pro: true,
    agency: true,
  },
  {
    name: "AI Closer (OpenAI / Anthropic / Gemini)",
    self: "BYO key",
    starter: true,
    pro: true,
    agency: true,
  },
  {
    name: "npx inboxhog CLI, SKILL.md & Remote MCP",
    self: true,
    starter: false,
    pro: true,
    agency: true,
  },
  {
    name: "Signed outgoing webhooks (n8n / CRM)",
    self: true,
    starter: false,
    pro: true,
    agency: true,
  },
  {
    name: "Priority Discord support",
    self: false,
    starter: false,
    pro: false,
    agency: true,
  },
] as const;

function MatrixCell({
  value,
  highlight = false,
}: {
  value: boolean | string;
  highlight?: boolean;
}) {
  if (typeof value === "string") {
    return (
      <span
        className={cn(
          "font-mono text-xs font-medium tabular-nums",
          highlight ? "text-[var(--color-accent-text)]" : "text-[var(--color-text-primary)]"
        )}
      >
        {value}
      </span>
    );
  }
  if (value) {
    return (
      <span
        className={cn(
          "inline-flex h-5 w-5 items-center justify-center rounded-full",
          highlight
            ? "bg-[var(--color-accent-solid)] text-white"
            : "bg-[var(--color-bg-subtle)] text-[var(--color-text-primary)]"
        )}
      >
        <Check className="h-3 w-3" weight="bold" />
      </span>
    );
  }
  return <Minus className="mx-auto h-4 w-4 text-[#94A3B8]" />;
}

/**
 * Elevated Fruitful × Monid pricing cards sitting directly on the morphed #EAF2FF ice-blue stage,
 * with animated Monthly/Yearly toggle, focal dark Pro card, Self-Host strip, and expandable matrix.
 */
export function PricingSection() {
  const [billing, setBilling] = useState<"monthly" | "yearly">("yearly");
  const [showMatrix, setShowMatrix] = useState(false);
  const [copiedDocker, setCopiedDocker] = useState(false);

  const handleCopyDocker = async () => {
    try {
      await navigator.clipboard.writeText(DOCKER_CMD);
      setCopiedDocker(true);
      setTimeout(() => setCopiedDocker(false), 1800);
    } catch {
      setCopiedDocker(false);
    }
  };

  return (
    <section
      id="pricing"
      className="bg-transparent px-4 py-24 md:px-8 md:py-32"
    >
      <div className="mx-auto max-w-3xl text-center">
        <h2 className="font-display text-[clamp(2.75rem,5.2vw,4.35rem)] font-medium leading-[1.04] tracking-[-0.04em] text-[#0B0D12] [text-wrap:balance]">
          Build your growth engine now.
          <span className="block text-[#64748B]">Start for free.</span>
        </h2>

        {/* Fruitful Frame 28 Circular-Icon Trust Badges */}
        <div className="mt-6 flex flex-wrap items-center justify-center gap-6 text-sm text-[#334155]">
          <span className="inline-flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-full bg-white text-[#1D4ED8] shadow-sm">
              <Lightning className="h-4.5 w-4.5" weight="fill" />
            </span>
            <span className="text-left leading-tight">
              <strong className="font-semibold text-[#0B0D12]">~90 seconds</strong> to your
              <br />
              first Playbook
            </span>
          </span>
          <span className="inline-flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-full bg-white text-[#1D4ED8] shadow-sm">
              <Gift className="h-4.5 w-4.5" weight="fill" />
            </span>
            <span className="text-left leading-tight">
              <strong className="font-semibold text-[#0B0D12]">Self-host free</strong> · 7-day
              <br />
              Cloud trial (<span className="font-mono text-xs font-semibold text-[#1E40AF]">VIBE20</span>)
            </span>
          </span>
        </div>

        {/* Animated Monthly / Yearly Spring Segmented Toggle */}
        <div
          role="group"
          aria-label="Billing period"
          className="mt-8 inline-flex items-center rounded-full border border-[#C7D7EE] bg-white/85 p-1 shadow-[0_8px_24px_rgba(15,23,42,0.06)] backdrop-blur-md"
        >
          {(
            [
              { id: "monthly", label: "Monthly" },
              { id: "yearly", label: "Yearly · Save 20%" },
            ] as const
          ).map((option) => {
            const active = billing === option.id;
            return (
              <button
                key={option.id}
                type="button"
                onClick={() => setBilling(option.id)}
                aria-pressed={active}
                className={cn(
                  "relative rounded-full px-5 py-2 text-sm font-semibold transition-colors duration-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-accent-solid)]",
                  active ? "text-white" : "text-[#475569] hover:text-[#0B0D12]"
                )}
              >
                {active && (
                  <motion.span
                    layoutId="pricing-billing-pill"
                    transition={{ type: "spring", stiffness: 320, damping: 30 }}
                    className="absolute inset-0 rounded-full bg-[#0F1117]"
                  />
                )}
                <span className="relative z-10">{option.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* 3 Elevated Cloud Plan Cards */}
      <div className="mx-auto mt-14 grid max-w-[1220px] items-stretch gap-6 lg:grid-cols-3">
        {PLANS.map((plan, idx) => {
          const price = billing === "yearly" ? plan.yearly : plan.monthly;
          const isFocal = Boolean(plan.focal);

          return (
            <motion.div
              key={plan.id}
              initial={{ opacity: 0, y: 24 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.2 }}
              transition={{ duration: 0.65, delay: idx * 0.08, ease: EDITORIAL_EASE }}
              className={cn(
                "flex h-full flex-col justify-between rounded-[30px] p-8 transition-transform duration-300 ease-[var(--ease-editorial)] hover:-translate-y-1.5",
                isFocal
                  ? "border border-white/12 bg-[#0F1117] text-white shadow-[0_28px_72px_rgba(15,17,23,0.28)] lg:-translate-y-2 lg:hover:-translate-y-3.5"
                  : "border border-[#D8E2F0] bg-white text-[#0B0D12] shadow-[0_18px_48px_rgba(11,13,18,0.06)]"
              )}
            >
              <div>
                <div className="flex min-h-[28px] items-center justify-between gap-2">
                  <span
                    className={cn(
                      "text-lg font-semibold tracking-[-0.02em]",
                      isFocal ? "text-white" : "text-[#0B0D12]"
                    )}
                  >
                    {plan.name}
                  </span>
                  {plan.badge && (
                    <span className="rounded-full bg-[#1D4ED8] px-3 py-1 text-[0.7rem] font-semibold text-white">
                      {plan.badge}
                    </span>
                  )}
                </div>

                <p
                  className={cn(
                    "mt-1 text-sm",
                    isFocal ? "text-[#CBD5E1]" : "text-[#475569]"
                  )}
                >
                  {plan.tagline}
                </p>

                <div className="mt-7 flex items-baseline gap-1.5">
                  <AnimatePresence mode="wait">
                    <motion.span
                      key={`${plan.id}-${billing}`}
                      initial={{ opacity: 0, y: 8 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -8 }}
                      transition={{ duration: 0.22, ease: EDITORIAL_EASE }}
                      className={cn(
                        "font-display text-[3.25rem] font-semibold leading-none tracking-[-0.04em] tabular-nums",
                        isFocal ? "text-white" : "text-[#0B0D12]"
                      )}
                    >
                      ${price}
                    </motion.span>
                  </AnimatePresence>
                  <span
                    className={cn(
                      "text-sm",
                      isFocal ? "text-[#CBD5E1]" : "text-[#475569]"
                    )}
                  >
                    /month
                  </span>
                </div>
                <p
                  className={cn(
                    "mt-2 font-mono text-xs tabular-nums",
                    isFocal ? "text-[#60A5FA]" : "text-[#475569]"
                  )}
                >
                  {billing === "yearly"
                    ? `Billed $${price * 12}/yr · save $${(plan.monthly - plan.yearly) * 12}`
                    : "Billed monthly · cancel anytime"}
                </p>

                <div
                  className={cn(
                    "my-7 h-px w-full",
                    isFocal ? "bg-white/12" : "bg-[#E4E7EC]"
                  )}
                />

                <ul className="space-y-3.5 text-[0.9375rem] leading-snug">
                  {plan.features.map((feat) => (
                    <li key={feat} className="flex items-start gap-2.5">
                      <CheckCircle
                        className={cn(
                          "mt-0.5 h-4.5 w-4.5 shrink-0",
                          isFocal ? "text-[#60A5FA]" : "text-[#1D4ED8]"
                        )}
                        weight="fill"
                      />
                      <span className={isFocal ? "text-[#E2E8F0]" : "text-[#1E293B]"}>
                        {feat}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>

              <a
                href="https://github.com/inboxhog/inboxhog"
                target="_blank"
                rel="noreferrer"
                className={cn(
                  "mt-8 inline-flex w-full items-center justify-center gap-1.5 rounded-full px-6 py-3.5 text-sm font-semibold transition-all duration-200 active:scale-[0.98]",
                  plan.id === "pro"
                    ? "bg-[#1D4ED8] text-white hover:bg-[#1E40AF]"
                    : plan.id === "agency"
                      ? "bg-[#0B0D12] text-white hover:bg-[#1E293B]"
                      : "border border-[#94A3B8]/60 bg-[#F7F8FA] text-[#0B0D12] hover:bg-[#EFF6FF]"
                )}
              >
                <span>{plan.ctaLabel}</span>
                <ArrowUpRight className="h-4 w-4" weight="bold" />
              </a>
            </motion.div>
          );
        })}
      </div>

      {/* Full-Width Self-Host Free Strip */}
      <div className="mx-auto mt-7 flex max-w-[1220px] flex-col items-start justify-between gap-6 rounded-[26px] border border-[#D8E2F0] bg-white/90 p-6 shadow-[0_14px_40px_rgba(11,13,18,0.05)] backdrop-blur-md lg:flex-row lg:items-center lg:p-8">
        <div className="max-w-xl">
          <div className="flex flex-wrap items-center gap-2.5">
            <span className="text-lg font-semibold tracking-[-0.02em] text-[#0B0D12]">
              Self-Host Free
            </span>
            <span className="rounded-full border border-[#BFDBFE] bg-[#EFF6FF] px-2.5 py-0.5 font-mono text-[0.7rem] font-semibold text-[#1E40AF]">
              GNU AGPL-3.0 · $0 forever
            </span>
          </div>
          <p className="mt-2 text-sm leading-relaxed text-[#475569]">
            Unlimited BYO accounts, full source code, and Cloud Proxy ready for
            ChatGPT &amp; Claude MCP — bring your own Meta Dev App, Supabase,
            and LLM key.
          </p>
        </div>

        <div className="flex w-full flex-col gap-3 sm:w-auto sm:flex-row sm:items-center">
          <button
            type="button"
            onClick={handleCopyDocker}
            className="inline-flex items-center justify-between gap-3 rounded-xl bg-[#0F1117] px-4 py-2.5 font-mono text-xs text-white transition-colors hover:bg-[#1E293B]"
            aria-label="Copy docker compose command"
          >
            <span className="flex items-center gap-2">
              <TerminalWindow className="h-4 w-4 text-[#60A5FA]" />
              <code>{DOCKER_CMD}</code>
            </span>
            {copiedDocker ? (
              <Check className="h-3.5 w-3.5 text-[#60A5FA]" weight="bold" />
            ) : (
              <Copy className="h-3.5 w-3.5 text-[#CBD5E1]" />
            )}
          </button>

          <a
            href="https://github.com/inboxhog/inboxhog"
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center justify-center gap-1.5 whitespace-nowrap rounded-full border border-[#94A3B8]/70 bg-white px-5 py-2.5 text-sm font-semibold text-[#0B0D12] transition-colors hover:bg-[#F7F8FA]"
          >
            <span>Self-host on GitHub</span>
            <ArrowUpRight className="h-4 w-4" weight="bold" />
          </a>
        </div>
      </div>

      {/* Expandable Feature Comparison Matrix */}
      <div className="mx-auto mt-8 max-w-[1220px] text-center">
        <button
          type="button"
          onClick={() => setShowMatrix((prev) => !prev)}
          aria-expanded={showMatrix}
          className="inline-flex items-center gap-2 rounded-full border border-[#C7D7EE] bg-white/80 px-5 py-2.5 text-sm font-semibold text-[#0B0D12] shadow-sm transition-colors hover:bg-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-accent-solid)]"
        >
          <span>{showMatrix ? "Hide feature comparison" : "Compare all features"}</span>
          <motion.span
            animate={{ rotate: showMatrix ? 180 : 0 }}
            transition={{ duration: 0.28, ease: EDITORIAL_EASE }}
          >
            <CaretDown className="h-4 w-4" weight="bold" />
          </motion.span>
        </button>

        <AnimatePresence initial={false}>
          {showMatrix && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: "auto" }}
              exit={{ opacity: 0, height: 0 }}
              transition={{ duration: 0.38, ease: EDITORIAL_EASE }}
              className="overflow-hidden"
            >
              <div className="mt-6 overflow-hidden rounded-[26px] border border-[#D8E2F0] bg-white text-left shadow-[0_18px_48px_rgba(11,13,18,0.06)]">
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[680px] border-collapse">
                    <thead>
                      <tr className="border-b border-[#E4E7EC]">
                        <th className="w-[38%] px-6 py-5 text-sm font-semibold text-[#475569]">
                          Feature
                        </th>
                        <th className="px-4 py-5 text-center text-sm font-bold text-[#0B0D12]">
                          Self-Host
                        </th>
                        <th className="px-4 py-5 text-center text-sm font-bold text-[#0B0D12]">
                          Starter
                        </th>
                        <th className="bg-[#EFF6FF] px-4 py-5 text-center text-sm font-bold text-[#1E40AF]">
                          Pro
                        </th>
                        <th className="px-4 py-5 text-center text-sm font-bold text-[#0B0D12]">
                          Agency
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {COMPARISON_ROWS.map((row) => (
                        <tr
                          key={row.name}
                          className="border-b border-[#E4E7EC]/70 last:border-b-0"
                        >
                          <td className="px-6 py-3.5 text-sm font-medium text-[#0B0D12]">
                            {row.name}
                          </td>
                          <td className="px-4 py-3.5 text-center">
                            <MatrixCell value={row.self} />
                          </td>
                          <td className="px-4 py-3.5 text-center">
                            <MatrixCell value={row.starter} />
                          </td>
                          <td className="bg-[#EFF6FF]/70 px-4 py-3.5 text-center">
                            <MatrixCell value={row.pro} highlight />
                          </td>
                          <td className="px-4 py-3.5 text-center">
                            <MatrixCell value={row.agency} />
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        <p className="mt-6 text-xs text-[#475569]">
          Cloud plans billed via Dodo Payments (cards, UPI &amp; global GST/VAT).
          During Meta Development Mode, invite slots &amp; self-hosting work immediately.
        </p>
      </div>
    </section>
  );
}
