"use client";

import { useEffect, useMemo, useState } from "react";
import {
  CaretLeft,
  CaretRight,
  Plus,
  WarningCircle,
  X,
} from "@phosphor-icons/react";
import { cn } from "@/lib/utils";
import type { StudioPlaybook, StudioPost } from "./SchedulePlaybookStudio";

const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"] as const;

const UTC_TIME_ONLY = new Intl.DateTimeFormat("en-US", {
  timeZone: "UTC",
  hour: "numeric",
  minute: "2-digit",
});

const UTC_MONTH_YEAR = new Intl.DateTimeFormat("en-US", {
  timeZone: "UTC",
  month: "long",
  year: "numeric",
});

const UTC_SHORT_DATE = new Intl.DateTimeFormat("en-US", {
  timeZone: "UTC",
  month: "short",
  day: "numeric",
});

function dayKeyUtc(date: Date): string {
  const y = date.getUTCFullYear();
  const m = String(date.getUTCMonth() + 1).padStart(2, "0");
  const d = String(date.getUTCDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function statusStyle(status: string): {
  dot: string;
  pill: string;
  label: string;
} {
  switch (status) {
    case "published":
      return {
        dot: "bg-[#1D4ED8]",
        pill: "border-[#DBEAFE] bg-[#EFF6FF] text-[#1D4ED8] hover:bg-[#DBEAFE]",
        label: "Published",
      };
    case "failed":
      return {
        dot: "bg-red-500",
        pill: "border-red-200 bg-red-50 text-red-800 hover:bg-red-100",
        label: "Failed",
      };
    case "publishing":
      return {
        dot: "bg-[#0B0D12]",
        pill: "border-[#EAECEF] bg-[#F5F6F8] text-[#0B0D12] hover:bg-[#EAECEF]",
        label: "Publishing",
      };
    default:
      return {
        dot: "bg-[#1D4ED8]",
        pill: "border-[#BFDBFE] bg-[#EFF6FF] text-[#1E40AF] hover:bg-[#DBEAFE]",
        label: "Scheduled",
      };
  }
}

export function VisualCalendarView({
  posts,
  playbooks,
  onSelectDate,
}: {
  posts: StudioPost[];
  playbooks: StudioPlaybook[];
  onSelectDate: (isoDate: string) => void;
}) {
  const [viewMode, setViewMode] = useState<"month" | "week">("month");
  const [cursor, setCursor] = useState<Date>(() => {
    const now = new Date();
    return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
  });
  const [activePost, setActivePost] = useState<StudioPost | null>(null);

  useEffect(() => {
    if (!activePost) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setActivePost(null);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [activePost]);

  const todayKey = useMemo(() => dayKeyUtc(new Date()), []);
  const playbookMap = useMemo(
    () => new Map(playbooks.map((p) => [p.id, p])),
    [playbooks]
  );

  const postsByDay = useMemo(() => {
    const map = new Map<string, StudioPost[]>();
    for (const post of posts) {
      const d = new Date(post.scheduled_for);
      if (Number.isNaN(d.getTime())) continue;
      const key = dayKeyUtc(d);
      const list = map.get(key) ?? [];
      list.push(post);
      map.set(key, list);
    }
    for (const list of map.values()) {
      list.sort(
        (a, b) =>
          new Date(a.scheduled_for).getTime() - new Date(b.scheduled_for).getTime()
      );
    }
    return map;
  }, [posts]);

  const cells = useMemo(() => {
    if (viewMode === "week") {
      const start = new Date(cursor);
      start.setUTCDate(start.getUTCDate() - start.getUTCDay());
      return Array.from({ length: 7 }, (_, i) => {
        const d = new Date(start);
        d.setUTCDate(start.getUTCDate() + i);
        return { date: d, inCurrentMonth: true };
      });
    }

    const firstOfMonth = new Date(
      Date.UTC(cursor.getUTCFullYear(), cursor.getUTCMonth(), 1)
    );
    const gridStart = new Date(firstOfMonth);
    gridStart.setUTCDate(1 - firstOfMonth.getUTCDay());

    return Array.from({ length: 42 }, (_, i) => {
      const d = new Date(gridStart);
      d.setUTCDate(gridStart.getUTCDate() + i);
      return {
        date: d,
        inCurrentMonth: d.getUTCMonth() === cursor.getUTCMonth(),
      };
    });
  }, [cursor, viewMode]);

  const shiftPeriod = (dir: -1 | 1) => {
    const next = new Date(cursor);
    if (viewMode === "week") {
      next.setUTCDate(next.getUTCDate() + dir * 7);
    } else {
      next.setUTCMonth(next.getUTCMonth() + dir);
    }
    setCursor(next);
  };

  const resetToday = () => {
    const now = new Date();
    setCursor(new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate())));
  };

  const headerTitle =
    viewMode === "month"
      ? UTC_MONTH_YEAR.format(cursor)
      : `Week of ${UTC_SHORT_DATE.format(cells[0].date)} – ${UTC_SHORT_DATE.format(cells[6].date)}`;

  return (
    <div className="space-y-4">
      <div className="overflow-hidden rounded-[22px] border border-[#E4E7EC] bg-white shadow-[0_1px_3px_rgba(16,24,40,0.04)]">
        {/* Calendar Toolbar */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E4E7EC] px-5 py-4">
          <div className="flex items-center gap-2.5">
            <h2
              suppressHydrationWarning
              className="font-display text-lg font-semibold tracking-[-0.02em] text-[#0B0D12]"
            >
              {headerTitle}
            </h2>
            <div className="flex items-center gap-1 rounded-full border border-[#E4E7EC] bg-[#F8F9FB] p-0.5">
              <button
                type="button"
                aria-label="Previous period"
                onClick={() => shiftPeriod(-1)}
                className="flex h-7 w-7 items-center justify-center rounded-full text-[#475467] transition-colors hover:bg-white hover:text-[#0B0D12]"
              >
                <CaretLeft className="h-3.5 w-3.5" weight="bold" />
              </button>
              <button
                type="button"
                onClick={resetToday}
                className="rounded-full px-2.5 py-1 text-xs font-medium text-[#344054] transition-colors hover:bg-white hover:text-[#0B0D12]"
              >
                Today
              </button>
              <button
                type="button"
                aria-label="Next period"
                onClick={() => shiftPeriod(1)}
                className="flex h-7 w-7 items-center justify-center rounded-full text-[#475467] transition-colors hover:bg-white hover:text-[#0B0D12]"
              >
                <CaretRight className="h-3.5 w-3.5" weight="bold" />
              </button>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <span className="hidden text-xs text-[#667085] sm:inline">
              Times shown in UTC
            </span>
            <div className="inline-flex rounded-full border border-[#E4E7EC] bg-[#F2F4F7] p-0.5 text-xs font-semibold">
              <button
                type="button"
                aria-pressed={viewMode === "month"}
                onClick={() => setViewMode("month")}
                className={cn(
                  "rounded-full px-3 py-1 transition-colors",
                  viewMode === "month"
                    ? "bg-white text-[#0B0D12] shadow-xs"
                    : "text-[#525866] hover:text-[#0B0D12]"
                )}
              >
                Month
              </button>
              <button
                type="button"
                aria-pressed={viewMode === "week"}
                onClick={() => setViewMode("week")}
                className={cn(
                  "rounded-full px-3 py-1 transition-colors",
                  viewMode === "week"
                    ? "bg-white text-[#0B0D12] shadow-xs"
                    : "text-[#525866] hover:text-[#0B0D12]"
                )}
              >
                Week
              </button>
            </div>
          </div>
        </div>

        {/* Weekday Strip */}
        <div className="grid grid-cols-7 border-b border-[#E4E7EC] bg-[#F8F9FB]">
          {WEEKDAYS.map((day) => (
            <div
              key={day}
              className="px-2 py-2.5 text-center text-xs font-semibold text-[#525866]"
            >
              {day}
            </div>
          ))}
        </div>

        {/* Grid Cells */}
        <div className="grid grid-cols-7 divide-x divide-y divide-[#F2F4F7]">
          {cells.map(({ date, inCurrentMonth }) => {
            const key = dayKeyUtc(date);
            const dayPosts = postsByDay.get(key) ?? [];
            const isToday = key === todayKey;

            return (
              <div
                key={key}
                className={cn(
                  "group relative flex flex-col p-1.5 sm:p-2",
                  viewMode === "week" ? "min-h-[180px]" : "min-h-[104px] sm:min-h-[118px]",
                  !inCurrentMonth && "bg-[#F8F9FB]/70 text-[#98A2B3]"
                )}
              >
                <div className="flex items-center justify-between gap-1">
                  <span
                    suppressHydrationWarning
                    className={cn(
                      "inline-flex h-6 w-6 items-center justify-center rounded-full text-xs font-medium tabular-nums",
                      isToday
                        ? "bg-[#1D4ED8] font-semibold text-white"
                        : inCurrentMonth
                          ? "text-[#344054]"
                          : "text-[#98A2B3]"
                    )}
                  >
                    {date.getUTCDate()}
                  </span>

                  <button
                    type="button"
                    onClick={() => onSelectDate(key)}
                    aria-label={`Schedule Reel on ${key}`}
                    className="inline-flex h-6 w-6 items-center justify-center rounded-full text-[#667085] opacity-100 transition-all hover:bg-[#EFF6FF] hover:text-[#1D4ED8] sm:opacity-0 sm:group-hover:opacity-100 sm:focus-visible:opacity-100"
                  >
                    <Plus className="h-3.5 w-3.5" weight="bold" />
                  </button>
                </div>

                <div className="mt-1.5 space-y-1">
                  {dayPosts.slice(0, viewMode === "week" ? 6 : 3).map((post) => {
                    const st = statusStyle(post.status);
                    const pb = post.playbook_id
                      ? playbookMap.get(post.playbook_id)
                      : undefined;
                    const tLabel = UTC_TIME_ONLY.format(new Date(post.scheduled_for));

                    return (
                      <button
                        key={post.id}
                        type="button"
                        onClick={() => setActivePost(post)}
                        className={cn(
                          "w-full rounded-lg border px-1.5 py-1 text-left transition-colors",
                          st.pill
                        )}
                      >
                        <div className="flex items-center gap-1">
                          <span className={cn("h-1.5 w-1.5 shrink-0 rounded-full", st.dot)} />
                          <span className="truncate text-[10px] font-semibold tabular-nums">
                            {tLabel}
                          </span>
                        </div>
                        <p className="truncate text-[10px] font-medium opacity-90">
                          {post.caption || "Untitled Reel"}
                        </p>
                        {pb && (
                          <p className="mt-0.5 truncate text-[9px] font-semibold opacity-80">
                            {pb.name}
                          </p>
                        )}
                      </button>
                    );
                  })}

                  {viewMode === "month" && dayPosts.length > 3 && (
                    <p className="px-1 text-[10px] font-medium text-[#525866]">
                      +{dayPosts.length - 3} more
                    </p>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Selected Post Detail Card */}
      {activePost && (
        <div
          role="dialog"
          aria-label="Scheduled Reel details"
          className="rounded-2xl border border-[#DBEAFE] bg-white p-5 shadow-[0_12px_32px_rgba(29,78,216,0.08)]"
        >
          <div className="flex items-start justify-between gap-3">
            <div>
              <span
                className={cn(
                  "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-semibold",
                  statusStyle(activePost.status).pill
                )}
              >
                <span
                  className={cn(
                    "h-1.5 w-1.5 rounded-full",
                    statusStyle(activePost.status).dot
                  )}
                />
                {statusStyle(activePost.status).label}
              </span>
              <h3 className="font-display mt-2 text-base font-semibold text-[#0B0D12]">
                {activePost.caption || "Untitled Reel"}
              </h3>
              <p className="mt-1 text-xs text-[#525866]">
                Scheduled for{" "}
                <strong className="font-medium text-[#0B0D12]">
                  {UTC_SHORT_DATE.format(new Date(activePost.scheduled_for))},{" "}
                  {UTC_TIME_ONLY.format(new Date(activePost.scheduled_for))} UTC
                </strong>
                {activePost.playbook_id && playbookMap.has(activePost.playbook_id)
                  ? ` · Attached Playbook: ${playbookMap.get(activePost.playbook_id)?.name}`
                  : ""}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setActivePost(null)}
              aria-label="Close Reel details"
              className="rounded-full p-1.5 text-[#667085] hover:bg-[#F2F4F7] hover:text-[#0B0D12]"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          {activePost.error_message && (
            <div className="mt-3 flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
              <WarningCircle className="mt-0.5 h-4 w-4 shrink-0" weight="fill" />
              <span>{activePost.error_message}</span>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
