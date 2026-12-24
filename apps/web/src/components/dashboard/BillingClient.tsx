"use client";

import { useState } from "react";
import { Check, CheckCircle } from "@phosphor-icons/react";
import { StatusNotice } from "@/components/ui/status-notice";
import type { DodoPlanDefinition } from "@inboxhog/shared";
import type { WorkspaceUsageSnapshot } from "@/lib/usage-quotas";
import { isAllowedDodoRedirectUrl } from "@/lib/dodo-url";
import { isAllowedRazorpayRedirectUrl } from "@/lib/billing-urls";
import { cn } from "@/lib/utils";

function MeterRow({
  label,
  used,
  limit,
  sublabel,
}: {
  label: string;
  used: number;
  limit: number;
  sublabel?: string;
}) {
  const pct = limit > 0 ? Math.min(100, Math.round((used / limit) * 100)) : 0;
  const atLimit = limit > 0 && used >= limit;
  return (
    <div className="space-y-1.5">
      <div className="flex items-baseline justify-between gap-2 text-xs">
        <span className="font-medium text-[#0B0D12]">{label}</span>
        <span className="font-mono text-[#525866] tabular-nums">
          {used.toLocaleString()} / {limit.toLocaleString()}
          {sublabel ? ` · ${sublabel}` : ""}
        </span>
      </div>
      <div
        role="progressbar"
        aria-label={label}
        aria-valuenow={pct}
        aria-valuemin={0}
        aria-valuemax={100}
        className="h-1.5 w-full overflow-hidden rounded-full bg-[#F2F4F7]"
      >
        <div
          className={cn(
            "h-full rounded-full transition-all",
            atLimit ? "bg-[#0B0D12]" : "bg-[#1D4ED8]"
          )}
          style={{ width: `${pct}%` }}
        />
      </div>
    </div>
  );
}

