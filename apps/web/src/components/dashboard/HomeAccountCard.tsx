"use client";

import { type KeyboardEvent, useEffect, useState } from "react";
import Link from "next/link";
import { ArrowRight, InstagramLogo } from "@phosphor-icons/react";
import { cn } from "@/lib/utils";
import { openConnectInstagramModal } from "./DashboardNotifications";

export interface HomeAccountItem {
  id: string;
  handle: string;
  token_expires_at: string | null;
}

function getRelativeDayLabel(idx: number, length: number): string {
  const back = length - 1 - idx;
  if (back <= 0) return "today";
  if (back === 1) return "yesterday";
  return `${back}d ago`;
}

function getExpiryStatus(
  tokenExpiresAt: string | null,
  nowMs: number | null
): { label: string; warn: boolean } {
  if (!tokenExpiresAt || nowMs === null) {
    return { label: "Active · Auto-refreshing", warn: false };
  }
  const expMs = new Date(tokenExpiresAt).getTime();
  if (Number.isNaN(expMs)) {
    return { label: "Active · Auto-refreshing", warn: false };
  }
  const daysLeft = Math.ceil((expMs - nowMs) / (24 * 60 * 60 * 1000));
  if (daysLeft <= 0) {
    return { label: "Reconnect required", warn: true };
  }
  if (daysLeft <= 7) {
    return { label: `Expires in ${daysLeft}d`, warn: true };
  }
  return { label: "Active · Auto-refreshing", warn: false };
}

