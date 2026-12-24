"use client";

import { useState } from "react";
import { Check, CheckCircle, WarningCircle } from "@phosphor-icons/react";
import type { DodoPlanDefinition } from "@inboxhog/shared";
import { isAllowedDodoRedirectUrl } from "@/lib/dodo-url";
import { cn } from "@/lib/utils";

export function BillingClient({
  plans,
  launchCoupon,
  currentPlan,
  currentStatus,
  hasCustomer,
  isAdmin,
  dodoReady,
  checkoutSuccess,
}: {
  plans: ReadonlyArray<DodoPlanDefinition>;
  launchCoupon: string;
  currentPlan: string;
  currentStatus: string;
  hasCustomer: boolean;
  isAdmin: boolean;
  dodoReady: boolean;
  checkoutSuccess: boolean;
}) {
  const [loadingPlan, setLoadingPlan] = useState<string | null>(null);
  const [openingPortal, setOpeningPortal] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const startCheckout = async (plan: "starter" | "pro" | "agency") => {
    setError(null);
    setLoadingPlan(plan);
    try {
      const res = await fetch("/api/billing/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ plan, applyLaunchCoupon: true }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        checkoutUrl?: string;
        error?: string;
      };
      if (!res.ok || !data.checkoutUrl) {
        throw new Error(data.error || "Could not start checkout.");
      }
      if (!isAllowedDodoRedirectUrl(data.checkoutUrl)) {
        throw new Error("Blocked unexpected checkout redirect URL.");
      }
      window.location.assign(data.checkoutUrl);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Checkout failed.");
    } finally {
      setLoadingPlan(null);
    }
  };

  const openPortal = async () => {
    setError(null);
    setOpeningPortal(true);
    try {
      const res = await fetch("/api/billing/portal", { method: "POST" });
      const data = (await res.json().catch(() => ({}))) as {
        portalUrl?: string;
        error?: string;
      };
      if (!res.ok || !data.portalUrl) {
        throw new Error(data.error || "Unable to open Customer Portal.");
      }
      if (!isAllowedDodoRedirectUrl(data.portalUrl)) {
        throw new Error("Blocked unexpected portal redirect URL.");
      }
      window.location.assign(data.portalUrl);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Portal error.");
    } finally {
      setOpeningPortal(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Transparent Stage 1 Notice */}
      <div className="rounded-2xl border border-[#BFDBFE] bg-[#EFF6FF] p-5 text-sm text-[#1E3A8A]">
        <p className="font-semibold text-[#0B0D12]">
          Stage 1 Transparent Access Notice
        </p>
        <p className="mt-1 text-xs leading-relaxed text-[#334155]">
          <strong>Self-Hosted (GNU AGPL-3.0):</strong> Run free today with your own Meta app and keys.{" "}
          <strong>InboxHog Cloud:</strong> Founding Early Access operates in Meta Tester Mode until Meta App Review completes. Coupon{" "}
          <code className="rounded border border-[#BFDBFE] bg-white px-1.5 py-0.5 font-mono text-[#1D4ED8]">
            {launchCoupon}
          </code>{" "}
          applies 20% off at Dodo Payments checkout (handles cards, UPI, and GST/VAT).
        </p>
      </div>

      {checkoutSuccess ? (
        <div className="flex items-center gap-2 rounded-xl border border-[#DBEAFE] bg-[#EFF6FF] px-4 py-3 text-sm text-[#1E40AF]">
          <CheckCircle className="h-4.5 w-4.5 shrink-0 text-[#1D4ED8]" weight="fill" />
          Checkout received! Your subscription status updates automatically once Dodo Payments delivers the signed webhook.
        </div>
      ) : null}

      {error ? (
        <div
          role="alert"
          className="flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
        >
          <WarningCircle className="h-4.5 w-4.5 shrink-0 text-red-600" weight="fill" />
          {error}
        </div>
      ) : null}

      {/* Current Plan Bar */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-[#E4E7EC] bg-white px-6 py-4">
        <div>
          <p className="text-xs font-medium text-[#525866]">
            Current Workspace Plan
          </p>
          <p className="mt-0.5 font-display text-lg font-semibold capitalize text-[#0B0D12]">
            {currentPlan}{" "}
            <span className="ml-1.5 rounded-full border border-[#DBEAFE] bg-[#EFF6FF] px-2 py-0.5 text-[11px] font-semibold text-[#1D4ED8]">
              {currentStatus}
            </span>
          </p>
        </div>

        {hasCustomer && isAdmin ? (
          <button
            type="button"
            disabled={openingPortal}
            onClick={openPortal}
            className="rounded-xl border border-[#D0D5DD] bg-white px-4 py-2 text-xs font-medium text-[#344054] hover:bg-[#F2F4F7] disabled:opacity-50"
          >
            {openingPortal ? "Opening…" : "Manage Billing Portal"}
          </button>
        ) : null}
      </div>

      {/* 3 Tiers (Plain pattern: 1 highlighted Pro tier) */}
      <div className="grid gap-5 md:grid-cols-3">
        {plans.map((plan) => {
          const isCurrent = currentPlan === plan.id;
          const isPro = plan.id === "pro";
          return (
            <div
              key={plan.id}
              className={cn(
                "flex flex-col rounded-2xl border p-6 shadow-[0_1px_2px_rgba(16,24,40,0.03)]",
                isPro
                  ? "border-[#1D4ED8] bg-white ring-1 ring-[#1D4ED8]/15"
                  : "border-[#E4E7EC] bg-white"
              )}
            >
              <div className="flex items-center justify-between gap-2">
                <h3 className="font-display text-lg font-semibold text-[#0B0D12]">
                  {plan.name}
                </h3>
                <span className="rounded-full border border-[#E4E7EC] bg-[#F8F9FB] px-2.5 py-0.5 font-mono text-[0.65rem] font-medium text-[#475467]">
                  {plan.igAccountLimit}
                </span>
              </div>
              <p className="mt-1.5 text-xs text-[#525866]">{plan.summary}</p>

              <div className="mt-5 flex items-baseline gap-2">
                <span className="font-mono text-3xl font-semibold text-[#0B0D12] tabular-nums">
                  ${plan.discountedLaunchUsd}
                </span>
                <span className="font-mono text-xs text-[#667085] line-through tabular-nums">
                  ${plan.monthlyPriceUsd}
                </span>
                <span className="text-xs text-[#525866]">/mo</span>
              </div>
              <p className="mt-1 font-mono text-[0.68rem] font-medium text-[#1D4ED8]">
                {plan.trialDays}-day free trial · {launchCoupon} (20% off)
              </p>

              <ul className="mt-5 flex-1 space-y-2.5 text-xs text-[#344054]">
                {plan.features.map((f) => (
                  <li key={f} className="flex items-start gap-2">
                    <Check
                      className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#1D4ED8]"
                      weight="bold"
                    />
                    <span>{f}</span>
                  </li>
                ))}
              </ul>

              <button
                type="button"
                disabled={isCurrent || !isAdmin || !dodoReady || loadingPlan !== null}
                onClick={() => startCheckout(plan.id)}
                className={cn(
                  "mt-6 w-full rounded-xl px-4 py-2.5 text-sm font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-50",
                  isPro
                    ? "bg-[#1D4ED8] text-white hover:bg-[#1E40AF]"
                    : "border border-[#D0D5DD] bg-[#F8F9FB] text-[#0B0D12] hover:bg-[#EFF6FF] hover:text-[#1D4ED8]"
                )}
              >
                {isCurrent
                  ? "Current Plan"
                  : !isAdmin
                    ? "Owner / Admin Only"
                    : !dodoReady
                      ? "Dodo Keys Needed"
                      : loadingPlan === plan.id
                        ? "Redirecting…"
                        : `Start ${plan.name} Trial`}
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
}
