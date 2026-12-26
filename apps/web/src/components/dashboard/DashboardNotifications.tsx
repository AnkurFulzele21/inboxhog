"use client";

import { useEffect, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import {
  CheckCircle,
  ClockCounterClockwise,
  Info,
  WarningCircle,
  X,
} from "@phosphor-icons/react";

export type DashboardToastTone = "success" | "error" | "info";

export interface DashboardToastPayload {
  id?: string;
  message: string;
  tone?: DashboardToastTone;
  actionLabel?: string;
  showActivityAction?: boolean;
  durationMs?: number;
}

export interface ConnectInstagramModalPayload {
  returnTo?: string;
  handleToReconnect?: string | null;
}

const TOAST_EVENT = "inboxhog:dashboard-toast";
const SCHEDULE_EVENT = "inboxhog:schedule-updated";
const OPEN_ACTIVITY_EVENT = "inboxhog:open-scheduled-activity";
const OPEN_CONNECT_IG_EVENT = "inboxhog:open-connect-instagram";
const OPEN_TOUR_EVENT = "inboxhog:open-dashboard-tour";

export function notifyDashboard(payload: DashboardToastPayload): void {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new CustomEvent<DashboardToastPayload>(TOAST_EVENT, { detail: payload }));
}

export function dispatchScheduleUpdated(): void {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new CustomEvent(SCHEDULE_EVENT));
}

export function openScheduledActivityDrawer(): void {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new CustomEvent(OPEN_ACTIVITY_EVENT));
}

export function openConnectInstagramModal(
  opts?: ConnectInstagramModalPayload
): void {
  if (typeof window === "undefined") return;
  window.dispatchEvent(
    new CustomEvent<ConnectInstagramModalPayload>(OPEN_CONNECT_IG_EVENT, {
      detail: opts ?? {},
    })
  );
}

export type DashboardTourStep = "automation" | "calendar" | "ai" | "agents";

export function openDashboardTourModal(step?: DashboardTourStep): void {
  if (typeof window === "undefined") return;
  window.dispatchEvent(
    new CustomEvent<{ step?: DashboardTourStep }>(OPEN_TOUR_EVENT, {
      detail: step ? { step } : {},
    })
  );
}

export function onScheduleUpdated(handler: () => void): () => void {
  if (typeof window === "undefined") return () => {};
  window.addEventListener(SCHEDULE_EVENT, handler);
  return () => window.removeEventListener(SCHEDULE_EVENT, handler);
}

export function onOpenScheduledActivity(handler: () => void): () => void {
  if (typeof window === "undefined") return () => {};
  window.addEventListener(OPEN_ACTIVITY_EVENT, handler);
  return () => window.removeEventListener(OPEN_ACTIVITY_EVENT, handler);
}

export function onOpenConnectInstagramModal(
  handler: (payload: ConnectInstagramModalPayload) => void
): () => void {
  if (typeof window === "undefined") return () => {};
  const wrapped = (e: Event) => {
    handler((e as CustomEvent<ConnectInstagramModalPayload>).detail ?? {});
  };
  window.addEventListener(OPEN_CONNECT_IG_EVENT, wrapped);
  return () => window.removeEventListener(OPEN_CONNECT_IG_EVENT, wrapped);
}

export function onOpenDashboardTourModal(
  handler: (step?: DashboardTourStep) => void
): () => void {
  if (typeof window === "undefined") return () => {};
  const wrapped = (e: Event) => {
    handler((e as CustomEvent<{ step?: DashboardTourStep }>).detail?.step);
  };
  window.addEventListener(OPEN_TOUR_EVENT, wrapped);
  return () => window.removeEventListener(OPEN_TOUR_EVENT, wrapped);
}

interface ActiveToast extends DashboardToastPayload {
  id: string;
  tone: DashboardToastTone;
}

export function DashboardToastViewport({
  onOpenActivity,
}: {
  onOpenActivity: () => void;
}) {
  const [toasts, setToasts] = useState<ActiveToast[]>([]);
  const prefersReducedMotion = useReducedMotion();

  useEffect(() => {
    const timers = new Map<string, number>();

    const onToast = (e: Event) => {
      const detail = (e as CustomEvent<DashboardToastPayload>).detail;
      if (!detail?.message) return;
      const id = detail.id ?? `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
      const tone: DashboardToastTone = detail.tone ?? "success";
      const durationMs = detail.durationMs ?? (tone === "error" ? 6500 : 4800);

      setToasts((prev) => [{ ...detail, id, tone }, ...prev.filter((t) => t.id !== id)].slice(0, 3));

      const old = timers.get(id);
      if (old) window.clearTimeout(old);
      const timer = window.setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
        timers.delete(id);
      }, durationMs);
      timers.set(id, timer);
    };

    window.addEventListener(TOAST_EVENT, onToast);
    return () => {
      window.removeEventListener(TOAST_EVENT, onToast);
      for (const timer of timers.values()) window.clearTimeout(timer);
      timers.clear();
    };
  }, []);

  const dismiss = (id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  };

  return (
    <div
      aria-live="polite"
      aria-atomic="false"
      className="pointer-events-none fixed bottom-5 right-5 z-[70] flex w-full max-w-sm flex-col gap-2.5 px-4 sm:px-0"
    >
      <AnimatePresence initial={false}>
        {toasts.map((toast) => {
          const Icon =
            toast.tone === "error"
              ? WarningCircle
              : toast.tone === "info"
                ? Info
                : CheckCircle;
          return (
            <motion.div
              key={toast.id}
              layout
              initial={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: 12, scale: 0.98 }}
              animate={prefersReducedMotion ? { opacity: 1 } : { opacity: 1, y: 0, scale: 1 }}
              exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: 8, scale: 0.98 }}
              transition={prefersReducedMotion ? { duration: 0.1 } : { duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
              role={toast.tone === "error" ? "alert" : "status"}
              className="pointer-events-auto flex items-start gap-2.5 rounded-2xl border border-[#E4E7EC] bg-white px-4 py-3 text-xs text-[#0B0D12] shadow-[0_14px_36px_rgba(11,13,18,0.12)]"
            >
              <Icon
                weight="fill"
                className={
                  toast.tone === "error"
                    ? "mt-0.5 h-4 w-4 shrink-0 text-[#B42318]"
                    : toast.tone === "info"
                      ? "mt-0.5 h-4 w-4 shrink-0 text-[#525866]"
                      : "mt-0.5 h-4 w-4 shrink-0 text-[#1D4ED8]"
                }
              />
              <div className="min-w-0 flex-1">
                <p className="leading-relaxed text-[#0B0D12]">{toast.message}</p>
                {toast.showActivityAction && (
                  <button
                    type="button"
                    onClick={() => {
                      dismiss(toast.id);
                      onOpenActivity();
                    }}
                    className="mt-1.5 inline-flex items-center gap-1 text-xs font-medium text-[#1D4ED8] hover:underline"
                  >
                    <ClockCounterClockwise className="h-3.5 w-3.5" />
                    {toast.actionLabel || "View activity"}
                  </button>
                )}
              </div>
              <button
                type="button"
                aria-label="Dismiss notification"
                onClick={() => dismiss(toast.id)}
                className="rounded-full p-0.5 text-[#98A2B3] transition-colors hover:bg-[#F2F4F7] hover:text-[#0B0D12]"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </motion.div>
          );
        })}
      </AnimatePresence>
    </div>
  );
}
