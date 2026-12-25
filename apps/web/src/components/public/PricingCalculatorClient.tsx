"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, CheckCircle, TerminalWindow } from "@phosphor-icons/react";
import {
  INBOXHOG_PRICING_PLANS,
  PricingComponent,
  type BillingCycle,
  type PricingCurrency,
} from "@/components/ui/pricing-card";
import { cn } from "@/lib/utils";
import { trackAnalyticsEvent } from "@/lib/analytics";

type TierId = "starter" | "pro" | "agency";

const TIERS: Record<
  TierId,
  {
    name: string;
    monthly: number;
    annualMonthly: number;
    annualTotal: number;
    monthlyInr: number;
    annualMonthlyInr: number;
    annualTotalInr: number;
    igLimit: number;
    dmQuota: number;
    reelsQuota: number;
    aiQuota: number;
    aiIncluded: boolean;
    mcpIncluded: boolean;
    apiWebhooksIncluded: boolean;
    summary: string;
  }
> = {
  starter: {
    name: "Starter",
    monthly: 29,
    annualMonthly: 23,
    annualTotal: 276,
    monthlyInr: 2499,
    annualMonthlyInr: 1999,
    annualTotalInr: 23988,
    igLimit: 1,
    dmQuota: 5000,
    reelsQuota: 300,
    aiQuota: 250,
    aiIncluded: true,
    mcpIncluded: true,
    apiWebhooksIncluded: false,
    summary: "Solo creators & indie builders automating Reels with AI Closer, CLI & Remote MCP.",
  },
  pro: {
    name: "Pro",
    monthly: 79,
    annualMonthly: 63,
    annualTotal: 756,
    monthlyInr: 6499,
    annualMonthlyInr: 5199,
    annualTotalInr: 62388,
    igLimit: 5,
    dmQuota: 50000,
    reelsQuota: 750,
    aiQuota: 2500,
    aiIncluded: true,
    mcpIncluded: true,
    apiWebhooksIncluded: true,
    summary: "Growing brands running AI Closer, CLI & Remote MCP.",
  },
  agency: {
    name: "Agency",
    monthly: 199,
    annualMonthly: 159,
    annualTotal: 1908,
    monthlyInr: 16499,
    annualMonthlyInr: 13199,
    annualTotalInr: 158388,
    igLimit: 25,
    dmQuota: 200000,
    reelsQuota: 2500,
    aiQuota: 10000,
    aiIncluded: true,
    mcpIncluded: true,
    apiWebhooksIncluded: true,
    summary: "Studios managing creator portfolios and client agents.",
  },
};

