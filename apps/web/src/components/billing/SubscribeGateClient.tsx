"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  Check,
  CreditCard,
  Info,
  SignOut,
  X,
} from "@phosphor-icons/react";
import type { DodoPlanDefinition } from "@inboxhog/shared";
import { InboxHogLogo } from "@/components/landing/InboxHogLogo";
import { StatusNotice } from "@/components/ui/status-notice";
import { isAllowedDodoRedirectUrl } from "@/lib/dodo-url";
import { isAllowedRazorpayRedirectUrl } from "@/lib/billing-urls";
import {
  clearPendingCheckout,
  recordPendingCheckout,
  useCheckoutRecovery,
  type CheckoutRecoveryNotice,
} from "@/lib/checkout-recovery";
import { cn } from "@/lib/utils";
import { trackAnalyticsEvent } from "@/lib/analytics";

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
  checkoutSuccess?: boolean;
  oauthReturnPath?: string | null;
  oauthClientLabel?: string | null;
}

const FEATURE_MATRIX: Record<
  "starter" | "pro" | "agency",
  Array<{ label: string; included: boolean }>
> = {
  starter: [
    { label: "1 Instagram account · 5,000 DMs/mo", included: true },
    { label: "300 scheduled Reels/mo + custom DM flows", included: true },
    { label: "AI DM Closer (250 replies/mo included)", included: true },
    { label: "Claude & ChatGPT Remote MCP + CLI", included: true },
    { label: "One-click CSV & JSON contact export", included: true },
    { label: "REST API keys & n8n, Make, Zapier webhooks", included: false },
  ],
  pro: [
    { label: "5 Instagram accounts · 50,000 DMs/mo", included: true },
    { label: "750 scheduled Reels/mo + custom DM flows", included: true },
    { label: "AI DM Closer (2,500 replies/mo included)", included: true },
    { label: "Claude & ChatGPT Remote MCP + CLI", included: true },
    { label: "150,000 agent & API calls/mo (120 req/min)", included: true },
    { label: "REST API keys & n8n, Make, Zapier webhooks", included: true },
  ],
  agency: [
    { label: "25 Instagram accounts · 200,000 DMs/mo", included: true },
    { label: "2,500 scheduled Reels/mo + team roles", included: true },
    { label: "AI DM Closer (10,000 replies/mo included)", included: true },
    { label: "Claude & ChatGPT Remote MCP, CLI & API keys", included: true },
    { label: "Bring your own AI key (OpenAI / Claude / Gemini)", included: true },
    { label: "Priority onboarding & support", included: true },
  ],
};

function formatInr(amount: number): string {
  return `₹${amount.toLocaleString("en-IN")}`;
}

