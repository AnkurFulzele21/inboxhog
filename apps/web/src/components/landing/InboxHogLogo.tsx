"use client";

import { cn } from "@/lib/utils";

interface InboxHogLogoProps {
  size?: number;
  withWordmark?: boolean;
  inverted?: boolean;
  accentMark?: boolean;
  wordmarkClassName?: string;
  className?: string;
}

/**
 * Geometric InboxHog tray + folded hog-ear mark.
 * Crisp at 24px in the navbar and bold at 112px in the minimal footer.
 */
export function InboxHogLogo({
  size = 28,
  withWordmark = true,
  inverted = false,
  accentMark = false,
  wordmarkClassName,
  className,
}: InboxHogLogoProps) {
  const fill = accentMark
    ? "#1D4ED8"
    : inverted
      ? "#FFFFFF"
      : "#0B0D12";
  const cutout = inverted ? "#0F1117" : "#FFFFFF";

  return (
    <span className={cn("inline-flex items-center gap-2.5 select-none", className)}>
      <svg
        width={size}
        height={size}
        viewBox="0 0 28 28"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
        className="shrink-0"
      >
        <path
          d="M6.5 8.5L4.5 4.8L9.6 6.7C10.9 6.3 12.4 6 14 6C15.6 6 17.1 6.3 18.4 6.7L23.5 4.8L21.5 8.5C23.1 10.1 24 12.2 24 14.6V17.5C24 21.1 21.1 24 17.5 24H10.5C6.9 24 4 21.1 4 17.5V14.6C4 12.2 4.9 10.1 6.5 8.5Z"
          fill={fill}
        />
        <rect x="9.5" y="13.2" width="9" height="5.6" rx="2.8" fill={cutout} />
        <circle cx="12.2" cy="16" r="1.05" fill={fill} />
        <circle cx="15.8" cy="16" r="1.05" fill={fill} />
      </svg>
      {withWordmark && (
        <span
          className={cn(
            "text-[1.25rem] font-semibold tracking-[-0.03em]",
            inverted ? "text-white" : "text-[var(--color-text-primary)]",
            wordmarkClassName
          )}
        >
          InboxHog
        </span>
      )}
    </span>
  );
}