export function PricingCalculatorClient() {
  const router = useRouter();
  const [mode, setMode] = useState<"calc" | "browse">("browse");
  const [billingCycle, setBillingCycle] = useState<BillingCycle>("annually");
  const [currency, setCurrency] = useState<PricingCurrency>("usd");
  const [igAccounts, setIgAccounts] = useState(1);
  const [reelsPerMonth, setReelsPerMonth] = useState(20);
  const [dmLeads, setDmLeads] = useState(3000);
  const [needsApiAndWebhooks, setNeedsApiAndWebhooks] = useState(false);

  const handlePlanSelect = (planId: string, cycle: BillingCycle) => {
    trackAnalyticsEvent("plan_selected", { plan: planId, cycle, source: "pricing" });
    router.push(
      `/login?mode=signup&plan=${encodeURIComponent(planId)}&cycle=${encodeURIComponent(cycle)}`
    );
  };

  const recommendedId: TierId = useMemo(() => {
    if (igAccounts > 5 || dmLeads > 50000 || reelsPerMonth > 750) return "agency";
    if (igAccounts > 1 || dmLeads > 5000 || reelsPerMonth > 300 || needsApiAndWebhooks) {
      return "pro";
    }
    return "starter";
  }, [igAccounts, dmLeads, reelsPerMonth, needsApiAndWebhooks]);

  const tier = TIERS[recommendedId];
  const isAnnual = billingCycle === "annually";
  const displayPrice =
    currency === "inr"
      ? `₹${(isAnnual ? tier.annualMonthlyInr : tier.monthlyInr).toLocaleString("en-IN")}`
      : `$${isAnnual ? tier.annualMonthly : tier.monthly}`;
  const igPct = Math.min(100, Math.round((igAccounts / tier.igLimit) * 100));
  const dmPct = Math.min(100, Math.round((dmLeads / tier.dmQuota) * 100));
  const reelPct = Math.min(100, Math.round((reelsPerMonth / tier.reelsQuota) * 100));

  return (
    <div className="bg-[#F8F9FB]">
      {/* Page Hero */}
      <section className="mx-auto max-w-4xl px-4 pb-8 pt-16 text-center md:px-8 md:pt-20">
        <h1 className="font-display text-[clamp(2.5rem,5vw,4rem)] font-semibold leading-[1.06] tracking-[-0.035em] text-[#0B0D12]">
          Flat pricing.{" "}
          <span className="font-editorial-serif font-normal italic text-[#1D4ED8]">
            Zero contact tax.
          </span>
        </h1>
        <p className="mx-auto mt-4 max-w-xl text-base text-[#525866]">
          Unlimited contacts from $29/month with a 7-day trial — or self-host free forever under GNU AGPL-3.0.
        </p>

        {/* Segmented toggle */}
        <div
          role="tablist"
          aria-label="Pricing view"
          className="mt-8 inline-flex items-center rounded-xl border border-[#E4E7EC] bg-white p-1 shadow-[0_1px_2px_rgba(16,24,40,0.04)]"
        >
          <button
            type="button"
            role="tab"
            aria-selected={mode === "browse"}
            onClick={() => setMode("browse")}
            className={cn(
              "rounded-lg px-4 py-2 text-sm font-semibold transition-colors",
              mode === "browse"
                ? "bg-[#EFF6FF] text-[#1D4ED8]"
                : "text-[#525866] hover:text-[#0B0D12]"
            )}
          >
            Detailed plans
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mode === "calc"}
            onClick={() => setMode("calc")}
            className={cn(
              "rounded-lg px-4 py-2 text-sm font-semibold transition-colors",
              mode === "calc"
                ? "bg-[#EFF6FF] text-[#1D4ED8]"
                : "text-[#525866] hover:text-[#0B0D12]"
            )}
          >
            Calculate my plan
          </button>
        </div>
      </section>

      {mode === "calc" ? (
        <section className="mx-auto max-w-5xl px-4 pb-20 md:px-8">
          {/* 2-Column Calculator Card */}
          <div className="grid overflow-hidden rounded-2xl border border-[#E4E7EC] bg-white shadow-[0_12px_40px_rgba(16,24,40,0.05)] md:grid-cols-2">
            {/* Left — Inputs */}
            <div className="space-y-5 border-b border-[#E4E7EC] p-6 md:border-b-0 md:border-r md:p-8">
              <div>
                <h2 className="font-display text-xl font-semibold text-[#0B0D12]">
                  Your busiest month
                </h2>
                <p className="mt-1 text-xs text-[#525866]">
                  Adjust your usage to find the right flat-rate Cloud plan.
                </p>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="calc-ig"
                    className="block text-xs font-medium text-[#344054]"
                  >
                    Instagram accounts
                  </label>
                  <input
                    id="calc-ig"
                    type="number"
                    min={1}
                    max={25}
                    value={igAccounts}
                    onChange={(e) =>
                      setIgAccounts(Math.max(1, Math.min(25, Number(e.target.value) || 1)))
                    }
                    className="mt-1.5 w-full rounded-xl border border-[#D0D5DD] bg-[#F8F9FB] px-3.5 py-2.5 font-mono text-base font-medium text-[#0B0D12] focus:border-[#1D4ED8] focus:bg-white focus:outline-none sm:text-sm"
                  />
                </div>
                <div>
                  <label
                    htmlFor="calc-reels"
                    className="block text-xs font-medium text-[#344054]"
                  >
                    Scheduled Reels / month
                  </label>
                  <input
                    id="calc-reels"
                    type="number"
                    min={0}
                    max={1500}
                    value={reelsPerMonth}
                    onChange={(e) =>
                      setReelsPerMonth(
                        Math.max(0, Math.min(1500, Number(e.target.value) || 0))
                      )
                    }
                    className="mt-1.5 w-full rounded-xl border border-[#D0D5DD] bg-[#F8F9FB] px-3.5 py-2.5 font-mono text-base font-medium text-[#0B0D12] focus:border-[#1D4ED8] focus:bg-white focus:outline-none sm:text-sm"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="calc-dms"
                  className="block text-xs font-medium text-[#344054]"
                >
                  Expected DM replies / month
                </label>
                <input
                  id="calc-dms"
                  type="number"
                  min={100}
                  max={200000}
                  step={500}
                  value={dmLeads}
                  onChange={(e) =>
                    setDmLeads(
                      Math.max(100, Math.min(200000, Number(e.target.value) || 100))
                    )
                  }
                  className="mt-1.5 w-full rounded-xl border border-[#D0D5DD] bg-[#F8F9FB] px-3.5 py-2.5 font-mono text-base font-medium text-[#0B0D12] focus:border-[#1D4ED8] focus:bg-white focus:outline-none sm:text-sm"
                />
                <p className="mt-1.5 text-[0.72rem] text-[#667085]">
                  Contacts &amp; keyword triggers are unlimited on every plan.
                </p>
              </div>

              <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-[#E4E7EC] bg-[#F8F9FB] p-3.5 transition-colors hover:bg-[#EFF6FF]/50">
                <input
                  type="checkbox"
                  checked={needsApiAndWebhooks}
                  onChange={(e) => setNeedsApiAndWebhooks(e.target.checked)}
                  className="mt-0.5 h-4 w-4 accent-[#1D4ED8]"
                />
                <span className="text-xs leading-relaxed text-[#344054]">
                  <strong className="font-semibold text-[#0B0D12]">
                    Include REST API keys &amp; n8n / Make / Zapier webhooks
                  </strong>
                  <br />
                  Static ih_live_ keys &amp; signed outbound webhooks (Pro+). AI Closer, CLI &amp; Remote MCP are included on Starter.
                </span>
              </label>

              <div className="flex items-center justify-between border-t border-[#E4E7EC] pt-4 text-xs text-[#525866]">
                <Link href="/compare" className="font-medium text-[#1D4ED8] hover:underline">
                  Compare vs ManyChat →
                </Link>
                <span className="font-mono font-semibold text-[#0B0D12] tabular-nums">
                  {dmLeads.toLocaleString()} DMs/mo
                </span>
              </div>
            </div>

            {/* Right — Recommended Plan */}
            <div className="flex flex-col justify-between bg-[#FFFFFF] p-6 md:p-8">
              <div>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-medium text-[#525866]">
                    Your recommended plan
                  </span>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <div className="inline-flex rounded-lg border border-[#E4E7EC] bg-[#F8F9FB] p-0.5 text-xs">
                      <button
                        type="button"
                        onClick={() => setBillingCycle("monthly")}
                        className={cn(
                          "rounded-md px-2.5 py-1 font-medium transition-colors",
                          billingCycle === "monthly"
                            ? "bg-white text-[#0B0D12] shadow-xs"
                            : "text-[#667085]"
                        )}
                      >
                        Monthly
                      </button>
                      <button
                        type="button"
                        onClick={() => setBillingCycle("annually")}
                        className={cn(
                          "rounded-md px-2.5 py-1 font-medium transition-colors",
                          billingCycle === "annually"
                            ? "bg-[#EFF6FF] text-[#1D4ED8] shadow-xs"
                            : "text-[#667085]"
                        )}
                      >
                        Yearly −20%
                      </button>
                    </div>
                    <div className="inline-flex rounded-lg border border-[#E4E7EC] bg-[#F8F9FB] p-0.5 text-xs">
                      <button
                        type="button"
                        onClick={() => setCurrency("usd")}
                        className={cn(
                          "rounded-md px-2.5 py-1 font-medium transition-colors",
                          currency === "usd"
                            ? "bg-[#0B0D12] text-white shadow-xs"
                            : "text-[#667085]"
                        )}
                      >
                        USD
                      </button>
                      <button
                        type="button"
                        onClick={() => setCurrency("inr")}
                        className={cn(
                          "rounded-md px-2.5 py-1 font-medium transition-colors",
                          currency === "inr"
                            ? "bg-[#0B0D12] text-white shadow-xs"
                            : "text-[#667085]"
                        )}
                      >
                        INR
                      </button>
                    </div>
                  </div>
                </div>

                <div className="mt-4 flex items-baseline gap-2">
                  <span className="font-editorial-serif text-5xl font-normal tracking-[-0.02em] text-[#0B0D12]">
                    {tier.name}
                  </span>
                  <span className="font-display text-4xl font-semibold tracking-[-0.03em] text-[#0B0D12] tabular-nums">
                    {displayPrice}
                  </span>
                  {isAnnual && currency === "usd" && (
                    <span className="text-sm text-[#94A3B8] line-through tabular-nums">
                      ${tier.monthly}
                    </span>
                  )}
                  {isAnnual && currency === "inr" && (
                    <span className="text-sm text-[#94A3B8] line-through tabular-nums">
                      ₹{tier.monthlyInr.toLocaleString("en-IN")}
                    </span>
                  )}
                  <span className="text-sm text-[#525866]">/ month</span>
                </div>
                <p className="mt-1.5 text-xs text-[#525866] tabular-nums">
                  {currency === "inr"
                    ? isAnnual
                      ? `Billed yearly (₹${tier.annualTotalInr.toLocaleString("en-IN")}/yr) via Razorpay`
                      : "Billed monthly via Razorpay (UPI & Cards) · 7-day trial"
                    : isAnnual
                      ? `Billed yearly ($${tier.annualTotal.toLocaleString("en-US")}/yr) via Dodo · 7-day trial`
                      : `${tier.summary} · 7-day free trial`}
                </p>

                {/* Live Quota Bars */}
                <div className="mt-7 space-y-4">
                  {[
                    {
                      label: "Instagram accounts",
                      value: `${igAccounts} of ${tier.igLimit}`,
                      pct: igPct,
                    },
                    {
                      label: "Monthly DMs",
                      value: `${dmLeads.toLocaleString()} of ${tier.dmQuota.toLocaleString()}`,
                      pct: dmPct,
                    },
                    {
                      label: "Scheduled Reels / mo",
                      value: `${reelsPerMonth} of ${tier.reelsQuota}`,
                      pct: reelPct,
                    },
                  ].map((bar) => (
                    <div key={bar.label}>
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-medium text-[#344054]">{bar.label}</span>
                        <span className="font-mono text-[#525866] tabular-nums">
                          {bar.value}
                        </span>
                      </div>
                      <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-[#E4E7EC]">
                        <div
                          className="h-full rounded-full bg-[#1D4ED8] transition-all duration-300"
                          style={{ width: `${bar.pct}%` }}
                        />
                      </div>
                    </div>
                  ))}
                </div>

                <div className="mt-5 flex flex-wrap gap-2 text-xs">
                  <span className="inline-flex items-center gap-1 rounded-full border border-[#DBEAFE] bg-[#EFF6FF] px-2.5 py-1 font-medium text-[#1D4ED8]">
                    <CheckCircle className="h-3.5 w-3.5" weight="fill" />
                    Unlimited contacts
                  </span>
                  <span className="inline-flex items-center gap-1 rounded-full bg-[#EFF6FF] px-2.5 py-1 font-medium text-[#1D4ED8]">
                    <CheckCircle className="h-3.5 w-3.5" weight="fill" />
                    AI Closer ({tier.aiQuota.toLocaleString()}/mo) + MCP &amp; CLI
                  </span>
                  {tier.apiWebhooksIncluded ? (
                    <span className="inline-flex items-center gap-1 rounded-full bg-[#EFF6FF] px-2.5 py-1 font-medium text-[#1D4ED8]">
                      <CheckCircle className="h-3.5 w-3.5" weight="fill" />
                      REST API + Webhooks
                    </span>
                  ) : null}
                </div>
              </div>

              <div className="mt-8 space-y-3">
                <Link
                  href={`/login?mode=signup&plan=${encodeURIComponent(recommendedId)}&cycle=${encodeURIComponent(billingCycle)}`}
                  className="flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-[#1D4ED8] px-5 text-sm font-semibold text-white shadow-[0_6px_20px_rgba(29,78,216,0.22)] transition-colors hover:bg-[#1E40AF]"
                >
                  Get started with {tier.name}
                  <ArrowRight className="h-4 w-4" weight="bold" />
                </Link>
                <p className="text-center text-xs text-[#667085]">
                  Prefer self-hosting?{" "}
                  <Link
                    href="/docs#self-hosting"
                    className="inline-flex items-center gap-1 font-medium text-[#1D4ED8] hover:underline"
                  >
                    <TerminalWindow className="h-3.5 w-3.5" />
                    Run free with Docker
                  </Link>
                </p>
              </div>
            </div>
          </div>

          {/* Crisp trust note pill matching MailCheap's bottom card */}
          <div className="mx-auto mt-8 max-w-xl rounded-2xl border border-[#E4E7EC] bg-white px-5 py-4 shadow-[0_1px_2px_rgba(16,24,40,0.03)]">
            <p className="font-editorial-serif text-lg leading-snug text-[#0B0D12]">
              &ldquo;Schedule your Reel, attach a custom multi-step Automation, and own your entire lead list — without paying a contact tax when you go viral.&rdquo;
            </p>
            <p className="mt-1.5 text-xs text-[#667085]">
              InboxHog · Instagram Platform API · GNU AGPL-3.0
            </p>
          </div>
        </section>
      ) : (
        <PricingComponent
          plans={INBOXHOG_PRICING_PLANS}
          billingCycle={billingCycle}
          onCycleChange={setBillingCycle}
          currency={currency}
          onCurrencyChange={setCurrency}
          onPlanSelect={handlePlanSelect}
          hideHeader
        />
      )}
    </div>
  );
}
