"use client";

import {
  type KeyboardEvent,
  type PointerEvent,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
} from "react";
import { cn } from "@/lib/utils";

export interface OverviewDailyPoint {
  date: string;
  inbound: number;
  dmsSent: number;
  emails: number;
  hotLeads: number;
}

type SegmentKey = "all" | "dmsSent" | "inbound" | "leads";
type PeriodDays = 7 | 14 | 30;

const SVG_W = 560;
const SVG_H = 156;
const PAD_X = 8;
const PAD_Y = 14;

function formatDayShort(dateKey: string): string {
  const d = parseDayKey(dateKey);
  if (Number.isNaN(d.getTime())) return dateKey;
  return new Intl.DateTimeFormat(undefined, {
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  }).format(d);
}

function formatDayFull(dateKey: string): string {
  const d = parseDayKey(dateKey);
  if (Number.isNaN(d.getTime())) return dateKey;
  return new Intl.DateTimeFormat(undefined, {
    weekday: "short",
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  }).format(d);
}

function parseDayKey(dateKey: string): Date {
  return new Date(`${dateKey}T12:00:00Z`);
}

function valueForSegment(point: OverviewDailyPoint, seg: SegmentKey): number {
  if (seg === "dmsSent") return point.dmsSent;
  if (seg === "inbound") return point.inbound;
  if (seg === "leads") return point.emails + point.hotLeads;
  return point.inbound + point.dmsSent;
}

function buildSplinePaths(points: Array<{ x: number; y: number }>) {
  if (points.length === 0) return { line: "", area: "" };
  if (points.length === 1) {
    const p = points[0];
    const line = `M ${PAD_X} ${p.y} L ${SVG_W - PAD_X} ${p.y}`;
    const area = `${line} L ${SVG_W - PAD_X} ${SVG_H} L ${PAD_X} ${SVG_H} Z`;
    return { line, area };
  }

  let line = `M ${points[0].x.toFixed(1)} ${points[0].y.toFixed(1)}`;
  for (let i = 0; i < points.length - 1; i++) {
    const p0 = points[Math.max(0, i - 1)];
    const p1 = points[i];
    const p2 = points[i + 1];
    const p3 = points[Math.min(points.length - 1, i + 2)];

    const cp1x = p1.x + (p2.x - p0.x) / 6;
    const cp1y = Math.max(PAD_Y, Math.min(SVG_H - PAD_Y, p1.y + (p2.y - p0.y) / 6));
    const cp2x = p2.x - (p3.x - p1.x) / 6;
    const cp2y = Math.max(PAD_Y, Math.min(SVG_H - PAD_Y, p2.y - (p3.y - p1.y) / 6));

    line += ` C ${cp1x.toFixed(1)} ${cp1y.toFixed(1)}, ${cp2x.toFixed(1)} ${cp2y.toFixed(1)}, ${p2.x.toFixed(1)} ${p2.y.toFixed(1)}`;
  }

  const last = points[points.length - 1];
  const first = points[0];
  const area = `${line} L ${last.x.toFixed(1)} ${SVG_H} L ${first.x.toFixed(1)} ${SVG_H} Z`;
  return { line, area };
}

const SEGMENTS: Array<{ id: SegmentKey; label: string }> = [
  { id: "all", label: "All" },
  { id: "dmsSent", label: "DMs sent" },
  { id: "inbound", label: "Inbound" },
  { id: "leads", label: "Leads" },
];

const PERIODS: PeriodDays[] = [7, 14, 30];

