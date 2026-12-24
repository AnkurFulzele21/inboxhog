"use client";

import { useEffect, useRef } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { X } from "@phosphor-icons/react";
import { cn } from "@/lib/utils";
import { isTopOverlay, popOverlay, pushOverlay } from "./overlay-stack";

const EDITORIAL_EASE: [number, number, number, number] = [0.22, 1, 0.36, 1];

export function DialogModal({
  open,
  onClose,
  title,
  subtitle,
  maxWidthClass = "max-w-md",
  children,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  maxWidthClass?: string;
  children: React.ReactNode;
}) {
  const prefersReducedMotion = useReducedMotion();
  const overlayIdRef = useRef(Symbol("dialog-modal"));
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    if (!open) return;
    const id = overlayIdRef.current;
    pushOverlay(id);
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && isTopOverlay(id)) {
        onCloseRef.current();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      popOverlay(id);
    };
  }, [open]);

  return (
    <AnimatePresence>
      {open ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label={title}
        >
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: prefersReducedMotion ? 0 : 0.18, ease: "easeOut" }}
            onClick={onClose}
            className="absolute inset-0 bg-[#0B0D12]/24 backdrop-blur-[2px]"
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
                : { duration: 0.24, ease: EDITORIAL_EASE }
            }
            className={cn(
              "relative z-10 w-full overflow-hidden rounded-[22px] border border-[#EAECEF] bg-white shadow-[0_24px_64px_rgba(11,13,18,0.12)]",
              maxWidthClass
            )}
          >
            <header className="flex items-start justify-between gap-4 border-b border-[#F2F4F7] px-6 py-4">
              <div className="min-w-0">
                <h2 className="font-display text-base font-semibold tracking-[-0.02em] text-[#0B0D12]">
                  {title}
                </h2>
                {subtitle ? (
                  <p className="mt-0.5 text-xs text-[#667085]">{subtitle}</p>
                ) : null}
              </div>
              <button
                type="button"
                aria-label={`Close ${title}`}
                onClick={onClose}
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-[#667085] transition-colors hover:bg-[#F2F4F7] hover:text-[#0B0D12]"
              >
                <X className="h-4 w-4" />
              </button>
            </header>
            <div className="max-h-[78vh] overflow-y-auto px-6 py-5">
              {children}
            </div>
          </motion.div>
        </div>
      ) : null}
    </AnimatePresence>
  );
}
