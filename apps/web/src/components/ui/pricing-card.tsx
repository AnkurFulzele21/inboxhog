"use client";

import * as React from "react";
import Link from "next/link";
import { motion } from "motion/react";
import { ArrowRight, Check, Copy, Terminal, X } from "lucide-react";
import { cn } from "@/lib/utils";

export type BillingCycle = "monthly" | "annually";
export type PricingCurrency = "usd" | "inr";

export interface PricingFeature {
  name: string;
  isIncluded: boolean;
  value?: string;
  tooltip?: string;
}

export interface PriceTier {
  id: string;
  name: string;
  description: string;
  priceMonthly: number;
  launchPriceUsd: number;
  priceMonthlyInr: number;
  monthlyEquivalentAnnuallyInr: number;
  priceAnnuallyInr: number;
  priceAnnually: number;
  monthlyEquivalentAnnually: number;
  isPopular: boolean;
  badge?: string;
  buttonLabel: string;
  quotaSummary: string;
  highlights: string[];
  features: PricingFeature[];
}

export interface PricingComponentProps
  extends React.HTMLAttributes<HTMLDivElement> {
  plans: [PriceTier, PriceTier, PriceTier];
  billingCycle?: BillingCycle;
  onCycleChange?: (cycle: BillingCycle) => void;
  currency?: PricingCurrency;
  onCurrencyChange?: (currency: PricingCurrency) => void;
  onPlanSelect: (planId: string, cycle: BillingCycle) => void;
  heading?: React.ReactNode;
  subheading?: string;
  hideHeader?: boolean;
  showSelfHostBanner?: boolean;
}

const DOCKER_COMMAND = "docker compose up -d";

const SHARED_FEATURE_ROWS: Array<{
  name: string;
  starter: { isIncluded: boolean; value?: string };
  pro: { isIncluded: boolean; value?: string };
  agency: { isIncluded: boolean; value?: string };
}> = [
  {
    name: "Instagram Professional accounts",
    starter: { isIncluded: true, value: "1" },
    pro: { isIncluded: true, value: "5" },
    agency: { isIncluded: true, value: "25" },
  },
  {
    name: "Contacts & keyword triggers",
    starter: { isIncluded: true, value: "Unlimited" },
    pro: { isIncluded: true, value: "Unlimited" },
    agency: { isIncluded: true, value: "Unlimited" },
  },
  {
    name: "Monthly automated DMs",
    starter: { isIncluded: true, value: "5,000 / mo" },
    pro: { isIncluded: true, value: "50,000 / mo" },
    agency: { isIncluded: true, value: "200,000 / mo" },
  },
  {
    name: "Scheduled Reels per month",
    starter: { isIncluded: true, value: "300 / mo" },
    pro: { isIncluded: true, value: "750 / mo" },
    agency: { isIncluded: true, value: "2,500 / mo" },
  },
  {
    name: "Custom multi-step Comment-to-DM flows",
    starter: { isIncluded: true },
    pro: { isIncluded: true },
    agency: { isIncluded: true },
  },
  {
    name: "Draft & Approve + approved-link guard",
    starter: { isIncluded: true },
    pro: { isIncluded: true },
    agency: { isIncluded: true },
  },
  {
    name: "One-click CSV & JSON contact export",
    starter: { isIncluded: true },
    pro: { isIncluded: true },
    agency: { isIncluded: true },
  },
  {
    name: "AI DM Closer replies",
    starter: { isIncluded: true, value: "250 / mo" },
    pro: { isIncluded: true, value: "2,500 / mo" },
    agency: { isIncluded: true, value: "10,000 / mo" },
  },
  {
    name: "Claude & ChatGPT integration (Remote MCP)",
    starter: { isIncluded: true },
    pro: { isIncluded: true },
    agency: { isIncluded: true },
  },
  {
    name: "Terminal CLI (npx inboxhog) & agent skill",
    starter: { isIncluded: true },
    pro: { isIncluded: true },
    agency: { isIncluded: true },
  },
  {
    name: "Agent & API requests per month",
    starter: { isIncluded: true, value: "10,000 / mo" },
    pro: { isIncluded: true, value: "150,000 / mo" },
    agency: { isIncluded: true, value: "600,000 / mo" },
  },
  {
    name: "REST API keys + n8n, Make & Zapier webhooks",
    starter: { isIncluded: false },
    pro: { isIncluded: true },
    agency: { isIncluded: true },
  },
  {
    name: "Bring your own AI key (OpenAI / Claude / Gemini)",
    starter: { isIncluded: false },
    pro: { isIncluded: false },
    agency: { isIncluded: true },
  },
  {
    name: "Team roles, audit logs & priority onboarding",
    starter: { isIncluded: false },
    pro: { isIncluded: false },
    agency: { isIncluded: true },
  },
];

