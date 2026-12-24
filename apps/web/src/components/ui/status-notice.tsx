"use client";

import { motion, useReducedMotion } from "motion/react";
import { CheckCircle, Info, WarningCircle, X } from "@phosphor-icons/react";
import { cn } from "@/lib/utils";

export type StatusNoticeTone = "error" | "success" | "info" | "neutral";

/**
 * Editorial monochrome + single-cobalt status card used across auth, OAuth
 * consent, and dashboard flows — replaces washed-out pink/green/yellow boxes.
 */
export function StatusNotice({
  tone = "neutral",
  title,
  message,
  onDismiss,
  className,
}: {
  tone?: StatusNoticeTone;
  title?: string;
  message: string;
  onDismiss?: () => void;
  className?: string;
}) {
  const prefersReducedMotion = useReducedMotion();
  const isError = tone === "error";

  const iconBg =
    tone === "error"
      ? "bg-[#F8F9FB] text-[#B42318]"
      : tone === "success" || tone === "info"
        ? "bg-[#EFF6FF] text-[#1D4ED8]"
        : "bg-[#F5F6F8] text-[#525866]";

  const Icon =
    tone === "error"
      ? WarningCircle
      : tone === "success"
        ? CheckCircle
        : Info;

  return (
    <motion.div
      role={isError ? "alert" : "status"}
      aria-live={isError ? "assertive" : "polite"}
      initial={prefersReducedMotion ? false : { opacity: 0, y: 4 }}
      animate={{ opacity: 1, y: 0 }}
      transition={
        prefersReducedMotion
          ? { duration: 0 }
          : { duration: 0.18, ease: [0.22, 1, 0.36, 1] }
      }
      className={cn(
        "flex items-start gap-3 rounded-2xl border border-[#E4E7EC] bg-white px-4 py-3 text-left shadow-[0_6px_20px_rgba(11,13,18,0.05)]",
        className
      )}
    >
      <span
        className={cn(
          "mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full",
          iconBg
        )}
      >
        <Icon className="h-4 w-4" weight="fill" aria-hidden="true" />
      </span>
      <div className="min-w-0 flex-1 text-xs leading-relaxed">
        {title ? (
          <p className="font-display font-semibold text-[#0B0D12]">{title}</p>
        ) : null}
        <p className={cn(title ? "mt-0.5 text-[#525866]" : "font-medium text-[#0B0D12]")}>
          {message}
        </p>
      </div>
      {onDismiss ? (
        <button
          type="button"
          onClick={onDismiss}
          aria-label="Dismiss message"
          className="-mr-1 -mt-0.5 inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[#667085] transition-colors hover:bg-[#F5F6F8] hover:text-[#0B0D12] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1D4ED8]"
        >
          <X className="h-3.5 w-3.5" weight="bold" />
        </button>
      ) : null}
    </motion.div>
  );
}
