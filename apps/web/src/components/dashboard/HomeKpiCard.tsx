"use client";

import { type KeyboardEvent, useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowUpRight,
  ChatCircleDots,
  EnvelopeSimple,
  Fire,
  PaperPlaneTilt,
} from "@phosphor-icons/react";
import { cn } from "@/lib/utils";

export interface HomeKpiSparkPoint {
  date: string;
  value: number;
}

const ICONS = {
  inbound: ChatCircleDots,
  sent: PaperPlaneTilt,
  email: EnvelopeSimple,
  hot: Fire,
} as const;

function formatUtcDayKey(dateKey: string): string {
  const parsed = new Date(`${dateKey}T12:00:00Z`);
  if (Number.isNaN(parsed.getTime())) return dateKey;
  return new Intl.DateTimeFormat(undefined, {
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  }).format(parsed);
}

export function HomeKpiCard({
  label,
  value,
  subtitle,
  series,
  icon,
  href,
}: {
  label: string;
  value: number;
  subtitle: string;
  series: HomeKpiSparkPoint[];
  icon: keyof typeof ICONS;
  href?: string;
}) {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  const Icon = ICONS[icon];
  const bars = series.slice(-14);
  const maxVal = Math.max(1, ...bars.map((b) => b.value));
  const activePoint = hoveredIdx !== null ? bars[hoveredIdx] : null;
  const activeText =
    activePoint && mounted
      ? `${formatUtcDayKey(activePoint.date)}: ${activePoint.value.toLocaleString("en-US")}`
      : undefined;

  const handleSparkKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (bars.length === 0) return;
    if (e.key === "ArrowLeft") {
      e.preventDefault();
      setHoveredIdx((prev) =>
        prev === null ? bars.length - 1 : Math.max(0, prev - 1)
      );
    } else if (e.key === "ArrowRight") {
      e.preventDefault();
      setHoveredIdx((prev) =>
        prev === null ? 0 : Math.min(bars.length - 1, prev + 1)
      );
    } else if (e.key === "Escape") {
      setHoveredIdx(null);
    }
  };

  return (
    <div className="group relative rounded-[20px] border border-[#E4E7EC]/90 bg-white p-5 shadow-[0_12px_32px_-18px_rgba(11,13,18,0.12),0_1px_2px_rgba(11,13,18,0.04)] transition-all duration-200 hover:-translate-y-0.5 hover:border-[#BFDBFE] hover:shadow-[0_18px_40px_-18px_rgba(29,78,216,0.18)]">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#F5F6F8] text-[#344054] transition-colors group-hover:bg-[#EFF6FF] group-hover:text-[#1D4ED8]">
            <Icon className="h-4 w-4" weight="regular" />
          </span>
          {href ? (
            <Link
              href={href}
              className="text-xs font-medium text-[#525866] after:absolute after:inset-0 after:rounded-2xl focus:outline-none focus-visible:after:ring-2 focus-visible:after:ring-[#1D4ED8]/40"
            >
              {label}
            </Link>
          ) : (
            <span className="text-xs font-medium text-[#525866]">{label}</span>
          )}
        </div>
        {href && (
          <ArrowUpRight
            aria-hidden="true"
            className="h-3.5 w-3.5 text-[#98A2B3] opacity-0 transition-all group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-[#1D4ED8] group-hover:opacity-100"
          />
        )}
      </div>

      <div className="mt-5 flex items-end justify-between gap-3">
        <div className="min-w-0">
          <p className="font-display text-[1.9rem] font-semibold leading-none tracking-[-0.03em] text-[#0B0D12] tabular-nums">
            {value.toLocaleString("en-US")}
          </p>
          <p
            suppressHydrationWarning
            aria-live="polite"
            className="mt-2 truncate text-[11px] font-medium text-[#667085] tabular-nums"
          >
            {activePoint && mounted
              ? `${formatUtcDayKey(activePoint.date)} · ${activePoint.value.toLocaleString("en-US")}`
              : subtitle}
          </p>
        </div>

        {/* Single keyboard-accessible sparkbar control layered above stretched link */}
        <div
          tabIndex={bars.length > 0 ? 0 : -1}
          role="slider"
          aria-label={`${label} activity over last ${bars.length} days`}
          aria-valuemin={0}
          aria-valuemax={Math.max(0, bars.length - 1)}
          aria-valuenow={hoveredIdx ?? Math.max(0, bars.length - 1)}
          aria-valuetext={activeText}
          onMouseLeave={() => setHoveredIdx(null)}
          onBlur={() => setHoveredIdx(null)}
          onKeyDown={handleSparkKeyDown}
          className="relative z-10 flex h-11 shrink-0 items-end gap-[3px] rounded-md px-0.5 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#1D4ED8]/40"
        >
          {bars.map((bar, idx) => {
            const isActive =
              hoveredIdx !== null ? hoveredIdx === idx : idx === bars.length - 1;
            const pct =
              bar.value > 0
                ? Math.max(18, Math.round((bar.value / maxVal) * 100))
                : 10;
            return (
              <span
                key={bar.date}
                aria-hidden="true"
                onMouseEnter={() => setHoveredIdx(idx)}
                className={cn(
                  "block w-[4px] rounded-full transition-all duration-150",
                  isActive
                    ? "bg-[#1D4ED8]"
                    : hoveredIdx !== null
                      ? "bg-[#E4E7EC]"
                      : bar.value > 0
                        ? "bg-[#CFD8E6]"
                        : "bg-[#EAECEF]"
                )}
                style={{ height: `${pct}%` }}
              />
            );
          })}
        </div>
      </div>
    </div>
  );
}