export const INBOXHOG_PRICING_PLANS: [PriceTier, PriceTier, PriceTier] = [
  {
    id: "starter",
    name: "Starter",
    description:
      "Solo creators & indie builders automating Reels with AI agents.",
    priceMonthly: 29,
    launchPriceUsd: 23,
    priceMonthlyInr: 2499,
    monthlyEquivalentAnnuallyInr: 1999,
    priceAnnuallyInr: 23988,
    priceAnnually: 276,
    monthlyEquivalentAnnually: 23,
    isPopular: false,
    buttonLabel: "Start 7-day trial",
    quotaSummary: "1 IG account · 5K DMs · 250 AI replies · MCP & CLI",
    highlights: [
      "Unlimited contacts & keyword triggers",
      "Visual Reel scheduler (300 Reels/mo)",
      "Custom multi-step Comment-to-DM flows",
      "AI DM Closer (250 replies/mo included)",
      "Claude & ChatGPT Remote MCP included",
      "Terminal CLI (npx inboxhog) & CSV export",
    ],
    features: SHARED_FEATURE_ROWS.map((row) => ({
      name: row.name,
      isIncluded: row.starter.isIncluded,
      value: row.starter.value,
    })),
  },
  {
    id: "pro",
    name: "Pro",
    description:
      "Growing brands scaling DMs, AI replies & workflow automations.",
    priceMonthly: 79,
    launchPriceUsd: 63,
    priceMonthlyInr: 6499,
    monthlyEquivalentAnnuallyInr: 5199,
    priceAnnuallyInr: 62388,
    priceAnnually: 756,
    monthlyEquivalentAnnually: 63,
    isPopular: true,
    badge: "Most Popular",
    buttonLabel: "Start 7-day Pro trial",
    quotaSummary: "5 IG accounts · 50K DMs · 2,500 AI replies · API",
    highlights: [
      "Higher limits across all Starter features",
      "5 Instagram accounts & 50,000 DMs/mo",
      "AI DM Closer (2,500 replies/mo included)",
      "REST API keys + n8n, Make & Zapier webhooks",
      "150,000 agent & API calls/mo (120 req/min)",
      "Draft & Approve + approved-link guard",
    ],
    features: SHARED_FEATURE_ROWS.map((row) => ({
      name: row.name,
      isIncluded: row.pro.isIncluded,
      value: row.pro.value,
    })),
  },
  {
    id: "agency",
    name: "Agency",
    description:
      "Studios managing creator portfolios, client agents & BYO AI keys.",
    priceMonthly: 199,
    launchPriceUsd: 159,
    priceMonthlyInr: 16499,
    monthlyEquivalentAnnuallyInr: 13199,
    priceAnnuallyInr: 158388,
    priceAnnually: 1908,
    monthlyEquivalentAnnually: 159,
    isPopular: false,
    buttonLabel: "Start 7-day Agency trial",
    quotaSummary: "25 IG accounts · 200K DMs · 10K AI replies · BYO AI",
    highlights: [
      "Everything in Pro, built for teams",
      "25 Instagram accounts & 200,000 DMs/mo",
      "AI DM Closer (10,000 replies/mo included)",
      "Bring your own AI key (OpenAI / Claude / Gemini)",
      "600,000 agent & API calls/mo (300 req/min)",
      "Team roles, audit logs & priority onboarding",
    ],
    features: SHARED_FEATURE_ROWS.map((row) => ({
      name: row.name,
      isIncluded: row.agency.isIncluded,
      value: row.agency.value,
    })),
  },
];

