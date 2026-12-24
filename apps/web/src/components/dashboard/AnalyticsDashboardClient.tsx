"use client";

import { useEffect, useMemo, useState } from "react";
import { DownloadSimple } from "@phosphor-icons/react";
import { cn } from "@/lib/utils";

export interface AnalyticsMessageRow {
  direction: string;
  delivery_state: string;
  created_at: string;
}

export interface AnalyticsLeadRow {
  intent: "hot" | "warm" | "cold";
  hasEmail: boolean;
  created_at: string;
}

export interface AnalyticsPlaybookRow {
  id: string;
  name: string;
  is_active: boolean;
  safety_mode: string;
  conversations: number;
}

function escapeCsvCell(value: string | number): string {
  const str = String(value).replace(/\0/g, "");
  const safe = /^[\s]*[=+\-@\t\r]/.test(str) ? `'${str}` : str;
  return `"${safe.replace(/"/g, '""')}"`;
}

function dayKeyUtc(d: Date): string {
  return d.toISOString().slice(0, 10);
}

const SHORT_DAY_UTC = new Intl.DateTimeFormat("en-US", {
  timeZone: "UTC",
  month: "short",
  day: "numeric",
});

export function AnalyticsDashboardClient({
  messages,
  leads,
  playbooks,
}: {
  messages: AnalyticsMessageRow[];
  leads: AnalyticsLeadRow[];
  playbooks: AnalyticsPlaybookRow[];
}) {
  const [rangeDays, setRangeDays] = useState<7 | 30 | 90>(30);
  const [nowMs, setNowMs] = useState<number | null>(null);

  useEffect(() => {
    setNowMs(Date.now());
  }, []);

  const stats = useMemo(() => {
    const refNow = nowMs ?? 0;
    const cutoff = refNow > 0 ? refNow - rangeDays * 24 * 60 * 60 * 1000 : 0;

    const filteredMessages =
      cutoff > 0
        ? messages.filter((m) => new Date(m.created_at).getTime() >= cutoff)
        : messages;
    const filteredLeads =
      cutoff > 0
        ? leads.filter((l) => new Date(l.created_at).getTime() >= cutoff)
        : leads;

    const inbound = filteredMessages.filter((m) => m.direction === "inbound").length;
    const dmsSent = filteredMessages.filter(
      (m) => m.direction === "outbound" && m.delivery_state === "sent"
    ).length;
    const emails = filteredLeads.filter((l) => l.hasEmail).length;
    const hot = filteredLeads.filter((l) => l.intent === "hot").length;
    const captureRate =
      inbound > 0 ? Math.round((filteredLeads.length / inbound) * 100) : 0;

    // Full range buckets for accurate CSV export; chart shows last 14 days for readability
    const csvBuckets: Array<{ key: string; label: string; inbound: number; sent: number }> = [];
    if (refNow > 0) {
      for (let i = rangeDays - 1; i >= 0; i--) {
        const d = new Date(refNow - i * 24 * 60 * 60 * 1000);
        const key = dayKeyUtc(d);
        csvBuckets.push({
          key,
          label: SHORT_DAY_UTC.format(d),
          inbound: 0,
          sent: 0,
        });
      }
      const bucketMap = new Map(csvBuckets.map((b) => [b.key, b]));
      for (const m of filteredMessages) {
        const d = new Date(m.created_at);
        if (Number.isNaN(d.getTime())) continue;
        const b = bucketMap.get(dayKeyUtc(d));
        if (!b) continue;
        if (m.direction === "inbound") b.inbound += 1;
        else if (m.delivery_state === "sent") b.sent += 1;
      }
    }

    const buckets = csvBuckets.slice(-14);
    const maxBar = Math.max(
      1,
      ...buckets.map((b) => Math.max(b.inbound, b.sent))
    );

    return {
      inbound,
      dmsSent,
      emails,
      hot,
      captureRate,
      buckets,
      csvBuckets,
      maxBar,
    };
  }, [messages, leads, rangeDays, nowMs]);

  const handleExportCsv = () => {
    const lines = [
      ["Date (UTC)", "Inbound Messages", "DMs Delivered"].map(escapeCsvCell).join(","),
      ...stats.csvBuckets.map((b) =>
        [b.key, b.inbound, b.sent].map(escapeCsvCell).join(",")
      ),
    ];
    const blob = new Blob([lines.join("\n")], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `inboxhog-analytics-${rangeDays}d.csv`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  return (
    <div className="space-y-6">
      {/* Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex rounded-full border border-[#E4E7EC] bg-white p-1 text-xs font-semibold">
          {([7, 30, 90] as const).map((days) => (
            <button
              key={days}
              type="button"
              aria-pressed={rangeDays === days}
              onClick={() => setRangeDays(days)}
              className={cn(
                "rounded-full px-4 py-1.5 transition-colors",
                rangeDays === days
                  ? "bg-[#1D4ED8] text-white"
                  : "text-[#525866] hover:text-[#0B0D12]"
              )}
            >
              Last {days} days
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={handleExportCsv}
          className="inline-flex items-center gap-1.5 rounded-full border border-[#E4E7EC] bg-white px-4 py-2 text-xs font-semibold text-[#0B0D12] hover:border-[#BFDBFE] hover:bg-[#EFF6FF] hover:text-[#1D4ED8]"
        >
          <DownloadSimple className="h-4 w-4" />
          Export report (CSV)
        </button>
      </div>

      {/* KPI Strip */}
      <div className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-5">
        {[
          { label: "Inbound messages", value: stats.inbound.toLocaleString("en-US") },
          { label: "DMs delivered", value: stats.dmsSent.toLocaleString("en-US") },
          { label: "Emails captured", value: stats.emails.toLocaleString("en-US") },
          { label: "Hot leads", value: stats.hot.toLocaleString("en-US") },
          { label: "Lead capture rate", value: `${stats.captureRate}%` },
        ].map((card) => (
          <div
            key={card.label}
            className="rounded-2xl border border-[#E4E7EC] bg-white p-5 shadow-[0_1px_2px_rgba(16,24,40,0.03)]"
          >
            <p className="text-xs font-medium text-[#525866]">{card.label}</p>
            <p
              suppressHydrationWarning
              className="font-display mt-2 text-3xl font-semibold tracking-[-0.03em] text-[#0B0D12] tabular-nums"
            >
              {card.value}
            </p>
          </div>
        ))}
      </div>

      {/* Daily Volume Bar Chart */}
      <section className="rounded-[22px] border border-[#E4E7EC] bg-white p-5 shadow-[0_1px_3px_rgba(16,24,40,0.03)] sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-2 pb-5">
          <div>
            <h2 className="font-display text-base font-semibold text-[#0B0D12]">
              Daily messaging volume
            </h2>
            <p className="text-xs text-[#667085]">
              Inbound comments &amp; DMs vs outbound replies delivered (UTC)
            </p>
          </div>
          <div className="flex items-center gap-4 text-xs text-[#525866]">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-[#93C5FD]" />
              Inbound
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-[#1D4ED8]" />
              DMs sent
            </span>
          </div>
        </div>

        <div className="flex h-52 items-end gap-2 overflow-x-auto pb-2">
          {stats.buckets.length === 0 ? (
            <div className="flex h-full w-full items-center justify-center text-xs text-[#667085]">
              Loading timeline…
            </div>
          ) : (
            stats.buckets.map((bucket) => {
              const inPct = Math.round((bucket.inbound / stats.maxBar) * 100);
              const outPct = Math.round((bucket.sent / stats.maxBar) * 100);
              return (
                <div
                  key={bucket.key}
                  className="flex min-w-[34px] flex-1 flex-col items-center gap-2"
                  title={`${bucket.label}: ${bucket.inbound} inbound, ${bucket.sent} sent`}
                >
                  <div className="flex h-40 w-full items-end justify-center gap-1">
                    <div
                      className="w-2.5 rounded-t-md bg-[#93C5FD] transition-all"
                      style={{ height: `${bucket.inbound > 0 ? Math.max(8, inPct) : 2}%` }}
                    />
                    <div
                      className="w-2.5 rounded-t-md bg-[#1D4ED8] transition-all"
                      style={{ height: `${bucket.sent > 0 ? Math.max(8, outPct) : 2}%` }}
                    />
                  </div>
                  <span className="truncate text-[10px] text-[#667085]">
                    {bucket.label}
                  </span>
                </div>
              );
            })
          )}
        </div>
      </section>

      {/* Playbook Breakdown Table */}
      <section className="overflow-hidden rounded-[22px] border border-[#E4E7EC] bg-white shadow-[0_1px_3px_rgba(16,24,40,0.03)]">
          <div className="border-b border-[#E4E7EC] px-5 py-4">
          <h2 className="font-display text-base font-semibold text-[#0B0D12]">
            Automation performance
          </h2>
          <p className="text-xs text-[#667085]">Triggered conversations (last 90 days)</p>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[520px] text-left text-xs">
            <thead>
              <tr className="font-display border-b border-[#E4E7EC] bg-[#F8F9FB] text-xs font-semibold text-[#475467]">
                <th className="px-5 py-3">Automation</th>
                <th className="px-4 py-3">Mode</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-5 py-3 text-right">Triggered conversations</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F2F4F7]">
              {playbooks.length === 0 ? (
                <tr>
                  <td colSpan={4} className="px-5 py-8 text-center text-[#667085]">
                    No Playbooks created yet.
                  </td>
                </tr>
              ) : (
                playbooks.map((pb) => (
                  <tr key={pb.id} className="hover:bg-[#F8F9FB]/60">
                    <td className="px-5 py-3.5 font-medium text-[#0B0D12]">
                      {pb.name}
                    </td>
                    <td className="px-4 py-3.5 text-[#525866]">
                      {pb.safety_mode === "auto_send" ? "Auto-Send" : "Draft & Approve"}
                    </td>
                    <td className="px-4 py-3.5">
                      <span
                        className={cn(
                          "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-medium",
                          pb.is_active
                            ? "border-[#DBEAFE] bg-[#EFF6FF] text-[#1D4ED8]"
                            : "border-[#EAECEF] bg-[#F8F9FA] text-[#667085]"
                        )}
                      >
                        {pb.is_active ? "Live" : "Paused"}
                      </span>
                    </td>
                    <td className="px-5 py-3.5 text-right font-semibold text-[#0B0D12] tabular-nums">
                      {pb.conversations.toLocaleString("en-US")}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
