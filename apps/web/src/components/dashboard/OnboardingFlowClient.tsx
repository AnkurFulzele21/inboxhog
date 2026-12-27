"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import {
  ArrowLeft,
  ArrowRight,
  ArrowsLeftRight,
  ChatCircleDots,
  ChatTeardropText,
  Check,
  FilmSlate,
  InstagramLogo,
  ShieldCheck,
  TerminalWindow,
  Ticket,
  WarningCircle,
} from "@phosphor-icons/react";
import { InboxHogLogo } from "@/components/landing/InboxHogLogo";
import { MetaPermissionsDisclosure } from "./MetaPermissionsDisclosure";
import { OnboardingVisualStage } from "./OnboardingVisualStage";
import { TicketConfirmationCard } from "@/components/ui/ticket-confirmation-card";
import { clearPendingCheckout } from "@/lib/checkout-recovery";
import { isTopOverlay, popOverlay, pushOverlay } from "@/components/ui/overlay-stack";
import type {
  BillingInvoiceDetails,
  BillingReceiptRecord,
} from "@/components/dashboard/BillingClient";
import { cn } from "@/lib/utils";

interface GoalOption {
  id: "comment-dm" | "schedule-reels" | "ai-inbox" | "ai-agents";
  title: string;
  desc: string;
  launchLabel: string;
  launchHref: string;
  nextSteps: [string, string, string];
  icon: typeof ChatCircleDots;
}

const GOAL_OPTIONS: readonly GoalOption[] = [
  {
    id: "comment-dm",
    title: "Turn Reel comments into DMs",
    desc: "Send guides, links, and lead magnets automatically when viewers comment.",
    launchLabel: "Open Automations Studio",
    launchHref: "/dashboard/schedule",
    nextSteps: [
      "Create your first keyword trigger (for example, GUIDE).",
      "Customize the public comment reply and private DM message.",
      "Review incoming replies safely in Draft & Approve before turning on auto-send.",
    ],
    icon: ChatCircleDots,
  },
  {
    id: "schedule-reels",
    title: "Schedule Reels on a calendar",
    desc: "Upload vertical MP4s, write captions, and publish on your local timezone.",
    launchLabel: "Open Reel Calendar",
    launchHref: "/dashboard/schedule",
    nextSteps: [
      "Upload a vertical MP4 Reel directly in the visual calendar.",
      "Pick a publish time in your local timezone and attach a caption.",
      "Track live publishing status in Scheduled Activity.",
    ],
    icon: FilmSlate,
  },
  {
    id: "ai-inbox",
    title: "Qualify leads in a safe AI Inbox",
    desc: "Review AI drafts with approved-link guardrails and capture emails.",
    launchLabel: "Open Inbox Studio",
    launchHref: "/dashboard/inbox",
    nextSteps: [
      "Add your brand tone and approved links in InboxHog AI.",
      "Review suggested DM replies inside your 24-hour Realtime Inbox.",
      "Reply manually anytime to pause automation automatically.",
    ],
    icon: ChatTeardropText,
  },
  {
    id: "ai-agents",
    title: "Connect Claude, ChatGPT or CLI",
    desc: "Run scheduling and inbox actions directly from your AI agent.",
    launchLabel: "Open Agent Connect",
    launchHref: "/dashboard/agents",
    nextSteps: [
      "Connect Claude or ChatGPT to https://inboxhog.com/api/mcp via OAuth 2.1.",
      "Or authenticate locally with npx inboxhog login in your terminal.",
      "Schedule Reels, manage automations, and export hot leads with zero leaked keys.",
    ],
    icon: TerminalWindow,
  },
];

const STEPS = [
  { num: 1, label: "Your goal" },
  { num: 2, label: "Connect Instagram" },
  { num: 3, label: "Ready to launch" },
] as const;

