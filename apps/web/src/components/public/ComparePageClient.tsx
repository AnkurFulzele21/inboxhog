"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowRight, Check, Minus, X } from "@phosphor-icons/react";
import {
  COMPETITOR_COMPARISONS,
  type CompetitorComparison,
} from "@/lib/public-docs-data";
import { cn } from "@/lib/utils";

type VolumeKey = "c500" | "c5000" | "c25000";

const LOGO_MAP: Record<string, string> = {
  manychat: "/logos/manychat.webp",
  linkdm: "/logos/linkdm.webp",
  instantdm: "/logos/instantdm.webp",
  inro: "/logos/inro.webp",
  creatorflow: "/logos/creatorflow.webp",
};

function CompetitorBrandIcon({ id, name }: { id: string; name: string }) {
  const frame =
    "flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#E4E7EC] bg-white p-1.5 shadow-[0_2px_6px_rgba(11,13,18,0.05)]";

  if (id === "stack") {
    return (
      <span
        className="flex h-10 w-12 shrink-0 items-center justify-center -space-x-2 rounded-xl border border-[#E4E7EC] bg-white px-1 shadow-[0_2px_6px_rgba(11,13,18,0.05)]"
        aria-hidden="true"
      >
        <img
          src="/logos/postiz.webp"
          alt="Postiz"
          className="h-5 w-5 rounded-md bg-white object-contain ring-1 ring-white"
        />
        <img
          src="/logos/manychat.webp"
          alt="ManyChat"
          className="h-5 w-5 rounded-md bg-white object-contain ring-1 ring-white"
        />
      </span>
    );
  }

  const src = LOGO_MAP[id];
  return (
    <span className={frame}>
      {src ? (
        <img
          src={src}
          alt={name}
          className="h-6 w-6 rounded-md object-contain"
        />
      ) : (
        <img
          src="/logos/inboxhog.webp"
          alt={name}
          className="h-6 w-6 rounded-md object-contain"
        />
      )}
    </span>
  );
}

const VOLUME_LABELS: Array<{ key: VolumeKey; label: string }> = [
  { key: "c500", label: "500 contacts" },
  { key: "c5000", label: "5,000 contacts" },
  { key: "c25000", label: "25,000 contacts" },
];

