"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import {
  Check,
  CheckCircle,
  PencilSimple,
  Receipt,
  Ticket,
} from "@phosphor-icons/react";
import type { DodoPlanDefinition } from "@inboxhog/shared";
import type { WorkspaceUsageSnapshot } from "@/lib/usage-quotas";
import { isAllowedDodoRedirectUrl } from "@/lib/dodo-url";
import { isAllowedRazorpayRedirectUrl } from "@/lib/billing-urls";
import {
  recordPendingCheckout,
  useCheckoutRecovery,
  type CheckoutRecoveryNotice,
} from "@/lib/checkout-recovery";
import { DialogModal } from "@/components/ui/dialog-modal";
import { StatusNotice } from "@/components/ui/status-notice";
import { TicketConfirmationCard } from "@/components/ui/ticket-confirmation-card";
import { isTopOverlay, popOverlay, pushOverlay } from "@/components/ui/overlay-stack";
import { notifyDashboard } from "@/components/dashboard/DashboardNotifications";
import { cn } from "@/lib/utils";
import { trackAnalyticsEvent } from "@/lib/analytics";

export interface BillingInvoiceDetails {
  companyName: string;
  taxId: string;
  address: string;
}

export interface BillingReceiptRecord {
  id: string;
  reference: string;
  description: string;
  provider: string;
  amountLabel: string;
  status: string;
  issuedAt: string;
  periodEnd: string | null;
}

function formatLocalDate(iso: string | null | undefined): string {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  }).format(d);
}

function formatMonthLabel(monthKey: string): string {
  const m = monthKey.match(/^(\d{4})-(\d{2})$/);
  if (!m) return monthKey;
  const d = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, 1));
  return new Intl.DateTimeFormat("en-US", {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  }).format(d);
}

