"use client";

import { useEffect, useMemo, useState } from "react";
import {
  CaretLeft,
  CaretRight,
  PaperPlaneTilt,
  PencilSimple,
  Plus,
  Trash,
  X,
} from "@phosphor-icons/react";
import { StatusNotice } from "@/components/ui/status-notice";
import { cn } from "@/lib/utils";
import type { StudioPlaybook, StudioPost } from "./SchedulePlaybookStudio";

const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"] as const;

function dayKeyLocal(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function getLocalTzLabel(): string {
  try {
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || "Local";
    const parts = new Intl.DateTimeFormat("en-US", {
      timeZoneName: "shortOffset",
    }).formatToParts(new Date());
    const offset = parts.find((p) => p.type === "timeZoneName")?.value ?? "";
    return offset ? `${tz} (${offset})` : tz;
  } catch {
    return "Local time";
  }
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
        dot: "bg-[#0B0D12]",
        pill: "border-[#D0D5DD] bg-[#F2F4F7] text-[#0B0D12] hover:bg-[#E4E7EC]",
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
  onEditPost,
  onPostNow,
  onDeletePost,
}: {
  posts: StudioPost[];
  playbooks: StudioPlaybook[];
  onSelectDate: (localDayKey: string) => void;
  onEditPost: (post: StudioPost) => void;
  onPostNow: (post: StudioPost) => Promise<void>;
  onDeletePost: (post: StudioPost) => Promise<boolean>;
}) {
  const [mounted, setMounted] = useState(false);
  const [viewMode, setViewMode] = useState<"month" | "week">("month");
  const [cursor, setCursor] = useState<Date>(() => {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), now.getDate());
  });
  const [tzLabel, setTzLabel] = useState("Local time");
  const [activePostId, setActivePostId] = useState<string | null>(null);
  const [busyAction, setBusyAction] = useState<"now" | "delete" | null>(null);

  useEffect(() => {
    setMounted(true);
    setTzLabel(getLocalTzLabel());
    const now = new Date();
    setCursor(new Date(now.getFullYear(), now.getMonth(), now.getDate()));
  }, []);

  const activePost = useMemo(
    () => (activePostId ? posts.find((p) => p.id === activePostId) ?? null : null),
    [posts, activePostId]
  );

  useEffect(() => {
    if (!activePost) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setActivePostId(null);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [activePost]);

  const timeFmt = useMemo(
    () =>
      new Intl.DateTimeFormat(undefined, {
        hour: "numeric",
        minute: "2-digit",
      }),
    []
  );
  const monthYearFmt = useMemo(
    () =>
      new Intl.DateTimeFormat(undefined, {
        month: "long",
        year: "numeric",
      }),
    []
  );
  const shortDateFmt = useMemo(
    () =>
      new Intl.DateTimeFormat(undefined, {
        month: "short",
        day: "numeric",
      }),
    []
  );

  const todayKey = useMemo(() => (mounted ? dayKeyLocal(new Date()) : ""), [mounted]);
  const playbookMap = useMemo(
    () => new Map(playbooks.map((p) => [p.id, p])),
    [playbooks]
  );

  const postsByDay = useMemo(() => {
    const map = new Map<string, StudioPost[]>();
    if (!mounted) return map;
    for (const post of posts) {
      const d = new Date(post.scheduled_for);
      if (Number.isNaN(d.getTime())) continue;
      const key = dayKeyLocal(d);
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
  }, [posts, mounted]);

  const cells = useMemo(() => {
    if (viewMode === "week") {
      const start = new Date(cursor.getFullYear(), cursor.getMonth(), cursor.getDate());
      start.setDate(start.getDate() - start.getDay());
      return Array.from({ length: 7 }, (_, i) => {
        const d = new Date(start.getFullYear(), start.getMonth(), start.getDate() + i);
        return { date: d, inCurrentMonth: true };
      });
    }

    const firstOfMonth = new Date(cursor.getFullYear(), cursor.getMonth(), 1);
    const gridStart = new Date(
      firstOfMonth.getFullYear(),
      firstOfMonth.getMonth(),
      1 - firstOfMonth.getDay()
    );

    return Array.from({ length: 42 }, (_, i) => {
      const d = new Date(
        gridStart.getFullYear(),
        gridStart.getMonth(),
        gridStart.getDate() + i
      );
      return {
        date: d,
        inCurrentMonth: d.getMonth() === cursor.getMonth(),
      };
    });
  }, [cursor, viewMode]);

  const shiftPeriod = (dir: -1 | 1) => {
    const next = new Date(cursor.getFullYear(), cursor.getMonth(), cursor.getDate());
    if (viewMode === "week") {
      next.setDate(next.getDate() + dir * 7);
    } else {
      next.setMonth(next.getMonth() + dir);
    }
    setCursor(next);
  };

  const resetToday = () => {
    const now = new Date();
    setCursor(new Date(now.getFullYear(), now.getMonth(), now.getDate()));
  };

  const headerTitle =
    viewMode === "month"
      ? monthYearFmt.format(cursor)
      : `Week of ${shortDateFmt.format(cells[0].date)} – ${shortDateFmt.format(cells[6].date)}`;

  const canEdit =
    activePost &&
    (activePost.status === "scheduled" ||
      activePost.status === "draft" ||
      activePost.status === "failed");

  const activeOpts =
    activePost?.publish_options && typeof activePost.publish_options === "object"
      ? activePost.publish_options
      : null;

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
            <span
              suppressHydrationWarning
              className="hidden font-mono text-[11px] text-[#667085] sm:inline"
            >
              {tzLabel}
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
            const key = dayKeyLocal(date);
            const dayPosts = postsByDay.get(key) ?? [];
            const isToday = Boolean(todayKey) && key === todayKey;
            const isPastDay = Boolean(todayKey) && key < todayKey;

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
                    {date.getDate()}
                  </span>

                  {!isPastDay && (
                    <button
                      type="button"
                      onClick={() => onSelectDate(key)}
                      aria-label={`Schedule Reel on ${key}`}
                      className="inline-flex h-6 w-6 items-center justify-center rounded-full text-[#667085] opacity-100 transition-all hover:bg-[#EFF6FF] hover:text-[#1D4ED8] sm:opacity-0 sm:group-hover:opacity-100 sm:focus-visible:opacity-100"
                    >
                      <Plus className="h-3.5 w-3.5" weight="bold" />
                    </button>
                  )}
                </div>

                <div className="mt-1.5 space-y-1">
                  {dayPosts.slice(0, viewMode === "week" ? 6 : 3).map((post) => {
                    const st = statusStyle(post.status);
                    const pb = post.playbook_id
                      ? playbookMap.get(post.playbook_id)
                      : undefined;
                    const tLabel = mounted
                      ? timeFmt.format(new Date(post.scheduled_for))
                      : "--:--";

                    return (
                      <button
                        key={post.id}
                        type="button"
                        onClick={() => setActivePostId(post.id)}
                        className={cn(
                          "w-full rounded-lg border px-1.5 py-1 text-left transition-colors",
                          st.pill
                        )}
                      >
                        <div className="flex items-center gap-1">
                          <span className={cn("h-1.5 w-1.5 shrink-0 rounded-full", st.dot)} />
                          <span
                            suppressHydrationWarning
                            className="truncate text-[10px] font-semibold tabular-nums"
                          >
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

      {/* Selected Post Detail Card with Edit / Post Now / Delete */}
      {activePost && (
        <div
          role="dialog"
          aria-label="Scheduled Reel details"
          className="rounded-2xl border border-[#DBEAFE] bg-white p-5 shadow-[0_12px_32px_rgba(29,78,216,0.08)]"
        >
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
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
              <p
                suppressHydrationWarning
                className="mt-1 text-xs text-[#525866]"
              >
                {activePost.status === "published" ? "Published " : "Scheduled for "}
                <strong className="font-medium text-[#0B0D12]">
                  {shortDateFmt.format(new Date(activePost.scheduled_for))},{" "}
                  {timeFmt.format(new Date(activePost.scheduled_for))}
                </strong>{" "}
                <span className="font-mono text-[11px] text-[#667085]">({tzLabel})</span>
                {activePost.playbook_id && playbookMap.has(activePost.playbook_id)
                  ? ` · Playbook: ${playbookMap.get(activePost.playbook_id)?.name}`
                  : ""}
              </p>

              {/* Instagram Option Pills */}
              <div className="mt-2.5 flex flex-wrap gap-1.5 text-[11px]">
                <span className="rounded-full border border-[#EAECEF] bg-[#FAFAFB] px-2.5 py-0.5 text-[#344054]">
                  {activeOpts?.shareToFeed === false ? "Reels tab only" : "Feed + Reels"}
                </span>
                {activeOpts?.audioName && (
                  <span className="rounded-full border border-[#EAECEF] bg-[#FAFAFB] px-2.5 py-0.5 text-[#344054]">
                    Audio: {activeOpts.audioName}
                  </span>
                )}
                {Array.isArray(activeOpts?.collaborators) &&
                  activeOpts.collaborators.map((handle) => (
                    <span
                      key={handle}
                      className="rounded-full border border-[#DBEAFE] bg-[#EFF6FF] px-2.5 py-0.5 font-medium text-[#1D4ED8]"
                    >
                      @{handle.replace(/^@+/, "")}
                    </span>
                  ))}
                {activePost.external_media_id && (
                  <span className="rounded-full border border-[#EAECEF] bg-[#FAFAFB] px-2.5 py-0.5 font-mono text-[10px] text-[#525866]">
                    ID: {activePost.external_media_id}
                  </span>
                )}
              </div>
            </div>

            <button
              type="button"
              onClick={() => setActivePostId(null)}
              aria-label="Close Reel details"
              className="rounded-full p-1.5 text-[#667085] hover:bg-[#F2F4F7] hover:text-[#0B0D12]"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          {activePost.error_message && (
            <StatusNotice tone="error" message={activePost.error_message} className="mt-3" />
          )}

          {/* Action Bar */}
          <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-[#F2F4F7] pt-3.5">
            {canEdit && (
              <button
                type="button"
                onClick={() => onEditPost(activePost)}
                className="inline-flex items-center gap-1.5 rounded-full border border-[#E4E7EC] bg-white px-3.5 py-1.5 text-xs font-medium text-[#0B0D12] transition-colors hover:bg-[#F2F4F7]"
              >
                <PencilSimple className="h-3.5 w-3.5" />
                Edit / reschedule
              </button>
            )}
            {canEdit && (
              <button
                type="button"
                disabled={busyAction !== null}
                onClick={async () => {
                  setBusyAction("now");
                  try {
                    await onPostNow(activePost);
                  } finally {
                    setBusyAction(null);
                  }
                }}
                className="inline-flex items-center gap-1.5 rounded-full bg-[#1D4ED8] px-3.5 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-[#1E40AF] disabled:opacity-50"
              >
                <PaperPlaneTilt className="h-3.5 w-3.5" weight="fill" />
                {busyAction === "now"
                  ? "Publishing…"
                  : activePost.status === "failed"
                    ? "Retry now"
                    : "Post now"}
              </button>
            )}
            <button
              type="button"
              disabled={busyAction !== null}
              onClick={async () => {
                setBusyAction("delete");
                try {
                  const deleted = await onDeletePost(activePost);
                  if (deleted) {
                    setActivePostId(null);
                  }
                } finally {
                  setBusyAction(null);
                }
              }}
              className="ml-auto inline-flex items-center gap-1.5 rounded-full border border-[#E4E7EC] bg-white px-3.5 py-1.5 text-xs font-medium text-[#525866] transition-colors hover:bg-[#F2F4F7] hover:text-[#0B0D12] disabled:opacity-50"
            >
              <Trash className="h-3.5 w-3.5" />
              {busyAction === "delete" ? "Deleting…" : "Delete"}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