export function ComparePageClient() {
  const [volume, setVolume] = useState<VolumeKey>("c5000");
  const [selected, setSelected] = useState<CompetitorComparison | null>(null);
  const [selectedMode, setSelectedMode] = useState<"compare" | "switch">("compare");

  const inboxHogCloudPrice = volume === "c25000" ? 79 : volume === "c5000" ? 29 : 29;
  const chartRows = [
    {
      name: "InboxHog Self-Host",
      plan: "Docker (AGPL-3.0)",
      price: 0,
      highlight: true,
    },
    {
      name: "InboxHog Cloud",
      plan: volume === "c25000" ? "Pro · Unlimited" : "Starter · Unlimited",
      price: inboxHogCloudPrice,
      highlight: true,
    },
    ...COMPETITOR_COMPARISONS.map((c) => ({
      name: c.name,
      plan: c.planLabel[volume],
      price: c.pricing[volume] ?? 0,
      highlight: false,
    })),
  ].sort((a, b) => a.price - b.price);

  const maxPrice = Math.max(...chartRows.map((r) => r.price), 100);

  return (
    <div className="bg-[#F8F9FB]">
      {/* 2-Column Hero matching MailCheap compare */}
      <section className="mx-auto max-w-[1200px] px-4 pb-16 pt-14 md:px-8 md:pt-20">
        <div className="grid items-start gap-10 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)]">
          <div>
            <p className="font-display text-xs font-semibold text-[#1D4ED8]">
              Honest Comparisons
            </p>
            <h1 className="font-display mt-3 text-[clamp(2.4rem,4.4vw,3.6rem)] font-semibold leading-[1.06] tracking-[-0.035em] text-[#0B0D12]">
              Compare InboxHog{" "}
              <span className="font-editorial-serif font-normal italic text-[#1D4ED8]">
                to every auto-DM tool
              </span>{" "}
              you know.
            </h1>
            <p className="mt-4 max-w-md text-sm leading-relaxed text-[#525866]">
              Published pricing, what AI agents can actually run, what each competitor still does better today, and how to switch in minutes.
            </p>

            {/* Volume Switcher */}
            <div className="mt-6 flex flex-wrap gap-1.5 rounded-xl border border-[#E4E7EC] bg-white p-1 w-fit">
              {VOLUME_LABELS.map((v) => (
                <button
                  key={v.key}
                  type="button"
                  onClick={() => setVolume(v.key)}
                  className={cn(
                    "rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors",
                    volume === v.key
                      ? "bg-[#EFF6FF] text-[#1D4ED8]"
                      : "text-[#525866] hover:text-[#0B0D12]"
                  )}
                >
                  {v.label}
                </button>
              ))}
            </div>

            <div className="mt-7 flex flex-wrap items-center gap-3">
              <Link
                href="/login"
                className="inline-flex h-11 items-center gap-2 rounded-full bg-[#1D4ED8] px-6 text-sm font-semibold text-white shadow-[0_6px_20px_rgba(29,78,216,0.22)] hover:bg-[#1E40AF]"
              >
                Get started
                <ArrowRight className="h-4 w-4" weight="bold" />
              </Link>
              <Link
                href="/pricing"
                className="inline-flex h-11 items-center rounded-full border border-[#D0D5DD] bg-white px-5 text-sm font-medium text-[#344054] hover:bg-[#F2F4F7]"
              >
                Calculate my plan
              </Link>
            </div>

            <div className="mt-5 flex flex-wrap items-center gap-2 text-xs">
              <span className="font-medium text-[#667085]">Deep dives:</span>
              <Link
                href="/compare/manychat"
                className="inline-flex items-center gap-1 rounded-full border border-[#DBEAFE] bg-[#EFF6FF] px-3 py-1 font-semibold text-[#1D4ED8] transition-colors hover:bg-[#DBEAFE]"
              >
                InboxHog vs ManyChat
                <ArrowRight className="h-3 w-3" weight="bold" />
              </Link>
              <Link
                href="/compare/postiz"
                className="inline-flex items-center gap-1 rounded-full border border-[#DBEAFE] bg-[#EFF6FF] px-3 py-1 font-semibold text-[#1D4ED8] transition-colors hover:bg-[#DBEAFE]"
              >
                InboxHog vs Postiz
                <ArrowRight className="h-3 w-3" weight="bold" />
              </Link>
              <Link
                href="/compare/linkdm"
                className="inline-flex items-center gap-1 rounded-full border border-[#DBEAFE] bg-[#EFF6FF] px-3 py-1 font-semibold text-[#1D4ED8] transition-colors hover:bg-[#DBEAFE]"
              >
                InboxHog vs LinkDM
                <ArrowRight className="h-3 w-3" weight="bold" />
              </Link>
              <Link
                href="/compare/instantdm"
                className="inline-flex items-center gap-1 rounded-full border border-[#DBEAFE] bg-[#EFF6FF] px-3 py-1 font-semibold text-[#1D4ED8] transition-colors hover:bg-[#DBEAFE]"
              >
                InboxHog vs InstantDM
                <ArrowRight className="h-3 w-3" weight="bold" />
              </Link>
              <Link
                href="/compare/open-source-manychat-alternative"
                className="inline-flex items-center gap-1 rounded-full border border-[#DBEAFE] bg-[#EFF6FF] px-3 py-1 font-semibold text-[#1D4ED8] transition-colors hover:bg-[#DBEAFE]"
              >
                Open-Source Alternative
                <ArrowRight className="h-3 w-3" weight="bold" />
              </Link>
            </div>
          </div>

          {/* Right Cost Bar Card */}
          <div className="rounded-2xl border border-[#E4E7EC] bg-white p-6 shadow-[0_12px_36px_rgba(16,24,40,0.05)]">
            <div className="mb-5 flex items-center justify-between gap-2">
              <p className="text-xs font-semibold text-[#0B0D12]">
                Estimated monthly cost ({VOLUME_LABELS.find((v) => v.key === volume)?.label})
              </p>
              <span className="font-mono text-[0.7rem] text-[#667085]">USD / mo</span>
            </div>

            <div className="space-y-3.5">
              {chartRows.map((row) => {
                const widthPct = row.price === 0 ? 4 : Math.max(8, Math.round((row.price / maxPrice) * 100));
                return (
                  <div
                    key={row.name}
                    className="grid grid-cols-[118px_minmax(0,1fr)_46px] items-center gap-2.5 text-xs sm:grid-cols-[175px_minmax(0,1fr)_100px_56px] sm:gap-3"
                  >
                    <span
                      className={cn(
                        "truncate font-medium",
                        row.highlight ? "font-semibold text-[#1D4ED8]" : "text-[#0B0D12]"
                      )}
                    >
                      {row.name}
                    </span>
                    <div className="h-2.5 overflow-hidden rounded-full bg-[#F2F4F7]">
                      <div
                        className={cn(
                          "h-full rounded-full transition-all duration-300",
                          row.highlight ? "bg-[#1D4ED8]" : "bg-[#98A2B3]"
                        )}
                        style={{ width: `${widthPct}%` }}
                      />
                    </div>
                    <span className="hidden truncate text-[0.7rem] text-[#667085] sm:inline">
                      {row.plan}
                    </span>
                    <span
                      className={cn(
                        "text-right font-mono font-semibold tabular-nums",
                        row.highlight ? "text-[#1D4ED8]" : "text-[#344054]"
                      )}
                    >
                      {row.price === 0 ? "Free" : `$${row.price}`}
                    </span>
                  </div>
                );
              })}
            </div>

            <p className="mt-5 border-t border-[#E4E7EC] pt-3.5 text-[0.72rem] leading-relaxed text-[#667085]">
              Estimated list pricing based on publicly published plans for comparison. Verify current vendor tiers before switching.
            </p>
          </div>
        </div>
      </section>

      {/* Competitor Card Grid matching MailCheap f_04.jpg */}
      <section className="mx-auto max-w-[1200px] px-4 pb-24 md:px-8">
        <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
          {COMPETITOR_COMPARISONS.map((comp) => {
            const compPrice = comp.pricing[volume] ?? 0;
            return (
              <article
                key={comp.id}
                className="flex flex-col justify-between rounded-2xl border border-[#E4E7EC] bg-white p-6 shadow-[0_1px_2px_rgba(16,24,40,0.03)] transition-all hover:border-[#BFDBFE] hover:shadow-[0_10px_28px_rgba(29,78,216,0.06)]"
              >
                <div>
                  <div className="flex items-center gap-3">
                    <CompetitorBrandIcon id={comp.id} name={comp.name} />
                    <h2 className="font-display text-lg font-semibold text-[#0B0D12]">
                      InboxHog vs {comp.name}
                    </h2>
                  </div>

                  <p className="mt-4 text-sm leading-relaxed text-[#525866]">
                    {comp.summary}
                  </p>
                </div>

                <div className="mt-6 space-y-4">
                  <div className="flex items-center justify-between rounded-xl border border-[#E4E7EC] bg-[#F8F9FB] px-3.5 py-2.5 text-xs">
                    <span className="text-[#525866]">
                      {VOLUME_LABELS.find((v) => v.key === volume)?.label}:
                    </span>
                    <span className="font-mono font-semibold text-[#0B0D12] tabular-nums">
                      ${inboxHogCloudPrice} <span className="font-normal text-[#667085]">vs</span> ${compPrice}
                    </span>
                  </div>

                  <div className="flex items-center justify-between gap-2 text-xs font-semibold">
                    <div className="flex items-center gap-3">
                      <button
                        type="button"
                        onClick={() => {
                          setSelected(comp);
                          setSelectedMode("compare");
                        }}
                        className="inline-flex items-center gap-1 text-[#1D4ED8] hover:underline"
                      >
                        Compare
                        <ArrowRight className="h-3.5 w-3.5" weight="bold" />
                      </button>
                      {comp.id === "manychat" ? (
                        <Link
                          href="/compare/manychat"
                          className="text-[#525866] hover:text-[#1D4ED8] hover:underline"
                        >
                          Full page
                        </Link>
                      ) : comp.id === "linkdm" ? (
                        <Link
                          href="/compare/linkdm"
                          className="text-[#525866] hover:text-[#1D4ED8] hover:underline"
                        >
                          Full page
                        </Link>
                      ) : comp.id === "instantdm" ? (
                        <Link
                          href="/compare/instantdm"
                          className="text-[#525866] hover:text-[#1D4ED8] hover:underline"
                        >
                          Full page
                        </Link>
                      ) : comp.id === "stack" ? (
                        <Link
                          href="/compare/postiz"
                          className="text-[#525866] hover:text-[#1D4ED8] hover:underline"
                        >
                          vs Postiz
                        </Link>
                      ) : null}
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setSelected(comp);
                        setSelectedMode("switch");
                      }}
                      className="text-[#525866] hover:text-[#0B0D12]"
                    >
                      Switch guide
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      </section>

      {/* Side-by-side Detail Modal */}
      {selected ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label={`InboxHog vs ${selected.name}`}
        >
          <div
            aria-hidden="true"
            className="fixed inset-0 bg-[#0B0D12]/35 backdrop-blur-[2px]"
            onClick={() => setSelected(null)}
          />
          <div className="relative z-10 w-full max-w-2xl rounded-2xl border border-[#E4E7EC] bg-white p-6 shadow-2xl md:p-7">
            <div className="flex items-start justify-between gap-4">
              <div>
                <h3 className="font-display text-2xl font-semibold text-[#0B0D12]">
                  InboxHog vs {selected.name}
                </h3>
                <p className="mt-1 text-xs text-[#525866]">{selected.summary}</p>
              </div>
              <button
                type="button"
                onClick={() => setSelected(null)}
                aria-label="Close comparison"
                className="rounded-lg p-1.5 text-[#667085] hover:bg-[#F2F4F7] hover:text-[#0B0D12]"
              >
                <X className="h-4.5 w-4.5" weight="bold" />
              </button>
            </div>

            <div className="mt-5 flex gap-2 border-b border-[#E4E7EC] pb-3 text-xs">
              <button
                type="button"
                onClick={() => setSelectedMode("compare")}
                className={cn(
                  "rounded-lg px-3 py-1.5 font-semibold",
                  selectedMode === "compare"
                    ? "bg-[#EFF6FF] text-[#1D4ED8]"
                    : "text-[#525866] hover:bg-[#F8F9FB]"
                )}
              >
                Feature Matrix
              </button>
              <button
                type="button"
                onClick={() => setSelectedMode("switch")}
                className={cn(
                  "rounded-lg px-3 py-1.5 font-semibold",
                  selectedMode === "switch"
                    ? "bg-[#EFF6FF] text-[#1D4ED8]"
                    : "text-[#525866] hover:bg-[#F8F9FB]"
                )}
              >
                3-Step Switch Guide
              </button>
            </div>

            {selectedMode === "compare" ? (
              <div className="mt-4 overflow-x-auto">
                <table className="w-full border-collapse text-left text-sm">
                  <thead>
                    <tr className="border-b border-[#E4E7EC] text-xs font-semibold text-[#475569]">
                      <th className="py-2.5 pr-4">Capability</th>
                      <th className="px-3 py-2.5 text-center text-[#1D4ED8]">InboxHog</th>
                      <th className="px-3 py-2.5 text-center">{selected.name}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#F2F4F7]">
                    {[
                      { label: "Open-source & Docker self-host", ih: true, other: selected.hasOpenSource },
                      { label: "CLI + SKILL.md + Remote MCP", ih: true, other: selected.hasMcpCli },
                      { label: "Built-in Reel scheduler", ih: true, other: selected.hasReelScheduler },
                      { label: "AI Closer w/ URL whitelist", ih: "Yes", other: selected.hasAiCloser },
                      { label: "Follow-Gate check", ih: true, other: selected.hasFollowGate },
                      { label: "Interactive DM button cards", ih: true, other: selected.hasButtonCards },
                    ].map((r) => (
                      <tr key={r.label}>
                        <td className="py-2.5 pr-4 text-[#344054]">{r.label}</td>
                        <td className="px-3 py-2.5 text-center">
                          {typeof r.ih === "string" ? (
                            <span className="font-mono text-xs font-semibold text-[#1D4ED8]">{r.ih}</span>
                          ) : r.ih ? (
                            <Check className="mx-auto h-4 w-4 text-[#1D4ED8]" weight="bold" />
                          ) : (
                            <Minus className="mx-auto h-4 w-4 text-[#98A2B3]" />
                          )}
                        </td>
                        <td className="px-3 py-2.5 text-center">
                          {typeof r.other === "string" ? (
                            <span className="font-mono text-xs text-[#525866]">{r.other}</span>
                          ) : r.other ? (
                            <Check className="mx-auto h-4 w-4 text-[#475569]" weight="bold" />
                          ) : (
                            <Minus className="mx-auto h-4 w-4 text-[#98A2B3]" />
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <ol className="mt-5 space-y-3">
                {selected.switchSteps.map((step, i) => (
                  <li key={step} className="flex gap-3 text-sm text-[#344054]">
                    <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#EFF6FF] font-mono text-xs font-semibold text-[#1D4ED8]">
                      {i + 1}
                    </span>
                    <span className="pt-0.5 leading-relaxed">{step}</span>
                  </li>
                ))}
              </ol>
            )}

            <div className="mt-6 flex flex-wrap justify-end gap-2.5 border-t border-[#E4E7EC] pt-4">
              {selected.id === "manychat" ? (
                <Link
                  href="/compare/manychat"
                  className="mr-auto rounded-xl px-2 py-2 text-xs font-semibold text-[#1D4ED8] hover:underline"
                >
                  Open full ManyChat breakdown →
                </Link>
              ) : selected.id === "linkdm" ? (
                <Link
                  href="/compare/linkdm"
                  className="mr-auto rounded-xl px-2 py-2 text-xs font-semibold text-[#1D4ED8] hover:underline"
                >
                  Open full LinkDM breakdown →
                </Link>
              ) : selected.id === "instantdm" ? (
                <Link
                  href="/compare/instantdm"
                  className="mr-auto rounded-xl px-2 py-2 text-xs font-semibold text-[#1D4ED8] hover:underline"
                >
                  Open full InstantDM breakdown →
                </Link>
              ) : selected.id === "stack" ? (
                <Link
                  href="/compare/postiz"
                  className="mr-auto rounded-xl px-2 py-2 text-xs font-semibold text-[#1D4ED8] hover:underline"
                >
                  Open full Postiz breakdown →
                </Link>
              ) : null}
              <button
                type="button"
                onClick={() => setSelected(null)}
                className="rounded-xl border border-[#D0D5DD] px-4 py-2 text-xs font-medium text-[#344054] hover:bg-[#F2F4F7]"
              >
                Close
              </button>
              <Link
                href="/login"
                className="rounded-xl bg-[#1D4ED8] px-4 py-2 text-xs font-semibold text-white hover:bg-[#1E40AF]"
              >
                Start 7-day trial →
              </Link>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
