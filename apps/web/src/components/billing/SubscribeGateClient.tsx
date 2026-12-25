"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  Check,
  CreditCard,
  LockKey,
  SignOut,
  X,
} from "@phosphor-icons/react";
import type { DodoPlanDefinition } from "@inboxhog/shared";
import { InboxHogLogo } from "@/components/landing/InboxHogLogo";
import { StatusNotice } from "@/components/ui/status-notice";
import { isAllowedDodoRedirectUrl } from "@/lib/dodo-url";
import { isAllowedRazorpayRedirectUrl } from "@/lib/billing-urls";
import { cn } from "@/lib/utils";

interface SubscribeGateClientProps {
  plans: ReadonlyArray<DodoPlanDefinition>;
  launchCoupon: string;
  dodoReady: boolean;
  razorpayReady: boolean;
  hasAnnualDodo?: boolean;
  hasAnnualRazorpay?: boolean;
  noCardTrialEnabled: boolean;
  trialUsed: boolean;
  trialExpired: boolean;
  selectedPlan: "starter" | "pro" | "agency" | null;
  initialCycle?: "monthly" | "annually";
  userEmail: string;
  workspaceName: string;
  isAdmin: boolean;
}

const FEATURE_MATRIX: Record<
  "starter" | "pro" | "agency",
  Array<{ label: string; included: boolean }>
> = {
  starter: [
    { label: "1 Instagram account · 5,000 DMs/mo", included: true },
    { label: "300 scheduled Reels/mo + Follow-Gate", included: true },
    { label: "Unlimited contacts & CSV/JSON export", included: true },
    { label: "AI Closer (OpenAI / Anthropic / Gemini)", included: false },
    { label: "Remote OAuth MCP Server & CLI", included: false },
    { label: "Static ih_live_ API keys & webhooks", included: false },
  ],
  pro: [
    { label: "5 Instagram accounts · 50,000 DMs/mo", included: true },
    { label: "750 scheduled Reels/mo + Follow-Gate", included: true },
    { label: "AI Closer (2,500 calls/mo included)", included: true },
    { label: "Remote OAuth MCP Server (/api/mcp)", included: true },
    { label: "npx inboxhog CLI & static API keys", included: true },
    { label: "Signed webhooks (n8n, Zapier, Make)", included: true },
  ],
  agency: [
    { label: "25 Instagram accounts · 200,000 DMs/mo", included: true },
    { label: "2,500 scheduled Reels/mo + team roles", included: true },
    { label: "AI Closer (10,000 calls/mo included)", included: true },
    { label: "Remote OAuth MCP, CLI & API keys", included: true },
    { label: "Encrypted BYO LLM API key", included: true },
    { label: "Priority onboarding & support", included: true },
  ],
};

function formatInr(amount: number): string {
  return `₹${amount.toLocaleString("en-IN")}`;
}

function formatLaunchUsd(monthlyUsd: number): string {
  return (monthlyUsd * 0.8).toFixed(2);
}