export function HomeVelocityCard({
  dailySeries,
}: {
  dailySeries: OverviewDailyPoint[];
}) {
  const gradientId = useId();
  const svgRef = useRef<SVGSVGElement | null>(null);
  const [segment, setSegment] = useState<SegmentKey>("all");
  const [period, setPeriod] = useState<PeriodDays>(14);
  const [scrubIdx, setScrubIdx] = useState<number | null>(null);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  const {
    windowSeries,
    periodTotal,
    deltaLabel,
    periodInbound,
    periodDms,
    periodLeads,
    coords,
    paths,
    startLabel,
    endLabel,
    midLabel,
  } = useMemo(() => {
    const win = dailySeries.slice(-period);
    const prevWin = dailySeries.slice(-period * 2, -period);

    const total = win.reduce((acc, p) => acc + valueForSegment(p, segment), 0);
    const prevTotal = prevWin.reduce((acc, p) => acc + valueForSegment(p, segment), 0);

    let delta = "Steady";
    if (prevTotal > 0) {
      const pct = Math.round(((total - prevTotal) / prevTotal) * 100);
      if (pct > 0) delta = `+${pct}% vs prior ${period}d`;
      else if (pct < 0) delta = `${pct}% vs prior ${period}d`;
      else delta = `0% vs prior ${period}d`;
    } else if (total > 0) {
      delta = `Active in last ${period}d`;
    } else {
      delta = `No activity in ${period}d`;
    }

    const pIn = win.reduce((acc, p) => acc + p.inbound, 0);
    const pDm = win.reduce((acc, p) => acc + p.dmsSent, 0);
    const pLeads = win.reduce((acc, p) => acc + p.emails + p.hotLeads, 0);

    const maxVal = Math.max(1, ...win.map((p) => valueForSegment(p, segment)));
    const innerW = SVG_W - PAD_X * 2;
    const innerH = SVG_H - PAD_Y * 2;

    const pts = win.map((p, i) => {
      const ratio = win.length > 1 ? i / (win.length - 1) : 0.5;
      const v = valueForSegment(p, segment);
      return {
        x: PAD_X + ratio * innerW,
        y: SVG_H - PAD_Y - (v / maxVal) * innerH,
      };
    });

    const midIdx = Math.floor((win.length - 1) / 2);

    return {
      windowSeries: win,
      periodTotal: total,
      deltaLabel: delta,
      periodInbound: pIn,
      periodDms: pDm,
      periodLeads: pLeads,
      coords: pts,
      paths: buildSplinePaths(pts),
      startLabel: win[0]?.date ?? "",
      midLabel: win[midIdx]?.date ?? "",
      endLabel: win[win.length - 1]?.date ?? "",
    };
  }, [dailySeries, period, segment]);

  const safeScrubIdx =
    scrubIdx !== null && scrubIdx >= 0 && scrubIdx < windowSeries.length
      ? scrubIdx
      : null;
  const activePoint = safeScrubIdx !== null ? windowSeries[safeScrubIdx] : null;
  const activeCoord = safeScrubIdx !== null ? coords[safeScrubIdx] : null;

  const displayTotal = activePoint
    ? valueForSegment(activePoint, segment)
    : periodTotal;
  const displayInbound = activePoint ? activePoint.inbound : periodInbound;
  const displayDms = activePoint ? activePoint.dmsSent : periodDms;
  const displayLeads = activePoint
    ? activePoint.emails + activePoint.hotLeads
    : periodLeads;

  const updateScrubFromClientX = (clientX: number) => {
    const svg = svgRef.current;
    if (!svg || windowSeries.length === 0) return;
    const rect = svg.getBoundingClientRect();
    if (rect.width <= 0) return;
    const ratio = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
    const idx = Math.round(ratio * (windowSeries.length - 1));
    setScrubIdx(idx);
  };

  const handlePointerDown = (e: PointerEvent<SVGSVGElement>) => {
    e.currentTarget.setPointerCapture?.(e.pointerId);
    updateScrubFromClientX(e.clientX);
  };

  const handlePointerMove = (e: PointerEvent<SVGSVGElement>) => {
    updateScrubFromClientX(e.clientX);
  };

  const handleKeyDown = (e: KeyboardEvent<SVGSVGElement>) => {
    if (windowSeries.length === 0) return;
    if (e.key === "ArrowLeft") {
      e.preventDefault();
      setScrubIdx((prev) =>
        prev === null ? windowSeries.length - 1 : Math.max(0, prev - 1)
      );
    } else if (e.key === "ArrowRight") {
      e.preventDefault();
      setScrubIdx((prev) =>
        prev === null ? 0 : Math.min(windowSeries.length - 1, prev + 1)
      );
    } else if (e.key === "Escape") {
      setScrubIdx(null);
    }
  };

  return (
    <section className="overflow-hidden rounded-[20px] border border-[#E4E7EC]/90 bg-white shadow-[0_12px_32px_-18px_rgba(11,13,18,0.12),0_1px_2px_rgba(11,13,18,0.04)] transition-shadow duration-200 hover:shadow-[0_18px_40px_-18px_rgba(29,78,216,0.14)]">
      <div className="p-5 sm:p-6">
        {/* Top Row: Title + Period Switcher */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-sm font-semibold text-[#0B0D12]">
              Activity velocity
            </h2>
            <p className="mt-0.5 text-[11px] text-[#667085]">
              Hover or scrub the curve to inspect any day
            </p>
          </div>

          <div
            role="group"
            aria-label="Chart timeframe"
            className="inline-flex rounded-full border border-[#EAECEF] bg-[#F5F6F8] p-0.5 text-xs font-medium"
          >
            {PERIODS.map((p) => (
              <button
                key={p}
                type="button"
                aria-pressed={period === p}
                onClick={() => {
                  setPeriod(p);
                  setScrubIdx(null);
                }}
                className={cn(
                  "rounded-full px-3 py-1 tabular-nums transition-all",
                  period === p
                    ? "bg-white text-[#0B0D12] shadow-[0_1px_2px_rgba(11,13,18,0.08)]"
                    : "text-[#667085] hover:text-[#0B0D12]"
                )}
              >
                {p}d
              </button>
            ))}
          </div>
        </div>

        {/* Headline Metric + Segment Switcher */}
        <div className="mt-5 flex flex-wrap items-end justify-between gap-4">
          <div>
            <div className="flex flex-wrap items-baseline gap-2.5">
              <p className="font-display text-3xl font-semibold leading-none tracking-[-0.03em] text-[#0B0D12] tabular-nums">
                {displayTotal.toLocaleString("en-US")}
              </p>
              <span
                suppressHydrationWarning
                aria-live="polite"
                className={cn(
                  "text-xs font-medium tabular-nums",
                  activePoint
                    ? "text-[#1D4ED8]"
                    : deltaLabel.startsWith("+")
                      ? "text-[#1D4ED8]"
                      : "text-[#667085]"
                )}
              >
                {activePoint && mounted
                  ? formatDayFull(activePoint.date)
                  : deltaLabel}
              </span>
            </div>
          </div>

          <div
            role="group"
            aria-label="Activity metric filter"
            className="flex flex-wrap items-center gap-1"
          >
            {SEGMENTS.map((seg) => {
              const active = segment === seg.id;
              return (
                <button
                  key={seg.id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setSegment(seg.id)}
                  className={cn(
                    "rounded-full px-3 py-1 text-[11px] font-medium transition-colors",
                    active
                      ? "bg-[#EFF6FF] text-[#1D4ED8]"
                      : "text-[#667085] hover:bg-[#F5F6F8] hover:text-[#0B0D12]"
                  )}
                >
                  {seg.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Interactive Scrubbable SVG Spline Chart */}
        <div className="mt-5">
          <svg
            ref={svgRef}
            viewBox={`0 0 ${SVG_W} ${SVG_H}`}
            className="h-[164px] w-full cursor-crosshair touch-none select-none overflow-visible focus:outline-none focus-visible:ring-2 focus-visible:ring-[#1D4ED8]/35 focus-visible:rounded-lg"
            tabIndex={0}
            role="slider"
            aria-label={`Activity velocity chart for the last ${period} days`}
            aria-valuemin={0}
            aria-valuemax={Math.max(0, windowSeries.length - 1)}
            aria-valuenow={safeScrubIdx ?? Math.max(0, windowSeries.length - 1)}
            aria-valuetext={
              activePoint && mounted
                ? `${formatDayFull(activePoint.date)}: ${displayTotal} total`
                : `${displayTotal} total over last ${period} days`
            }
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerLeave={() => setScrubIdx(null)}
            onPointerCancel={() => setScrubIdx(null)}
            onBlur={() => setScrubIdx(null)}
            onKeyDown={handleKeyDown}
          >
            <defs>
              <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#1D4ED8" stopOpacity="0.16" />
                <stop offset="100%" stopColor="#1D4ED8" stopOpacity="0" />
              </linearGradient>
            </defs>

            {/* Hairline Horizontal Guides */}
            {[0.25, 0.55, 0.85].map((ratio) => (
              <line
                key={ratio}
                x1={PAD_X}
                x2={SVG_W - PAD_X}
                y1={SVG_H * ratio}
                y2={SVG_H * ratio}
                stroke="#F2F4F7"
                strokeWidth="1"
              />
            ))}

            {/* Filled Area & Smooth Curve */}
            {paths.area && (
              <path d={paths.area} fill={`url(#${gradientId})`} />
            )}
            {paths.line && (
              <path
                d={paths.line}
                fill="none"
                stroke="#1D4ED8"
                strokeWidth="2.2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            )}

            {/* Scrub Crosshair & Cobalt Focus Ring */}
            {activeCoord && (
              <>
                <line
                  x1={activeCoord.x}
                  x2={activeCoord.x}
                  y1={PAD_Y - 4}
                  y2={SVG_H}
                  stroke="#1D4ED8"
                  strokeOpacity="0.28"
                  strokeWidth="1"
                  strokeDasharray="3 3"
                />
                <circle
                  cx={activeCoord.x}
                  cy={activeCoord.y}
                  r="6"
                  fill="#1D4ED8"
                  fillOpacity="0.16"
                />
                <circle
                  cx={activeCoord.x}
                  cy={activeCoord.y}
                  r="3.5"
                  fill="#FFFFFF"
                  stroke="#1D4ED8"
                  strokeWidth="2"
                />
              </>
            )}
          </svg>

          {/* Local Date Axis Labels */}
          <div
            suppressHydrationWarning
            className="mt-1.5 flex items-center justify-between text-[11px] text-[#8A94A6] tabular-nums"
          >
            <span>{mounted && startLabel ? formatDayShort(startLabel) : ""}</span>
            <span>{mounted && midLabel ? formatDayShort(midLabel) : ""}</span>
            <span>{mounted && endLabel ? formatDayShort(endLabel) : ""}</span>
          </div>
        </div>
      </div>

      {/* Bottom 3-Column Live Breakdown Strip */}
      <div className="grid grid-cols-3 divide-x divide-[#F2F4F7] border-t border-[#F2F4F7] bg-[#FAFAFB]">
        {[
          { label: "Inbound caught", value: displayInbound, dot: "bg-[#98A2B3]" },
          { label: "DMs sent", value: displayDms, dot: "bg-[#1D4ED8]" },
          { label: "Leads & emails", value: displayLeads, dot: "bg-[#0B0D12]" },
        ].map((item) => (
          <div key={item.label} className="px-4 py-3.5 sm:px-6">
            <div className="flex items-center gap-1.5 text-[11px] font-medium text-[#667085]">
              <span className={cn("h-1.5 w-1.5 rounded-full", item.dot)} />
              <span className="truncate">{item.label}</span>
            </div>
            <p className="font-display mt-1 text-base font-semibold text-[#0B0D12] tabular-nums">
              {item.value.toLocaleString("en-US")}
            </p>
          </div>
        ))}
      </div>
    </section>
  );
}