function sanitizeFeatureLabel(text: string): string {
  return text.replace(/3-field Playbooks/gi, "Comment-to-DM automations").replace(/Playbooks/gi, "Automations");
}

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
        <span className="text-[#525866] tabular-nums">
          {used.toLocaleString("en-US")} / {limit.toLocaleString("en-US")}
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
  periodEnd = null,
  isAdmin,
  dodoReady,
  razorpayReady = false,
  hasAnnualDodo = false,
  hasAnnualRazorpay = false,
  checkoutSuccess,
  selectedPlan = null,
  initialCycle = "monthly",
  usage = null,
  customerEmail = "",
  workspaceName = "My Studio",
  initialInvoiceDetails,
  receipts = [],
}: {
  plans: ReadonlyArray<DodoPlanDefinition>;
  launchCoupon: string;
  currentPlan: string;
  currentStatus: string;
  currentProvider?: string;
  cancelAtPeriodEnd?: boolean;
  hasCustomer: boolean;
  periodEnd?: string | null;
  isAdmin: boolean;
  dodoReady: boolean;
  razorpayReady?: boolean;
  hasAnnualDodo?: boolean;
  hasAnnualRazorpay?: boolean;
  checkoutSuccess: boolean;
  selectedPlan?: "starter" | "pro" | "agency" | null;
  initialCycle?: "monthly" | "annually";
  usage?: WorkspaceUsageSnapshot | null;
  customerEmail?: string;
  workspaceName?: string;
  initialInvoiceDetails: BillingInvoiceDetails;
  receipts?: BillingReceiptRecord[];
}) {
  const defaultGateway: "dodo" | "razorpay" =
    !dodoReady && razorpayReady ? "razorpay" : "dodo";
  const [gateway, setGateway] = useState<"dodo" | "razorpay">(defaultGateway);
  const [cycle, setCycle] = useState<"monthly" | "annually">(initialCycle);
  const [loadingAction, setLoadingAction] = useState<string | null>(null);
  const [openingPortal, setOpeningPortal] = useState(false);
  const [cancellingRazorpay, setCancellingRazorpay] = useState(false);
  const [cancelSaveOpen, setCancelSaveOpen] = useState(false);
  const [retentionRequesting, setRetentionRequesting] = useState(false);
  const [retentionRequested, setRetentionRequested] = useState(false);
  const [cancelScheduled, setCancelScheduled] = useState(cancelAtPeriodEnd);
  const [error, setError] = useState<string | null>(null);
  const [checkoutNotice, setCheckoutNotice] =
    useState<CheckoutRecoveryNotice | null>(null);
  const stallTimerRef = useRef<number | null>(null);

  const clearStallTimer = useCallback(() => {
    if (stallTimerRef.current !== null) {
      window.clearTimeout(stallTimerRef.current);
      stallTimerRef.current = null;
    }
  }, []);

  const resetButtons = useCallback(() => {
    clearStallTimer();
    setLoadingAction(null);
    setOpeningPortal(false);
  }, [clearStallTimer]);

  const handleRecoveryNotice = useCallback((notice: CheckoutRecoveryNotice) => {
    setError(null);
    setCheckoutNotice(notice);
    notifyDashboard({
      message: `${notice.title}. ${notice.message}`,
      tone: "info",
    });
  }, []);

  useCheckoutRecovery({
    onResetButtons: resetButtons,
    onNotice: handleRecoveryNotice,
  });

  useEffect(() => {
    return () => clearStallTimer();
  }, [clearStallTimer]);

  // Invoices & Billing Details
  const prefersReducedMotion = Boolean(useReducedMotion());
  const [invoiceDetails, setInvoiceDetails] =
    useState<BillingInvoiceDetails>(initialInvoiceDetails);
  const [editBillingOpen, setEditBillingOpen] = useState(false);
  const [savingDetails, setSavingDetails] = useState(false);
  const [activeReceipt, setActiveReceipt] = useState<BillingReceiptRecord | null>(null);
  const [showSuccessTicket, setShowSuccessTicket] = useState(checkoutSuccess);
  const ticketOverlayIdRef = useRef(Symbol("billing-ticket-overlay"));

  const successReceipt = useMemo<BillingReceiptRecord>(() => {
    if (receipts.length > 0) return receipts[0];
    const matchedPlan = plans.find((p) => p.id === currentPlan);
    const providerLabel =
      currentProvider === "razorpay" ? "Razorpay" : "Dodo Payments";
    const amountLabel = matchedPlan
      ? currentProvider === "razorpay"
        ? `₹${matchedPlan.monthlyPriceInr.toLocaleString("en-IN")}/mo`
        : `$${matchedPlan.monthlyPriceUsd}/mo`
      : "Pending confirmation";
    return {
      id: "checkout-success-ticket",
      reference: `IH-${workspaceName.replace(/[^A-Za-z0-9]/g, "").slice(0, 4).toUpperCase() || "LIVE"}-NEW`,
      description: `InboxHog ${matchedPlan?.name ?? (currentPlan === "free" ? "Subscription" : currentPlan)} plan`,
      provider: providerLabel,
      amountLabel,
      status: currentStatus === "active" || currentStatus === "trialing" ? currentStatus : "confirmed",
      issuedAt: new Date().toISOString(),
      periodEnd,
    };
  }, [currentPlan, currentProvider, currentStatus, periodEnd, plans, receipts, workspaceName]);

  const displayedTicket = activeReceipt ?? (showSuccessTicket ? successReceipt : null);
  const isSuccessModal = !activeReceipt && showSuccessTicket;

  useEffect(() => {
    if (!displayedTicket) return;
    const id = ticketOverlayIdRef.current;
    pushOverlay(id);
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && isTopOverlay(id)) {
        setActiveReceipt(null);
        setShowSuccessTicket(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      popOverlay(id);
    };
  }, [displayedTicket]);

  const startCheckout = async (
    plan: "starter" | "pro" | "agency",
    targetGateway: "dodo" | "razorpay"
  ) => {
    trackAnalyticsEvent("checkout_started", {
      plan,
      gateway: targetGateway === "razorpay" ? "razorpay" : "dodo_payments",
      cycle,
    });
    const effectiveCycle =
      targetGateway === "razorpay"
        ? hasAnnualRazorpay && cycle === "annually"
          ? "annually"
          : "monthly"
        : hasAnnualDodo && cycle === "annually"
          ? "annually"
          : "monthly";
    setError(null);
    setCheckoutNotice(null);
    setLoadingAction(`${targetGateway}:${plan}`);
    try {
      const endpoint =
        targetGateway === "razorpay"
          ? "/api/billing/razorpay/checkout"
          : "/api/billing/checkout";
      const payload =
        targetGateway === "razorpay"
          ? {
              plan,
              cycle: effectiveCycle,
            }
          : {
              plan,
              cycle: effectiveCycle,
              applyLaunchCoupon: false,
            };
      const res = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = (await res.json().catch(() => ({}))) as {
        checkoutUrl?: string;
        sessionId?: string | null;
        subscriptionId?: string;
        error?: string;
      };
      if (!res.ok || !data.checkoutUrl) {
        throw new Error(data.error || "Could not start checkout.");
      }
      const allowed =
        targetGateway === "razorpay"
          ? isAllowedRazorpayRedirectUrl(data.checkoutUrl)
          : isAllowedDodoRedirectUrl(data.checkoutUrl);
      if (!allowed) {
        throw new Error("Blocked unexpected checkout redirect URL.");
      }
      recordPendingCheckout({
        provider: targetGateway === "razorpay" ? "razorpay" : "dodo_payments",
        plan,
        cycle: effectiveCycle,
        subscriptionId: data.subscriptionId,
        sessionId: data.sessionId ?? undefined,
      });
      clearStallTimer();
      stallTimerRef.current = window.setTimeout(() => {
        setLoadingAction(null);
      }, 15_000);
      window.location.assign(data.checkoutUrl);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Checkout failed.");
      setLoadingAction(null);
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
        throw new Error(data.error || "Unable to open billing portal.");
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

  const requestRetentionOffer = async () => {
    setRetentionRequesting(true);
    try {
      const res = await fetch("/api/feedback", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          category: "billing",
          message: `Retention offer request: 50% off for 3 months or temporary pause on ${currentPlan} plan (${currentProvider}).`,
          page: "/dashboard/billing",
        }),
      });
      if (!res.ok) throw new Error("Could not submit request.");
      setRetentionRequested(true);
      notifyDashboard({
        message: "Request sent! Ankur will apply your pause or 50% discount shortly.",
        tone: "success",
      });
    } catch {
      notifyDashboard({
        message: "Could not send request. Please email support@inboxhog.com.",
        tone: "error",
      });
    } finally {
      setRetentionRequesting(false);
    }
  };

  const cancelRazorpay = async () => {
    setError(null);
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
      setCancelSaveOpen(false);
      notifyDashboard({
        message: "Cancellation scheduled for the end of your current billing period.",
        tone: "info",
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Cancellation failed.");
    } finally {
      setCancellingRazorpay(false);
    }
  };

  const saveBillingDetails = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isAdmin) return;
    setSavingDetails(true);
    try {
      const res = await fetch("/api/settings/company", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          invoiceDetails: {
            companyName: invoiceDetails.companyName.trim(),
            taxId: invoiceDetails.taxId.trim(),
            address: invoiceDetails.address.trim(),
          },
        }),
      });
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) throw new Error(data.error || "Could not save billing details.");
      setEditBillingOpen(false);
      notifyDashboard({ message: "Billing and tax details saved.", tone: "success" });
    } catch (err) {
      notifyDashboard({
        message: err instanceof Error ? err.message : "Could not save billing details.",
        tone: "error",
      });
    } finally {
      setSavingDetails(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Editorial Header */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-[clamp(1.6rem,2.4vw,2rem)] font-semibold tracking-[-0.03em] text-[#0B0D12]">
            Billing &amp;{" "}
            <span className="font-editorial-serif font-normal italic text-[#1D4ED8]">
              plan
            </span>
          </h1>
          <p className="mt-1 max-w-xl text-sm text-[#525866]">
            Flat unlimited-contact pricing with transparent usage limits and printable receipts.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {isAdmin && (
            <button
              type="button"
              onClick={() => setEditBillingOpen(true)}
              className="inline-flex h-9 items-center gap-1.5 rounded-full border border-[#EAECEF] bg-white px-4 text-xs font-medium text-[#344054] transition-colors hover:bg-[#F8F9FB] hover:text-[#0B0D12]"
            >
              <PencilSimple className="h-3.5 w-3.5" />
              Billing details
            </button>
          )}
          {currentProvider === "dodo_payments" && hasCustomer && isAdmin && (
            <>
              <button
                type="button"
                onClick={() => setCancelSaveOpen(true)}
                className="inline-flex h-9 items-center rounded-full border border-[#EAECEF] bg-white px-4 text-xs font-medium text-[#525866] transition-colors hover:bg-[#F2F4F7] hover:text-[#0B0D12]"
              >
                Pause or cancel
              </button>
              <button
                type="button"
                disabled={openingPortal}
                onClick={() => void openPortal()}
                className="inline-flex h-9 items-center rounded-full bg-[#0B0D12] px-4 text-xs font-semibold text-white transition-colors hover:bg-[#1D4ED8] disabled:opacity-50"
              >
                {openingPortal ? "Opening…" : "Billing portal"}
              </button>
            </>
          )}
          {currentProvider === "razorpay" &&
            currentStatus === "active" &&
            !cancelScheduled &&
            isAdmin && (
              <button
                type="button"
                disabled={cancellingRazorpay}
                onClick={() => setCancelSaveOpen(true)}
                className="inline-flex h-9 items-center rounded-full border border-[#EAECEF] bg-white px-4 text-xs font-medium text-[#525866] transition-colors hover:bg-[#F2F4F7] hover:text-[#0B0D12] disabled:opacity-50"
              >
                Cancel at period end
              </button>
            )}
        </div>
      </div>

      {checkoutSuccess && (
        <div
          role="status"
          className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#DBEAFE] bg-[#EFF6FF] px-4 py-3 text-xs text-[#1E40AF]"
        >
          <span className="flex items-center gap-2.5">
            <CheckCircle className="h-4 w-4 shrink-0 text-[#1D4ED8]" weight="fill" />
            Payment received — your plan activates automatically once the payment provider confirms the receipt.
          </span>
          <button
            type="button"
            onClick={() => {
              setActiveReceipt(null);
              setShowSuccessTicket(true);
            }}
            className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-white px-3 py-1 text-[11px] font-semibold text-[#1D4ED8] ring-1 ring-[#BFDBFE] transition-colors hover:bg-[#F4F8FF]"
          >
            <Ticket className="h-3.5 w-3.5" weight="duotone" />
            View confirmation ticket
          </button>
        </div>
      )}

      {checkoutNotice && (
        <StatusNotice
          tone="info"
          title={checkoutNotice.title}
          message={checkoutNotice.message}
          onDismiss={() => setCheckoutNotice(null)}
        />
      )}

      {error && (
        <StatusNotice tone="error" message={error} onDismiss={() => setError(null)} />
      )}

      {/* Current Plan & Usage Summary Row */}
      <div className="grid gap-4 lg:grid-cols-[300px_minmax(0,1fr)]">
        <div className="flex flex-col justify-between rounded-[20px] border border-[#E4E7EC]/90 bg-white p-6 shadow-[0_12px_32px_-18px_rgba(11,13,18,0.12),0_1px_2px_rgba(11,13,18,0.04)]">
          <div>
            <p className="text-xs font-medium text-[#667085]">Current plan</p>
            <div className="mt-2 flex items-center gap-2.5">
              <span className="font-display text-2xl font-semibold capitalize tracking-[-0.02em] text-[#0B0D12]">
                {currentPlan}
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-[#EFF6FF] px-2.5 py-0.5 text-[11px] font-medium text-[#1D4ED8]">
                <span className="h-1.5 w-1.5 rounded-full bg-[#1D4ED8]" />
                {cancelScheduled ? "Cancels at end" : currentStatus}
              </span>
            </div>
          </div>

          <div className="mt-5 space-y-1 border-t border-[#F2F4F7] pt-3.5 text-xs text-[#667085]">
            <p>
              Provider:{" "}
              <span className="font-medium text-[#0B0D12]">
                {currentPlan === "free"
                  ? "No card required"
                  : currentProvider === "inboxhog_trial"
                    ? "7-day free trial (no card)"
                    : currentProvider === "razorpay"
                      ? "Razorpay"
                      : "Dodo Payments"}
              </span>
            </p>
            {periodEnd && (
              <p suppressHydrationWarning className="tabular-nums">
                Renews: <span className="font-medium text-[#0B0D12]">{formatLocalDate(periodEnd)}</span>
              </p>
            )}
          </div>
        </div>

        {usage && (
          <div className="rounded-[20px] border border-[#E4E7EC]/90 bg-white p-6 shadow-[0_12px_32px_-18px_rgba(11,13,18,0.12),0_1px_2px_rgba(11,13,18,0.04)]">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h2 className="font-display text-sm font-semibold text-[#0B0D12]">
                Monthly usage
              </h2>
              <span suppressHydrationWarning className="text-xs text-[#667085] tabular-nums">
                {formatMonthLabel(usage.monthKey)}
                {usage.used.aiEstimatedCostUsd > 0
                  ? ` · Est. AI $${usage.used.aiEstimatedCostUsd.toFixed(4)}`
                  : ""}
              </span>
            </div>

            <div className="mt-4 grid gap-x-6 gap-y-4 sm:grid-cols-2">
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
          </div>
        )}
      </div>

      {/* Landing-Matched Pricing Cards */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-lg font-semibold tracking-[-0.02em] text-[#0B0D12]">
              Choose your plan
            </h2>
            <p className="text-xs text-[#667085]">
              Switch between Monthly and Yearly billing (save 20% yearly) or choose USD / INR.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div
              role="group"
              aria-label="Billing cycle"
              className="inline-flex rounded-full border border-[#EAECEF] bg-white p-0.5 text-xs font-medium"
            >
              <button
                type="button"
                aria-pressed={cycle === "monthly"}
                onClick={() => setCycle("monthly")}
                className={cn(
                  "rounded-full px-3 py-1.5 transition-all",
                  cycle === "monthly"
                    ? "bg-[#0B0D12] text-white"
                    : "text-[#525866] hover:text-[#0B0D12]"
                )}
              >
                Monthly
              </button>
              <button
                type="button"
                aria-pressed={cycle === "annually"}
                onClick={() => setCycle("annually")}
                className={cn(
                  "rounded-full px-3 py-1.5 transition-all",
                  cycle === "annually"
                    ? "bg-[#1D4ED8] text-white"
                    : "text-[#525866] hover:text-[#0B0D12]"
                )}
              >
                Yearly · Save 20%
              </button>
            </div>

            <div
              role="group"
              aria-label="Select payment provider"
              className="inline-flex rounded-full border border-[#EAECEF] bg-white p-0.5 text-xs font-medium"
            >
              <button
                type="button"
                aria-pressed={gateway === "dodo"}
                onClick={() => setGateway("dodo")}
                className={cn(
                  "rounded-full px-3.5 py-1.5 transition-all",
                  gateway === "dodo"
                    ? "bg-[#0B0D12] text-white"
                    : "text-[#525866] hover:text-[#0B0D12]"
                )}
              >
                Global · USD (Dodo)
              </button>
              <button
                type="button"
                aria-pressed={gateway === "razorpay"}
                onClick={() => setGateway("razorpay")}
                className={cn(
                  "rounded-full px-3.5 py-1.5 transition-all",
                  gateway === "razorpay"
                    ? "bg-[#0B0D12] text-white"
                    : "text-[#525866] hover:text-[#0B0D12]"
                )}
              >
                India · INR (Razorpay)
              </button>
            </div>
          </div>
        </div>

        <div className="grid gap-5 md:grid-cols-3">
          {plans.map((plan) => {
            const isCurrent =
              currentPlan === plan.id &&
              currentProvider !== "inboxhog_trial" &&
              currentStatus === "active";
            const isHighlighted = selectedPlan
              ? plan.id === selectedPlan
              : plan.id === "pro";
            const dodoAnnualActive = hasAnnualDodo && cycle === "annually";
            const razorpayAnnualActive = hasAnnualRazorpay && cycle === "annually";
            const usdLabel = dodoAnnualActive
              ? `$${plan.discountedLaunchUsd}`
              : `$${plan.monthlyPriceUsd}`;
            const usdAnnualTotal = plan.discountedLaunchUsd * 12;
            const inrPrice = razorpayAnnualActive
              ? plan.annualMonthlyInr
              : plan.monthlyPriceInr;
            const inrLabel = `₹${inrPrice.toLocaleString("en-IN")}`;
            const inrAnnualLabel = `₹${(plan.annualMonthlyInr * 12).toLocaleString("en-IN")}`;

            return (
              <div
                key={plan.id}
                className={cn(
                  "relative flex flex-col rounded-[22px] border bg-white p-6 transition-all",
                  isHighlighted
                    ? "border-[#1D4ED8] shadow-[0_14px_36px_rgba(29,78,216,0.09)] ring-1 ring-[#1D4ED8]/15"
                    : "border-[#EAECEF]"
                )}
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h3 className="font-display text-xl font-semibold tracking-[-0.02em] text-[#0B0D12]">
                      {plan.name}
                    </h3>
                    <p className="mt-1 text-xs leading-relaxed text-[#667085]">
                      {plan.summary}
                    </p>
                  </div>
                  {selectedPlan === plan.id ? (
                    <span className="shrink-0 rounded-full bg-[#1D4ED8] px-2.5 py-0.5 text-[11px] font-medium text-white">
                      Selected plan
                    </span>
                  ) : plan.id === "pro" ? (
                    <span className="shrink-0 rounded-full bg-[#1D4ED8] px-2.5 py-0.5 text-[11px] font-medium text-white">
                      Most popular
                    </span>
                  ) : null}
                </div>

                <div className="mt-6">
                  <div className="flex items-baseline gap-2">
                    <span className="font-display text-4xl font-semibold tracking-[-0.03em] text-[#0B0D12] tabular-nums">
                      {gateway === "razorpay" ? inrLabel : usdLabel}
                    </span>
                    {gateway !== "razorpay" && dodoAnnualActive && (
                      <span className="text-sm text-[#98A2B3] line-through tabular-nums">
                        ${plan.monthlyPriceUsd}
                      </span>
                    )}
                    {gateway === "razorpay" && razorpayAnnualActive && (
                      <span className="text-sm text-[#98A2B3] line-through tabular-nums">
                        ₹{plan.monthlyPriceInr.toLocaleString("en-IN")}
                      </span>
                    )}
                    <span className="text-xs text-[#667085]">/mo</span>
                  </div>
                  <p className="mt-1 text-[11px] text-[#667085] tabular-nums">
                    {gateway === "razorpay"
                      ? razorpayAnnualActive
                        ? `Billed yearly (${inrAnnualLabel}/yr) · Or ${usdLabel}/mo USD`
                        : `Billed monthly · Or ${usdLabel}/mo USD via Dodo`
                      : dodoAnnualActive
                        ? `Billed yearly ($${usdAnnualTotal.toLocaleString("en-US")}/yr) · Or ${inrLabel}/mo INR`
                        : `Billed monthly · Or ${inrLabel}/mo INR via Razorpay`}
                  </p>
                </div>

                <p className="mt-2 text-xs font-medium text-[#1D4ED8]">
                  {plan.igAccountLimit} · {plan.trialDays}-day free trial
                </p>

                <ul className="mt-6 flex-1 space-y-2.5 border-t border-[#F2F4F7] pt-5 text-xs text-[#344054]">
                  {plan.features.map((f) => (
                    <li key={f} className="flex items-start gap-2.5">
                      <span
                        className="mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-[#EFF6FF] text-[#1D4ED8]"
                        aria-hidden="true"
                      >
                        <Check className="h-2.5 w-2.5" weight="bold" />
                      </span>
                      <span>{sanitizeFeatureLabel(f)}</span>
                    </li>
                  ))}
                </ul>

                {isCurrent ? (
                  <button
                    type="button"
                    disabled
                    className="mt-6 inline-flex h-10 w-full items-center justify-center rounded-full border border-[#E4E7EC] bg-[#FAFAFB] text-xs font-semibold text-[#667085]"
                  >
                    Current plan
                  </button>
                ) : (
                  <div className="mt-6 space-y-2">
                    <button
                      type="button"
                      disabled={!isAdmin || !razorpayReady || loadingAction !== null}
                      onClick={() => void startCheckout(plan.id, "razorpay")}
                      className={cn(
                        "inline-flex h-10 w-full items-center justify-center rounded-full text-xs font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-45",
                        gateway === "razorpay" && isHighlighted
                          ? "bg-[#1D4ED8] text-white hover:bg-[#1E40AF]"
                          : gateway === "razorpay"
                            ? "bg-[#0B0D12] text-white hover:bg-[#1D4ED8]"
                            : "border border-[#E4E7EC] bg-white text-[#0B0D12] hover:bg-[#EFF6FF] hover:text-[#1D4ED8]"
                      )}
                    >
                      {!isAdmin
                        ? "Owner or admin only"
                        : loadingAction === `razorpay:${plan.id}`
                          ? "Opening Razorpay…"
                          : !razorpayReady
                            ? "Razorpay (coming online)"
                            : razorpayAnnualActive
                              ? `Pay with Razorpay (${inrLabel}/mo · yearly)`
                              : `Pay with Razorpay (${inrLabel}/mo)`}
                    </button>

                    <button
                      type="button"
                      disabled={!isAdmin || !dodoReady || loadingAction !== null}
                      onClick={() => void startCheckout(plan.id, "dodo")}
                      className={cn(
                        "inline-flex h-10 w-full items-center justify-center rounded-full text-xs font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-45",
                        gateway === "dodo" && isHighlighted
                          ? "bg-[#1D4ED8] text-white hover:bg-[#1E40AF]"
                          : gateway === "dodo"
                            ? "border border-[#D4E0FA] bg-[#F4F8FF] text-[#0B0D12] hover:bg-[#EFF6FF] hover:text-[#1D4ED8]"
                            : "border border-[#E4E7EC] bg-white text-[#0B0D12] hover:bg-[#EFF6FF] hover:text-[#1D4ED8]"
                      )}
                    >
                      {!isAdmin
                        ? "Owner or admin only"
                        : loadingAction === `dodo:${plan.id}`
                          ? "Opening Dodo Payments…"
                          : !dodoReady
                            ? "Dodo Payments (unavailable)"
                            : dodoAnnualActive
                              ? `Pay with Dodo Payments (${usdLabel}/mo · yearly)`
                              : `Pay with Dodo Payments (${usdLabel}/mo)`}
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>

        <p className="text-center text-xs text-[#8A94A6]">
          Self-hosting is free forever under GNU AGPL-3.0. Questions about billing? Email{" "}
          <a href="mailto:support@inboxhog.com" className="text-[#1D4ED8] hover:underline">
            support@inboxhog.com
          </a>
          .
        </p>
      </section>

      {/* Invoices & Receipts */}
      <section className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="font-display text-lg font-semibold tracking-[-0.02em] text-[#0B0D12]">
              Invoices &amp; receipts
            </h2>
            <p className="text-xs text-[#667085]">
              {receipts.length} {receipts.length === 1 ? "receipt" : "receipts"} on file
              {invoiceDetails.companyName
                ? ` · Billed to ${invoiceDetails.companyName}${invoiceDetails.taxId ? ` (${invoiceDetails.taxId})` : ""}`
                : ""}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {isAdmin && (
              <button
                type="button"
                onClick={() => setEditBillingOpen(true)}
                className="inline-flex h-8 items-center gap-1.5 rounded-full border border-[#EAECEF] bg-white px-3 text-xs font-medium text-[#344054] transition-colors hover:bg-[#F4F8FF] hover:text-[#1D4ED8]"
              >
                <PencilSimple className="h-3.5 w-3.5" />
                Edit billing details
              </button>
            )}
            {receipts.length > 0 && (
              <button
                type="button"
                onClick={() => setActiveReceipt(receipts[0])}
                className="inline-flex h-8 items-center gap-1.5 rounded-full bg-[#EFF6FF] px-3 text-xs font-semibold text-[#1D4ED8] ring-1 ring-[#DBEAFE] transition-colors hover:bg-[#DBEAFE]/60"
              >
                <Ticket className="h-3.5 w-3.5" weight="duotone" />
                Latest receipt ticket
              </button>
            )}
          </div>
        </div>

        <div className="overflow-hidden rounded-[20px] border border-[#E4E7EC]/90 bg-white shadow-[0_12px_32px_-18px_rgba(11,13,18,0.12),0_1px_2px_rgba(11,13,18,0.04)]">
          {receipts.length === 0 ? (
            <div className="flex flex-col items-center justify-center px-6 py-14 text-center">
              <Receipt className="h-6 w-6 text-[#98A2B3]" />
              <p className="font-display mt-2.5 text-sm font-semibold text-[#0B0D12]">
                No invoices yet
              </p>
              <p className="mt-1 text-xs text-[#667085]">
                Once you subscribe to a paid plan, your invoices and printable receipts appear here automatically.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[600px] text-left text-xs">
                <thead>
                  <tr className="border-b border-[#EAECEF] bg-[#FAFAFB] text-[#667085]">
                    <th className="px-5 py-3 font-medium">Date</th>
                    <th className="px-4 py-3 font-medium">Receipt</th>
                    <th className="px-4 py-3 font-medium">Description</th>
                    <th className="px-4 py-3 font-medium">Provider</th>
                    <th className="px-4 py-3 font-medium">Amount</th>
                    <th className="px-4 py-3 font-medium">Status</th>
                    <th className="px-5 py-3 text-right font-medium">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F2F4F7]">
                  {receipts.map((row) => (
                    <tr
                      key={row.id}
                      onClick={() => setActiveReceipt(row)}
                      className="cursor-pointer transition-colors hover:bg-[#F4F8FF]/60"
                    >
                      <td
                        suppressHydrationWarning
                        className="px-5 py-3.5 text-[#525866] tabular-nums"
                      >
                        {formatLocalDate(row.issuedAt)}
                      </td>
                      <td className="px-4 py-3.5 font-mono font-semibold text-[#0B0D12] tabular-nums">
                        {row.reference}
                      </td>
                      <td className="px-4 py-3.5 text-[#344054]">{row.description}</td>
                      <td className="px-4 py-3.5 text-[#667085]">{row.provider}</td>
                      <td className="px-4 py-3.5 font-medium text-[#0B0D12] tabular-nums">
                        {row.amountLabel}
                      </td>
                      <td className="px-4 py-3.5">
                        <span className="inline-flex items-center gap-1 rounded-full bg-[#EFF6FF] px-2.5 py-0.5 text-[11px] font-medium capitalize text-[#1D4ED8]">
                          <span className="h-1.5 w-1.5 rounded-full bg-[#1D4ED8]" />
                          {row.status}
                        </span>
                      </td>
                      <td className="px-5 py-3.5 text-right">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setActiveReceipt(row);
                          }}
                          className="inline-flex items-center gap-1 text-xs font-medium text-[#1D4ED8] hover:underline"
                        >
                          <Ticket className="h-3.5 w-3.5" weight="duotone" />
                          View ticket
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </section>

      {/* Edit Billing & Tax Details Modal */}
      <DialogModal
        open={editBillingOpen}
        onClose={() => setEditBillingOpen(false)}
        title="Billing & tax details"
        subtitle="Displayed on every downloadable receipt"
        maxWidthClass="max-w-md"
      >
        <form onSubmit={saveBillingDetails} className="space-y-4">
          <div>
            <label htmlFor="bill-company" className="block text-xs font-medium text-[#344054]">
              Company or full legal name
            </label>
            <input
              id="bill-company"
              type="text"
              value={invoiceDetails.companyName}
              onChange={(e) =>
                setInvoiceDetails((prev) => ({ ...prev, companyName: e.target.value }))
              }
              placeholder="e.g. Acme Creator Studio"
              className="mt-1.5 w-full rounded-xl border border-[#EAECEF] bg-[#FAFAFB] px-3.5 py-2 text-base text-[#0B0D12] focus:border-[#1D4ED8] focus:bg-white focus:outline-none sm:text-xs"
            />
          </div>
          <div>
            <label htmlFor="bill-tax" className="block text-xs font-medium text-[#344054]">
              GST / VAT / Tax ID (optional)
            </label>
            <input
              id="bill-tax"
              type="text"
              value={invoiceDetails.taxId}
              onChange={(e) =>
                setInvoiceDetails((prev) => ({ ...prev, taxId: e.target.value }))
              }
              placeholder="e.g. 27ABCDE1234F1Z5"
              className="mt-1.5 w-full rounded-xl border border-[#EAECEF] bg-[#FAFAFB] px-3.5 py-2 text-base text-[#0B0D12] focus:border-[#1D4ED8] focus:bg-white focus:outline-none sm:text-xs"
            />
          </div>
          <div>
            <label htmlFor="bill-addr" className="block text-xs font-medium text-[#344054]">
              Billing address
            </label>
            <textarea
              id="bill-addr"
              rows={3}
              value={invoiceDetails.address}
              onChange={(e) =>
                setInvoiceDetails((prev) => ({ ...prev, address: e.target.value }))
              }
              placeholder="Street, city, postal code, country"
              className="mt-1.5 w-full rounded-xl border border-[#EAECEF] bg-[#FAFAFB] px-3.5 py-2 text-base text-[#0B0D12] focus:border-[#1D4ED8] focus:bg-white focus:outline-none sm:text-xs"
            />
          </div>
          <div className="flex justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={() => setEditBillingOpen(false)}
              className="rounded-full px-4 py-2 text-xs font-medium text-[#525866] hover:bg-[#F2F4F7]"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={savingDetails}
              className="rounded-full bg-[#1D4ED8] px-5 py-2 text-xs font-semibold text-white hover:bg-[#1E40AF] disabled:opacity-50"
            >
              {savingDetails ? "Saving…" : "Save details"}
            </button>
          </div>
        </form>
      </DialogModal>

      {/* Animated Ticket Confirmation / Receipt Overlay */}
      <AnimatePresence>
        {displayedTicket && (
          <div
            role="dialog"
            aria-modal="true"
            aria-label={isSuccessModal ? "Payment confirmation" : "Payment receipt"}
            className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto p-4 print:static print:inset-auto print:block print:p-0"
          >
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: prefersReducedMotion ? 0 : 0.2 }}
              onClick={() => {
                setActiveReceipt(null);
                setShowSuccessTicket(false);
              }}
              className="fixed inset-0 bg-[#0B0D12]/30 backdrop-blur-[3px] print:hidden"
            />
            <div className="relative z-10 w-full max-w-[410px] py-4 print:max-w-full print:py-0">
              <TicketConfirmationCard
                receiptId={displayedTicket.reference}
                amount={displayedTicket.amountLabel}
                issuedAt={displayedTicket.issuedAt}
                status={displayedTicket.status}
                description={displayedTicket.description}
                provider={displayedTicket.provider}
                billedToName={invoiceDetails.companyName || workspaceName}
                billedToEmail={customerEmail}
                taxId={invoiceDetails.taxId}
                address={invoiceDetails.address}
                periodEnd={displayedTicket.periodEnd}
                heading={isSuccessModal ? "Thank you!" : "Payment receipt"}
                subheading={
                  isSuccessModal
                    ? "Your InboxHog payment is confirmed"
                    : /dodo/i.test(displayedTicket.provider)
                      ? "Processed by Dodo Payments (Merchant of Record)"
                      : "Issued by Buildkar Media"
                }
                celebrate={isSuccessModal}
                downloadUrl="/api/billing/invoice"
                onClose={() => {
                  setActiveReceipt(null);
                  setShowSuccessTicket(false);
                }}
                primaryActionLabel={isSuccessModal ? "Continue to billing" : undefined}
                onPrimaryAction={
                  isSuccessModal
                    ? () => {
                        setActiveReceipt(null);
                        setShowSuccessTicket(false);
                      }
                    : undefined
                }
              />
            </div>
          </div>
        )}
      </AnimatePresence>

      {/* Postiz-style Cancellation Save Dialog */}
      <DialogModal
        open={cancelSaveOpen}
        onClose={() => {
          if (!cancellingRazorpay) setCancelSaveOpen(false);
        }}
        title="Before you cancel…"
        subtitle="Your automations, contacts, and scheduled Reels keep running until the end of your current billing period."
        maxWidthClass="max-w-md"
      >
        <div className="space-y-4">
          <div className="rounded-2xl border border-[#DBEAFE] bg-[#EFF6FF] p-4 text-xs text-[#1E40AF]">
            <p className="font-semibold text-[#0B0D12]">
              Need help getting your first results?
            </p>
            <p className="mt-1 leading-relaxed text-[#475467]">
              Most creators stay once their first Comment-to-DM Reel is live. Pause your plan, claim 50% off for the next 3 months, or book a free 15-minute setup call with Ankur.
            </p>
            <div className="mt-3 flex flex-wrap gap-2">
              {retentionRequested ? (
                <span className="inline-flex h-8 items-center gap-1.5 rounded-full bg-[#1D4ED8] px-3.5 text-xs font-semibold text-white">
                  <Check className="h-3.5 w-3.5" weight="bold" />
                  50% / pause requested
                </span>
              ) : (
                <button
                  type="button"
                  disabled={retentionRequesting}
                  onClick={() => void requestRetentionOffer()}
                  className="inline-flex h-8 items-center rounded-full bg-[#1D4ED8] px-3.5 text-xs font-semibold text-white transition-colors hover:bg-[#1E40AF] disabled:opacity-50"
                >
                  {retentionRequesting ? "Requesting…" : "Claim 50% off / 3 mo or Pause"}
                </button>
              )}
              <a
                href={
                  (() => {
                    const raw = process.env.NEXT_PUBLIC_BOOKING_URL?.trim() || "";
                    return raw.startsWith("https://")
                      ? raw
                      : "mailto:support@inboxhog.com?subject=15-min%20InboxHog%20Setup%20Help";
                  })()
                }
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex h-8 items-center rounded-full bg-white px-3.5 text-xs font-semibold text-[#1D4ED8] shadow-[0_2px_8px_rgba(29,78,216,0.12)] ring-1 ring-[#BFDBFE] transition-colors hover:bg-[#F8FAFC]"
              >
                Book 15-min call →
              </a>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
            {currentProvider === "razorpay" && currentStatus === "active" && !cancelScheduled ? (
              <button
                type="button"
                disabled={cancellingRazorpay}
                onClick={() => void cancelRazorpay()}
                className="rounded-full px-3.5 py-2 text-xs font-medium text-[#B42318] transition-colors hover:bg-[#FEF3F2] disabled:opacity-50"
              >
                {cancellingRazorpay ? "Cancelling…" : "Confirm cancel at period end"}
              </button>
            ) : currentProvider === "dodo_payments" && hasCustomer ? (
              <button
                type="button"
                disabled={openingPortal}
                onClick={() => void openPortal()}
                className="rounded-full px-3.5 py-2 text-xs font-medium text-[#B42318] transition-colors hover:bg-[#FEF3F2] disabled:opacity-50"
              >
                Continue to billing portal
              </button>
            ) : (
              <span />
            )}
            <button
              type="button"
              disabled={cancellingRazorpay}
              onClick={() => setCancelSaveOpen(false)}
              className="rounded-full bg-[#1D4ED8] px-5 py-2 text-xs font-semibold text-white transition-all hover:bg-[#1E40AF] active:scale-[0.98] disabled:opacity-50"
            >
              Keep my plan
            </button>
          </div>
        </div>
      </DialogModal>
    </div>
  );
}