export function BillingClient({
  plans,
  launchCoupon,
  currentPlan,
  currentStatus,
  currentProvider = "dodo_payments",
  cancelAtPeriodEnd = false,
  hasCustomer,
  isAdmin,
  dodoReady,
  razorpayReady = false,
  checkoutSuccess,
  usage = null,
}: {
  plans: ReadonlyArray<DodoPlanDefinition>;
  launchCoupon: string;
  currentPlan: string;
  currentStatus: string;
  currentProvider?: string;
  cancelAtPeriodEnd?: boolean;
  hasCustomer: boolean;
  isAdmin: boolean;
  dodoReady: boolean;
  razorpayReady?: boolean;
  checkoutSuccess: boolean;
  usage?: WorkspaceUsageSnapshot | null;
}) {
  const defaultGateway: "dodo" | "razorpay" =
    !dodoReady && razorpayReady ? "razorpay" : "dodo";
  const [gateway, setGateway] = useState<"dodo" | "razorpay">(defaultGateway);
  const [loadingPlan, setLoadingPlan] = useState<string | null>(null);
  const [openingPortal, setOpeningPortal] = useState(false);
  const [cancellingRazorpay, setCancellingRazorpay] = useState(false);
  const [cancelScheduled, setCancelScheduled] = useState(cancelAtPeriodEnd);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const activeGateway: "dodo" | "razorpay" =
    dodoReady && razorpayReady
      ? gateway
      : razorpayReady
        ? "razorpay"
        : "dodo";
  const billingReady = dodoReady || razorpayReady;

  const startCheckout = async (plan: "starter" | "pro" | "agency") => {
    setError(null);
    setLoadingPlan(plan);
    try {
      const endpoint =
        activeGateway === "razorpay"
          ? "/api/billing/razorpay/checkout"
          : "/api/billing/checkout";
      const payload =
        activeGateway === "razorpay"
          ? { plan }
          : { plan, applyLaunchCoupon: true };
      const res = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = (await res.json().catch(() => ({}))) as {
        checkoutUrl?: string;
        error?: string;
      };
      if (!res.ok || !data.checkoutUrl) {
        throw new Error(data.error || "Could not start checkout.");
      }
      const allowed =
        activeGateway === "razorpay"
          ? isAllowedRazorpayRedirectUrl(data.checkoutUrl)
          : isAllowedDodoRedirectUrl(data.checkoutUrl);
      if (!allowed) {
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

  const cancelRazorpay = async () => {
    setError(null);
    setNotice(null);
    setCancellingRazorpay(true);
    try {
      const res = await fetch("/api/billing/razorpay/cancel", { method: "POST" });
      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        error?: string;
      };
      if (!res.ok || !data.ok) {
        throw new Error(data.error || "Unable to schedule cancellation.");
      }
      setCancelScheduled(true);
      setNotice("Cancellation scheduled at the end of your current Razorpay billing cycle.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Cancellation failed.");
    } finally {
      setCancellingRazorpay(false);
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
          <strong>InboxHog Cloud:</strong> Founding Early Access operates in Meta Tester Mode until Meta App Review completes.{" "}
          {activeGateway === "razorpay" ? (
            <>Razorpay handles INR, UPI, and card subscriptions with exact INR totals shown at checkout.</>
          ) : (
            <>
              Coupon{" "}
              <code className="rounded border border-[#BFDBFE] bg-white px-1.5 py-0.5 font-mono text-[#1D4ED8]">
                {launchCoupon}
              </code>{" "}
              applies 20% off at Dodo Payments checkout (handles cards, UPI, and GST/VAT).
            </>
          )}
        </p>
      </div>

      {checkoutSuccess ? (
        <div className="flex items-center gap-2 rounded-xl border border-[#DBEAFE] bg-[#EFF6FF] px-4 py-3 text-sm text-[#1E40AF]">
          <CheckCircle className="h-4.5 w-4.5 shrink-0 text-[#1D4ED8]" weight="fill" />
          Checkout received! Your subscription status updates automatically once Dodo Payments or Razorpay delivers the signed webhook.
        </div>
      ) : null}

      {notice ? (
        <StatusNotice tone="success" message={notice} onDismiss={() => setNotice(null)} />
      ) : null}

      {error ? (
        <StatusNotice tone="error" message={error} onDismiss={() => setError(null)} />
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
              {cancelScheduled ? "cancels at period end" : currentStatus}
            </span>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {dodoReady && razorpayReady ? (
            <div
              role="group"
              aria-label="Select payment provider"
              className="inline-flex rounded-xl border border-[#E4E7EC] bg-[#F8F9FB] p-1"
            >
              <button
                type="button"
                aria-pressed={activeGateway === "dodo"}
                onClick={() => setGateway("dodo")}
                className={cn(
                  "rounded-lg px-3 py-1.5 text-xs font-medium transition-colors",
                  activeGateway === "dodo"
                    ? "bg-white text-[#0B0D12] shadow-xs"
                    : "text-[#525866] hover:text-[#0B0D12]"
                )}
              >
                Global · Dodo (USD)
              </button>
              <button
                type="button"
                aria-pressed={activeGateway === "razorpay"}
                onClick={() => setGateway("razorpay")}
                className={cn(
                  "rounded-lg px-3 py-1.5 text-xs font-medium transition-colors",
                  activeGateway === "razorpay"
                    ? "bg-white text-[#0B0D12] shadow-xs"
                    : "text-[#525866] hover:text-[#0B0D12]"
                )}
              >
                India · Razorpay (INR/UPI)
              </button>
            </div>
          ) : null}

          {currentProvider === "dodo_payments" && hasCustomer && isAdmin ? (
            <button
              type="button"
              disabled={openingPortal}
              onClick={openPortal}
              className="rounded-xl border border-[#D0D5DD] bg-white px-4 py-2 text-xs font-medium text-[#344054] hover:bg-[#F2F4F7] disabled:opacity-50"
            >
              {openingPortal ? "Opening…" : "Manage Billing Portal"}
            </button>
          ) : null}

          {currentProvider === "razorpay" &&
          currentStatus === "active" &&
          !cancelScheduled &&
          isAdmin ? (
            <button
              type="button"
              disabled={cancellingRazorpay}
              onClick={cancelRazorpay}
              className="rounded-xl border border-[#D0D5DD] bg-white px-4 py-2 text-xs font-medium text-[#344054] hover:bg-[#F2F4F7] disabled:opacity-50"
            >
              {cancellingRazorpay ? "Cancelling…" : "Cancel at Period End"}
            </button>
          ) : null}
        </div>
      </div>

      {/* Live Monthly Usage & Hard Spend Caps */}
      {usage ? (
        <section className="space-y-4 rounded-2xl border border-[#EAECEF] bg-white p-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="font-display text-base font-semibold tracking-[-0.02em] text-[#0B0D12]">
                Monthly usage &amp; spend guardrails
              </h2>
              <p className="mt-0.5 text-xs text-[#667085]">
                Period {usage.monthKey} (UTC) · {usage.limits.apiRequestsPerMinute} API req/min cap
                {usage.used.aiEstimatedCostUsd > 0
                  ? ` · Est. AI $${usage.used.aiEstimatedCostUsd.toFixed(4)}`
                  : ""}
              </p>
            </div>
            {usage.hasByoKey ? (
              <span className="rounded-full border border-[#DBEAFE] bg-[#EFF6FF] px-2.5 py-0.5 text-[11px] font-semibold text-[#1D4ED8]">
                BYO AI key active ({usage.used.byoAiCalls.toLocaleString()} calls)
              </span>
            ) : null}
          </div>

          {usage.migrationRequired ? (
            <p className="rounded-xl border border-[#EAECEF] bg-[#FAFAFB] px-3.5 py-2.5 text-xs text-[#525866]">
              Apply <code className="font-mono font-semibold">supabase/migrations/0006_usage_quotas.sql</code> in Supabase SQL Editor to persist monthly usage across restarts (in-memory safety caps remain active).
            </p>
          ) : null}

          <div className="grid gap-4 sm:grid-cols-2">
            <MeterRow
              label="AI Closer calls"
              used={usage.used.aiCalls}
              limit={usage.limits.aiCallsPerMonth}
              sublabel={usage.hasByoKey ? "platform pool" : undefined}
            />
            <MeterRow
              label="Monthly DMs sent"
              used={usage.used.dmsSent}
              limit={usage.limits.dmsPerMonth}
            />
            <MeterRow
              label="Scheduled Reels"
              used={usage.used.reelsScheduled}
              limit={usage.limits.reelsPerMonth}
            />
            <MeterRow
              label="API & MCP requests"
              used={usage.used.apiRequests}
              limit={usage.limits.apiRequestsPerMonth}
            />
          </div>
        </section>
      ) : null}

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

              {activeGateway === "razorpay" ? (
                <>
                  <div className="mt-5 flex items-baseline gap-2">
                    <span className="font-mono text-3xl font-semibold text-[#0B0D12] tabular-nums">
                      ${plan.monthlyPriceUsd}
                    </span>
                    <span className="text-xs text-[#525866]">/mo eq. (billed in INR)</span>
                  </div>
                  <p className="mt-1 font-mono text-[0.68rem] font-medium text-[#1D4ED8]">
                    Razorpay INR/UPI/cards · exact INR total shown at checkout
                  </p>
                </>
              ) : (
                <>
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
                </>
              )}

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
                disabled={isCurrent || !isAdmin || !billingReady || loadingPlan !== null}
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
                    : !billingReady
                      ? "Billing Keys Needed"
                      : loadingPlan === plan.id
                        ? "Redirecting…"
                        : activeGateway === "razorpay"
                          ? `Subscribe via Razorpay`
                          : `Start ${plan.name} Trial`}
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
}
