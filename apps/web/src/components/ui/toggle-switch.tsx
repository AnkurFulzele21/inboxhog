"use client";

import { motion, useReducedMotion } from "motion/react";
import { cn } from "@/lib/utils";

export function ToggleSwitch({
  checked,
  onChange,
  disabled = false,
  ariaLabel,
  size = "md",
}: {
  checked: boolean;
  onChange: (next: boolean) => void;
  disabled?: boolean;
  ariaLabel: string;
  size?: "sm" | "md";
}) {
  const prefersReducedMotion = useReducedMotion();
  const isSm = size === "sm";

  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={ariaLabel}
      disabled={disabled}
      onClick={(e) => {
        e.stopPropagation();
        if (!disabled) onChange(!checked);
      }}
      className={cn(
        "relative inline-flex shrink-0 cursor-pointer items-center rounded-full transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1D4ED8]/40 focus-visible:ring-offset-1 disabled:cursor-not-allowed disabled:opacity-45",
        isSm ? "h-5 w-9" : "h-6 w-10",
        checked ? "bg-[#1D4ED8]" : "bg-[#E4E7EC]"
      )}
    >
      <motion.span
        layout
        transition={
          prefersReducedMotion
            ? { duration: 0 }
            : { type: "spring", stiffness: 520, damping: 36 }
        }
        className={cn(
          "pointer-events-none block rounded-full bg-white shadow-[0_1px_2px_rgba(11,13,18,0.16)]",
          isSm ? "h-3.5 w-3.5" : "h-4.5 w-4.5",
          checked ? (isSm ? "translate-x-[18px]" : "translate-x-[19px]") : "translate-x-[3px]"
        )}
      />
    </button>
  );
}
