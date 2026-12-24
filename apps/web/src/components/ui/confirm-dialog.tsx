"use client";

import { useCallback, useEffect, useId, useRef, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { GitMerge, Trash } from "@phosphor-icons/react";
import { cn } from "@/lib/utils";
import { isTopOverlay, popOverlay, pushOverlay } from "./overlay-stack";

export interface ConfirmDialogOptions {
  title: string;
  description?: string;
  confirmLabel?: string;
  cancelLabel?: string;
  tone?: "danger" | "primary";
}

interface PendingConfirm extends ConfirmDialogOptions {
  id: symbol;
  resolve: (confirmed: boolean) => void;
}

type ConfirmListener = (req: PendingConfirm) => void;

const EDITORIAL_EASE: [number, number, number, number] = [0.22, 1, 0.36, 1];
const listeners = new Set<ConfirmListener>();

export function confirmAction(options: ConfirmDialogOptions): Promise<boolean> {
  if (typeof window === "undefined" || listeners.size === 0) {
    return Promise.resolve(false);
  }
  return new Promise<boolean>((resolve) => {
    const req: PendingConfirm = {
      ...options,
      id: Symbol("confirm-dialog"),
      resolve,
    };
    const [listener] = listeners;
    listener?.(req);
  });
}

export function ConfirmDialogHost() {
  const prefersReducedMotion = useReducedMotion();
  const [queue, setQueue] = useState<PendingConfirm[]>([]);
  const active = queue[0] ?? null;
  const activeRef = useRef<PendingConfirm | null>(null);
  activeRef.current = active;

  const cancelBtnRef = useRef<HTMLButtonElement | null>(null);
  const titleId = useId();
  const descId = useId();

  const settle = useCallback((confirmed: boolean) => {
    setQueue((prev) => {
      const [current, ...rest] = prev;
      if (!current) return prev;
      current.resolve(confirmed);
      return rest;
    });
  }, []);

  useEffect(() => {
    const onRequest: ConfirmListener = (req) => {
      setQueue((prev) => [...prev, req]);
    };
    listeners.add(onRequest);
    return () => {
      listeners.delete(onRequest);
      setQueue((prev) => {
        for (const item of prev) item.resolve(false);
        return [];
      });
    };
  }, []);

  useEffect(() => {
    if (!active) return;
    const id = active.id;
    pushOverlay(id);

    const frame = window.requestAnimationFrame(() => {
      cancelBtnRef.current?.focus();
    });

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && isTopOverlay(id)) {
        e.preventDefault();
        settle(false);
      }
    };

    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.cancelAnimationFrame(frame);
      window.removeEventListener("keydown", onKeyDown);
      popOverlay(id);
    };
  }, [active, settle]);

  const tone = active?.tone ?? "danger";
  const isDanger = tone === "danger";
  const Icon = isDanger ? Trash : GitMerge;

  return (
    <AnimatePresence>
      {active ? (
        <div
          key={active.id.toString()}
          className="fixed inset-0 z-[80] flex items-center justify-center p-4"
          role="alertdialog"
          aria-modal="true"
          aria-labelledby={titleId}
          aria-describedby={active.description ? descId : undefined}
        >
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: prefersReducedMotion ? 0 : 0.16, ease: "easeOut" }}
            onClick={() => settle(false)}
            className="absolute inset-0 bg-[#0B0D12]/28 backdrop-blur-[3px]"
          />

          <motion.div
            initial={
              prefersReducedMotion
                ? { opacity: 0 }
                : { opacity: 0, scale: 0.96, y: 8 }
            }
            animate={
              prefersReducedMotion
                ? { opacity: 1 }
                : { opacity: 1, scale: 1, y: 0 }
            }
            exit={
              prefersReducedMotion
                ? { opacity: 0 }
                : { opacity: 0, scale: 0.97, y: 4 }
            }
            transition={
              prefersReducedMotion
                ? { duration: 0.1 }
                : { duration: 0.2, ease: EDITORIAL_EASE }
            }
            className="relative z-10 w-full max-w-[420px] rounded-[24px] border border-[#E4E7EC] bg-white p-6 shadow-[0_24px_64px_rgba(11,13,18,0.16)]"
          >
            <div className="flex items-start gap-4">
              <span
                className={cn(
                  "flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl",
                  isDanger
                    ? "bg-[#FEF3F2] text-[#B42318]"
                    : "bg-[#EFF6FF] text-[#1D4ED8]"
                )}
              >
                <Icon className="h-5 w-5" weight="fill" aria-hidden="true" />
              </span>

              <div className="min-w-0 flex-1 pt-0.5">
                <h2
                  id={titleId}
                  className="font-display text-[17px] font-semibold leading-snug tracking-[-0.02em] text-[#0B0D12]"
                >
                  {active.title}
                </h2>
                {active.description ? (
                  <p
                    id={descId}
                    className="mt-1.5 text-[13.5px] leading-relaxed text-[#525866]"
                  >
                    {active.description}
                  </p>
                ) : null}
              </div>
            </div>

            <div className="mt-6 flex items-center justify-end gap-2.5">
              <button
                ref={cancelBtnRef}
                type="button"
                onClick={() => settle(false)}
                className="inline-flex h-10 items-center justify-center rounded-full border border-[#E4E7EC] bg-white px-4 text-[13.5px] font-medium text-[#344054] transition-colors hover:bg-[#F8F9FB] hover:text-[#0B0D12] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1D4ED8]"
              >
                {active.cancelLabel || "Cancel"}
              </button>
              <button
                type="button"
                onClick={() => settle(true)}
                className={cn(
                  "inline-flex h-10 items-center justify-center rounded-full px-5 text-[13.5px] font-semibold text-white transition-colors focus-visible:outline-2 focus-visible:outline-offset-2",
                  isDanger
                    ? "bg-[#B42318] shadow-[0_6px_16px_rgba(180,35,24,0.20)] hover:bg-[#912018] focus-visible:outline-[#B42318]"
                    : "bg-[#1D4ED8] shadow-[0_6px_16px_rgba(29,78,216,0.20)] hover:bg-[#1E40AF] focus-visible:outline-[#1D4ED8]"
                )}
              >
                {active.confirmLabel || (isDanger ? "Delete" : "Confirm")}
              </button>
            </div>
          </motion.div>
        </div>
      ) : null}
    </AnimatePresence>
  );
}
