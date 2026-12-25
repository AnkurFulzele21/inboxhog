"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import {
  ArrowLeft,
  ArrowRight,
  ChatCircleDots,
  Check,
  Cpu,
  InstagramLogo,
  Robot,
  Ticket,
  Users,
} from "@phosphor-icons/react";
import { InstagramPhonePreview } from "./InstagramPhonePreview";
import { MetaPermissionsDisclosure } from "./MetaPermissionsDisclosure";
import { TicketConfirmationCard } from "@/components/ui/ticket-confirmation-card";
import { clearPendingCheckout } from "@/lib/checkout-recovery";
import { isTopOverlay, popOverlay, pushOverlay } from "@/components/ui/overlay-stack";
import type {
  BillingInvoiceDetails,
  BillingReceiptRecord,
} from "@/components/dashboard/BillingClient";
import { cn } from "@/lib/utils";

interface GoalOption {
  id: string;
  title: string;
  desc: string;
  keyword: string;
  comment: string;
  dmReply: string;
  icon: typeof ChatCircleDots;
}

const GOAL_OPTIONS: GoalOption[] = [
  {
    id: "auto-dm",
    title: "Auto-DM links",
    desc: "Deliver guides and links automatically when someone comments.",
    keyword: "GUIDE",
    comment: "GUIDE please",
    dmReply: "Hey {{handle}}, here is your free guide link.",
    icon: ChatCircleDots,
  },
  {
    id: "follow-gate",
    title: "Follow-for-Link",
    desc: "Preview follow-first prompts before sending your offer.",
    keyword: "LINK",
    comment: "Send LINK",
    dmReply: "Thanks for stopping by. Here is the exclusive resource.",
    icon: Users,
  },
  {
    id: "ai-closer",
    title: "AI Closer",
    desc: "Answer pricing questions strictly using approved links.",
    keyword: "PRICE",
    comment: "How much is Pro?",
    dmReply: "Pro is $79/mo flat with unlimited contacts and 5 accounts.",
    icon: Cpu,
  },
  {
    id: "mcp-agent",
    title: "Claude & ChatGPT MCP",
    desc: "Operate automations and leads directly from your AI agent.",
    keyword: "MCP",
    comment: "Connect MCP",
    dmReply: "Your Remote OAuth 2.1 MCP server is live at /api/mcp.",
    icon: Robot,
  },
];