function AccountRow({
  account,
  activity,
  nowMs,
}: {
  account: HomeAccountItem;
  activity: number[];
  nowMs: number | null;
}) {
  const [hoveredDay, setHoveredDay] = useState<number | null>(null);
  const cleanHandle = account.handle.replace(/^@+/, "").trim() || "instagram";
  const bars = activity.length === 14 ? activity : new Array<number>(14).fill(0);
  const maxBar = Math.max(1, ...bars);
  const totalDms = bars.reduce((sum, n) => sum + n, 0);
  const expiry = getExpiryStatus(account.token_expires_at, nowMs);

  return (
    <div className="rounded-xl border border-[#EAECEF] bg-[#FAFAFB] p-3.5 transition-colors hover:border-[#D0D5DD] hover:bg-white">
      <div className="flex items-center gap-3">
        <div className="relative shrink-0">
          <span className="flex h-10 w-10 items-center justify-center rounded-full bg-[#0B0D12] text-xs font-semibold text-white">
            {cleanHandle.slice(0, 2).toUpperCase()}
          </span>
          <span
            aria-hidden="true"
            className="absolute -bottom-0.5 -right-0.5 flex h-4.5 w-4.5 items-center justify-center overflow-hidden rounded-full bg-white ring-2 ring-[#FAFAFB]"
          >
            <img
              src="/logos/instagram.webp"
              alt="Instagram"
              className="h-3.5 w-3.5 rounded-[4px] object-cover"
            />
          </span>
        </div>

        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-semibold text-[#0B0D12]">
            @{cleanHandle}
          </p>
          <p
            suppressHydrationWarning
            className={cn(
              "truncate text-[11px] font-medium",
              expiry.warn ? "text-[#B42318]" : "text-[#667085]"
            )}
          >
            {expiry.label}
          </p>
        </div>

        {expiry.warn && (
          <button
            type="button"
            onClick={() =>
              openConnectInstagramModal({
                returnTo: "/dashboard",
                handleToReconnect: cleanHandle,
              })
            }
            className="shrink-0 rounded-full border border-[#EAECEF] bg-white px-2.5 py-1 text-[11px] font-semibold text-[#1D4ED8] hover:border-[#1D4ED8]"
          >
            Reconnect
          </button>
        )}
      </div>

      {/* 14-day DM sparkbars */}
      <div className="mt-3 flex h-6 items-center justify-between gap-3">
        <span
          aria-live="polite"
          className="truncate text-[11px] font-medium text-[#667085] tabular-nums"
        >
          {hoveredDay !== null
            ? `${bars[hoveredDay] ?? 0} DM${bars[hoveredDay] === 1 ? "" : "s"} · ${getRelativeDayLabel(hoveredDay, bars.length)}`
            : `${totalDms} DM${totalDms === 1 ? "" : "s"} in 14 days`}
        </span>

        <div
          tabIndex={0}
          role="slider"
          aria-label={`DM activity for @${cleanHandle} over 14 days`}
          aria-valuemin={0}
          aria-valuemax={bars.length - 1}
          aria-valuenow={hoveredDay ?? bars.length - 1}
          aria-valuetext={
            hoveredDay !== null
              ? `${getRelativeDayLabel(hoveredDay, bars.length)}: ${bars[hoveredDay] ?? 0} DMs`
              : `${totalDms} DMs in 14 days`
          }
          onMouseLeave={() => setHoveredDay(null)}
          onBlur={() => setHoveredDay(null)}
          onKeyDown={(e: KeyboardEvent<HTMLDivElement>) => {
            if (e.key === "ArrowLeft") {
              e.preventDefault();
              setHoveredDay((prev) =>
                prev === null ? bars.length - 1 : Math.max(0, prev - 1)
              );
            } else if (e.key === "ArrowRight") {
              e.preventDefault();
              setHoveredDay((prev) =>
                prev === null ? 0 : Math.min(bars.length - 1, prev + 1)
              );
            } else if (e.key === "Escape") {
              setHoveredDay(null);
            }
          }}
          className="flex h-5 shrink-0 items-end gap-[3px] rounded-md px-0.5 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#1D4ED8]/40"
        >
          {bars.map((count, idx) => {
            const active =
              hoveredDay !== null ? hoveredDay === idx : idx === bars.length - 1;
            const pct =
              count > 0 ? Math.max(22, Math.round((count / maxBar) * 100)) : 14;
            return (
              <span
                key={idx}
                aria-hidden="true"
                onMouseEnter={() => setHoveredDay(idx)}
                className={cn(
                  "block w-[4px] rounded-full transition-all duration-150",
                  active
                    ? "bg-[#1D4ED8]"
                    : hoveredDay !== null
                      ? "bg-[#E4E7EC]"
                      : count > 0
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

export function HomeAccountCard({
  accounts,
  accountActivity,
}: {
  accounts: HomeAccountItem[];
  accountActivity: Record<string, number[]>;
}) {
  const [nowMs, setNowMs] = useState<number | null>(null);

  useEffect(() => {
    setNowMs(Date.now());
  }, []);

  return (
    <section className="rounded-[20px] border border-[#E4E7EC]/90 bg-white p-5 shadow-[0_12px_32px_-18px_rgba(11,13,18,0.12),0_1px_2px_rgba(11,13,18,0.04)] transition-shadow duration-200 hover:shadow-[0_18px_40px_-18px_rgba(29,78,216,0.14)]">
      <div className="flex items-center justify-between pb-3.5">
        <h2 className="font-display text-sm font-semibold text-[#0B0D12]">
          Connected accounts
        </h2>
        <Link
          href="/dashboard/accounts"
          className="text-xs font-medium text-[#1D4ED8] hover:underline"
        >
          Manage all
        </Link>
      </div>

      {accounts.length === 0 ? (
        <div className="flex flex-col items-center rounded-xl border border-dashed border-[#D0D5DD] bg-[#FAFAFB] px-4 py-6 text-center">
          <span className="flex h-10 w-10 items-center justify-center rounded-full bg-white text-[#1D4ED8] shadow-[0_1px_3px_rgba(11,13,18,0.08)]">
            <InstagramLogo className="h-5 w-5" weight="regular" />
          </span>
          <p className="mt-3 text-xs font-semibold text-[#0B0D12]">
            No Instagram account connected
          </p>
          <p className="mt-1 text-[11px] text-[#667085]">
            Connect your creator account to start auto-replying to Reels.
          </p>
          <button
            type="button"
            onClick={() => openConnectInstagramModal({ returnTo: "/dashboard" })}
            className="mt-4 inline-flex h-8 items-center gap-1.5 rounded-full bg-[#1D4ED8] px-4 text-xs font-semibold text-white transition-colors hover:bg-[#1E40AF]"
          >
            Connect Instagram
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>
      ) : (
        <div className="space-y-2.5">
          {accounts.slice(0, 3).map((account) => (
            <AccountRow
              key={account.id}
              account={account}
              activity={accountActivity[account.id] ?? []}
              nowMs={nowMs}
            />
          ))}
        </div>
      )}
    </section>
  );
}
