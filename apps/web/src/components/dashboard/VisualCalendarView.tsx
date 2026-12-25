"use client";

import { useEffect, useMemo, useState } from "react";
import {
  CaretLeft,
  CaretRight,
  Check,
  ClockCounterClockwise,
  Copy,
  PaperPlaneTilt,
  PencilSimple,
  Plus,
  Trash,
  X,
} from "@phosphor-icons/react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { StatusNotice } from "@/components/ui/status-notice";
import { hasOpenOverlay } from "@/components/ui/overlay-stack";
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

function statusMeta(status: string): {
  dot: string;
  chip: string;
  label: string;
} {
  switch (status) {
    case "published":
      return {
        dot: "bg-[#1D4ED8]",
        chip: "bg-[#EFF6FF] text-[#1D4ED8] hover:bg-[#DBEAFE]",
        label: "Published",
      };
    case "failed":
      return {
        dot: "bg-[#0B0D12]",
        chip: "bg-[#F2F4F7] text-[#0B0D12] hover:bg-[#E4E7EC]",
        label: "Failed",
      };
    case "publishing":
      return {
        dot: "bg-[#1D4ED8] animate-pulse",
        chip: "bg-[#F5F6F8] text-[#0B0D12] hover:bg-[#EAECEF]",
        label: "Publishing",
      };
    default:
      return {
        dot: "bg-[#667085]",
        chip: "bg-[#F5F6F8] text-[#0B0D12] hover:bg-[#EAECEF]",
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
  onOpenActivity,
}: {
  posts: StudioPost[];
  playbooks: StudioPlaybook[];
  onSelectDate: (localDayKey: string) => void;
  onEditPost: (post: StudioPost) => void;
  onPostNow: (post: StudioPost) => Promise<void>;
  onDeletePost: (post: StudioPost) => Promise<boolean>;
  onOpenActivity?: () => void;
}) {
  const prefersReducedMotion = useReducedMotion();
  const [mounted, setMounted] = useState(false);
  const [viewMode, setViewMode] = useState<"month" | "week" | "agenda">("month");
  const [cursor, setCursor] = useState<Date>(() => {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), now.getDate());
  });
  const [tzLabel, setTzLabel] = useState("Local time");
  const [selectedDayKey, setSelectedDayKey] = useState<string>("");
  const [slideDir, setSlideDir] = useState<-1 | 1>(1);
  const [activePostId, setActivePostId] = useState<string | null>(null);
  const [busyAction, setBusyAction] = useState<"now" | "delete" | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  useEffect(() => {
    setMounted(true);
    setTzLabel(getLocalTzLabel());
    const now = new Date();
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    setCursor(today);
    setSelectedDayKey(dayKeyLocal(today));
  }, []);

  const activePost = useMemo(
    () => (activePostId ? posts.find((p) => p.id === activePostId) ?? null : null),
    [posts, activePostId]
  );

  useEffect(() => {
    if (!activePost) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !hasOpenOverlay()) setActivePostId(null);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [activePost]);

  const timeFmt = useMemo(
    () => new Intl.DateTimeFormat(undefined, { hour: "numeric", minute: "2-digit" }),
    []
  );
  const monthYearFmt = useMemo(
    () => new Intl.DateTimeFormat(undefined, { month: "long", year: "numeric" }),
    []
  );
  const shortDateFmt = useMemo(
    () => new Intl.DateTimeFormat(undefined, { month: "short", day: "numeric" }),
    []
  );
  const agendaDateFmt = useMemo(
    () =>
      new Intl.DateTimeFormat(undefined, {
        weekday: "short",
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

  const agendaPosts = useMemo(() => {
    return [...posts].sort(
      (a, b) =>
        new Date(b.scheduled_for).getTime() - new Date(a.scheduled_for).getTime()
    );
  }, [posts]);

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
    setSlideDir(dir);
    const next = new Date(cursor.getFullYear(), cursor.getMonth(), cursor.getDate());
    if (viewMode === "week") next.setDate(next.getDate() + dir * 7);
    else next.setMonth(next.getMonth() + dir);
    setCursor(next);
  };

  const resetToday = () => {
    const now = new Date();
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    setSlideDir(today >= cursor ? 1 : -1);
    setCursor(today);
    setSelectedDayKey(dayKeyLocal(today));
  };

  const copyMediaId = async (mediaId: string) => {
    try {
      await navigator.clipboard.writeText(mediaId);
      setCopiedId(mediaId);
      window.setTimeout(() => setCopiedId((prev) => (prev === mediaId ? null : prev)), 1800);
    } catch {
      // Clipboard denied — ignore quietly
    }
  };

  const headerTitle =
    viewMode === "agenda"
      ? "Schedule timeline"
      : viewMode === "month"
        ? monthYearFmt.format(cursor)
        : `${shortDateFmt.format(cells[0].date)} – ${shortDateFmt.format(cells[6].date)}`;

  const periodKey = `${viewMode}-${cursor.getFullYear()}-${cursor.getMonth()}-${cursor.getDate()}`;
  const dateRangeLabel = useMemo(() => {
    if (viewMode === "agenda") return `${posts.length} total scheduled`;
    if (viewMode === "week") {
      return `${shortDateFmt.format(cells[0].date)} – ${shortDateFmt.format(cells[6].date)}`;
    }
    const first = new Date(cursor.getFullYear(), cursor.getMonth(), 1);
    const last = new Date(cursor.getFullYear(), cursor.getMonth() + 1, 0);
    return `${shortDateFmt.format(first)} – ${shortDateFmt.format(last)}, ${cursor.getFullYear()}`;
  }, [viewMode, cells, cursor, posts.length, shortDateFmt]);

  const badgeMonth = useMemo(() => {
    if (!mounted) return "—";
    return new Intl.DateTimeFormat("en-US", { month: "short" })
      .format(new Date())
      .toUpperCase();
  }, [mounted]);
  const badgeDay = mounted ? new Date().getDate() : "·";
  const selectedDayPosts = selectedDayKey ? postsByDay.get(selectedDayKey) ?? [] : [];

  const canEdit =
    activePost &&
    (activePost.status === "scheduled" ||
      activePost.status === "draft" ||
      activePost.status === "failed");

  const activeOpts =
    activePost?.publish_options && typeof activePost.publish_options === "object"
      ? activePost.publish_options
      : null;

  const activeDetails = useMemo(() => {
    if (!activePost) return [];
    const items: string[] = [];
    if (activePost.playbook_id && playbookMap.has(activePost.playbook_id)) {
      items.push(`Automation: ${playbookMap.get(activePost.playbook_id)?.name}`);
    }
    items.push(
      activeOpts?.shareToFeed === false ? "Reels tab only" : "Shared to Feed and Reels"
    );
    if (activeOpts?.audioName) {
      items.push(`Audio: ${activeOpts.audioName}`);
    }
    if (Array.isArray(activeOpts?.collaborators) && activeOpts.collaborators.length > 0) {
      items.push(
        `With ${activeOpts.collaborators.map((h) => `@${h.replace(/^@+/, "")}`).join(", ")}`
      );
    }
    return items;
  }, [activePost, activeOpts, playbookMap]);

  return (
    <div className="space-y-4">
      <div className="overflow-hidden rounded-[22px] border border-[#EAECEF] bg-white">
        {/* Fullscreen Editorial Calendar Toolbar */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#EAECEF] bg-white px-5 py-4">
          <div className="flex items-center gap-3.5">
            {/* Stacked Month/Day Date Badge */}
            <button
              type="button"
              onClick={resetToday}
              title="Jump to today"
              className="flex h-12 w-12 shrink-0 flex-col items-center justify-center overflow-hidden rounded-xl border border-[#DBEAFE] bg-white shadow-[0_2px_8px_rgba(29,78,216,0.08)] transition-transform hover:scale-[1.03]"
            >
              <span
                suppressHydrationWarning
                className="flex h-4 w-full items-center justify-center bg-[#1D4ED8] text-[9px] font-semibold tracking-[0.06em] text-white"
              >
                {badgeMonth}
              </span>
              <span
                suppressHydrationWarning
                className="font-display flex flex-1 items-center justify-center text-lg font-semibold leading-none text-[#0B0D12] tabular-nums"
              >
                {badgeDay}
              </span>
            </button>

            <div>
              <h2
                suppressHydrationWarning
                className="font-display text-lg font-semibold leading-tight tracking-[-0.025em] text-[#0B0D12]"
              >
                {headerTitle}
              </h2>
              <p suppressHydrationWarning className="mt-0.5 text-xs text-[#667085] tabular-nums">
                {dateRangeLabel}
                <span className="hidden sm:inline"> · {tzLabel}</span>
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {viewMode !== "agenda" && (
              <div className="inline-flex items-center overflow-hidden rounded-full border border-[#EAECEF] bg-white shadow-[0_1px_2px_rgba(11,13,18,0.04)]">
                <button
                  type="button"
                  aria-label="Previous period"
                  onClick={() => shiftPeriod(-1)}
                  className="flex h-8 w-8 items-center justify-center text-[#525866] transition-colors hover:bg-[#F2F4F7] hover:text-[#0B0D12]"
                >
                  <CaretLeft className="h-3.5 w-3.5" weight="bold" />
                </button>
                <button
                  type="button"
                  onClick={resetToday}
                  className="h-8 border-x border-[#EAECEF] px-3 text-xs font-medium text-[#344054] transition-colors hover:bg-[#F2F4F7] hover:text-[#0B0D12]"
                >
                  Today
                </button>
                <button
                  type="button"
                  aria-label="Next period"
                  onClick={() => shiftPeriod(1)}
                  className="flex h-8 w-8 items-center justify-center text-[#525866] transition-colors hover:bg-[#F2F4F7] hover:text-[#0B0D12]"
                >
                  <CaretRight className="h-3.5 w-3.5" weight="bold" />
                </button>
              </div>
            )}

            {onOpenActivity && (
              <button
                type="button"
                onClick={onOpenActivity}
                className="inline-flex h-8 items-center gap-1.5 rounded-full border border-[#EAECEF] bg-white px-3 text-xs font-medium text-[#344054] transition-colors hover:bg-[#F8F9FB] hover:text-[#0B0D12]"
              >
                <ClockCounterClockwise className="h-3.5 w-3.5 text-[#1D4ED8]" />
                Activity
              </button>
            )}

            <div className="inline-flex rounded-full border border-[#EAECEF] bg-[#F5F6F8] p-0.5 text-xs font-medium">
              {(
                [
                  { id: "month", label: "Month" },
                  { id: "week", label: "Week" },
                  { id: "agenda", label: "Agenda" },
                ] as const
              ).map((mode) => (
                <button
                  key={mode.id}
                  type="button"
                  aria-pressed={viewMode === mode.id}
                  onClick={() => setViewMode(mode.id)}
                  className={cn(
                    "rounded-full px-3 py-1 transition-all",
                    viewMode === mode.id
                      ? "bg-white text-[#0B0D12] shadow-[0_1px_2px_rgba(11,13,18,0.08)]"
                      : "text-[#667085] hover:text-[#0B0D12]"
                  )}
                >
                  {mode.label}
                </button>
              ))}
            </div>

            {todayKey && (
              <button
                type="button"
                onClick={() => onSelectDate(selectedDayKey && selectedDayKey >= todayKey ? selectedDayKey : todayKey)}
                className="inline-flex h-8 items-center gap-1 rounded-full bg-[#1D4ED8] px-3.5 text-xs font-semibold text-white shadow-[0_4px_12px_rgba(29,78,216,0.2)] transition-colors hover:bg-[#1E40AF]"
              >
                <Plus className="h-3.5 w-3.5" weight="bold" />
                Schedule
              </button>
            )}
          </div>
        </div>

        {/* Calendar Content */}
        {viewMode === "agenda" ? (
          agendaPosts.length === 0 ? (
            <div className="flex flex-col items-center justify-center px-6 py-16 text-center">
              <p className="font-display text-sm font-semibold text-[#0B0D12]">
                Nothing scheduled yet
              </p>
              <p className="mt-1 text-xs text-[#667085]">
                Pick any date or click Schedule Reel to queue your next post.
              </p>
            </div>
          ) : (
            <ul className="divide-y divide-[#F2F4F7]">
              {agendaPosts.map((post) => {
                const st = statusMeta(post.status);
                const pb = post.playbook_id ? playbookMap.get(post.playbook_id) : undefined;
                const d = new Date(post.scheduled_for);
                const selected = activePostId === post.id;
                return (
                  <li key={post.id}>
                    <button
                      type="button"
                      onClick={() => setActivePostId(post.id)}
                      className={cn(
                        "flex w-full items-center justify-between gap-4 px-5 py-3.5 text-left transition-colors",
                        selected ? "bg-[#EFF6FF]/60" : "hover:bg-[#FAFAFB]"
                      )}
                    >
                      <div className="flex min-w-0 items-center gap-3.5">
                        <span className={cn("h-2 w-2 shrink-0 rounded-full", st.dot)} />
                        <div className="min-w-0">
                          <p className="font-display truncate text-sm font-medium text-[#0B0D12]">
                            {post.caption || "Untitled Reel"}
                          </p>
                          <p
                            suppressHydrationWarning
                            className="mt-0.5 text-xs text-[#667085] tabular-nums"
                          >
                            {st.label} · {agendaDateFmt.format(d)}, {timeFmt.format(d)}
                            {pb ? ` · ${pb.name}` : ""}
                          </p>
                        </div>
                      </div>
                      <span className="shrink-0 text-xs font-medium text-[#1D4ED8]">
                        Details
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          )
        ) : (
          <>
            {/* Weekday Header */}
            <div className="grid grid-cols-7 border-b border-[#EAECEF] bg-[#FAFAFB]">
              {WEEKDAYS.map((day) => (
                <div
                  key={day}
                  className="px-2 py-2 text-center text-xs font-medium text-[#667085]"
                >
                  {day}
                </div>
              ))}
            </div>

            {/* Animated Fullscreen Grid Cells */}
            <AnimatePresence mode="wait" initial={false}>
              <motion.div
                key={periodKey}
                initial={
                  prefersReducedMotion
                    ? { opacity: 0 }
                    : { opacity: 0, x: slideDir * 18 }
                }
                animate={{ opacity: 1, x: 0 }}
                exit={
                  prefersReducedMotion
                    ? { opacity: 0 }
                    : { opacity: 0, x: slideDir * -18 }
                }
                transition={
                  prefersReducedMotion
                    ? { duration: 0.1 }
                    : { duration: 0.2, ease: [0.22, 1, 0.36, 1] }
                }
                className="grid grid-cols-7 divide-x divide-y divide-[#F2F4F7]"
              >
                {cells.map(({ date, inCurrentMonth }) => {
                  const key = dayKeyLocal(date);
                  const dayPosts = postsByDay.get(key) ?? [];
                  const isToday = Boolean(todayKey) && key === todayKey;
                  const isSelectedDay = Boolean(selectedDayKey) && key === selectedDayKey;
                  const isPastDay = Boolean(todayKey) && key < todayKey;

                  return (
                    <div
                      key={key}
                      onClick={() => setSelectedDayKey(key)}
                      className={cn(
                        "group relative flex cursor-pointer flex-col p-2 transition-colors",
                        viewMode === "week"
                          ? "min-h-[220px]"
                          : "min-h-[96px] sm:min-h-[126px]",
                        !inCurrentMonth && "bg-[#FAFAFB] text-[#98A2B3]",
                        isSelectedDay && inCurrentMonth && "bg-[#EFF6FF]/45 ring-1 ring-inset ring-[#93C5FD]"
                      )}
                    >
                      <div className="flex items-center justify-between gap-1">
                        <span
                          suppressHydrationWarning
                          className={cn(
                            "inline-flex h-6 w-6 items-center justify-center rounded-full text-xs tabular-nums transition-colors",
                            isToday
                              ? "bg-[#1D4ED8] font-semibold text-white shadow-[0_2px_8px_rgba(29,78,216,0.28)]"
                              : isSelectedDay
                                ? "bg-[#0B0D12] font-semibold text-white"
                                : inCurrentMonth
                                  ? "font-medium text-[#0B0D12]"
                                  : "text-[#98A2B3]"
                          )}
                        >
                          {date.getDate()}
                        </span>

                        {!isPastDay && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              onSelectDate(key);
                            }}
                            aria-label={`Schedule Reel on ${key}`}
                            className="inline-flex h-6 w-6 items-center justify-center rounded-full text-[#667085] opacity-100 transition-all hover:bg-[#EFF6FF] hover:text-[#1D4ED8] sm:opacity-0 sm:group-hover:opacity-100 sm:focus-visible:opacity-100"
                          >
                            <Plus className="h-3.5 w-3.5" weight="bold" />
                          </button>
                        )}
                      </div>

                      <div className="mt-1.5 space-y-1">
                        {dayPosts.slice(0, viewMode === "week" ? 6 : 3).map((post) => {
                          const st = statusMeta(post.status);
                          const tLabel = mounted
                            ? timeFmt.format(new Date(post.scheduled_for))
                            : "--:--";
                          const isSelected = activePostId === post.id;

                          return (
                            <button
                              key={post.id}
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                setSelectedDayKey(key);
                                setActivePostId(post.id);
                              }}
                              className={cn(
                                "flex w-full items-center gap-1.5 rounded-lg px-2 py-1 text-left transition-all hover:-translate-y-px hover:shadow-[0_2px_8px_rgba(11,13,18,0.06)]",
                                st.chip,
                                isSelected && "ring-1 ring-[#1D4ED8]"
                              )}
                            >
                              <span
                                className={cn("h-1.5 w-1.5 shrink-0 rounded-full", st.dot)}
                              />
                              <span
                                suppressHydrationWarning
                                className="hidden shrink-0 text-[11px] font-medium tabular-nums sm:inline"
                              >
                                {tLabel}
                              </span>
                              <span className="min-w-0 flex-1 truncate text-[11px] opacity-85">
                                {post.caption || "Untitled Reel"}
                              </span>
                            </button>
                          );
                        })}

                        {viewMode === "month" && dayPosts.length > 3 && (
                          <p className="px-1 text-[11px] font-medium text-[#667085] tabular-nums">
                            +{dayPosts.length - 3} more
                          </p>
                        )}
                      </div>
                    </div>
                  );
                })}
              </motion.div>
            </AnimatePresence>

            {/* Mobile Selected-Day Agenda Strip */}
            {selectedDayPosts.length > 0 && (
              <div className="border-t border-[#EAECEF] bg-[#FAFAFB] px-4 py-3 md:hidden">
                <p className="text-xs font-semibold text-[#0B0D12]">
                  {selectedDayKey} · {selectedDayPosts.length} Reel{selectedDayPosts.length === 1 ? "" : "s"}
                </p>
                <div className="mt-2 space-y-1.5">
                  {selectedDayPosts.map((post) => (
                    <button
                      key={post.id}
                      type="button"
                      onClick={() => setActivePostId(post.id)}
                      className="flex w-full items-center justify-between gap-2 rounded-xl border border-[#EAECEF] bg-white px-3 py-2 text-left text-xs"
                    >
                      <span className="truncate font-medium text-[#0B0D12]">
                        {post.caption || "Untitled Reel"}
                      </span>
                      <span suppressHydrationWarning className="shrink-0 text-[#667085] tabular-nums">
                        {mounted ? timeFmt.format(new Date(post.scheduled_for)) : "--:--"}
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </>
        )}
      </div>

      {/* Quiet Editorial Detail Drawer-Card (No slop pills, no monospace labels) */}
      <AnimatePresence>
        {activePost && (
          <motion.div
            key={activePost.id}
            role="region"
            aria-label="Scheduled Reel details"
            initial={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: 8 }}
            animate={prefersReducedMotion ? { opacity: 1 } : { opacity: 1, y: 0 }}
            exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: 6 }}
            transition={prefersReducedMotion ? { duration: 0.1 } : { duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
            className="rounded-2xl border border-[#EAECEF] bg-white p-5 shadow-[0_8px_24px_rgba(11,13,18,0.05)]"
          >
            <div className="flex items-start justify-between gap-4">
              <div className="min-w-0">
                <p className="flex items-center gap-2 text-xs font-medium text-[#525866]">
                  <span
                    className={cn(
                      "h-1.5 w-1.5 rounded-full",
                      statusMeta(activePost.status).dot
                    )}
                  />
                  <span className="text-[#0B0D12]">
                    {statusMeta(activePost.status).label}
                  </span>
                  <span aria-hidden="true" className="text-[#CBD5E1]">
                    ·
                  </span>
                  <span suppressHydrationWarning className="tabular-nums">
                    {shortDateFmt.format(new Date(activePost.scheduled_for))},{" "}
                    {timeFmt.format(new Date(activePost.scheduled_for))}
                  </span>
                  <span className="hidden text-[#8A94A6] sm:inline">({tzLabel})</span>
                </p>

                <h3 className="font-display mt-2 text-base font-semibold tracking-[-0.015em] text-[#0B0D12]">
                  {activePost.caption || "Untitled Reel"}
                </h3>

                <p className="mt-1.5 text-xs text-[#667085]">
                  {activeDetails.join(" · ")}
                </p>

                {activePost.external_media_id && (
                  <button
                    type="button"
                    onClick={() => void copyMediaId(activePost.external_media_id!)}
                    className="mt-2 inline-flex items-center gap-1.5 text-xs font-medium text-[#1D4ED8] hover:underline tabular-nums"
                  >
                    {copiedId === activePost.external_media_id ? (
                      <>
                        <Check className="h-3.5 w-3.5" weight="bold" />
                        Copied Instagram ID
                      </>
                    ) : (
                      <>
                        <Copy className="h-3.5 w-3.5" />
                        Copy Instagram ID
                      </>
                    )}
                  </button>
                )}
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

            {activePost.error_message && activePost.error_message !== "__publishing_meta__" && (
              <StatusNotice tone="error" message={activePost.error_message} className="mt-3" />
            )}

            <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-[#F2F4F7] pt-3.5">
              {canEdit && (
                <button
                  type="button"
                  onClick={() => onEditPost(activePost)}
                  className="inline-flex items-center gap-1.5 rounded-full border border-[#EAECEF] bg-white px-3.5 py-1.5 text-xs font-medium text-[#0B0D12] transition-colors hover:bg-[#F2F4F7]"
                >
                  <PencilSimple className="h-3.5 w-3.5" />
                  Edit or reschedule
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
                  className="inline-flex items-center gap-1.5 rounded-full bg-[#1D4ED8] px-3.5 py-1.5 text-xs font-medium text-white transition-colors hover:bg-[#1E40AF] disabled:opacity-50"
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
                    if (deleted) setActivePostId(null);
                  } finally {
                    setBusyAction(null);
                  }
                }}
                className="ml-auto inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium text-[#667085] transition-colors hover:bg-[#F2F4F7] hover:text-[#0B0D12] disabled:opacity-50"
              >
                <Trash className="h-3.5 w-3.5" />
                {busyAction === "delete" ? "Deleting…" : "Delete"}
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