export function SubscribeGateClient({
  plans,
  launchCoupon,
  dodoReady,
  razorpayReady,
  hasAnnualDodo = false,
  hasAnnualRazorpay = false,
  noCardTrialEnabled,
  trialUsed,
  trialExpired,
  selectedPlan,
  initialCycle = "monthly",
  userEmail,
  workspaceName,
  isAdmin,
}: SubscribeGateClientProps) {
  const router = useRouter();
  const [currency, setCurrency] = useState<"usd" | "inr">("usd");
  const activeHasAnnual = currency === "inr" ? hasAnnualRazorpay : hasAnnualDodo;
  const [cycle, setCycle] = useState<"monthly" | "annually">(
    initialCycle === "annually" && activeHasAnnual ? "annually" : "monthly"
  );
  const effectiveCycle: "monthly" | "annually" =
    activeHasAnnual && cycle === "annually" ? "annually" : "monthly";
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function startTrial(planId: "starter" | "pro") {
    setError(null);
    setBusyAction(`trial:${planId}`);
    try {
      const res = await fetch("/api/billing/trial", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          plan: planId,
          cycle: hasAnnualRazorpay && cycle === "annually" ? "annually" : "monthly",
        }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        error?: string;
        redirectTo?: string;
      };
      if (!res.ok) {
        setError(data.error || "Could not start your 7-day trial.");
        setBusyAction(null);
        return;
      }
      router.push(data.redirectTo || "/dashboard/onboarding");
      router.refresh();
    } catch {
      setError("Network error starting your trial. Please try again.");
      setBusyAction(null);
    }
  }

  async function startDodoCheckout(planId: "starter" | "pro" | "agency") {
    setError(null);
    setBusyAction(`dodo:${planId}`);
    try {
      const res = await fetch("/api/billing/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          plan: planId,
          cycle: hasAnnualDodo && cycle === "annually" ? "annually" : "monthly",
          applyLaunchCoupon: !(hasAnnualDodo && cycle === "annually"),
        }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        error?: string;
        checkoutUrl?: string;
      };
      if (!res.ok || !data.checkoutUrl) {
        setError(data.error || "Could not launch Dodo Payments checkout.");
        setBusyAction(null);
        return;
      }
      if (!isAllowedDodoRedirectUrl(data.checkoutUrl)) {
        setError("Unexpected checkout redirect URL blocked.");
        setBusyAction(null);
        return;
      }
      window.location.assign(data.checkoutUrl);
    } catch {
      setError("Unable to reach Dodo Payments right now. Please try again.");
      setBusyAction(null);
    }
  }

  async function startRazorpayCheckout(planId: "starter" | "pro" | "agency") {
    setError(null);
    setBusyAction(`razorpay:${planId}`);
    try {
      const res = await fetch("/api/billing/razorpay/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          plan: planId,
          cycle: hasAnnualRazorpay && cycle === "annually" ? "annually" : "monthly",
        }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        error?: string;
        checkoutUrl?: string;
      };
      if (!res.ok || !data.checkoutUrl) {
        setError(data.error || "Could not launch Razorpay checkout.");
        setBusyAction(null);
        return;
      }
      if (!isAllowedRazorpayRedirectUrl(data.checkoutUrl)) {
        setError("Unexpected Razorpay redirect URL blocked.");
        setBusyAction(null);
        return;
      }
      window.location.assign(data.checkoutUrl);
    } catch {
      setError("Unable to reach Razorpay right now. Please try again.");
      setBusyAction(null);
    }
  }

  return (
    <div className="min-h-screen bg-[#F4F8FF] text-[#0B0D12]">
      {/* Minimal Top Bar */}
      <header className="sticky top-0 z-30 border-b border-[#E4ECFA] bg-white/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-5 py-3.5">
          <Link href="/" className="shrink-0">
            <InboxHogLogo size={28} wordmarkClassName="text-[1.15rem]" />
          </Link>
          <div className="flex items-center gap-3">
            <span className="hidden rounded-full border border-[#E4ECFA] bg-[#F4F8FF] px-3 py-1 text-xs font-medium text-[#52607A] sm:inline-flex">
              {userEmail}
            </span>
            <form action="/auth/signout" method="post">
              <button
                type="submit"
                className="inline-flex items-center gap-1.5 rounded-full border border-[#E4ECFA] bg-white px-3 py-1.5 text-xs font-medium text-[#0B0D12] transition hover:bg-[#F4F8FF]"
              >
                <SignOut size={14} />
                Sign out
              </button>
            </form>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-5 py-12 md:py-16">
        {/* Header */}
        <div className="mx-auto max-w-2xl text-center">
          <div className="inline-flex items-center gap-2 rounded-full border border-[#D4E0FA] bg-white px-3.5 py-1 text-xs font-medium text-[#0132CD]">
            <LockKey size={14} weight="bold" />
            <span>
              {trialExpired
                ? "7-day trial ended"
                : trialUsed
                  ? "Subscription required"
                  : "Step 1 of 2 · Activate workspace"}
            </span>
          </div>

          <h1 className="mt-5 font-sans text-4xl font-semibold tracking-[-0.03em] text-[#0B0D12] sm:text-5xl">
            {trialExpired ? (
              <>
                Your trial ended.{" "}
                <span className="font-serif font-normal italic text-[#0132CD]">
                  Keep closing leads.
                </span>
              </>
            ) : (
              <>
                Activate{" "}
                <span className="font-serif font-normal italic text-[#0132CD]">
                  {workspaceName}
                </span>
              </>
            )}
          </h1>

          <p className="mt-3 text-sm leading-relaxed text-[#52607A] sm:text-base">
            Start your 7-day trial or subscribe securely via{" "}
            <strong className="font-semibold text-[#0B0D12]">Razorpay (INR · UPI/Cards)</strong> or{" "}
            <strong className="font-semibold text-[#0B0D12]">Dodo Payments (USD · Global)</strong>.
            Launch discount{" "}
            <span className="rounded bg-[#EBF1FF] px-1.5 py-0.5 font-mono text-xs font-semibold text-[#0132CD]">
              {launchCoupon}
            </span>{" "}
            (20% off) applies automatically on Dodo checkout.
          </p>

          {/* Billing Cycle (only when annual SKUs exist) + Gateway Currency Toggles */}
          <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
            {activeHasAnnual && (
              <div className="inline-flex items-center rounded-full border border-[#D4E0FA] bg-white p-1 text-xs shadow-xs">
                <button
                  type="button"
                  onClick={() => setCycle("monthly")}
                  className={cn(
                    "rounded-full px-4 py-1.5 font-semibold transition-colors",
                    effectiveCycle === "monthly" ? "bg-[#0B0D12] text-white" : "text-[#52607A]"
                  )}
                >
                  Monthly
                </button>
                <button
                  type="button"
                  onClick={() => setCycle("annually")}
                  className={cn(
                    "rounded-full px-4 py-1.5 font-semibold transition-colors",
                    effectiveCycle === "annually" ? "bg-[#0132CD] text-white" : "text-[#52607A]"
                  )}
                >
                  Annually · Save 20%
                </button>
              </div>
            )}

            <div
              role="group"
              aria-label="Currency and gateway preference"
              className="inline-flex items-center rounded-full border border-[#D4E0FA] bg-white p-1 text-xs shadow-xs"
            >
              <button
                type="button"
                aria-pressed={currency === "usd"}
                onClick={() => setCurrency("usd")}
                className={cn(
                  "rounded-full px-3.5 py-1.5 font-semibold transition-colors",
                  currency === "usd" ? "bg-[#0B0D12] text-white" : "text-[#52607A]"
                )}
              >
                Global · USD (Dodo)
              </button>
              <button
                type="button"
                aria-pressed={currency === "inr"}
                onClick={() => setCurrency("inr")}
                className={cn(
                  "rounded-full px-3.5 py-1.5 font-semibold transition-colors",
                  currency === "inr" ? "bg-[#0B0D12] text-white" : "text-[#52607A]"
                )}
              >
                India · INR (Razorpay)
              </button>
            </div>
          </div>
        </div>

        {!isAdmin && (
          <div className="mx-auto mt-6 max-w-2xl">
            <StatusNotice
              tone="neutral"
              title="Owner approval required"
              message="Ask your workspace owner or admin to activate a trial or subscription for this workspace."
            />
          </div>
        )}

        {error && (
          <div className="mx-auto mt-6 max-w-2xl">
            <StatusNotice tone="error" title="Could not continue" message={error} />
          </div>
        )}

        {/* 3 Plan Cards */}
        <div className="mt-10 grid gap-5 md:grid-cols-3">
          {plans.map((plan) => {
            const isHighlighted = selectedPlan
              ? plan.id === selectedPlan
              : plan.id === "pro";
            const canStartTrialHere =
              !trialUsed &&
              noCardTrialEnabled &&
              (plan.id === "starter" || plan.id === "pro");
            const features = FEATURE_MATRIX[plan.id];
            const isBusy = busyAction !== null;
            const dodoAnnualActive = hasAnnualDodo && cycle === "annually";
            const razorpayAnnualActive = hasAnnualRazorpay && cycle === "annually";
            const usdLabel = dodoAnnualActive
              ? `$${plan.discountedLaunchUsd}`
              : `$${formatLaunchUsd(plan.monthlyPriceUsd)}`;
            const inrPrice = razorpayAnnualActive
              ? plan.annualMonthlyInr
              : plan.monthlyPriceInr;

            return (
              <div
                key={plan.id}
                className={cn(
                  "flex flex-col rounded-2xl border bg-white p-6 transition-shadow",
                  isHighlighted
                    ? "border-[#0132CD] shadow-[0_20px_50px_-24px_rgba(1,50,205,0.28)] ring-1 ring-[#0132CD]/15"
                    : "border-[#E4ECFA] shadow-[0_12px_32px_-20px_rgba(11,13,18,0.08)]"
                )}
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h2 className="font-sans text-xl font-semibold tracking-tight text-[#0B0D12]">
                      {plan.name}
                    </h2>
                    <p className="mt-1 text-xs leading-relaxed text-[#52607A]">
                      {plan.summary}
                    </p>
                  </div>
                  {selectedPlan === plan.id ? (
                    <span className="shrink-0 rounded-full bg-[#EBF1FF] px-2.5 py-0.5 text-[11px] font-semibold text-[#0132CD]">
                      Selected
                    </span>
                  ) : plan.id === "pro" ? (
                    <span className="shrink-0 rounded-full bg-[#EBF1FF] px-2.5 py-0.5 text-[11px] font-semibold text-[#0132CD]">
                      Popular
                    </span>
                  ) : null}
                </div>

                <div className="mt-5 border-b border-[#E4ECFA] pb-5">
                  <div className="flex items-baseline gap-1.5">
                    <span className="font-sans text-4xl font-semibold tracking-tight text-[#0B0D12] tabular-nums">
                      {currency === "inr" ? formatInr(inrPrice) : usdLabel}
                    </span>
                    {currency === "usd" && !dodoAnnualActive && (
                      <span className="text-sm text-[#98A2B3] line-through tabular-nums">
                        ${plan.monthlyPriceUsd}
                      </span>
                    )}
                    <span className="text-sm text-[#52607A]">/ month</span>
                    <span className="ml-auto rounded-full bg-[#F4F8FF] px-2 py-0.5 text-[11px] font-medium text-[#52607A]">
                      {plan.igAccountLimit}
                    </span>
                  </div>
                  <p className="mt-1.5 text-[11.5px] text-[#667085] tabular-nums">
                    {currency === "inr"
                      ? razorpayAnnualActive
                        ? `Billed annually · Or ${usdLabel}/mo USD via Dodo`
                        : `Billed monthly · Or ${usdLabel}/mo USD via Dodo`
                      : dodoAnnualActive
                        ? `Billed annually · Or ${formatInr(inrPrice)}/mo INR via Razorpay`
                        : `Billed monthly · ${launchCoupon} (20% off) auto-applied`}
                  </p>
                </div>

                <ul className="mt-5 flex-1 space-y-2.5">
                  {features.map((feat) => (
                    <li
                      key={feat.label}
                      className="flex items-start gap-2.5 text-xs leading-snug"
                    >
                      {feat.included ? (
                        <Check
                          size={15}
                          weight="bold"
                          className="mt-0.5 shrink-0 text-[#0132CD]"
                        />
                      ) : (
                        <X
                          size={15}
                          className="mt-0.5 shrink-0 text-[#98A2B3]"
                        />
                      )}
                      <span
                        className={
                          feat.included ? "text-[#0B0D12]" : "text-[#98A2B3]"
                        }
                      >
                        {feat.label}
                      </span>
                    </li>
                  ))}
                </ul>

                <div className="mt-6 space-y-2">
                  {canStartTrialHere && (
                    <button
                      type="button"
                      disabled={!isAdmin || isBusy}
                      onClick={() => void startTrial(plan.id as "starter" | "pro")}
                      className={cn(
                        "flex w-full items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-medium transition disabled:cursor-not-allowed disabled:opacity-55",
                        isHighlighted
                          ? "bg-[#0132CD] text-white hover:bg-[#1D4ED8]"
                          : "bg-[#0B0D12] text-white hover:bg-[#1E2430]"
                      )}
                    >
                      {busyAction === `trial:${plan.id}`
                        ? "Activating trial..."
                        : `Start 7-day ${plan.name} trial`}
                      <ArrowRight size={15} weight="bold" />
                    </button>
                  )}

                  {/* Both payment gateways explicitly visible on every plan card */}
                  <button
                    type="button"
                    disabled={!isAdmin || !razorpayReady || isBusy}
                    onClick={() => void startRazorpayCheckout(plan.id)}
                    className={cn(
                      "flex w-full items-center justify-center gap-2 rounded-xl border px-4 py-2.5 text-xs font-semibold transition disabled:cursor-not-allowed disabled:opacity-55",
                      currency === "inr" && !canStartTrialHere && isHighlighted
                        ? "border-[#0132CD] bg-[#0132CD] text-white hover:bg-[#1D4ED8]"
                        : currency === "inr"
                          ? "border-[#0B0D12] bg-[#0B0D12] text-white hover:bg-[#1E2430]"
                          : "border-[#E4ECFA] bg-white text-[#0B0D12] hover:bg-[#F4F8FF]"
                    )}
                  >
                    <CreditCard size={14} />
                    {busyAction === `razorpay:${plan.id}`
                      ? "Opening Razorpay..."
                      : !razorpayReady
                        ? "Razorpay (coming online)"
                        : `Pay with Razorpay (${formatInr(inrPrice)}/mo)`}
                  </button>

                  <button
                    type="button"
                    disabled={!isAdmin || !dodoReady || isBusy}
                    onClick={() => void startDodoCheckout(plan.id)}
                    className={cn(
                      "flex w-full items-center justify-center gap-2 rounded-xl border px-4 py-2.5 text-xs font-semibold transition disabled:cursor-not-allowed disabled:opacity-55",
                      currency === "usd" && !canStartTrialHere && isHighlighted
                        ? "border-[#0132CD] bg-[#0132CD] text-white hover:bg-[#1D4ED8]"
                        : currency === "usd"
                          ? "border-[#D4E0FA] bg-[#F4F8FF] text-[#0B0D12] hover:bg-[#EBF1FF]"
                          : "border-[#E4ECFA] bg-white text-[#0B0D12] hover:bg-[#F4F8FF]"
                    )}
                  >
                    <CreditCard size={14} />
                    {busyAction === `dodo:${plan.id}`
                      ? "Opening Dodo Payments..."
                      : !dodoReady
                        ? "Dodo Payments (unavailable)"
                        : `Pay with Dodo Payments (${usdLabel}/mo)`}
                  </button>

                  {!dodoReady && !razorpayReady && !canStartTrialHere && (
                    <a
                      href={`mailto:support@inboxhog.com?subject=${encodeURIComponent(`Activate InboxHog ${plan.name} Plan`)}`}
                      className="flex w-full items-center justify-center rounded-xl border border-[#E4ECFA] bg-[#F4F8FF] px-4 py-2.5 text-xs font-medium text-[#0B0D12] transition hover:bg-[#EBF1FF]"
                    >
                      Contact support@inboxhog.com to activate
                    </a>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        {/* Footer guidance */}
        <div className="mt-10 flex flex-col items-center justify-between gap-3 rounded-2xl border border-[#E4ECFA] bg-white px-6 py-4 text-center text-xs text-[#52607A] sm:flex-row sm:text-left">
          <p>
            One-time 7-day trial includes capped DM, Reel, and AI credits. Questions? Email{" "}
            <a href="mailto:support@inboxhog.com" className="font-medium text-[#0132CD] hover:underline">
              support@inboxhog.com
            </a>
            .
          </p>
          <p className="shrink-0">
            Self-hosting via Docker?{" "}
            <span className="font-mono text-[11px] font-medium text-[#0B0D12]">
              INBOXHOG_SELF_HOSTED=true
            </span>
          </p>
        </div>
      </main>
    </div>
  );
}
