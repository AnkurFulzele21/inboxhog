"use client";

import { useEffect, useRef } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { X } from "@phosphor-icons/react";
import { cn } from "@/lib/utils";
import { isTopOverlay, popOverlay, pushOverlay } from "./overlay-stack";

const EDITORIAL_EASE: [number, number, number, number] = [0.22, 1, 0.36, 1];

export function SlideOver({
  open,
  onClose,
  title,
  subtitle,
  widthClass = "max-w-lg",
  footer,
  children,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  widthClass?: string;
  footer?: React.ReactNode;
  children: React.ReactNode;
}) {
  const prefersReducedMotion = useReducedMotion();
  const overlayIdRef = useRef(Symbol("slide-over"));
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
          className="fixed inset-0 z-50 flex justify-end sm:p-3"
          role="dialog"
          aria-modal="true"
          aria-label={title}
        >
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: prefersReducedMotion ? 0 : 0.2, ease: "easeOut" }}
            onClick={onClose}
            className="absolute inset-0 bg-[#0B0D12]/20 backdrop-blur-[2px]"
          />
          <motion.div
            initial={prefersReducedMotion ? { opacity: 0 } : { x: "100%" }}
            animate={prefersReducedMotion ? { opacity: 1 } : { x: 0 }}
            exit={prefersReducedMotion ? { opacity: 0 } : { x: "100%" }}
            transition={
              prefersReducedMotion
                ? { duration: 0.12 }
                : { duration: 0.34, ease: EDITORIAL_EASE }
            }
            className={cn(
              "relative z-10 flex h-full w-full flex-col overflow-hidden border-l border-[#EAECEF] bg-white shadow-[-16px_0_48px_rgba(11,13,18,0.08)] sm:rounded-[24px] sm:border sm:border-[#E4E7EC] sm:shadow-[0_24px_64px_-16px_rgba(11,13,18,0.18)]",
              widthClass
            )}
          >
            <header className="flex shrink-0 items-start justify-between gap-4 border-b border-[#EAECEF] px-6 py-4">
              <div className="min-w-0">
                <h2 className="font-display truncate text-base font-semibold tracking-[-0.02em] text-[#0B0D12]">
                  {title}
                </h2>
                {subtitle ? (
                  <p className="mt-0.5 truncate text-xs text-[#667085]">
                    {subtitle}
                  </p>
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

            <div className="min-h-0 flex-1 overflow-y-auto px-6 py-5">
              {children}
            </div>

            {footer ? (
              <footer className="shrink-0 border-t border-[#EAECEF] bg-[#FAFAFB] px-6 py-3.5">
                {footer}
              </footer>
            ) : null}
          </motion.div>
        </div>
      ) : null}
    </AnimatePresence>
  );
}
