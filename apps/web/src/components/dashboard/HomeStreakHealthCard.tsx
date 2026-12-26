"use client";

import { type KeyboardEvent, useEffect, useState } from "react";
import Link from "next/link";
import {
  CheckCircle,
  Fire,
  PlayCircle,
  WarningCircle,
} from "@phosphor-icons/react";
import { cn } from "@/lib/utils";
import { openDashboardTourModal } from "./DashboardNotifications";
import type { OverviewDailyPoint } from "./HomeVelocityCard";

function getUtcDayShort(dateKey: string): string {
  const d = new Date(`${dateKey}T12:00:00Z`);
  if (Number.isNaN(d.getTime())) return "•";
  return new Intl.DateTimeFormat("en-US", {
    weekday: "narrow",
    timeZone: "UTC",
  }).format(d);
}

function getUtcDateLabel(dateKey: string): string {
  const d = new Date(`${dateKey}T12:00:00Z`);
  if (Number.isNaN(d.getTime())) return dateKey;
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  }).format(d);
}

export function HomeStreakHealthCard({
  dailySeries,
  failedPosts,
  hasAccount,
  accountsNeedingReconnect = 0,
}: {
  dailySeries: OverviewDailyPoint[];
  failedPosts: number;
  hasAccount: boolean;
  accountsNeedingReconnect?: number;
}) {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  const last7 = dailySeries.slice(-7).map((d) => ({
    date: d.date,
    total: d.inbound + d.dmsSent,
  }));
  const maxVal = Math.max(1, ...last7.map((d) => d.total));
  const total7d = last7.reduce((sum, d) => sum + d.total, 0);

  // Real consecutive active-day streak (inbound + outbound activity > 0)
  let streakDays = 0;
  for (let i = dailySeries.length - 1; i >= 0; i--) {
    const pt = dailySeries[i];
    if (pt && pt.inbound + pt.dmsSent > 0) {
      streakDays += 1;
    } else if (i < dailySeries.length - 1) {
      // Allow today (last index) to be 0 without breaking yesterday's active streak
      break;
    }
  }

  const healthy = hasAccount && failedPosts === 0 && accountsNeedingReconnect === 0;

  const handleKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (last7.length === 0) return;
    if (e.key === "ArrowLeft") {
      e.preventDefault();
      setHoveredIdx((prev) =>
        prev === null ? last7.length - 1 : Math.max(0, prev - 1)
      );
    } else if (e.key === "ArrowRight") {
      e.preventDefault();
      setHoveredIdx((prev) =>
        prev === null ? 0 : Math.min(last7.length - 1, prev + 1)
      );
    } else if (e.key === "Escape") {
      setHoveredIdx(null);
    }
  };

  return (
    <section className="rounded-[20px] border border-[#E4E7EC]/90 bg-white p-5 shadow-[0_12px_32px_-18px_rgba(11,13,18,0.12),0_1px_2px_rgba(11,13,18,0.04)] transition-shadow duration-200 hover:shadow-[0_18px_40px_-18px_rgba(29,78,216,0.14)]">
      <div className="flex items-start justify-between gap-3">
        <div>
          <div className="flex items-center gap-1.5 text-xs font-medium text-[#525866]">
            <Fire className="h-3.5 w-3.5 text-[#1D4ED8]" weight="fill" />
            <span>7-day activity streak</span>
          </div>
          <p className="font-display mt-1.5 text-2xl font-semibold tracking-[-0.03em] text-[#0B0D12] tabular-nums">
            {streakDays} {streakDays === 1 ? "day" : "days"}
            <span className="ml-2 text-xs font-medium text-[#667085]">
              · {total7d.toLocaleString("en-US")} events
            </span>
          </p>
        </div>

        <button
          type="button"
          onClick={() => openDashboardTourModal()}
          className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-full border border-[#DBEAFE] bg-[#EFF6FF] px-3 text-[11px] font-semibold text-[#1D4ED8] transition-all hover:bg-[#1D4ED8] hover:text-white active:scale-[0.97]"
        >
          <PlayCircle className="h-3.5 w-3.5" weight="fill" />
          Tour
        </button>
      </div>

      {/* Tactile 7-Day Vertical Pill Bars */}
      <div
        tabIndex={0}
        role="slider"
        aria-label="Workspace activity over the last 7 days"
        aria-valuemin={0}
        aria-valuemax={Math.max(0, last7.length - 1)}
        aria-valuenow={hoveredIdx ?? Math.max(0, last7.length - 1)}
        aria-valuetext={
          hoveredIdx !== null && last7[hoveredIdx] && mounted
            ? `${getUtcDateLabel(last7[hoveredIdx].date)}: ${last7[hoveredIdx].total} events`
            : `${streakDays}-day streak, ${total7d} events in 7 days`
        }
        onMouseLeave={() => setHoveredIdx(null)}
        onBlur={() => setHoveredIdx(null)}
        onKeyDown={handleKeyDown}
        className="mt-5 grid grid-cols-7 gap-2 rounded-xl focus:outline-none focus-visible:ring-2 focus-visible:ring-[#1D4ED8]/35"
      >
        {last7.map((day, idx) => {
          const active = hoveredIdx === idx;
          const isToday = idx === last7.length - 1;
          const pct =
            day.total > 0 ? Math.max(24, Math.round((day.total / maxVal) * 100)) : 14;
          return (
            <div
              key={day.date}
              onMouseEnter={() => setHoveredIdx(idx)}
              className="relative flex flex-col items-center gap-1.5 pt-6"
            >
              {active && mounted && (
                <span className="pointer-events-none absolute top-0 z-10 whitespace-nowrap rounded-full bg-[#0B0D12] px-2 py-0.5 text-[10px] font-semibold text-white shadow-[0_6px_14px_-6px_rgba(11,13,18,0.4)] tabular-nums">
                  {day.total}
                </span>
              )}
              <div className="flex h-14 w-full items-end justify-center">
                <span
                  aria-hidden="true"
                  className={cn(
                    "block w-full max-w-[26px] rounded-full transition-all duration-150",
                    active
                      ? "bg-[#1D4ED8]"
                      : day.total > 0
                        ? isToday
                          ? "bg-[#1D4ED8]"
                          : "bg-[#BFDBFE]"
                        : "bg-[#EEF2F6]"
                  )}
                  style={{ height: `${pct}%` }}
                />
              </div>
              <span
                suppressHydrationWarning
                className={cn(
                  "text-[11px] font-medium",
                  active || isToday ? "font-semibold text-[#0B0D12]" : "text-[#667085]"
                )}
              >
                {mounted ? getUtcDayShort(day.date) : "•"}
              </span>
            </div>
          );
        })}
      </div>

      {/* Live Delivery Health Strip */}
      <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-[#F2F4F7] pt-3.5 text-xs">
        <div className="flex items-center gap-1.5 font-medium text-[#344054]">
          {healthy ? (
            <CheckCircle className="h-4 w-4 text-[#1D4ED8]" weight="fill" />
          ) : (
            <WarningCircle className="h-4 w-4 text-[#B42318]" weight="fill" />
          )}
          <span>
            {!hasAccount
              ? "Waiting for Instagram link"
              : failedPosts > 0
                ? `${failedPosts} failed Reel${failedPosts === 1 ? "" : "s"}`
                : accountsNeedingReconnect > 0
                  ? `${accountsNeedingReconnect} token needs refresh`
                  : "All automations & Reels healthy"}
          </span>
        </div>

        <Link
          href={
            failedPosts > 0
              ? "/dashboard/schedule?tab=calendar"
              : !hasAccount || accountsNeedingReconnect > 0
                ? "/dashboard/accounts"
                : "/dashboard/schedule?tab=calendar"
          }
          className="text-[11px] font-semibold text-[#1D4ED8] hover:underline"
        >
          {failedPosts > 0 ? "Retry →" : accountsNeedingReconnect > 0 ? "Fix →" : "Calendar →"}
        </Link>
      </div>
    </section>
  );
}