function FeatureItem({ feature }: { feature: PricingFeature }) {
  return (
    <li className="flex items-start gap-2.5 py-1.5">
      {feature.isIncluded ? (
        <span
          className="mt-0.5 flex h-4.5 w-4.5 shrink-0 items-center justify-center rounded-full bg-[#EFF6FF] text-[#1D4ED8]"
          aria-hidden="true"
        >
          <Check className="h-3 w-3 stroke-[2.5]" />
        </span>
      ) : (
        <span
          className="mt-0.5 flex h-4.5 w-4.5 shrink-0 items-center justify-center rounded-full bg-[#F1F5F9] text-[#94A3B8]"
          aria-hidden="true"
        >
          <X className="h-3 w-3 stroke-[2.2]" />
        </span>
      )}
      <span
        className={cn(
          "flex flex-1 items-baseline justify-between gap-2 text-sm leading-snug",
          feature.isIncluded ? "text-[#0B0D12]" : "text-[#64748B]"
        )}
      >
        <span>{feature.name}</span>
        {feature.value && (
          <span className="shrink-0 font-sans text-[11px] font-semibold text-[#1D4ED8] tabular-nums">
            {feature.value}
          </span>
        )}
      </span>
    </li>
  );
}

function ComparisonCell({
  feature,
  isPopular,
}: {
  feature?: PricingFeature;
  isPopular: boolean;
}) {
  const included = feature?.isIncluded ?? false;
  return (
    <td
      className={cn(
        "px-5 py-3.5 text-center transition-colors",
        isPopular && "bg-[#EFF6FF]/55"
      )}
    >
      {feature?.value ? (
        <span
          className={cn(
            "font-sans text-xs font-semibold tabular-nums",
            isPopular ? "text-[#1D4ED8]" : "text-[#0B0D12]"
          )}
        >
          {feature.value}
        </span>
      ) : included ? (
        <span
          className={cn(
            "mx-auto inline-flex h-5.5 w-5.5 items-center justify-center rounded-full",
            isPopular
              ? "bg-[#1D4ED8] text-white"
              : "bg-[#EFF6FF] text-[#1D4ED8]"
          )}
          aria-label="Included"
        >
          <Check className="h-3.5 w-3.5 stroke-[2.5]" />
        </span>
      ) : (
        <X
          className="mx-auto h-4 w-4 text-[#CBD5E1]"
          aria-label="Not included"
        />
      )}
    </td>
  );
}

