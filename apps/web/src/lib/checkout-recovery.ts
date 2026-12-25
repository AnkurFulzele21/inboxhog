"use client";

import { useEffect, useRef } from "react";
import { trackAnalyticsEvent } from "@/lib/analytics";

export interface PendingCheckoutAttempt {
  provider: "razorpay" | "dodo_payments";
  plan: "starter" | "pro" | "agency";
  cycle: "monthly" | "annually";
  subscriptionId?: string;
  sessionId?: string;
  startedAt: number;
}

export interface CheckoutRecoveryNotice {
  title: string;
  message: string;
  reason: "user_aborted" | "payment_failed";
  provider: "razorpay" | "dodo_payments";
}

const STORAGE_KEY = "ih_checkout_attempt";

export function recordPendingCheckout(
  attempt: Omit<PendingCheckoutAttempt, "startedAt">
): void {
  if (typeof window === "undefined") return;
  try {
    const payload: PendingCheckoutAttempt = {
      ...attempt,
      startedAt: Date.now(),
    };
    window.sessionStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
  } catch {
    // Ignore storage quota or privacy-mode errors safely.
  }
}

export function clearPendingCheckout(): void {
  if (typeof window === "undefined") return;
  try {
    window.sessionStorage.removeItem(STORAGE_KEY);
  } catch {
    // Ignore storage errors safely.
  }
}

function readPendingCheckout(): PendingCheckoutAttempt | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.sessionStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<PendingCheckoutAttempt>;
    if (
      (parsed.provider !== "razorpay" && parsed.provider !== "dodo_payments") ||
      (parsed.plan !== "starter" &&
        parsed.plan !== "pro" &&
        parsed.plan !== "agency") ||
      typeof parsed.startedAt !== "number"
    ) {
      window.sessionStorage.removeItem(STORAGE_KEY);
      return null;
    }
    return {
      provider: parsed.provider,
      plan: parsed.plan,
      cycle: parsed.cycle === "annually" ? "annually" : "monthly",
      subscriptionId:
        typeof parsed.subscriptionId === "string"
          ? parsed.subscriptionId
          : undefined,
      sessionId:
        typeof parsed.sessionId === "string" ? parsed.sessionId : undefined,
      startedAt: parsed.startedAt,
    };
  } catch {
    return null;
  }
}

function notifyAbortEndpoint(
  attempt: PendingCheckoutAttempt | null,
  reason: "user_aborted" | "payment_failed"
): void {
  if (!attempt || typeof window === "undefined") return;
  try {
    void fetch("/api/billing/checkout/abort", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      keepalive: true,
      body: JSON.stringify({
        provider: attempt.provider,
        subscriptionId: attempt.subscriptionId,
        sessionId: attempt.sessionId,
        plan: attempt.plan,
        reason,
      }),
    }).catch(() => {
      // Non-fatal background notification.
    });
  } catch {
    // Ignore fetch errors safely.
  }
}

function buildNotice(
  provider: "razorpay" | "dodo_payments",
  reason: "user_aborted" | "payment_failed"
): CheckoutRecoveryNotice {
  const gatewayName = provider === "razorpay" ? "Razorpay" : "Dodo Payments";
  if (reason === "payment_failed") {
    return {
      provider,
      reason,
      title: "Payment could not be completed",
      message: `Your ${gatewayName} payment did not go through and no charge was completed. You can retry right away or switch payment methods below.`,
    };
  }
  return {
    provider,
    reason,
    title: "Payment wasn't completed",
    message: `You exited ${gatewayName} checkout before paying — no charge was made. That session was safely closed, and you can retry or switch payment methods below.`,
  };
}

/**
 * Fail-safe recovery hook for external hosted checkout redirects (Razorpay / Dodo):
 * - Always unlocks checkout buttons on BFCache Back navigation (`pageshow`) and tab return.
 * - Detects abandoned or failed checkouts (`?checkout=cancelled|failed` or stored attempt).
 * - Fires a non-blocking abort cleanup POST so Razorpay cancels unused `created` sessions.
 */
export function useCheckoutRecovery({
  onResetButtons,
  onNotice,
}: {
  onResetButtons: () => void;
  onNotice: (notice: CheckoutRecoveryNotice) => void;
}) {
  const resetRef = useRef(onResetButtons);
  const noticeRef = useRef(onNotice);
  resetRef.current = onResetButtons;
  noticeRef.current = onNotice;

  useEffect(() => {
    let isSuccessPage = false;

    const handleRecoveredAttempt = (
      reason: "user_aborted" | "payment_failed",
      forceReset: boolean,
      minElapsedMs = 800
    ) => {
      if (isSuccessPage) return;
      const attempt = readPendingCheckout();
      if (!attempt) {
        if (forceReset) resetRef.current();
        return;
      }
      if (!forceReset && Date.now() - attempt.startedAt < minElapsedMs) {
        return;
      }

      clearPendingCheckout();
      resetRef.current();

      trackAnalyticsEvent("checkout_aborted", {
        provider: attempt.provider,
        plan: attempt.plan,
        cycle: attempt.cycle,
        reason,
      });

      notifyAbortEndpoint(attempt, reason);
      noticeRef.current(buildNotice(attempt.provider, reason));
    };

    // 1. Check explicit query flags returned from gateway (?checkout=success|cancelled|failed)
    try {
      const url = new URL(window.location.href);
      const status = url.searchParams.get("checkout");
      if (status === "success") {
        isSuccessPage = true;
        clearPendingCheckout();
        resetRef.current();
        return;
      }
      if (status === "cancelled" || status === "failed") {
        const reason = status === "failed" ? "payment_failed" : "user_aborted";
        const attempt = readPendingCheckout();
        clearPendingCheckout();
        resetRef.current();

        if (attempt) {
          trackAnalyticsEvent("checkout_aborted", {
            provider: attempt.provider,
            plan: attempt.plan,
            cycle: attempt.cycle,
            reason,
          });
          notifyAbortEndpoint(attempt, reason);
        }

        noticeRef.current(
          buildNotice(attempt?.provider ?? "dodo_payments", reason)
        );

        url.searchParams.delete("checkout");
        const cleanUrl = `${url.pathname}${url.search}${url.hash}`;
        window.history.replaceState({}, "", cleanUrl);
      }
    } catch {
      // Ignore malformed URL errors safely.
    }

    // 2. BFCache Back-button restore (browser replays page with old React state!)
    const onPageShow = (event: PageTransitionEvent) => {
      if (event.persisted) {
        resetRef.current();
        handleRecoveredAttempt("user_aborted", true, 0);
      } else {
        handleRecoveredAttempt("user_aborted", false, 800);
      }
    };

    // 3. Returning to tab / window after abandoning checkout tab
    const onVisibilityChange = () => {
      if (document.visibilityState === "visible") {
        handleRecoveredAttempt("user_aborted", false, 800);
      }
    };

    const onFocus = () => {
      handleRecoveredAttempt("user_aborted", false, 800);
    };

    window.addEventListener("pageshow", onPageShow);
    document.addEventListener("visibilitychange", onVisibilityChange);
    window.addEventListener("focus", onFocus);

    return () => {
      window.removeEventListener("pageshow", onPageShow);
      document.removeEventListener("visibilitychange", onVisibilityChange);
      window.removeEventListener("focus", onFocus);
    };
  }, []);
}
