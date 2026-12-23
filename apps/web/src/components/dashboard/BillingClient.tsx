"use client";

import { useState } from "react";
import { Check, CheckCircle, WarningCircle } from "@phosphor-icons/react";
import type { DodoPlanDefinition } from "@inboxhog/shared";
import { isAllowedDodoRedirectUrl } from "@/lib/dodo-url";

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
    <div className="space-y-6">
      {/* Transparent Stage 1 Notice */}
      <div className="rounded-2xl border border-blue-500/25 bg-blue-500/10 p-5 text-sm text-blue-100">
        <p className="font-semibold text-white">
          Stage 1 Transparent Access Notice
        </p>
        <p className="mt-1 text-xs leading-relaxed text-blue-200/90">
          <strong>Self-Hosted (GNU AGPL-3.0):</strong> Run free today with your own Meta app and keys.{" "}
          <strong>InboxHog Cloud:</strong> Founding Early Access operates in Meta Tester Mode until Meta App Review completes. Coupon{" "}
          <code className="rounded bg-white/10 px-1.5 py-0.5 font-mono">{launchCoupon}</code>{" "}
          applies 20% off at Dodo Payments checkout (handles cards, UPI, and GST/VAT).
        </p>
      </div>

      {checkoutSuccess ? (
        <div className="flex items-center gap-2 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-3 text-sm text-emerald-200">
          <CheckCircle className="h-4.5 w-4.5 shrink-0 text-emerald-400" weight="fill" />
          Checkout received! Your subscription status updates automatically as soon as Dodo Payments delivers the signed webhook.
        </div>
      ) : null}

      {error ? (
        <div role="alert" className="flex items-center gap-2 rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-200">
          <WarningCircle className="h-4.5 w-4.5 shrink-0 text-red-400" weight="fill" />
          {error}
        </div>
      ) : null}

      {/* Current Plan Bar */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-white/10 bg-[#121620] px-6 py-4">
        <div>
          <p className="text-xs text-[#94A3B8]">Current Workspace Plan</p>
          <p className="mt-0.5 font-display text-lg font-medium capitalize text-white">
            {currentPlan} ·{" "}
            <span className="font-mono text-xs uppercase text-emerald-300">
              {currentStatus}
            </span>
          </p>
        </div>
        {hasCustomer && isAdmin ? (
          <button
            type="button"
            disabled={openingPortal}
            onClick={openPortal}
            className="rounded-xl border border-white/15 px-4 py-2 text-xs font-medium text-white hover:bg-white/10 disabled:opacity-50"
          >
            {openingPortal ? "Opening…" : "Manage Billing Portal"}
          </button>
        ) : null}
      </div>

      {/* 3 Tiers */}
      <div className="grid gap-5 md:grid-cols-3">
        {plans.map((plan) => {
          const isCurrent = currentPlan === plan.id;
          return (
            <div
              key={plan.id}
              className={`flex flex-col rounded-2xl border p-6 ${
                plan.id === "pro"
                  ? "border-[#3B82F6]/60 bg-[#121A2E]"
                  : "border-white/10 bg-[#121620]"
              }`}
            >
              <div className="flex items-center justify-between">
                <h3 className="font-display text-lg font-semibold text-white">
                  {plan.name}
                </h3>
                <span className="rounded-full bg-white/10 px-2 py-0.5 font-mono text-[0.65rem] text-[#CBD5E1]">
                  {plan.igAccountLimit}
                </span>
              </div>
              <p className="mt-1.5 text-xs text-[#94A3B8]">{plan.summary}</p>

              <div className="mt-5 flex items-baseline gap-2">
                <span className="font-mono text-3xl font-semibold text-white">
                  ${plan.discountedLaunchUsd}
                </span>
                <span className="font-mono text-xs text-[#64748B] line-through">
                  ${plan.monthlyPriceUsd}
                </span>
                <span className="text-xs text-[#94A3B8]">/mo</span>
              </div>
              <p className="mt-1 font-mono text-[0.66rem] text-emerald-300">
                {plan.trialDays}-day free trial · {launchCoupon} (20% off)
              </p>

              <ul className="mt-5 flex-1 space-y-2 text-xs text-[#CBD5E1]">
                {plan.features.map((f) => (
                  <li key={f} className="flex items-start gap-2">
                    <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-400" weight="bold" />
                    <span>{f}</span>
                  </li>
                ))}
              </ul>

              <button
                type="button"
                disabled={isCurrent || !isAdmin || !dodoReady || loadingPlan !== null}
                onClick={() => startCheckout(plan.id)}
                className="mt-6 w-full rounded-xl bg-[#1D4ED8] px-4 py-2.5 text-sm font-medium text-white hover:bg-[#1E40AF] disabled:cursor-not-allowed disabled:opacity-50"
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