export function PricingComponent({
  plans,
  billingCycle: controlledCycle,
  onCycleChange,
  currency: controlledCurrency,
  onCurrencyChange,
  onPlanSelect,
  heading,
  subheading,
  hideHeader = false,
  showSelfHostBanner = true,
  className,
  ...props
}: PricingComponentProps) {
  const [internalCurrency, setInternalCurrency] =
    React.useState<PricingCurrency>("usd");
  const activeCurrency = controlledCurrency ?? internalCurrency;
  const setCurrency = (next: PricingCurrency) => {
    if (onCurrencyChange) onCurrencyChange(next);
    else setInternalCurrency(next);
  };
  const [internalCycle, setInternalCycle] =
    React.useState<BillingCycle>("annually");
  const activeCycle = controlledCycle ?? internalCycle;
  const setCycle = (next: BillingCycle) => {
    if (onCycleChange) onCycleChange(next);
    else setInternalCycle(next);
  };
  const [copiedDocker, setCopiedDocker] = React.useState(false);
  const [expandedPlanIds, setExpandedPlanIds] = React.useState<string[]>([]);

  const togglePlanFeatures = (planId: string) => {
    setExpandedPlanIds((prev) =>
      prev.includes(planId) ? prev.filter((id) => id !== planId) : [...prev, planId]
    );
  };

  const allFeatures = React.useMemo(
    () => Array.from(new Set(plans.flatMap((p) => p.features.map((f) => f.name)))),
    [plans]
  );

  const handleCopyDocker = async () => {
    try {
      await navigator.clipboard.writeText(DOCKER_COMMAND);
      setCopiedDocker(true);
      window.setTimeout(() => setCopiedDocker(false), 2000);
    } catch {
      setCopiedDocker(true);
      window.setTimeout(() => setCopiedDocker(false), 2000);
    }
  };

  return (
    <div
      className={cn(
        "mx-auto w-full max-w-6xl px-4 pb-20 pt-6 sm:px-6 lg:px-8",
        className
      )}
      {...props}
    >
      {!hideHeader && (
        <header className="mx-auto mb-10 max-w-2xl text-center">
          <h2 className="font-display text-[clamp(2.1rem,4.2vw,3.3rem)] font-semibold leading-[1.08] tracking-[-0.035em] text-[#0B0D12]">
            {heading ?? (
              <>
                Choose the right plan{" "}
                <span className="font-editorial-serif font-normal italic text-[#1D4ED8]">
                  for your growth.
                </span>
              </>
            )}
          </h2>
          <p className="mt-3 text-base text-[#525866]">
            {subheading ??
              "Flat pricing with unlimited contacts on every tier — zero viral overage penalties."}
          </p>
        </header>
      )}

      {/* Billing Cycle & Currency Pill Toggles (pure CSS transitions — zero layoutId teleport) */}
      <div className="mb-10 flex flex-wrap items-center justify-center gap-3">
        <div
          role="group"
          aria-label="Select billing cycle"
          className="inline-flex items-center rounded-full border border-[#E4E7EC] bg-white p-1 shadow-[0_2px_10px_rgba(11,13,18,0.05)]"
        >
          {(
            [
              { id: "monthly", label: "Monthly" },
              { id: "annually", label: "Yearly", badge: "Save 20%" },
            ] as const
          ).map((option) => {
            const active = activeCycle === option.id;
            return (
              <button
                key={option.id}
                type="button"
                aria-pressed={active}
                onClick={() => setCycle(option.id)}
                className={cn(
                  "inline-flex items-center gap-2 rounded-full px-5 py-2 text-sm font-semibold transition-colors duration-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1D4ED8]",
                  active
                    ? "bg-[#1D4ED8] text-white shadow-[0_4px_14px_rgba(29,78,216,0.28)]"
                    : "text-[#525866] hover:text-[#0B0D12]"
                )}
              >
                <span>{option.label}</span>
                {"badge" in option && option.badge ? (
                  <span
                    className={cn(
                      "rounded-full px-2 py-0.5 text-[11px] font-semibold whitespace-nowrap transition-colors",
                      active
                        ? "bg-white/20 text-white"
                        : "bg-[#EFF6FF] text-[#1D4ED8]"
                    )}
                  >
                    {option.badge}
                  </span>
                ) : null}
              </button>
            );
          })}
        </div>

        <div
          role="group"
          aria-label="Select currency"
          className="inline-flex items-center rounded-full border border-[#E4E7EC] bg-white p-1 shadow-[0_2px_10px_rgba(11,13,18,0.05)]"
        >
          {(
            [
              { id: "usd", label: "USD $" },
              { id: "inr", label: "INR ₹" },
            ] as const
          ).map((option) => {
            const active = activeCurrency === option.id;
            return (
              <button
                key={option.id}
                type="button"
                aria-pressed={active}
                onClick={() => setCurrency(option.id)}
                className={cn(
                  "inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-sm font-semibold transition-colors duration-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1D4ED8]",
                  active
                    ? "bg-[#0B0D12] text-white shadow-[0_4px_14px_rgba(11,13,18,0.18)]"
                    : "text-[#525866] hover:text-[#0B0D12]"
                )}
              >
                <span>{option.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* 3-Column Pricing Cards */}
      <section aria-label="Pricing tiers">
        <div className="grid items-stretch gap-6 md:grid-cols-3 lg:gap-7">
          {plans.map((plan) => {
            const isFeatured = plan.isPopular;
            const isAnnual = activeCycle === "annually";
            const displayPrice =
              activeCurrency === "inr"
                ? `₹${(isAnnual ? plan.monthlyEquivalentAnnuallyInr : plan.priceMonthlyInr).toLocaleString("en-IN")}`
                : `$${isAnnual ? plan.monthlyEquivalentAnnually : plan.priceMonthly}`;
            const suffix = "/mo";
            const extraCount = Math.max(0, plan.features.length - 6);
            const isExpanded = expandedPlanIds.includes(plan.id);

            return (
              <motion.div
                key={plan.id}
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.15 }}
                transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
                className={cn(
                  "relative flex flex-col rounded-[24px] bg-white p-5 transition-all duration-300 sm:p-7",
                  isFeatured
                    ? "border-2 border-[#1D4ED8] shadow-[0_24px_64px_-16px_rgba(29,78,216,0.24)] md:scale-[1.02]"
                    : "border border-[#E4E7EC] shadow-[0_8px_30px_rgba(11,13,18,0.05)] hover:shadow-[0_16px_42px_rgba(11,13,18,0.08)]"
                )}
              >
                {/* Header */}
                <div className="flex items-start justify-between gap-2">
                  <h3 className="font-display text-2xl font-semibold tracking-[-0.025em] text-[#0B0D12]">
                    {plan.name}
                  </h3>
                  {isFeatured && (
                    <span className="shrink-0 rounded-full bg-[#1D4ED8] px-3 py-1 text-[11px] font-semibold text-white shadow-[0_4px_12px_rgba(29,78,216,0.25)]">
                      {plan.badge ?? "Most Popular"}
                    </span>
                  )}
                </div>
                <p className="mt-2 text-sm leading-relaxed text-[#525866]">
                  {plan.description}
                </p>

                {/* Price */}
                <div className="mt-5">
                  <div className="flex items-baseline gap-2">
                    <span className="font-display text-[2.75rem] font-semibold leading-none tracking-[-0.04em] text-[#0B0D12] tabular-nums">
                      {displayPrice}
                    </span>
                    {isAnnual && activeCurrency === "usd" && (
                      <span className="text-sm text-[#94A3B8] line-through tabular-nums">
                        ${plan.priceMonthly}
                      </span>
                    )}
                    {isAnnual && activeCurrency === "inr" && (
                      <span className="text-sm text-[#94A3B8] line-through tabular-nums">
                        ₹{plan.priceMonthlyInr.toLocaleString("en-IN")}
                      </span>
                    )}
                    <span className="text-sm font-medium text-[#64748B]">
                      {suffix}
                    </span>
                  </div>
                  {activeCurrency === "inr" ? (
                    <p className="mt-2 text-xs text-[#525866] tabular-nums">
                      {isAnnual
                        ? `Billed yearly (₹${plan.priceAnnuallyInr.toLocaleString("en-IN")}/yr) · UPI & Cards · 7-day trial`
                        : "Billed monthly via Razorpay (UPI & Cards) · 7-day trial"}
                    </p>
                  ) : (
                    <p className="mt-2 text-xs text-[#525866] tabular-nums">
                      {isAnnual
                        ? `Billed yearly ($${plan.priceAnnually.toLocaleString("en-US")}/yr) · 7-day free trial · Cancel anytime`
                        : "Billed monthly · 7-day free trial · Cancel anytime"}
                    </p>
                  )}
                </div>

                {/* Quota Summary Chip */}
                <div className="mt-4 rounded-lg border border-[#E4E7EC] bg-[#F8FAFC] px-2.5 py-1.5 font-sans text-xs font-medium text-[#475569] tabular-nums">
                  {plan.quotaSummary}
                </div>

                {/* Key Features */}
                <div className="mt-6 flex-1 border-t border-[#E4E7EC] pt-5">
                  <p className="font-display mb-2 text-xs font-semibold text-[#475569]">
                    What&apos;s included
                  </p>
                  <ul className="space-y-0.5">
                    {isExpanded
                      ? plan.features.map((feature) => (
                          <FeatureItem key={feature.name} feature={feature} />
                        ))
                      : plan.highlights.map((label) => (
                          <FeatureItem
                            key={label}
                            feature={{ name: label, isIncluded: true }}
                          />
                        ))}
                  </ul>
                  {extraCount > 0 && (
                    <>
                      <button
                        type="button"
                        onClick={() => togglePlanFeatures(plan.id)}
                        className="mt-3 inline-block text-xs font-semibold text-[#1D4ED8] hover:underline md:hidden"
                      >
                        {isExpanded
                          ? "Show fewer features ↑"
                          : "See full feature list ↓"}
                      </button>
                      <a
                        href="#detailed-comparison"
                        className="mt-3 hidden text-xs font-semibold text-[#1D4ED8] hover:underline md:inline-block"
                      >
                        Compare all features ↓
                      </a>
                    </>
                  )}
                </div>

                {/* CTA */}
                <div className="mt-6 pt-2">
                  <button
                    type="button"
                    onClick={() => onPlanSelect(plan.id, activeCycle)}
                    aria-label={`Select ${plan.name} plan for ${displayPrice}${suffix}`}
                    className={cn(
                      "inline-flex h-11 w-full items-center justify-center gap-2 rounded-full px-5 text-sm font-semibold transition-all active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1D4ED8]",
                      isFeatured
                        ? "bg-[#1D4ED8] text-white shadow-[0_10px_24px_rgba(29,78,216,0.28)] hover:bg-[#1E40AF]"
                        : "border border-[#E4E7EC] bg-[#F8FAFC] text-[#0B0D12] hover:border-[#BFDBFE] hover:bg-[#EFF6FF] hover:text-[#1D4ED8]"
                    )}
                  >
                    <span>{plan.buttonLabel}</span>
                    <ArrowRight className="h-4 w-4" />
                  </button>
                </div>
              </motion.div>
            );
          })}
        </div>
      </section>

      {/* Detailed Feature Comparison Table */}
      <section
        id="detailed-comparison"
        aria-label="Detailed feature comparison"
        className="mt-16 hidden scroll-mt-24 md:block"
      >
        <div className="mb-7 text-center">
          <h3 className="font-display text-[clamp(1.75rem,3vw,2.4rem)] font-semibold tracking-[-0.03em] text-[#0B0D12]">
            Detailed Feature{" "}
            <span className="font-editorial-serif font-normal italic text-[#1D4ED8]">
              Comparison
            </span>
          </h3>
          <p className="mt-2 text-sm text-[#525866]">
            Every quota, guardrail, and developer tool across Starter, Pro, and Agency.
          </p>
        </div>

        <div className="overflow-x-auto rounded-[22px] border border-[#E4E7EC] bg-white shadow-[0_8px_30px_rgba(11,13,18,0.04)]">
          <table className="w-full min-w-[640px] divide-y divide-[#E4E7EC]">
            <thead>
              <tr className="bg-[#F8FAFC]">
                <th
                  scope="col"
                  className="font-display px-6 py-4 text-left text-xs font-semibold text-[#475569]"
                >
                  Feature
                </th>
                {plans.map((plan) => (
                  <th
                    key={`th-${plan.id}`}
                    scope="col"
                    className={cn(
                      "px-5 py-4 text-center text-sm font-semibold text-[#0B0D12] whitespace-nowrap",
                      plan.isPopular && "bg-[#EFF6FF] text-[#1D4ED8]"
                    )}
                  >
                    <div className="inline-flex items-center gap-1.5">
                      <span>{plan.name}</span>
                      {plan.isPopular && (
                        <span className="rounded-full bg-[#1D4ED8] px-2 py-0.5 text-[10px] font-semibold text-white">
                          Popular
                        </span>
                      )}
                    </div>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E4E7EC]">
              {allFeatures.map((featureName, idx) => (
                <tr
                  key={featureName}
                  className={cn(
                    "transition-colors hover:bg-[#EFF6FF]/35",
                    idx % 2 === 0 ? "bg-white" : "bg-[#F8FAFC]/60"
                  )}
                >
                  <td className="px-6 py-3.5 text-left text-sm font-medium text-[#0B0D12]">
                    {featureName}
                  </td>
                  {plans.map((plan) => {
                    const feature = plan.features.find(
                      (f) => f.name === featureName
                    );
                    return (
                      <ComparisonCell
                        key={`${plan.id}-${featureName}`}
                        feature={feature}
                        isPopular={plan.isPopular}
                      />
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Self-Host Open-Source Banner (Monid Cobalt Clean Light) */}
      {showSelfHostBanner ? (
      <section className="mt-10">
        <div className="flex flex-col items-start justify-between gap-5 rounded-[22px] border border-[#DBEAFE] bg-white p-6 shadow-[0_8px_30px_rgba(29,78,216,0.06)] sm:flex-row sm:items-center sm:p-7">
          <div className="space-y-2">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#EFF6FF] px-3 py-1 text-xs font-semibold text-[#1D4ED8]">
              <Terminal className="h-3.5 w-3.5" />
              <span>Open Source · GNU AGPL-3.0</span>
            </span>
            <h4 className="font-display text-xl font-semibold tracking-[-0.02em] text-[#0B0D12]">
              Self-host free forever · $0/mo
            </h4>
            <p className="max-w-lg text-sm text-[#525866]">
              Deploy the full InboxHog engine on your own server with your Meta App, Supabase, and AI provider key.
            </p>
          </div>

          <div className="flex w-full flex-col gap-2.5 sm:w-auto sm:items-end">
            <div className="flex items-center justify-between gap-3 rounded-xl bg-[#0B132B] px-3.5 py-2.5 font-mono text-xs text-white">
              <span className="truncate">
                <span className="text-[#60A5FA]">$</span> {DOCKER_COMMAND}
              </span>
              <button
                type="button"
                onClick={handleCopyDocker}
                className="inline-flex shrink-0 items-center gap-1 rounded-md bg-white/12 px-2.5 py-1 font-sans text-[11px] font-medium text-white transition-colors hover:bg-white/20"
              >
                {copiedDocker ? (
                  <>
                    <Check className="h-3 w-3 text-[#60A5FA]" />
                    Copied
                  </>
                ) : (
                  <>
                    <Copy className="h-3 w-3" />
                    Copy
                  </>
                )}
              </button>
            </div>
            <Link
              href="/docs#self-hosting"
              className="inline-flex items-center gap-1 text-xs font-semibold text-[#1D4ED8] hover:underline"
            >
              Read self-hosting guide
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </div>
      </section>
      ) : (
        <p className="mt-8 text-center text-sm text-[#525866]">
          Running your own server?{" "}
          <Link
            href="/docs#self-hosting"
            className="font-semibold text-[#1D4ED8] hover:underline"
          >
            Self-host free under AGPL-3.0 on GitHub &rarr;
          </Link>
        </p>
      )}
    </div>
  );
}

export default function InboxHogPricingCard() {
  const [cycle, setCycle] = React.useState<BillingCycle>("annually");
  const [currency, setCurrency] = React.useState<PricingCurrency>("usd");

  const handlePlanSelect = (planId: string, selectedCycle: BillingCycle) => {
    window.location.href = `/login?mode=signup&plan=${encodeURIComponent(planId)}&cycle=${encodeURIComponent(selectedCycle)}`;
  };

  return (
    <PricingComponent
      plans={INBOXHOG_PRICING_PLANS}
      billingCycle={cycle}
      onCycleChange={setCycle}
      currency={currency}
      onCurrencyChange={setCurrency}
      onPlanSelect={handlePlanSelect}
    />
  );
}