export function OnboardingFlowClient({
  connectedCount,
  firstHandle,
  metaConnected = false,
  metaError = null,
  checkoutSuccess = false,
  confirmationReceipt = null,
  invoiceDetails = { companyName: "", taxId: "", address: "" },
  customerEmail = "",
  workspaceName = "My Studio",
}: {
  connectedCount: number;
  firstHandle: string | null;
  metaConnected?: boolean;
  metaError?: string | null;
  checkoutSuccess?: boolean;
  confirmationReceipt?: BillingReceiptRecord | null;
  invoiceDetails?: BillingInvoiceDetails;
  customerEmail?: string;
  workspaceName?: string;
}) {
  const prefersReducedMotion = Boolean(useReducedMotion());
  const [step, setStep] = useState<1 | 2 | 3 | 4>(
    metaConnected || metaError || checkoutSuccess ? 2 : 1
  );
  const [goalId, setGoalId] = useState<string>(GOAL_OPTIONS[0].id);
  const [simInput, setSimInput] = useState(GOAL_OPTIONS[0].comment);
  const [showReceiptTicket, setShowReceiptTicket] = useState(
    checkoutSuccess && Boolean(confirmationReceipt)
  );
  const ticketOverlayIdRef = useRef(Symbol("onboarding-ticket-overlay"));

  useEffect(() => {
    if (checkoutSuccess) {
      clearPendingCheckout();
    }
  }, [checkoutSuccess]);

  useEffect(() => {
    if (!showReceiptTicket) return;
    const id = ticketOverlayIdRef.current;
    pushOverlay(id);
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && isTopOverlay(id)) {
        setShowReceiptTicket(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      popOverlay(id);
    };
  }, [showReceiptTicket]);

  const activeGoal =
    GOAL_OPTIONS.find((g) => g.id === goalId) ?? GOAL_OPTIONS[0];

  const handleFinish = () => {
    try {
      window.localStorage.setItem("inboxhog_pending_welcome", "1");
      void fetch("/api/settings/company", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ onboardingCompleted: true }),
        keepalive: true,
      });
    } catch {
      // Non-blocking
    }
  };

  return (
    <div className="mx-auto max-w-4xl space-y-5 py-2">
      <div className="flex items-center justify-between text-xs text-[#667085]">
        <span>Step {step} of 4</span>
        <Link href="/dashboard" className="font-medium text-[#1D4ED8] hover:underline">
          Skip
        </Link>
      </div>
      <div className="h-1 overflow-hidden rounded-full bg-[#EAECEF]">
        <div
          className="h-full rounded-full bg-[#1D4ED8] transition-all duration-300"
          style={{ width: `${(step / 4) * 100}%` }}
        />
      </div>

      {checkoutSuccess && (
        <div
          role="status"
          className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#DBEAFE] bg-[#EFF6FF] px-4 py-3 text-xs font-medium text-[#1E40AF]"
        >
          <span className="flex items-center gap-2.5">
            <Check className="h-4 w-4 shrink-0 text-[#1D4ED8]" weight="bold" />
            <span>
              Payment confirmed — connect your Instagram account below to launch your first Automation.
            </span>
          </span>
          {confirmationReceipt && (
            <button
              type="button"
              onClick={() => setShowReceiptTicket(true)}
              className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-white px-3 py-1 text-[11px] font-semibold text-[#1D4ED8] ring-1 ring-[#BFDBFE] transition-colors hover:bg-[#F4F8FF]"
            >
              <Ticket className="h-3.5 w-3.5" weight="duotone" />
              View payment receipt
            </button>
          )}
        </div>
      )}

      {/* Animated Payment Confirmation Ticket Overlay */}
      <AnimatePresence>
        {showReceiptTicket && confirmationReceipt && (
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Payment confirmation receipt"
            className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto p-4 print:static print:inset-auto print:block print:p-0"
          >
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: prefersReducedMotion ? 0 : 0.2 }}
              onClick={() => setShowReceiptTicket(false)}
              className="fixed inset-0 bg-[#0B0D12]/30 backdrop-blur-[3px] print:hidden"
            />
            <div className="relative z-10 w-full max-w-[410px] py-4 print:max-w-full print:py-0">
              <TicketConfirmationCard
                receiptId={confirmationReceipt.reference}
                amount={confirmationReceipt.amountLabel}
                issuedAt={confirmationReceipt.issuedAt}
                status={confirmationReceipt.status}
                description={confirmationReceipt.description}
                provider={confirmationReceipt.provider}
                billedToName={invoiceDetails.companyName || workspaceName}
                billedToEmail={customerEmail}
                taxId={invoiceDetails.taxId}
                address={invoiceDetails.address}
                periodEnd={confirmationReceipt.periodEnd}
                heading="Thank you!"
                subheading="Your subscription is active — let's connect Instagram."
                celebrate
                onClose={() => setShowReceiptTicket(false)}
                primaryActionLabel="Continue to setup"
                onPrimaryAction={() => setShowReceiptTicket(false)}
              />
            </div>
          </div>
        )}
      </AnimatePresence>

      <div className="rounded-[24px] border border-[#EAECEF] bg-white p-6 sm:p-8">
        {step === 1 && (
          <div className="space-y-6">
            <h1 className="font-display text-2xl font-semibold tracking-[-0.03em] text-[#0B0D12] sm:text-3xl">
              What will you{" "}
              <span className="font-editorial-serif font-normal italic text-[#1D4ED8]">
                automate first?
              </span>
            </h1>
            <div className="grid gap-3 sm:grid-cols-2">
              {GOAL_OPTIONS.map((opt) => {
                const Icon = opt.icon;
                const active = goalId === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => {
                      setGoalId(opt.id);
                      setSimInput(opt.comment);
                    }}
                    className={cn(
                      "rounded-2xl border p-5 text-left transition-all",
                      active
                        ? "border-[#1D4ED8] bg-[#EFF6FF]/60"
                        : "border-[#EAECEF] bg-[#FAFAFB] hover:border-[#D0D5DD]"
                    )}
                  >
                    <Icon
                      className={cn("h-5 w-5", active ? "text-[#1D4ED8]" : "text-[#525866]")}
                      weight={active ? "fill" : "regular"}
                    />
                    <p className="font-display mt-3 text-sm font-semibold text-[#0B0D12]">
                      {opt.title}
                    </p>
                    <p className="mt-1 text-xs text-[#667085]">{opt.desc}</p>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {step === 2 && (
          <div className="space-y-5 py-4 text-center">
            <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl border border-[#EAECEF] bg-[#F8F9FA] text-[#1D4ED8]">
              <InstagramLogo className="h-6 w-6" weight="regular" />
            </span>
            <div>
              <h1 className="font-display text-2xl font-semibold tracking-[-0.03em] text-[#0B0D12]">
                Connect Instagram
              </h1>
              <p className="mx-auto mt-1.5 max-w-md text-xs text-[#667085]">
                Connect your Instagram Professional (Creator or Business) account via Meta Login.
              </p>
            </div>

            {metaConnected && (
              <p className="mx-auto inline-flex items-center gap-1.5 rounded-full border border-[#DBEAFE] bg-[#EFF6FF] px-3.5 py-1.5 text-xs font-medium text-[#1D4ED8]">
                <Check className="h-3.5 w-3.5" weight="bold" />
                Instagram connected
              </p>
            )}
            {metaError && (
              <p className="mx-auto max-w-md rounded-xl border border-[#EAECEF] bg-[#FAFAFB] px-4 py-2 text-xs text-[#B42318]">
                Could not finish login ({metaError}). Verify Tester access or retry in Settings.
              </p>
            )}

            {connectedCount > 0 ? (
              <p className="mx-auto inline-flex items-center gap-2 rounded-full border border-[#EAECEF] bg-[#FAFAFB] px-4 py-2 text-xs font-medium text-[#0B0D12]">
                <span className="h-1.5 w-1.5 rounded-full bg-[#1D4ED8]" />
                @{firstHandle?.replace(/^@+/, "") || "instagram"} ({connectedCount})
              </p>
            ) : (
              <div className="mx-auto max-w-lg space-y-4">
                <MetaPermissionsDisclosure />
                <a
                  href="/api/auth/meta/connect?returnTo=/dashboard/onboarding"
                  className="inline-flex h-10 items-center gap-2 rounded-full bg-[#1D4ED8] px-6 text-xs font-semibold text-white hover:bg-[#1E40AF]"
                >
                  <InstagramLogo className="h-4 w-4" weight="fill" />
                  Connect Instagram
                </a>
              </div>
            )}
          </div>
        )}

        {step === 3 && (
          <div className="grid items-center gap-8 md:grid-cols-[1fr_auto]">
            <div className="space-y-3">
              <h1 className="font-display text-2xl font-semibold tracking-[-0.03em] text-[#0B0D12]">
                Live{" "}
                <span className="font-editorial-serif font-normal italic text-[#1D4ED8]">
                  {activeGoal.title}
                </span>{" "}
                preview
              </h1>
              <p className="text-sm text-[#667085]">
                Switch between Reel, Comments, and DM — and test your keyword directly.
              </p>
            </div>

            <InstagramPhonePreview
              accountHandle={firstHandle || "yourbrand"}
              triggerType="keyword"
              keywords={activeGoal.keyword}
              publicReplies="Sent it to your DMs."
              openingDm={activeGoal.dmReply}
              links={[{ label: "Open Link", url: "https://inboxhog.com" }]}
              followGateEnabled={activeGoal.id === "follow-gate"}
              followGateMessage="Tap Follow on our profile to unlock your link."
              simInput={simInput}
              onSimInputChange={setSimInput}
              defaultView="reel"
            />
          </div>
        )}

        {step === 4 && (
          <div className="space-y-6 py-4 text-center">
            <h1 className="font-display text-2xl font-semibold tracking-[-0.03em] text-[#0B0D12] sm:text-3xl">
              Ready to{" "}
              <span className="font-editorial-serif font-normal italic text-[#1D4ED8]">
                launch.
              </span>
            </h1>
            <div className="mx-auto grid max-w-xl gap-3 text-left sm:grid-cols-2">
              <div className="rounded-2xl border border-[#EAECEF] bg-[#FAFAFB] p-5">
                <p className="font-display text-sm font-semibold text-[#0B0D12]">Starter</p>
                <p className="font-display mt-1 text-2xl font-semibold text-[#0B0D12] tabular-nums">
                  $29<span className="text-xs font-normal text-[#667085]">/mo</span>
                </p>
                <p className="mt-1.5 text-xs text-[#667085]">1 IG account · Unlimited contacts</p>
              </div>
              <div className="rounded-2xl border border-[#1D4ED8] bg-[#EFF6FF]/40 p-5">
                <p className="font-display text-sm font-semibold text-[#0B0D12]">Pro</p>
                <p className="font-display mt-1 text-2xl font-semibold text-[#0B0D12] tabular-nums">
                  $79<span className="text-xs font-normal text-[#667085]">/mo</span>
                </p>
                <p className="mt-1.5 text-xs text-[#667085]">5 accounts · AI Closer · MCP &amp; CLI</p>
              </div>
            </div>
            <div className="flex flex-wrap items-center justify-center gap-2.5">
              <Link
                href="/dashboard/billing"
                onClick={handleFinish}
                className="inline-flex h-10 items-center gap-1.5 rounded-full bg-[#1D4ED8] px-6 text-xs font-semibold text-white hover:bg-[#1E40AF]"
              >
                Start 7-day trial
                <ArrowRight className="h-3.5 w-3.5" weight="bold" />
              </Link>
              <Link
                href="/dashboard?welcome=1"
                onClick={handleFinish}
                className="inline-flex h-10 items-center rounded-full border border-[#EAECEF] bg-white px-5 text-xs font-medium text-[#0B0D12] hover:bg-[#F8F9FA]"
              >
                Enter workspace
              </Link>
            </div>
          </div>
        )}

        <div className="mt-8 flex items-center justify-between border-t border-[#F2F4F7] pt-4">
          <button
            type="button"
            disabled={step === 1}
            onClick={() => setStep((s) => (s > 1 ? ((s - 1) as 1 | 2 | 3 | 4) : 1))}
            className="inline-flex h-8 items-center gap-1 rounded-full border border-[#EAECEF] bg-white px-3.5 text-xs font-medium text-[#525866] disabled:opacity-35"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back
          </button>
          {step < 4 && (
            <button
              type="button"
              onClick={() => setStep((s) => (s < 4 ? ((s + 1) as 1 | 2 | 3 | 4) : 4))}
              className="inline-flex h-8 items-center gap-1 rounded-full bg-[#1D4ED8] px-4 text-xs font-semibold text-white hover:bg-[#1E40AF]"
            >
              Continue
              <ArrowRight className="h-3.5 w-3.5" weight="bold" />
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
