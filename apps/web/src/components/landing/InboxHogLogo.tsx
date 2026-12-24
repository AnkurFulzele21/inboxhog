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
 * Geometric InboxHog royal-cobalt rounded-square brand mark + crisp white hog icon.
 * Uses Ankur's signature cobalt tile by default; switches to flat white on dark footers (`inverted`).
 */
export function InboxHogLogo({
  size = 28,
  withWordmark = true,
  inverted = false,
  accentMark = false,
  wordmarkClassName,
  className,
}: InboxHogLogoProps) {
  const showCobaltTile = !inverted;
  const tileFill = accentMark ? "#1D4ED8" : "#0039D7";
  const hogFill = "#FFFFFF";
  const snoutCutout = showCobaltTile ? tileFill : "#0F1117";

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
        {showCobaltTile ? (
          <>
            <rect width="28" height="28" rx="7.5" fill={tileFill} />
            <g transform="translate(2.5 2.2) scale(0.82)">
              <path
                d="M6.5 8.5L4.5 4.8L9.6 6.7C10.9 6.3 12.4 6 14 6C15.6 6 17.1 6.3 18.4 6.7L23.5 4.8L21.5 8.5C23.1 10.1 24 12.2 24 14.6V17.5C24 21.1 21.1 24 17.5 24H10.5C6.9 24 4 21.1 4 17.5V14.6C4 12.2 4.9 10.1 6.5 8.5Z"
                fill={hogFill}
              />
              <rect x="9.5" y="13.2" width="9" height="5.6" rx="2.8" fill={snoutCutout} />
              <circle cx="12.2" cy="16" r="1.05" fill={hogFill} />
              <circle cx="15.8" cy="16" r="1.05" fill={hogFill} />
            </g>
          </>
        ) : (
          <>
            <path
              d="M6.5 8.5L4.5 4.8L9.6 6.7C10.9 6.3 12.4 6 14 6C15.6 6 17.1 6.3 18.4 6.7L23.5 4.8L21.5 8.5C23.1 10.1 24 12.2 24 14.6V17.5C24 21.1 21.1 24 17.5 24H10.5C6.9 24 4 21.1 4 17.5V14.6C4 12.2 4.9 10.1 6.5 8.5Z"
              fill={hogFill}
            />
            <rect x="9.5" y="13.2" width="9" height="5.6" rx="2.8" fill={snoutCutout} />
            <circle cx="12.2" cy="16" r="1.05" fill={hogFill} />
            <circle cx="15.8" cy="16" r="1.05" fill={hogFill} />
          </>
        )}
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
