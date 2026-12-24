"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowRight, Check, Plus } from "@phosphor-icons/react";
import { DialogModal } from "@/components/ui/dialog-modal";
import { cn } from "@/lib/utils";

export interface OverviewAccount {
  id: string;
  handle: string;
  token_expires_at: string | null;
}

export interface OverviewPlaybook {
  id: string;
  name: string;
  trigger_type: string;
  trigger_keywords: string[];
  safety_mode: string;
  is_active: boolean;
}

export interface OverviewPost {
  id: string;
  caption: string;
  status: string;
  scheduled_for: string;
  playbook_id: string | null;
}

export interface OverviewLead {
  id: string;
  ig_handle: string;
  full_name: string | null;
  email: string | null;
  intent: "hot" | "warm" | "cold";
  created_at: string;
}

export interface OverviewChecklistItem {
  label: string;
  ready: boolean;
}

const UTC_DATE_FMT = new Intl.DateTimeFormat("en-US", {
  timeZone: "UTC",
  month: "short",
  day: "numeric",
  hour: "numeric",
  minute: "2-digit",
});

function formatShortUtc(iso: string): string {
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? "Scheduled" : `${UTC_DATE_FMT.format(d)} UTC`;
}

export function DashboardOverviewClient({
  workspaceName,
  inboundCaught,
  dmsSent,
  emailsCaptured,
  hotLeads,
  pendingDrafts,
  failedPosts,
  activePlaybookCount,
  connectedAccounts,
  playbooks,
  upcomingPosts,
  recentLeads,
  checklist,
}: {
  workspaceName: string;
  inboundCaught: number;
  dmsSent: number;
  emailsCaptured: number;
  hotLeads: number;
  pendingDrafts: number;
  failedPosts: number;
  activePlaybookCount: number;
  connectedAccounts: OverviewAccount[];
  playbooks: OverviewPlaybook[];
  upcomingPosts: OverviewPost[];
  recentLeads: OverviewLead[];
  checklist: OverviewChecklistItem[];
}) {
  const [statusOpen, setStatusOpen] = useState(false);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  const hasAccount = connectedAccounts.length > 0;
  const readyCount = checklist.filter((c) => c.ready).length;
  const setupSteps = [
    { label: "Connect Instagram", done: hasAccount, href: "/dashboard/settings" },
    { label: "Publish a Playbook", done: activePlaybookCount > 0, href: "/dashboard/schedule" },
    { label: "Deliver first DM", done: dmsSent > 0, href: "/dashboard/inbox" },
  ];
  const setupComplete = setupSteps.every((s) => s.done);

  const primaryCue =
    pendingDrafts > 0
      ? {
          title: `${pendingDrafts} AI draft${pendingDrafts === 1 ? "" : "s"} awaiting review`,
          cta: "Review in Inbox",
          href: "/dashboard/inbox",
        }
      : failedPosts > 0
        ? {
            title: `${failedPosts} scheduled Reel${failedPosts === 1 ? "" : "s"} need attention`,
            cta: "Open Calendar",
            href: "/dashboard/schedule?tab=calendar",
          }
        : !hasAccount
          ? {
              title: "Connect your Instagram account to go live",
              cta: "Connect Instagram",
              href: "/dashboard/settings",
            }
          : activePlaybookCount === 0
            ? {
                title: "Launch your first Comment-to-DM automation",
                cta: "Open Studio",
                href: "/dashboard/schedule",
              }
            : null;

  return (
    <div className="space-y-6">
      {/* Calm Single-Row Editorial Header */}
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-[clamp(1.65rem,2.6vw,2.15rem)] font-semibold tracking-[-0.03em] text-[#0B0D12]">
            Good day,{" "}
            <span className="font-editorial-serif font-normal italic text-[#1D4ED8]">
              {workspaceName}
            </span>
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setStatusOpen(true)}
            className="inline-flex h-9 items-center gap-2 rounded-full border border-[#EAECEF] bg-white px-3.5 text-xs font-medium text-[#525866] transition-colors hover:border-[#D0D5DD] hover:text-[#0B0D12]"
          >
            <span className="h-1.5 w-1.5 rounded-full bg-[#1D4ED8]" />
            System {readyCount}/{checklist.length}
          </button>
          <Link
            href="/dashboard/inbox"
            className="inline-flex h-9 items-center rounded-full border border-[#EAECEF] bg-white px-4 text-xs font-medium text-[#0B0D12] transition-colors hover:bg-[#F8F9FA]"
          >
            Inbox{pendingDrafts > 0 ? ` (${pendingDrafts})` : ""}
          </Link>
          <Link
            href="/dashboard/schedule"
            className="inline-flex h-9 items-center gap-1.5 rounded-full bg-[#1D4ED8] px-4 text-xs font-semibold text-white transition-colors hover:bg-[#1E40AF]"
          >
            <Plus className="h-3.5 w-3.5" weight="bold" />
            New Playbook
          </Link>
        </div>
      </header>

      {/* Unified Monochrome Metric Bar (zero boxed card clutter) */}
      <section className="grid grid-cols-2 divide-x divide-y divide-[#EAECEF] overflow-hidden rounded-2xl border border-[#EAECEF] bg-white sm:grid-cols-4 sm:divide-y-0">
        {[
          { label: "Inbound", value: inboundCaught },
          { label: "DMs sent", value: dmsSent },
          { label: "Emails", value: emailsCaptured },
          { label: "Hot leads", value: hotLeads },
        ].map((metric) => (
          <div key={metric.label} className="px-5 py-4 sm:px-6 sm:py-5">
            <p className="text-xs font-medium text-[#667085]">{metric.label}</p>
            <p
              suppressHydrationWarning
              className="font-display mt-1.5 text-3xl font-semibold tracking-[-0.03em] text-[#0B0D12] tabular-nums"
            >
              {mounted ? metric.value.toLocaleString("en-US") : metric.value}
            </p>
          </div>
        ))}
      </section>

      {/* Single Focused Next-Step Cue */}
      {primaryCue && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#EAECEF] bg-white px-5 py-3.5">
          <div className="flex items-center gap-2.5 text-sm font-medium text-[#0B0D12]">
            <span className="h-2 w-2 rounded-full bg-[#1D4ED8]" />
            <span>{primaryCue.title}</span>
          </div>
          <Link
            href={primaryCue.href}
            className="inline-flex items-center gap-1 text-xs font-semibold text-[#1D4ED8] hover:underline"
          >
            {primaryCue.cta}
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      )}

      {/* Calm 2-Column Workspace Canvas */}
      <div className="grid gap-5 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)]">
        <div className="space-y-5">
          {/* Compact 3-step checklist only while incomplete */}
          {!setupComplete && (
            <section className="rounded-2xl border border-[#EAECEF] bg-white p-5">
              <div className="flex items-center justify-between pb-3">
                <h2 className="font-display text-sm font-semibold text-[#0B0D12]">
                  Quick setup
                </h2>
                <Link
                  href="/dashboard/onboarding"
                  className="text-xs font-medium text-[#1D4ED8] hover:underline"
                >
                  Guided tour
                </Link>
              </div>
              <ul className="divide-y divide-[#F2F4F7]">
                {setupSteps.map((step) => (
                  <li key={step.label}>
                    <Link
                      href={step.href}
                      className="flex items-center justify-between py-2.5 text-xs transition-colors hover:text-[#1D4ED8]"
                    >
                      <span className="flex items-center gap-2.5">
                        <span
                          className={cn(
                            "flex h-4.5 w-4.5 items-center justify-center rounded-full border",
                            step.done
                              ? "border-[#1D4ED8] bg-[#1D4ED8] text-white"
                              : "border-[#D0D5DD] bg-white"
                          )}
                        >
                          {step.done ? <Check className="h-3 w-3" weight="bold" /> : null}
                        </span>
                        <span
                          className={cn(
                            "font-medium",
                            step.done ? "text-[#8A94A6] line-through" : "text-[#0B0D12]"
                          )}
                        >
                          {step.label}
                        </span>
                      </span>
                      <ArrowRight className="h-3.5 w-3.5 text-[#98A2B3]" />
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          )}

          {/* Active Automations */}
          <section className="rounded-2xl border border-[#EAECEF] bg-white p-5">
            <div className="flex items-center justify-between pb-3">
              <h2 className="font-display text-sm font-semibold text-[#0B0D12]">
                Automations
              </h2>
              <Link
                href="/dashboard/schedule"
                className="text-xs font-medium text-[#1D4ED8] hover:underline"
              >
                Manage
              </Link>
            </div>
            {playbooks.length === 0 ? (
              <p className="py-6 text-center text-xs text-[#667085]">
                No Playbooks yet.
              </p>
            ) : (
              <ul className="divide-y divide-[#F2F4F7]">
                {playbooks.slice(0, 4).map((pb) => (
                  <li key={pb.id}>
                    <Link
                      href="/dashboard/schedule"
                      className="flex items-center justify-between gap-3 py-2.5 text-xs hover:text-[#1D4ED8]"
                    >
                      <span className="flex min-w-0 items-center gap-2.5">
                        <span
                          className={cn(
                            "h-1.5 w-1.5 shrink-0 rounded-full",
                            pb.is_active ? "bg-[#1D4ED8]" : "bg-[#CBD5E1]"
                          )}
                        />
                        <span className="truncate font-medium text-[#0B0D12]">
                          {pb.name}
                        </span>
                      </span>
                      <span className="shrink-0 text-[#667085]">
                        {pb.trigger_keywords[0] || pb.trigger_type.replace("_", " ")}
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </section>

          {/* Upcoming Reels */}
          {upcomingPosts.length > 0 && (
            <section className="rounded-2xl border border-[#EAECEF] bg-white p-5">
              <div className="flex items-center justify-between pb-3">
                <h2 className="font-display text-sm font-semibold text-[#0B0D12]">
                  Upcoming Reels
                </h2>
                <Link
                  href="/dashboard/schedule?tab=calendar"
                  className="text-xs font-medium text-[#1D4ED8] hover:underline"
                >
                  Calendar
                </Link>
              </div>
              <ul className="divide-y divide-[#F2F4F7]">
                {upcomingPosts.slice(0, 3).map((post) => (
                  <li
                    key={post.id}
                    className="flex items-center justify-between gap-3 py-2.5 text-xs"
                  >
                    <span className="truncate font-medium text-[#0B0D12]">
                      {post.caption || "Untitled Reel"}
                    </span>
                    <span className="shrink-0 text-[#667085]">
                      {formatShortUtc(post.scheduled_for)}
                    </span>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>

        {/* Right: Recent Contacts */}
        <section className="rounded-2xl border border-[#EAECEF] bg-white p-5">
          <div className="flex items-center justify-between pb-3">
            <h2 className="font-display text-sm font-semibold text-[#0B0D12]">
              Recent contacts
            </h2>
            <Link
              href="/dashboard/leads"
              className="text-xs font-medium text-[#1D4ED8] hover:underline"
            >
              View all
            </Link>
          </div>
          {recentLeads.length === 0 ? (
            <p className="py-10 text-center text-xs text-[#667085]">
              Captured handles and emails appear here automatically.
            </p>
          ) : (
            <ul className="divide-y divide-[#F2F4F7]">
              {recentLeads.slice(0, 6).map((lead) => (
                <li
                  key={lead.id}
                  className="flex items-center justify-between gap-3 py-3 text-xs"
                >
                  <div className="min-w-0">
                    <p className="truncate font-medium text-[#0B0D12]">
                      @{lead.ig_handle.replace(/^@+/, "")}
                    </p>
                    {lead.email && (
                      <p className="truncate text-[11px] text-[#667085]">
                        {lead.email}
                      </p>
                    )}
                  </div>
                  <span className="inline-flex shrink-0 items-center gap-1.5 text-[11px] font-medium capitalize text-[#525866]">
                    <span
                      className={cn(
                        "h-1.5 w-1.5 rounded-full",
                        lead.intent === "hot"
                          ? "bg-[#0B0D12]"
                          : lead.intent === "warm"
                            ? "bg-[#1D4ED8]"
                            : "bg-[#CBD5E1]"
                      )}
                    />
                    {lead.intent}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      {/* System Status Modal (keeps main screen whisper-clean) */}
      <DialogModal
        open={statusOpen}
        onClose={() => setStatusOpen(false)}
        title="System readiness"
        subtitle={`${readyCount} of ${checklist.length} integrations configured`}
        maxWidthClass="max-w-sm"
      >
        <ul className="divide-y divide-[#F2F4F7]">
          {checklist.map((item) => (
            <li
              key={item.label}
              className="flex items-center justify-between py-2.5 text-xs"
            >
              <span className="font-medium text-[#0B0D12]">{item.label}</span>
              <span
                className={cn(
                  "inline-flex items-center gap-1.5 font-medium",
                  item.ready ? "text-[#1D4ED8]" : "text-[#8A94A6]"
                )}
              >
                <span
                  className={cn(
                    "h-1.5 w-1.5 rounded-full",
                    item.ready ? "bg-[#1D4ED8]" : "bg-[#CBD5E1]"
                  )}
                />
                {item.ready ? "Ready" : "Pending"}
              </span>
            </li>
          ))}
        </ul>
      </DialogModal>
    </div>
  );
}
