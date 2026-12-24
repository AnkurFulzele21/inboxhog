"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import {
  CalendarBlank,
  CaretDown,
  CaretLeft,
  CaretRight,
  Clock,
} from "@phosphor-icons/react";
import { cn } from "@/lib/utils";
import { isTopOverlay, popOverlay, pushOverlay } from "./overlay-stack";

const WEEKDAYS_SHORT = ["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"] as const;
const MINUTE_STEPS = [0, 5, 10, 15, 20, 25, 30, 35, 40, 45, 50, 55] as const;

function sameDay(a: Date, b: Date): boolean {
  return (
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  );
}

function startOfDay(d: Date): Date {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate());
}

function formatTrigger(date: Date | null): string {
  if (!date || Number.isNaN(date.getTime())) return "Pick date & time";
  const datePart = new Intl.DateTimeFormat(undefined, {
    weekday: "short",
    month: "short",
    day: "numeric",
  }).format(date);
  const timePart = new Intl.DateTimeFormat(undefined, {
    hour: "numeric",
    minute: "2-digit",
  }).format(date);
  return `${datePart} · ${timePart}`;
}

export function DateTimePicker({
  value,
  onChange,
  minDate,
  ariaLabel = "Publish date and time",
}: {
  value: Date | null;
  onChange: (next: Date) => void;
  minDate?: Date;
  ariaLabel?: string;
}) {
  const prefersReducedMotion = useReducedMotion();
  const rootRef = useRef<HTMLDivElement>(null);
  const overlayIdRef = useRef(Symbol("date-time-picker"));
  const [open, setOpen] = useState(false);

  const safeValue = useMemo(() => {
    if (value && !Number.isNaN(value.getTime())) return value;
    return new Date(Date.now() + 60 * 60_000);
  }, [value]);

  const [viewMonth, setViewMonth] = useState<Date>(
    () => new Date(safeValue.getFullYear(), safeValue.getMonth(), 1)
  );

  useEffect(() => {
    if (open) {
      setViewMonth(new Date(safeValue.getFullYear(), safeValue.getMonth(), 1));
    }
  }, [open, safeValue]);

  useEffect(() => {
    if (!open) return;
    const id = overlayIdRef.current;
    pushOverlay(id);
    const onMouseDown = (e: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && isTopOverlay(id)) {
        e.stopPropagation();
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", onMouseDown);
    window.addEventListener("keydown", onKeyDown, true);
    return () => {
      document.removeEventListener("mousedown", onMouseDown);
      window.removeEventListener("keydown", onKeyDown, true);
      popOverlay(id);
    };
  }, [open]);

  const today = useMemo(() => startOfDay(new Date()), []);
  const minDay = useMemo(() => (minDate ? startOfDay(minDate) : today), [minDate, today]);

  const days = useMemo(() => {
    const first = new Date(viewMonth.getFullYear(), viewMonth.getMonth(), 1);
    const gridStart = new Date(first.getFullYear(), first.getMonth(), 1 - first.getDay());
    return Array.from({ length: 42 }, (_, i) => {
      const d = new Date(gridStart.getFullYear(), gridStart.getMonth(), gridStart.getDate() + i);
      return {
        date: d,
        inMonth: d.getMonth() === viewMonth.getMonth(),
        disabled: startOfDay(d).getTime() < minDay.getTime(),
      };
    });
  }, [viewMonth, minDay]);

  const monthLabel = useMemo(
    () =>
      new Intl.DateTimeFormat(undefined, { month: "long", year: "numeric" }).format(viewMonth),
    [viewMonth]
  );

  const hour24 = safeValue.getHours();
  const isPm = hour24 >= 12;
  const hour12 = hour24 % 12 === 0 ? 12 : hour24 % 12;
  const minute = safeValue.getMinutes();

  const updateParts = (patch: {
    date?: Date;
    hour12?: number;
    minute?: number;
    isPm?: boolean;
  }) => {
    const baseDate = patch.date ?? safeValue;
    const nextIsPm = patch.isPm ?? isPm;
    const nextHour12 = patch.hour12 ?? hour12;
    const nextMinute = patch.minute ?? minute;
    const nextHour24 = (nextHour12 % 12) + (nextIsPm ? 12 : 0);
    const next = new Date(
      baseDate.getFullYear(),
      baseDate.getMonth(),
      baseDate.getDate(),
      nextHour24,
      nextMinute,
      0,
      0
    );
    onChange(next);
  };

  const applyPreset = (preset: "15m" | "1h" | "tonight" | "tomorrow") => {
    const now = new Date();
    let next = new Date(now);
    if (preset === "15m") next = new Date(now.getTime() + 15 * 60_000);
    else if (preset === "1h") next = new Date(now.getTime() + 60 * 60_000);
    else if (preset === "tonight") {
      next.setHours(20, 0, 0, 0);
      if (next.getTime() <= now.getTime() + 5 * 60_000) next.setDate(next.getDate() + 1);
    } else {
      next.setDate(next.getDate() + 1);
      next.setHours(10, 0, 0, 0);
    }
    onChange(next);
    setViewMonth(new Date(next.getFullYear(), next.getMonth(), 1));
  };

  return (
    <div ref={rootRef} className="relative">
      <button
        type="button"
        aria-label={ariaLabel}
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={() => setOpen((p) => !p)}
        className={cn(
          "flex h-10 w-full items-center justify-between gap-2 rounded-xl border bg-white px-3.5 text-left text-xs font-medium text-[#0B0D12] transition-colors tabular-nums",
          open ? "border-[#1D4ED8] ring-2 ring-[#1D4ED8]/10" : "border-[#E4E7EC] hover:border-[#D0D5DD]"
        )}
      >
        <span className="inline-flex items-center gap-2 truncate">
          <CalendarBlank className="h-4 w-4 shrink-0 text-[#1D4ED8]" />
          <span suppressHydrationWarning className="truncate">
            {formatTrigger(value)}
          </span>
        </span>
        <CaretDown
          className={cn(
            "h-3.5 w-3.5 shrink-0 text-[#667085] transition-transform",
            open && "rotate-180"
          )}
        />
      </button>

      <AnimatePresence>
        {open && (
          <motion.div
            role="dialog"
            aria-label="Choose publish date and time"
            initial={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: 6, scale: 0.98 }}
            animate={prefersReducedMotion ? { opacity: 1 } : { opacity: 1, y: 0, scale: 1 }}
            exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: 4, scale: 0.98 }}
            transition={prefersReducedMotion ? { duration: 0.08 } : { duration: 0.16, ease: [0.22, 1, 0.36, 1] }}
            className="absolute left-0 right-0 top-[calc(100%+8px)] z-40 rounded-2xl border border-[#E4E7EC] bg-white p-4 shadow-[0_20px_56px_rgba(11,13,18,0.14)]"
          >
            <div className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_172px]">
              {/* Calendar Grid */}
              <div>
                <div className="mb-3 flex items-center justify-between">
                  <span className="font-display text-xs font-semibold text-[#0B0D12]">
                    {monthLabel}
                  </span>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      aria-label="Previous month"
                      onClick={() =>
                        setViewMonth(new Date(viewMonth.getFullYear(), viewMonth.getMonth() - 1, 1))
                      }
                      className="flex h-6 w-6 items-center justify-center rounded-full text-[#525866] hover:bg-[#F2F4F7] hover:text-[#0B0D12]"
                    >
                      <CaretLeft className="h-3.5 w-3.5" weight="bold" />
                    </button>
                    <button
                      type="button"
                      aria-label="Next month"
                      onClick={() =>
                        setViewMonth(new Date(viewMonth.getFullYear(), viewMonth.getMonth() + 1, 1))
                      }
                      className="flex h-6 w-6 items-center justify-center rounded-full text-[#525866] hover:bg-[#F2F4F7] hover:text-[#0B0D12]"
                    >
                      <CaretRight className="h-3.5 w-3.5" weight="bold" />
                    </button>
                  </div>
                </div>

                <div className="mb-1 grid grid-cols-7 text-center">
                  {WEEKDAYS_SHORT.map((w) => (
                    <span key={w} className="text-[11px] font-medium text-[#8A94A6]">
                      {w}
                    </span>
                  ))}
                </div>

                <div className="grid grid-cols-7 gap-0.5">
                  {days.map(({ date, inMonth, disabled }) => {
                    const selected = sameDay(date, safeValue);
                    const isToday = sameDay(date, today);
                    return (
                      <button
                        key={date.toISOString()}
                        type="button"
                        disabled={disabled}
                        onClick={() => updateParts({ date })}
                        className={cn(
                          "flex h-8 w-full items-center justify-center rounded-lg text-xs tabular-nums transition-colors",
                          selected
                            ? "bg-[#1D4ED8] font-semibold text-white"
                            : isToday
                              ? "border border-[#BFDBFE] bg-[#EFF6FF] font-medium text-[#1D4ED8]"
                              : inMonth
                                ? "text-[#0B0D12] hover:bg-[#F2F4F7]"
                                : "text-[#CBD5E1] hover:bg-[#F8F9FB]",
                          disabled && "cursor-not-allowed opacity-35 hover:bg-transparent"
                        )}
                      >
                        {date.getDate()}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Time Selector */}
              <div className="flex flex-col justify-between gap-3 border-t border-[#F2F4F7] pt-3 sm:border-l sm:border-t-0 sm:pl-4 sm:pt-0">
                <div className="space-y-3">
                  <div className="flex items-center gap-1.5 text-xs font-semibold text-[#0B0D12]">
                    <Clock className="h-3.5 w-3.5 text-[#1D4ED8]" />
                    <span>Time</span>
                  </div>

                  {/* Hour & Minute selects */}
                  <div className="grid grid-cols-2 gap-1.5">
                    <select
                      aria-label="Hour"
                      value={hour12}
                      onChange={(e) => updateParts({ hour12: Number(e.target.value) })}
                      className="h-9 rounded-xl border border-[#EAECEF] bg-[#FAFAFB] px-2.5 text-xs font-medium text-[#0B0D12] tabular-nums focus:border-[#1D4ED8] focus:bg-white focus:outline-none"
                    >
                      {Array.from({ length: 12 }, (_, idx) => idx + 1).map((h) => (
                        <option key={h} value={h}>
                          {String(h).padStart(2, "0")}
                        </option>
                      ))}
                    </select>
                    <select
                      aria-label="Minute"
                      value={minute}
                      onChange={(e) => updateParts({ minute: Number(e.target.value) })}
                      className="h-9 rounded-xl border border-[#EAECEF] bg-[#FAFAFB] px-2.5 text-xs font-medium text-[#0B0D12] tabular-nums focus:border-[#1D4ED8] focus:bg-white focus:outline-none"
                    >
                      {Array.from({ length: 60 }, (_, m) => m).map((m) => (
                        <option key={m} value={m}>
                          {String(m).padStart(2, "0")}
                        </option>
                      ))}
                    </select>
                  </div>

                  {/* Quick 5-minute grid */}
                  <div className="grid grid-cols-4 gap-1">
                    {MINUTE_STEPS.map((m) => (
                      <button
                        key={m}
                        type="button"
                        onClick={() => updateParts({ minute: m })}
                        className={cn(
                          "rounded-md py-1 text-[11px] font-medium tabular-nums transition-colors",
                          minute === m
                            ? "bg-[#EFF6FF] text-[#1D4ED8]"
                            : "text-[#667085] hover:bg-[#F2F4F7] hover:text-[#0B0D12]"
                        )}
                      >
                        :{String(m).padStart(2, "0")}
                      </button>
                    ))}
                  </div>

                  {/* AM / PM */}
                  <div className="grid grid-cols-2 rounded-full border border-[#EAECEF] bg-[#F5F6F8] p-0.5 text-xs font-medium">
                    <button
                      type="button"
                      onClick={() => updateParts({ isPm: false })}
                      className={cn(
                        "rounded-full py-1 transition-colors",
                        !isPm ? "bg-white text-[#0B0D12] shadow-xs" : "text-[#667085]"
                      )}
                    >
                      AM
                    </button>
                    <button
                      type="button"
                      onClick={() => updateParts({ isPm: true })}
                      className={cn(
                        "rounded-full py-1 transition-colors",
                        isPm ? "bg-white text-[#0B0D12] shadow-xs" : "text-[#667085]"
                      )}
                    >
                      PM
                    </button>
                  </div>
                </div>

                {/* Quick presets + Done */}
                <div className="space-y-2 border-t border-[#F2F4F7] pt-2.5">
                  <div className="flex flex-wrap gap-1">
                    {(
                      [
                        { id: "15m", label: "+15m" },
                        { id: "1h", label: "+1h" },
                        { id: "tonight", label: "8 PM" },
                        { id: "tomorrow", label: "Tmr 10 AM" },
                      ] as const
                    ).map((p) => (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => applyPreset(p.id)}
                        className="rounded-full bg-[#F5F6F8] px-2 py-0.5 text-[11px] font-medium text-[#344054] transition-colors hover:bg-[#EFF6FF] hover:text-[#1D4ED8]"
                      >
                        {p.label}
                      </button>
                    ))}
                  </div>
                  <button
                    type="button"
                    onClick={() => setOpen(false)}
                    className="h-8 w-full rounded-full bg-[#0B0D12] text-xs font-medium text-white transition-colors hover:bg-[#1D4ED8]"
                  >
                    Done
                  </button>
                </div>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