function getFriendlyMetaError(code: string | null): string | null {
  if (!code) return null;
  switch (code) {
    case "account_linked_elsewhere":
      return "This Instagram account is currently connected to another InboxHog workspace. Open Accounts in that workspace, click Remove, then try connecting here again.";
    case "oauth_denied":
      return "Instagram connection was cancelled. Click Connect Instagram account whenever you're ready.";
    case "account_limit_reached":
      return "Your current plan has reached its Instagram account limit. Upgrade in Billing or remove an existing account.";
    case "forbidden":
      return "Only workspace owners and admins can connect an Instagram account.";
    default:
      return "We couldn't finish connecting Instagram. Please click Connect Instagram account to try again.";
  }
}

function formatPlanLabel(plan: string): string {
  const cleaned = plan.trim().toLowerCase();
  if (cleaned === "agency") return "Agency";
  if (cleaned === "starter") return "Starter";
  return "Pro";
}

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
  plan = "pro",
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
  plan?: string;
}) {
  const router = useRouter();
  const prefersReducedMotion = Boolean(useReducedMotion());
  const [step, setStep] = useState<1 | 2 | 3>(
    metaConnected || metaError || checkoutSuccess ? 2 : 1
  );
  const [goalId, setGoalId] = useState<GoalOption["id"]>(GOAL_OPTIONS[0].id);
  const [studioName, setStudioName] = useState(workspaceName);
  const [savingStep, setSavingStep] = useState(false);
  const [finishing, setFinishing] = useState(false);
  const [connectingMeta, setConnectingMeta] = useState(false);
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
  const friendlyError = getFriendlyMetaError(metaError);
  const cleanHandle = firstHandle?.replace(/^@+/, "") || null;

  const handleStep1Continue = async () => {
    const trimmed = studioName.trim();
    if (trimmed && trimmed !== workspaceName) {
      setSavingStep(true);
      try {
        await fetch("/api/settings/company", {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ name: trimmed }),
        });
      } catch {
        // Non-blocking: let user continue smoothly
      } finally {
        setSavingStep(false);
      }
    }
    setStep(2);
  };

  const handleFinish = async () => {
    if (finishing) return;
    setFinishing(true);
    try {
      window.localStorage.setItem("inboxhog_pending_welcome", "1");
      const trimmedName = studioName.trim();
      await fetch("/api/settings/company", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          onboardingCompleted: true,
          ...(trimmedName ? { name: trimmedName } : {}),
        }),
      });
    } catch {
      // Non-blocking fallback
    } finally {
      router.push("/dashboard?welcome=1");
      router.refresh();
    }
  };

  return (
    <div className="mx-auto w-full max-w-6xl space-y-5">
      {/* Clean 3-Step Progress Stepper (no Skip link) */}
      <nav aria-label="Onboarding progress" className="mx-auto flex items-center justify-center gap-2 sm:gap-3">
        {STEPS.map((item, idx) => {
          const isCurrent = step === item.num;
          const isDone = step > item.num;
          return (
            <div key={item.num} className="flex items-center gap-2 sm:gap-3">
              <div className="flex items-center gap-2">
                <span
                  className={cn(
                    "flex h-6 w-6 items-center justify-center rounded-full text-[11px] font-semibold tabular-nums transition-colors duration-150",
                    isDone
                      ? "bg-[#1D4ED8] text-white"
                      : isCurrent
                        ? "bg-[#EFF6FF] text-[#1D4ED8] ring-1.5 ring-[#1D4ED8]"
                        : "bg-[#EAECEF] text-[#667085]"
                  )}
                >
                  {isDone ? <Check className="h-3.5 w-3.5" weight="bold" /> : item.num}
                </span>
                <span
                  className={cn(
                    "text-xs font-medium",
                    isCurrent
                      ? "text-[#0B0D12]"
                      : isDone
                        ? "text-[#1D4ED8]"
                        : "hidden text-[#667085] sm:inline"
                  )}
                >
                  {item.label}
                </span>
              </div>
              {idx < STEPS.length - 1 && (
                <span
                  aria-hidden="true"
                  className={cn(
                    "h-px w-6 sm:w-10 transition-colors duration-150",
                    step > item.num ? "bg-[#1D4ED8]" : "bg-[#D0D5DD]"
                  )}
                />
              )}
            </div>
          );
        })}
      </nav>

      {/* Checkout Success Banner */}
      {checkoutSuccess && (
        <div
          role="status"
          className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#DBEAFE] bg-[#EFF6FF] px-4 py-3 text-xs font-medium text-[#1E40AF]"
        >
          <span className="flex items-center gap-2">
            <Check className="h-4 w-4 shrink-0 text-[#1D4ED8]" weight="bold" />
            <span>Payment confirmed. Connect Instagram below to finish setting up your workspace.</span>
          </span>
          {confirmationReceipt && (
            <button
              type="button"
              onClick={() => setShowReceiptTicket(true)}
              className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-white px-3 py-1 text-[11px] font-semibold text-[#1D4ED8] ring-1 ring-[#BFDBFE] transition-colors hover:bg-[#F4F8FF]"
            >
              <Ticket className="h-3.5 w-3.5" weight="duotone" />
              View receipt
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

      {/* Main Split-Screen Studio */}
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1.06fr)_minmax(0,0.94fr)] lg:items-stretch">
        <div className="rounded-[24px] border border-[#E4E7EC] bg-white p-6 shadow-[0_12px_36px_-20px_rgba(11,13,18,0.14)] sm:p-8">
        <AnimatePresence mode="wait">
          {step === 1 && (
            <motion.div
              key="step-1"
              initial={prefersReducedMotion ? false : { opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: -6 }}
              transition={{ duration: 0.18, ease: [0.23, 1, 0.32, 1] }}
              className="space-y-6"
            >
              <div>
                <h1 className="font-display text-2xl font-semibold tracking-[-0.03em] text-[#0B0D12] sm:text-[1.75rem]">
                  Set up your InboxHog workspace
                </h1>
                <p className="mt-1.5 text-sm text-[#525866]">
                  Tell us your primary goal so we configure your studio to match.
                </p>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                {GOAL_OPTIONS.map((opt) => {
                  const Icon = opt.icon;
                  const active = goalId === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setGoalId(opt.id)}
                      aria-pressed={active}
                      className={cn(
                        "group relative flex min-h-[118px] flex-col justify-start rounded-2xl border p-4 text-left transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1D4ED8] active:scale-[0.985]",
                        active
                          ? "border-[#1D4ED8] bg-[#EFF6FF]/65"
                          : "border-[#E4E7EC] bg-white hover:border-[#BFDBFE] hover:bg-[#F8FAFC]"
                      )}
                    >
                      <div className="flex w-full items-center justify-between">
                        <span
                          className={cn(
                            "flex h-8 w-8 items-center justify-center rounded-xl transition-colors duration-150",
                            active
                              ? "bg-[#1D4ED8] text-white"
                              : "bg-[#F2F4F7] text-[#475467] group-hover:text-[#1D4ED8]"
                          )}
                        >
                          <Icon className="h-4.5 w-4.5" weight={active ? "fill" : "duotone"} />
                        </span>
                        {active && (
                          <span className="flex h-5 w-5 items-center justify-center rounded-full bg-[#1D4ED8] text-white">
                            <Check className="h-3 w-3" weight="bold" />
                          </span>
                        )}
                      </div>
                      <p className="font-display mt-3 text-sm font-semibold text-[#0B0D12]">
                        {opt.title}
                      </p>
                      <p className="mt-1 text-xs leading-relaxed text-[#525866]">
                        {opt.desc}
                      </p>
                    </button>
                  );
                })}
              </div>

              <div>
                <label
                  htmlFor="onboarding-workspace-name"
                  className="block text-xs font-medium text-[#344054]"
                >
                  Workspace name
                </label>
                <input
                  id="onboarding-workspace-name"
                  type="text"
                  maxLength={80}
                  value={studioName}
                  onChange={(e) => setStudioName(e.target.value)}
                  placeholder="Your brand or studio name"
                  className="mt-1.5 h-10 w-full rounded-xl border border-[#D0D5DD] bg-[#F8F9FB] px-3.5 text-sm text-[#0B0D12] placeholder:text-[#98A2B3] transition-colors focus:border-[#1D4ED8] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]/15"
                />
              </div>

              <div className="flex items-center justify-end border-t border-[#F2F4F7] pt-5">
                <button
                  type="button"
                  disabled={savingStep}
                  onClick={() => void handleStep1Continue()}
                  className="inline-flex h-10 items-center gap-2 rounded-full bg-[#1D4ED8] px-6 text-sm font-semibold text-white transition-all duration-150 hover:bg-[#1E40AF] active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1D4ED8] disabled:opacity-60"
                >
                  <span>{savingStep ? "Saving…" : "Continue"}</span>
                  <ArrowRight className="h-4 w-4" weight="bold" />
                </button>
              </div>
            </motion.div>
          )}

          {step === 2 && (
            <motion.div
              key="step-2"
              initial={prefersReducedMotion ? false : { opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: -6 }}
              transition={{ duration: 0.18, ease: [0.23, 1, 0.32, 1] }}
              className="space-y-5"
            >
              {/* Crisp Brand Handshake */}
              <div className="flex items-center gap-2.5">
                <InboxHogLogo size={34} withWordmark={false} />
                <ArrowsLeftRight className="h-4 w-4 text-[#98A2B3]" weight="bold" />
                <span className="flex h-[34px] w-[34px] items-center justify-center overflow-hidden rounded-[9px] border border-[#E4E7EC] bg-white shadow-[0_1px_2px_rgba(16,24,40,0.05)]">
                  <img
                    src="/logos/instagram.webp"
                    alt="Instagram"
                    className="h-full w-full object-cover"
                  />
                </span>
              </div>

              <div>
                <h1 className="font-display text-2xl font-semibold tracking-[-0.03em] text-[#0B0D12] sm:text-[1.75rem]">
                  Connect your Instagram account
                </h1>
                <p className="mt-1.5 text-sm text-[#525866]">
                  Use any free Instagram Creator or Business account. Takes about 30 seconds.
                </p>
              </div>

              {friendlyError && (
                <div
                  role="alert"
                  className="flex items-start gap-2.5 rounded-2xl border border-[#FECACA] bg-[#FEF2F2] px-4 py-3 text-xs leading-relaxed text-[#991B1B]"
                >
                  <WarningCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#DC2626]" weight="fill" />
                  <span>{friendlyError}</span>
                </div>
              )}

              {metaConnected && connectedCount > 0 && (
                <div
                  role="status"
                  className="flex items-center gap-2.5 rounded-2xl border border-[#DBEAFE] bg-[#EFF6FF] px-4 py-3 text-xs font-medium text-[#1E40AF]"
                >
                  <Check className="h-4 w-4 shrink-0 text-[#1D4ED8]" weight="bold" />
                  <span>
                    Instagram account connected successfully. You&apos;re ready for the final step.
                  </span>
                </div>
              )}

              {connectedCount > 0 ? (
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#E4E7EC] bg-[#F8F9FB] p-4">
                    <div className="flex min-w-0 items-center gap-3">
                      <img
                        src="/logos/instagram.webp"
                        alt="Instagram"
                        className="h-9 w-9 shrink-0 rounded-xl object-cover"
                      />
                      <div className="min-w-0">
                        <p className="truncate font-display text-sm font-semibold text-[#0B0D12]">
                          @{cleanHandle || "instagram"}
                        </p>
                        <p className="text-xs text-[#525866]">
                          Connected &amp; ready ({connectedCount}{" "}
                          {connectedCount === 1 ? "account" : "accounts"})
                        </p>
                      </div>
                    </div>
                    <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-[#EFF6FF] px-3 py-1 text-xs font-semibold text-[#1D4ED8]">
                      <Check className="h-3.5 w-3.5" weight="bold" />
                      Connected
                    </span>
                  </div>
                  <div className="flex justify-end">
                    <a
                      href="/api/auth/meta/connect?returnTo=/dashboard/onboarding"
                      onClick={() => setConnectingMeta(true)}
                      className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#1D4ED8] transition-colors hover:text-[#1E40AF] hover:underline"
                    >
                      <InstagramLogo className="h-3.5 w-3.5" weight="fill" />
                      <span>
                        {connectingMeta
                          ? "Opening Meta account chooser…"
                          : "Connect another account"}
                      </span>
                    </a>
                  </div>
                </div>
              ) : (
                <div className="space-y-4">
                  <MetaPermissionsDisclosure />
                  <div className="space-y-2.5">
                    <a
                      href="/api/auth/meta/connect?returnTo=/dashboard/onboarding"
                      onClick={() => setConnectingMeta(true)}
                      aria-busy={connectingMeta}
                      className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-full bg-[#1D4ED8] px-6 text-sm font-semibold text-white shadow-[0_8px_22px_rgba(29,78,216,0.2)] transition-all duration-150 hover:bg-[#1E40AF] active:scale-[0.985] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1D4ED8]"
                    >
                      {connectingMeta ? (
                        <>
                          <span
                            aria-hidden="true"
                            className="h-4 w-4 rounded-full border-2 border-white/40 border-t-white animate-spin motion-reduce:animate-none"
                          />
                          <span>Opening Meta account chooser…</span>
                        </>
                      ) : (
                        <>
                          <InstagramLogo className="h-4.5 w-4.5" weight="fill" />
                          <span>Connect Instagram account</span>
                          <ArrowRight className="h-4 w-4" weight="bold" />
                        </>
                      )}
                    </a>
                    <p className="text-center text-[11.5px] leading-relaxed text-[#525866]">
                      One-click connection via Meta.{" "}
                      <a
                        href="/api/auth/meta/connect?returnTo=/dashboard/onboarding&switchAccount=1"
                        className="font-medium text-[#1D4ED8] hover:text-[#1E40AF] hover:underline"
                      >
                        Use a different Instagram or Meta login
                      </a>
                    </p>
                  </div>
                </div>
              )}

              <div className="flex items-center justify-between border-t border-[#F2F4F7] pt-5">
                <button
                  type="button"
                  onClick={() => setStep(1)}
                  className="inline-flex h-9 items-center gap-1.5 rounded-full border border-[#E4E7EC] bg-white px-4 text-xs font-medium text-[#475467] transition-colors hover:bg-[#F8F9FB] hover:text-[#0B0D12]"
                >
                  <ArrowLeft className="h-3.5 w-3.5" />
                  Back
                </button>
                {connectedCount > 0 ? (
                  <button
                    type="button"
                    onClick={() => setStep(3)}
                    className="inline-flex h-10 items-center gap-2 rounded-full bg-[#1D4ED8] px-6 text-sm font-semibold text-white transition-all duration-150 hover:bg-[#1E40AF] active:scale-[0.98]"
                  >
                    <span>Continue</span>
                    <ArrowRight className="h-4 w-4" weight="bold" />
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => setStep(3)}
                    className="text-xs font-medium text-[#667085] transition-colors hover:text-[#0B0D12]"
                  >
                    I&apos;ll connect Instagram later
                  </button>
                )}
              </div>
            </motion.div>
          )}

          {step === 3 && (
            <motion.div
              key="step-3"
              initial={prefersReducedMotion ? false : { opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: -6 }}
              transition={{ duration: 0.18, ease: [0.23, 1, 0.32, 1] }}
              className="flex h-full flex-col justify-between gap-6"
            >
              <div className="space-y-6">
                <div className="flex items-start justify-between gap-4">
                  <div className="flex items-start gap-3.5">
                    <span
                      aria-hidden="true"
                      className="mt-0.5 flex h-11 w-11 shrink-0 items-center justify-center rounded-[13px] bg-gradient-to-b from-[#3B82F6] to-[#1D4ED8] text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.45),0_8px_18px_-6px_rgba(29,78,216,0.45)]"
                    >
                      <Check className="h-5 w-5" weight="bold" />
                    </span>
                    <div>
                      <h1 className="font-display text-2xl font-semibold tracking-[-0.03em] text-[#0B0D12] sm:text-[1.75rem]">
                        {cleanHandle
                          ? `You're all set, @${cleanHandle}`
                          : "Your workspace is ready"}
                      </h1>
                      <p className="mt-1 text-sm leading-relaxed text-[#525866]">
                        {studioName.trim() || workspaceName} is live on your{" "}
                        <span className="font-semibold text-[#0B0D12]">
                          {formatPlanLabel(plan)} plan
                        </span>
                        . You&apos;re ready to enter the studio.
                      </p>
                    </div>
                  </div>
                  <span className="hidden shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full bg-[#EFF6FF] px-3 py-1 text-xs font-semibold text-[#1D4ED8] ring-1 ring-[#DBEAFE] sm:inline-flex">
                    <span className="h-1.5 w-1.5 rounded-full bg-[#1D4ED8]" aria-hidden="true" />
                    {formatPlanLabel(plan)} active
                  </span>
                </div>

                <div className="rounded-2xl border border-[#E4E7EC] bg-[#F8FAFC]/80 p-5 shadow-[inset_0_1px_0_rgba(255,255,255,0.75)]">
                  <p className="font-display text-xs font-semibold text-[#344054]">
                    Your fastest first win &middot; {activeGoal.title}
                  </p>
                  <ol className="mt-4 space-y-3.5">
                    {activeGoal.nextSteps.map((item, idx) => (
                      <li key={item} className="flex items-start gap-3 text-[13.5px] text-[#344054]">
                        <span className="mt-0.5 flex h-5.5 w-5.5 shrink-0 items-center justify-center rounded-full bg-white text-[11px] font-semibold text-[#1D4ED8] shadow-[0_1px_2px_rgba(16,24,40,0.05)] ring-1 ring-[#DBEAFE] tabular-nums">
                          {idx + 1}
                        </span>
                        <span className="leading-snug">{item}</span>
                      </li>
                    ))}
                  </ol>
                  <p className="mt-4 flex items-center gap-2 border-t border-[#E4E7EC]/80 pt-3.5 text-xs text-[#525866]">
                    <ShieldCheck className="h-4 w-4 shrink-0 text-[#1D4ED8]" weight="fill" />
                    New automations start in Draft &amp; Approve so you stay 100% in control.
                  </p>
                </div>
              </div>

              <div className="flex items-center justify-between gap-3 border-t border-[#F2F4F7] pt-5">
                <button
                  type="button"
                  onClick={() => setStep(2)}
                  disabled={finishing}
                  className="inline-flex h-10 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border border-[#E4E7EC] bg-white px-4 text-xs font-semibold text-[#475467] transition-colors hover:bg-[#F8F9FB] hover:text-[#0B0D12] disabled:opacity-60"
                >
                  <ArrowLeft className="h-3.5 w-3.5" />
                  Back
                </button>
                <button
                  type="button"
                  onClick={() => void handleFinish()}
                  disabled={finishing}
                  className="inline-flex h-11 shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-full bg-[#1D4ED8] px-6 text-sm font-semibold text-white shadow-[0_10px_24px_-8px_rgba(29,78,216,0.45)] transition-all duration-150 hover:bg-[#1E40AF] active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1D4ED8] disabled:opacity-65"
                >
                  {finishing ? (
                    <>
                      <span
                        aria-hidden="true"
                        className="h-4 w-4 rounded-full border-2 border-white/40 border-t-white animate-spin motion-reduce:animate-none"
                      />
                      <span>Entering…</span>
                    </>
                  ) : (
                    <>
                      <span>Enter Dashboard</span>
                      <ArrowRight className="h-4 w-4" weight="bold" />
                    </>
                  )}
                </button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
        </div>

        <OnboardingVisualStage
          step={step}
          goalId={goalId}
          workspaceName={studioName.trim() || workspaceName}
          planLabel={formatPlanLabel(plan)}
          connectedCount={connectedCount}
          cleanHandle={cleanHandle}
        />
      </div>
    </div>
  );
}