export function SubscribeGateClient({
  plans,
  launchCoupon: _launchCoupon,
  dodoReady,
  razorpayReady,
  hasAnnualDodo = false,
  hasAnnualRazorpay = false,
  noCardTrialEnabled,
  trialUsed,
  trialExpired,
  selectedPlan,
  initialCycle = "annually",
  userEmail,
  workspaceName,
  isAdmin,
  checkoutSuccess = false,
  oauthReturnPath = null,
  oauthClientLabel = null,
}: SubscribeGateClientProps) {
  const router = useRouter();
  const [currency, setCurrency] = useState<"usd" | "inr">("usd");
  const [cycle, setCycle] = useState<"monthly" | "annually">(initialCycle);
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [checkoutNotice, setCheckoutNotice] =
    useState<CheckoutRecoveryNotice | null>(null);
  const [activationState, setActivationState] = useState<
    "idle" | "polling" | "delayed"
  >(checkoutSuccess ? "polling" : "idle");
  const [pollRun, setPollRun] = useState(0);
  const stallTimerRef = useRef<number | null>(null);

  useEffect(() => {
    if (!checkoutSuccess) return;
    clearPendingCheckout();
    let cancelled = false;
    let attempts = 0;
    const maxAttempts = 16;

    setActivationState("polling");

    const checkActivation = async () => {
      if (cancelled) return;
      attempts += 1;
      try {
        const res = await fetch("/api/billing/usage", { cache: "no-store" });
        if (res.ok) {
          const data = (await res.json()) as { hasActiveAccess?: boolean };
          if (data.hasActiveAccess) {
            window.location.assign(oauthReturnPath || "/dashboard/onboarding?checkout=success");
            return;
          }
        }
      } catch {
        // Retry until attempts exhausted.
      }
      if (cancelled) return;
      if (attempts >= maxAttempts) {
        setActivationState("delayed");
        return;
      }
      window.setTimeout(() => void checkActivation(), 1500);
    };

    void checkActivation();
    return () => {
      cancelled = true;
    };
  }, [checkoutSuccess, pollRun]);

  const clearStallTimer = useCallback(() => {
    if (stallTimerRef.current !== null) {
      window.clearTimeout(stallTimerRef.current);
      stallTimerRef.current = null;
    }
  }, []);

  const resetButtons = useCallback(() => {
    clearStallTimer();
    setBusyAction(null);
  }, [clearStallTimer]);

  const handleRecoveryNotice = useCallback((notice: CheckoutRecoveryNotice) => {
    setError(null);
    setCheckoutNotice(notice);
  }, []);

  useCheckoutRecovery({
    onResetButtons: resetButtons,
    onNotice: handleRecoveryNotice,
  });

  useEffect(() => {
    return () => clearStallTimer();
  }, [clearStallTimer]);

  async function startTrial(planId: "starter" | "pro") {
    trackAnalyticsEvent("trial_started", { plan: planId, source: "subscribe" });
    setError(null);
    setBusyAction(`trial:${planId}`);
    try {
      const res = await fetch("/api/billing/trial", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          plan: planId,
          cycle: hasAnnualRazorpay && cycle === "annually" ? "annually" : "monthly",
          ...(oauthReturnPath ? { next: oauthReturnPath } : {}),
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
      router.push(data.redirectTo || oauthReturnPath || "/dashboard/onboarding");
      router.refresh();
    } catch {
      setError("Network error starting your trial. Please try again.");
      setBusyAction(null);
    }
  }

  async function startDodoCheckout(planId: "starter" | "pro" | "agency") {
    trackAnalyticsEvent("checkout_started", {
      plan: planId,
      gateway: "dodo_payments",
      cycle,
    });
    const effectiveCycle = hasAnnualDodo && cycle === "annually" ? "annually" : "monthly";
    setError(null);
    setCheckoutNotice(null);
    setBusyAction(`dodo:${planId}`);
    try {
      const res = await fetch("/api/billing/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          plan: planId,
          cycle: effectiveCycle,
          applyLaunchCoupon: false,
        }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        error?: string;
        checkoutUrl?: string;
        sessionId?: string | null;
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
      recordPendingCheckout({
        provider: "dodo_payments",
        plan: planId,
        cycle: effectiveCycle,
        sessionId: data.sessionId ?? undefined,
      });
      clearStallTimer();
      stallTimerRef.current = window.setTimeout(() => {
        setBusyAction(null);
      }, 15_000);
      window.location.assign(data.checkoutUrl);
    } catch {
      setError("Unable to reach Dodo Payments right now. Please try again.");
      setBusyAction(null);
    }
  }

  async function startRazorpayCheckout(planId: "starter" | "pro" | "agency") {
    trackAnalyticsEvent("checkout_started", {
      plan: planId,
      gateway: "razorpay",
      cycle,
    });
    const effectiveCycle = hasAnnualRazorpay && cycle === "annually" ? "annually" : "monthly";
    setError(null);
    setCheckoutNotice(null);
    setBusyAction(`razorpay:${planId}`);
    try {
      const res = await fetch("/api/billing/razorpay/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          plan: planId,
          cycle: effectiveCycle,
        }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        error?: string;
        checkoutUrl?: string;
        subscriptionId?: string;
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
      recordPendingCheckout({
        provider: "razorpay",
        plan: planId,
        cycle: effectiveCycle,
        subscriptionId: data.subscriptionId,
      });
      clearStallTimer();
      stallTimerRef.current = window.setTimeout(() => {
        setBusyAction(null);
      }, 15_000);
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
        {oauthClientLabel ? (
          <div className="mx-auto mb-6 max-w-2xl rounded-2xl border border-[#BFDBFE] bg-[#EFF6FF] px-4 py-3 text-center text-xs font-medium text-[#1E3A8A]">
            Activate your 7-day trial to connect{" "}
            <strong className="font-semibold text-[#0B0D12]">{oauthClientLabel}</strong>{" "}
            — you&apos;ll return right back automatically.
          </div>
        ) : null}
        {checkoutSuccess && (
          <div
            role="status"
            className="mx-auto mb-8 max-w-xl rounded-2xl border border-[#BFDBFE] bg-white p-6 text-center shadow-[0_14px_36px_-18px_rgba(29,78,216,0.22)]"
          >
            <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-full bg-[#EFF6FF] ring-4 ring-[#DBEAFE]/70">
              {activationState === "polling" ? (
                <span className="h-5 w-5 animate-spin rounded-full border-2 border-[#1D4ED8] border-t-transparent" />
              ) : (
                <Check size={20} weight="bold" className="text-[#1D4ED8]" />
              )}
            </div>
            <h2 className="font-display mt-3.5 text-lg font-semibold tracking-[-0.02em] text-[#0B0D12]">
              {activationState === "polling"
                ? "Confirming your payment…"
                : "Still confirming with your payment provider"}
            </h2>
            <p className="mt-1.5 text-xs leading-relaxed text-[#52607A]">
              {activationState === "polling"
                ? "We received your checkout return and are activating your workspace right now. This usually takes 2–5 seconds."
                : "Your payment is processing — click below to check activation again, or email support@inboxhog.com if it takes longer than a minute."}
            </p>
            {activationState === "delayed" && (
              <button
                type="button"
                onClick={() => setPollRun((n) => n + 1)}
                className="mt-4 inline-flex h-9 items-center gap-1.5 rounded-full bg-[#1D4ED8] px-5 text-xs font-semibold text-white transition-colors hover:bg-[#1E40AF]"
              >
                Check activation status
                <ArrowRight size={13} weight="bold" />
              </button>
            )}
          </div>
        )}

        {/* Header */}
        <div className="mx-auto max-w-2xl text-center">
          <h1 className="font-sans mt-1 text-4xl font-semibold tracking-[-0.03em] text-[#0B0D12] sm:text-5xl">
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
            Save 20% with yearly billing on every plan.
          </p>

          {/* Billing Cycle + Gateway Currency Toggles */}
          <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
            <div
              role="group"
              aria-label="Select billing cycle"
              className="inline-flex items-center rounded-full border border-[#D4E0FA] bg-white p-1 text-xs shadow-xs"
            >
              <button
                type="button"
                aria-pressed={cycle === "monthly"}
                onClick={() => setCycle("monthly")}
                className={cn(
                  "rounded-full px-4 py-1.5 font-semibold transition-colors",
                  cycle === "monthly" ? "bg-[#0B0D12] text-white" : "text-[#52607A] hover:text-[#0B0D12]"
                )}
              >
                Monthly
              </button>
              <button
                type="button"
                aria-pressed={cycle === "annually"}
                onClick={() => setCycle("annually")}
                className={cn(
                  "rounded-full px-4 py-1.5 font-semibold transition-colors",
                  cycle === "annually" ? "bg-[#0132CD] text-white" : "text-[#52607A] hover:text-[#0B0D12]"
                )}
              >
                Yearly · Save 20%
              </button>
            </div>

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

        {checkoutNotice && (
          <div className="mx-auto mt-6 max-w-2xl">
            <StatusNotice
              tone="info"
              title={checkoutNotice.title}
              message={checkoutNotice.message}
              onDismiss={() => setCheckoutNotice(null)}
            />
          </div>
        )}

        {error && (
          <div className="mx-auto mt-6 max-w-2xl">
            <StatusNotice
              tone="error"
              title="Could not continue"
              message={error}
              onDismiss={() => setError(null)}
            />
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
            const usdMonthlyDisplay = dodoAnnualActive
              ? plan.discountedLaunchUsd
              : plan.monthlyPriceUsd;
            const usdLabel = `$${usdMonthlyDisplay}`;
            const usdAnnualTotal = plan.discountedLaunchUsd * 12;
            const inrPrice = razorpayAnnualActive
              ? plan.annualMonthlyInr
              : plan.monthlyPriceInr;
            const inrAnnualTotal = plan.annualMonthlyInr * 12;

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
                    {currency === "usd" && dodoAnnualActive && (
                      <span className="text-sm text-[#98A2B3] line-through tabular-nums">
                        ${plan.monthlyPriceUsd}
                      </span>
                    )}
                    {currency === "inr" && razorpayAnnualActive && (
                      <span className="text-sm text-[#98A2B3] line-through tabular-nums">
                        {formatInr(plan.monthlyPriceInr)}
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
                        ? `Billed yearly (${formatInr(inrAnnualTotal)}/yr) via Razorpay`
                        : `Billed monthly via Razorpay · Or ${usdLabel}/mo USD`
                      : dodoAnnualActive
                        ? `Billed yearly ($${usdAnnualTotal.toLocaleString("en-US")}/yr) via Dodo`
                        : `Billed monthly via Dodo · Or ${formatInr(inrPrice)}/mo INR`}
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
                        : razorpayAnnualActive
                          ? `Pay with Razorpay (${formatInr(inrPrice)}/mo · yearly)`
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
                        : dodoAnnualActive
                          ? `Pay with Dodo Payments (${usdLabel}/mo · yearly)`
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

      {/* Floating bottom-right fail-safe toast popup */}
      {checkoutNotice && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-4 right-4 z-50 flex max-w-[360px] items-start gap-3 rounded-2xl border border-[#BFDBFE] bg-white p-4 text-left shadow-[0_20px_50px_rgba(11,19,43,0.18)]"
        >
          <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[#EFF6FF] text-[#1D4ED8]">
            <Info className="h-4 w-4" weight="fill" />
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-xs font-semibold text-[#0B0D12]">
              {checkoutNotice.title}
            </p>
            <p className="mt-0.5 text-[11.5px] leading-relaxed text-[#525866]">
              {checkoutNotice.message}
            </p>
          </div>
          <button
            type="button"
            aria-label="Dismiss payment notice"
            onClick={() => setCheckoutNotice(null)}
            className="shrink-0 rounded-full p-1 text-[#64748B] transition-colors hover:bg-[#EFF6FF] hover:text-[#1D4ED8]"
          >
            <X className="h-3.5 w-3.5" weight="bold" />
          </button>
        </div>
      )}
    </div>
  );
}
