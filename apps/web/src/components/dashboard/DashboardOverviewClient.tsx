"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { ArrowRight, CalendarBlank, Check, Fire, Lightning, Plus, X } from "@phosphor-icons/react";
import { AnimatePresence, motion } from "motion/react";
import { Confetti, type ConfettiRef } from "@/components/ui/confetti";
import { ToggleSwitch } from "@/components/ui/toggle-switch";
import { cn } from "@/lib/utils";
import {
  notifyDashboard,
  openConnectInstagramModal,
} from "./DashboardNotifications";
import { HomeAccountCard, type HomeAccountItem } from "./HomeAccountCard";
import { HomeKpiCard } from "./HomeKpiCard";
import { HomeStreakHealthCard } from "./HomeStreakHealthCard";
import { HomeVelocityCard, type OverviewDailyPoint } from "./HomeVelocityCard";
import { TestAutomationModal } from "./TestAutomationModal";

export type OverviewAccount = HomeAccountItem;
export type { OverviewDailyPoint };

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
  full_name?: string | null;
  email: string | null;
  intent: "hot" | "warm" | "cold";
  created_at: string;
}

const LOCAL_DATE_FMT = new Intl.DateTimeFormat(undefined, {
  month: "short",
  day: "numeric",
  hour: "numeric",
  minute: "2-digit",
});

const LOCAL_SHORT_DATE = new Intl.DateTimeFormat(undefined, {
  month: "short",
  day: "numeric",
});

function formatLocalDateTime(iso: string): string {
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? "Scheduled" : LOCAL_DATE_FMT.format(d);
}

function formatLocalShort(iso: string): string {
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? "" : LOCAL_SHORT_DATE.format(d);
}

function getLocalGreeting(): string {
  const hour = new Date().getHours();
  if (hour < 12) return "Good morning";
  if (hour < 18) return "Good afternoon";
  return "Good evening";
}

export function DashboardOverviewClient({
  greetingName,
  inboundCaught,
  dmsSent,
  emailsCaptured,
  hotLeads,
  pendingDrafts,
  failedPosts,
  activePlaybookCount,
  connectedAccounts,
  playbooks: initialPlaybooks,
  upcomingPosts,
  recentLeads,
  dailySeries,
  accountActivity,
  playbookCounts,
  loadError = false,
}: {
  greetingName: string;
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
  dailySeries: OverviewDailyPoint[];
  accountActivity: Record<string, number[]>;
  playbookCounts: Record<string, number>;
  loadError?: boolean;
}) {
  const [mounted, setMounted] = useState(false);
  const [showWelcomeCelebration, setShowWelcomeCelebration] = useState(false);
  const confettiRef = useRef<ConfettiRef>(null);
  const [playbooks, setPlaybooks] = useState<OverviewPlaybook[]>(initialPlaybooks);
  const [activeCount, setActiveCount] = useState(activePlaybookCount);
  const [togglingIds, setTogglingIds] = useState<Record<string, boolean>>({});
  const togglingRef = useRef<Set<string>>(new Set());
  const [activityTab, setActivityTab] = useState<"contacts" | "reels">("contacts");
  const [testModalOpen, setTestModalOpen] = useState(false);

  useEffect(() => {
    setMounted(true);
    try {
      const params = new URLSearchParams(window.location.search);
      const fromQuery = params.get("welcome") === "1";
      const fromStorage = window.localStorage.getItem("inboxhog_pending_welcome") === "1";
      const alreadyWelcomed = window.localStorage.getItem("inboxhog_welcomed_v1") === "1";

      if (fromQuery || (fromStorage && !alreadyWelcomed)) {
        window.localStorage.setItem("inboxhog_welcomed_v1", "1");
        window.localStorage.removeItem("inboxhog_pending_welcome");
        setShowWelcomeCelebration(true);

        if (fromQuery) {
          params.delete("welcome");
          const cleanQs = params.toString();
          const cleanUrl = `${window.location.pathname}${cleanQs ? `?${cleanQs}` : ""}${window.location.hash}`;
          window.history.replaceState(null, "", cleanUrl);
        }

        const t1 = window.setTimeout(() => {
          confettiRef.current?.fire({
            particleCount: 65,
            angle: 60,
            spread: 60,
            startVelocity: 15,
            origin: { x: 0.08, y: 0.65 },
          });
        }, 180);
        const t2 = window.setTimeout(() => {
          confettiRef.current?.fire({
            particleCount: 65,
            angle: 120,
            spread: 60,
            startVelocity: 15,
            origin: { x: 0.92, y: 0.65 },
          });
        }, 360);
        const t3 = window.setTimeout(() => {
          confettiRef.current?.fire({
            particleCount: 50,
            angle: 90,
            spread: 85,
            startVelocity: 14,
            origin: { x: 0.5, y: 0.35 },
          });
        }, 620);

        return () => {
          window.clearTimeout(t1);
          window.clearTimeout(t2);
          window.clearTimeout(t3);
        };
      }
    } catch {
      // Ignore storage access errors in restricted browsers.
    }
  }, []);

  useEffect(() => {
    setPlaybooks(initialPlaybooks);
  }, [initialPlaybooks]);

  useEffect(() => {
    setActiveCount(activePlaybookCount);
  }, [activePlaybookCount]);

  const hasAccount = connectedAccounts.length > 0;
  const replyRate =
    inboundCaught > 0 ? Math.min(100, Math.round((dmsSent / inboundCaught) * 100)) : 0;

  const setupSteps = [
    { label: "Connect Instagram", done: hasAccount, href: "/dashboard/accounts", action: "connect" as const },
    { label: "Publish an automation", done: activeCount > 0, href: "/dashboard/schedule" },
    { label: "Deliver first DM", done: dmsSent > 0, href: "/dashboard/inbox" },
  ];
  const setupComplete = setupSteps.every((s) => s.done);

  // Only show top action cue for urgent live issues; Quick setup handles onboarding steps cleanly without duplication.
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
        : null;

  const handleTogglePlaybook = async (pb: OverviewPlaybook, nextActive: boolean) => {
    const prevActive = pb.is_active;
    if (prevActive === nextActive || togglingRef.current.has(pb.id)) return;
    togglingRef.current.add(pb.id);
    const appliedDelta = nextActive ? 1 : -1;
    setTogglingIds((prev) => ({ ...prev, [pb.id]: true }));
    setPlaybooks((prev) =>
      prev.map((row) => (row.id === pb.id ? { ...row, is_active: nextActive } : row))
    );
    setActiveCount((prev) => Math.max(0, prev + appliedDelta));

    try {
      const res = await fetch(`/api/playbooks/${encodeURIComponent(pb.id)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isActive: nextActive }),
      });
      const json = (await res.json().catch(() => ({}))) as {
        playbook?: { is_active?: boolean };
        error?: string;
      };
      if (!res.ok) {
        throw new Error(json.error || "Could not update automation.");
      }
      const serverActive =
        typeof json.playbook?.is_active === "boolean"
          ? json.playbook.is_active
          : nextActive;
      if (serverActive !== nextActive) {
        setPlaybooks((prev) =>
          prev.map((row) => (row.id === pb.id ? { ...row, is_active: serverActive } : row))
        );
        setActiveCount((prev) =>
          Math.max(0, prev + (serverActive ? 1 : -1) - appliedDelta)
        );
      }
      notifyDashboard({
        message: serverActive
          ? `${pb.name} is now active.`
          : `${pb.name} paused.`,
        tone: "success",
      });
    } catch (err) {
      setPlaybooks((prev) =>
        prev.map((row) => (row.id === pb.id ? { ...row, is_active: prevActive } : row))
      );
      setActiveCount((prev) => Math.max(0, prev - appliedDelta));
      notifyDashboard({
        message: err instanceof Error ? err.message : "Could not update automation.",
        tone: "error",
      });
    } finally {
      togglingRef.current.delete(pb.id);
      setTogglingIds((prev) => {
        const next = { ...prev };
        delete next[pb.id];
        return next;
      });
    }
  };

  const recent14 = dailySeries.slice(-14);
  const rawPrimary = connectedAccounts[0]?.handle?.replace(/^@+/, "").trim() || "";
  const primaryHandle = rawPrimary ? `@${rawPrimary}` : null;
  const primaryActivePlaybook = playbooks.find((p) => p.is_active) ?? null;

  let streakDays = 0;
  for (let i = dailySeries.length - 1; i >= 0; i--) {
    const pt = dailySeries[i];
    if (pt && pt.inbound + pt.dmsSent > 0) {
      streakDays += 1;
    } else if (i < dailySeries.length - 1) {
      break;
    }
  }

  const heroSubtitle = !hasAccount
    ? "Connect Instagram to turn Reel comments into instant DMs and qualified leads."
    : activeCount === 0
      ? `Connected as ${primaryHandle} · launch your first automation to go live.`
      : `${activeCount} active automation${activeCount === 1 ? "" : "s"}${primaryHandle ? ` across ${connectedAccounts.length === 1 ? primaryHandle : `${connectedAccounts.length} accounts`}` : ""}${inboundCaught > 0 ? ` · ${replyRate}% reply rate` : ""}`;

  return (
    <div className="space-y-5">
      <Confetti ref={confettiRef} />

      <AnimatePresence>
        {showWelcomeCelebration && (
          <motion.div
            role="status"
            initial={{ opacity: 0, y: -10, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -8, scale: 0.98 }}
            transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
            className="flex flex-wrap items-center justify-between gap-4 rounded-[20px] border border-[#BFDBFE] bg-gradient-to-r from-[#EFF6FF] via-white to-[#EFF6FF] px-5 py-4 shadow-[0_10px_28px_-14px_rgba(29,78,216,0.28)]"
          >
            <div>
              <p className="font-display text-sm font-semibold text-[#0B0D12]">
                Welcome to your studio,{" "}
                <span className="font-editorial-serif font-normal italic text-[#1D4ED8]">
                  {greetingName}!
                </span>
              </p>
              <p className="mt-0.5 text-xs text-[#525866]">
                You&apos;re all set. Schedule your first Reel or launch a Comment-to-DM automation to catch leads automatically.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <Link
                href="/dashboard/schedule"
                className="inline-flex h-8 items-center gap-1.5 rounded-full bg-[#1D4ED8] px-4 text-xs font-semibold text-white transition-colors hover:bg-[#1E40AF]"
              >
                Schedule a Reel
                <ArrowRight className="h-3.5 w-3.5" weight="bold" />
              </Link>
              <button
                type="button"
                aria-label="Dismiss welcome banner"
                onClick={() => setShowWelcomeCelebration(false)}
                className="rounded-full p-1.5 text-[#667085] transition-colors hover:bg-[#DBEAFE]/60 hover:text-[#0B0D12]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Editorial Cobalt Meadow Welcome Hero */}
      <header className="relative overflow-hidden rounded-[22px] border border-[#DBEAFE] bg-white px-5 py-5 shadow-[0_14px_40px_-20px_rgba(29,78,216,0.18)] sm:rounded-[24px] sm:px-8 sm:py-8">
        <img
          src="/images/hero-cobalt-meadow.jpg"
          alt=""
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 h-full w-full select-none object-cover object-[center_72%]"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-gradient-to-r from-white/95 via-white/92 to-white/25"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-white/40 to-transparent"
        />

        <div className="relative z-10 flex flex-wrap items-center justify-between gap-4 sm:gap-5">
          <div className="min-w-0 max-w-xl">
            <h1
              suppressHydrationWarning
              className="font-display text-[1.45rem] font-semibold leading-tight tracking-[-0.03em] text-[#0B0D12] sm:text-[1.9rem] lg:text-[2.25rem]"
            >
              {mounted ? getLocalGreeting() : "Good day"},{" "}
              <span className="font-editorial-serif font-normal italic text-[#1D4ED8] break-words">
                {greetingName}
              </span>
            </h1>
            <p className="mt-1.5 text-xs font-medium text-[#475467] sm:text-sm">
              {heroSubtitle}
            </p>
            {hasAccount && (
              <div className="mt-3 inline-flex flex-wrap items-center gap-x-2.5 gap-y-1 rounded-full border border-[#DBEAFE] bg-white/92 px-3.5 py-1.5 text-[11px] font-medium text-[#344054] shadow-[0_6px_18px_-10px_rgba(29,78,216,0.22)] backdrop-blur-md">
                <span className="inline-flex items-center gap-1.5 font-semibold text-[#0B0D12]">
                  <span className="h-1.5 w-1.5 rounded-full bg-[#1D4ED8] animate-pulse motion-reduce:animate-none" />
                  Webhook live
                </span>
                <span aria-hidden="true" className="text-[#CBD5E1]">·</span>
                <span className={cn("tabular-nums", failedPosts > 0 ? "font-semibold text-[#B42318]" : "text-[#475467]")}>
                  {failedPosts} failed {failedPosts === 1 ? "Reel" : "Reels"}
                </span>
                <span aria-hidden="true" className="text-[#CBD5E1]">·</span>
                <span className="inline-flex items-center gap-1 font-semibold text-[#1D4ED8] tabular-nums">
                  <Fire className="h-3 w-3" weight="fill" />
                  {streakDays}-day streak
                </span>
                <span aria-hidden="true" className="text-[#CBD5E1]">·</span>
                <button
                  type="button"
                  onClick={() => setTestModalOpen(true)}
                  className="inline-flex items-center gap-1 font-semibold text-[#1D4ED8] hover:underline"
                >
                  <Lightning className="h-3 w-3" weight="fill" />
                  Test my automation
                </button>
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <Link
              href="/dashboard/inbox"
              className="inline-flex h-10 items-center gap-2 rounded-full border border-white/85 bg-white/90 px-4 text-xs font-semibold text-[#0B0D12] shadow-[0_4px_14px_rgba(11,19,43,0.08)] backdrop-blur-md transition-colors hover:bg-white"
            >
              Inbox
              {pendingDrafts > 0 && (
                <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-[#1D4ED8] px-1.5 text-[10px] font-semibold text-white tabular-nums">
                  {pendingDrafts}
                </span>
              )}
            </Link>
            <Link
              href="/dashboard/schedule"
              className="inline-flex h-10 items-center gap-1.5 rounded-full bg-[#1D4ED8] px-4.5 text-xs font-semibold text-white shadow-[0_8px_22px_rgba(29,78,216,0.28)] transition-colors hover:bg-[#1E40AF]"
            >
              <Plus className="h-3.5 w-3.5" weight="bold" />
              New automation
            </Link>
          </div>
        </div>
      </header>

      {loadError && (
        <div
          role="alert"
          className="rounded-2xl border border-[#EAECEF] bg-white px-5 py-3 text-xs font-medium text-[#B42318]"
        >
          Some workspace metrics could not be loaded right now. Refresh the page to retry.
        </div>
      )}

      {/* 4 Interactive KPI Insight Cards with 14-day Hoverable Sparkbars */}
      <section className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        <HomeKpiCard
          label="Inbound"
          value={inboundCaught}
          subtitle="Comments & DMs"
          icon="inbound"
          href="/dashboard/inbox"
          series={recent14.map((d) => ({ date: d.date, value: d.inbound }))}
        />
        <HomeKpiCard
          label="DMs sent"
          value={dmsSent}
          subtitle={inboundCaught > 0 ? `${replyRate}% reply rate` : "Delivered automatically"}
          icon="sent"
          href="/dashboard/analytics"
          series={recent14.map((d) => ({ date: d.date, value: d.dmsSent }))}
        />
        <HomeKpiCard
          label="Emails"
          value={emailsCaptured}
          subtitle="Captured in DMs"
          icon="email"
          href="/dashboard/leads"
          series={recent14.map((d) => ({ date: d.date, value: d.emails }))}
        />
        <HomeKpiCard
          label="Hot leads"
          value={hotLeads}
          subtitle="High purchase intent"
          icon="hot"
          href="/dashboard/leads"
          series={recent14.map((d) => ({ date: d.date, value: d.hotLeads }))}
        />
      </section>

      {/* Single Focused Urgent Action Cue */}
      {primaryCue && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-[20px] border border-[#E4E7EC]/90 bg-white px-5 py-3.5 shadow-[0_10px_24px_-16px_rgba(11,13,18,0.12)]">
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

      {/* 12-Column Interactive Bento Workspace */}
      <div className="grid gap-5 lg:grid-cols-12">
        {/* Left: Scrubbable Velocity Chart + Live Automations */}
        <div className="space-y-5 lg:col-span-7">
          <HomeVelocityCard dailySeries={dailySeries} />

          <section className="rounded-[20px] border border-[#E4E7EC]/90 bg-white p-5 shadow-[0_12px_32px_-18px_rgba(11,13,18,0.12),0_1px_2px_rgba(11,13,18,0.04)]">
            <div className="flex items-center justify-between pb-3.5">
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
              <div className="flex flex-col items-center rounded-2xl border border-dashed border-[#D0D5DD] bg-[#F8FAFC] px-5 py-8 text-center">
                <p className="text-xs font-semibold text-[#0B0D12]">
                  No automations yet
                </p>
                <p className="mt-1 max-w-xs text-[11px] leading-relaxed text-[#667085]">
                  Click <strong className="font-semibold text-[#0B0D12]">New automation</strong> in the banner above to launch a Comment-to-DM flow in under a minute.
                </p>
              </div>
            ) : (
              <ul className="divide-y divide-[#F2F4F7]">
                {playbooks.slice(0, 6).map((pb) => {
                  const chats = playbookCounts[pb.id] ?? 0;
                  const kw =
                    pb.trigger_keywords[0] ||
                    pb.trigger_type.replace(/_/g, " ");
                  return (
                    <li
                      key={pb.id}
                      className="flex items-center justify-between gap-3 py-3 text-xs"
                    >
                      <Link
                        href="/dashboard/schedule"
                        className="flex min-w-0 flex-1 items-center gap-2.5 hover:text-[#1D4ED8]"
                      >
                        <span
                          className={cn(
                            "h-1.5 w-1.5 shrink-0 rounded-full",
                            pb.is_active ? "bg-[#1D4ED8]" : "bg-[#CBD5E1]"
                          )}
                        />
                        <span className="truncate font-semibold text-[#0B0D12]">
                          {pb.name}
                        </span>
                        <span className="hidden shrink-0 rounded-full bg-[#F5F6F8] px-2 py-0.5 text-[10px] font-medium text-[#525866] sm:inline">
                          {kw}
                        </span>
                      </Link>

                      <div className="flex shrink-0 items-center gap-3">
                        <span className="hidden text-[11px] text-[#667085] tabular-nums sm:inline">
                          {chats} {chats === 1 ? "chat" : "chats"}
                        </span>
                        <span className="hidden text-[11px] text-[#8A94A6] md:inline">
                          {pb.safety_mode === "auto_send" ? "Auto" : "Draft"}
                        </span>
                        <ToggleSwitch
                          size="sm"
                          checked={pb.is_active}
                          disabled={Boolean(togglingIds[pb.id])}
                          ariaLabel={`Toggle ${pb.name} automation`}
                          onChange={(next) => void handleTogglePlaybook(pb, next)}
                        />
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
        </div>

        {/* Right: Postiz Streak & Health + Connected Accounts + Tabbed Contacts/Reels + Quick Setup */}
        <div className="space-y-5 lg:col-span-5">
          <HomeStreakHealthCard
            dailySeries={dailySeries}
            failedPosts={failedPosts}
            hasAccount={hasAccount}
          />

          <HomeAccountCard
            accounts={connectedAccounts}
            accountActivity={accountActivity}
          />

          <section className="rounded-[20px] border border-[#E4E7EC]/90 bg-white p-5 shadow-[0_12px_32px_-18px_rgba(11,13,18,0.12),0_1px_2px_rgba(11,13,18,0.04)]">
            <div className="flex items-center justify-between gap-2 pb-3.5">
              <div
                role="group"
                aria-label="Recent workspace activity"
                className="inline-flex rounded-full border border-[#EAECEF] bg-[#F5F6F8] p-0.5 text-xs font-medium"
              >
                <button
                  type="button"
                  aria-pressed={activityTab === "contacts"}
                  onClick={() => setActivityTab("contacts")}
                  className={cn(
                    "rounded-full px-3 py-1 transition-all",
                    activityTab === "contacts"
                      ? "bg-white text-[#0B0D12] shadow-[0_1px_2px_rgba(11,13,18,0.08)]"
                      : "text-[#667085] hover:text-[#0B0D12]"
                  )}
                >
                  Contacts
                </button>
                <button
                  type="button"
                  aria-pressed={activityTab === "reels"}
                  onClick={() => setActivityTab("reels")}
                  className={cn(
                    "rounded-full px-3 py-1 transition-all",
                    activityTab === "reels"
                      ? "bg-white text-[#0B0D12] shadow-[0_1px_2px_rgba(11,13,18,0.08)]"
                      : "text-[#667085] hover:text-[#0B0D12]"
                  )}
                >
                  Reels
                </button>
              </div>

              <Link
                href={
                  activityTab === "contacts"
                    ? "/dashboard/leads"
                    : "/dashboard/schedule?tab=calendar"
                }
                className="text-xs font-medium text-[#1D4ED8] hover:underline"
              >
                {activityTab === "contacts" ? "View all" : "Calendar"}
              </Link>
            </div>

            {activityTab === "contacts" ? (
              recentLeads.length === 0 ? (
                <p className="py-10 text-center text-xs text-[#667085]">
                  Captured handles and emails appear here automatically.
                </p>
              ) : (
                <ul className="divide-y divide-[#F2F4F7]">
                  {recentLeads.slice(0, 5).map((lead) => {
                    const cleanHandle =
                      lead.ig_handle.replace(/^@+/, "").trim() || "instagram";
                    return (
                      <li
                        key={lead.id}
                        className="flex items-center justify-between gap-3 py-3 text-xs"
                      >
                        <div className="flex min-w-0 items-center gap-2.5">
                          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#F5F6F8] text-[10px] font-semibold text-[#344054]">
                            {cleanHandle.slice(0, 2).toUpperCase()}
                          </span>
                          <div className="min-w-0">
                            <p className="truncate font-semibold text-[#0B0D12]">
                              @{cleanHandle}
                            </p>
                            <p className="truncate text-[11px] text-[#667085]">
                              {lead.email || (mounted ? formatLocalShort(lead.created_at) : "New contact")}
                            </p>
                          </div>
                        </div>

                        <div className="shrink-0 text-right">
                          <span className="inline-flex items-center gap-1.5 text-[11px] font-medium capitalize text-[#525866]">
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
                          {lead.email && mounted && (
                            <p
                              suppressHydrationWarning
                              className="mt-0.5 text-[10px] text-[#8A94A6] tabular-nums"
                            >
                              {formatLocalShort(lead.created_at)}
                            </p>
                          )}
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )
            ) : upcomingPosts.length === 0 ? (
              <div className="flex flex-col items-center rounded-xl border border-dashed border-[#D0D5DD] bg-[#FAFAFB] px-4 py-8 text-center">
                <CalendarBlank className="h-5 w-5 text-[#667085]" />
                <p className="mt-2.5 text-xs font-semibold text-[#0B0D12]">
                  No upcoming Reels
                </p>
                <p className="mt-1 text-[11px] text-[#667085]">
                  Queue a Reel and link it to an automation flow.
                </p>
                <Link
                  href="/dashboard/schedule?tab=calendar"
                  className="mt-3.5 inline-flex h-8 items-center gap-1.5 rounded-full border border-[#EAECEF] bg-white px-4 text-xs font-semibold text-[#0B0D12] transition-colors hover:border-[#1D4ED8] hover:text-[#1D4ED8]"
                >
                  Schedule a Reel
                </Link>
              </div>
            ) : (
              <ul className="divide-y divide-[#F2F4F7]">
                {upcomingPosts.slice(0, 4).map((post) => (
                  <li
                    key={post.id}
                    className="flex items-center justify-between gap-3 py-3 text-xs"
                  >
                    <span className="truncate font-medium text-[#0B0D12]">
                      {post.caption || "Untitled Reel"}
                    </span>
                    <span
                      suppressHydrationWarning
                      className="shrink-0 text-[11px] text-[#667085] tabular-nums"
                    >
                      {mounted ? formatLocalDateTime(post.scheduled_for) : "Scheduled"}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </section>

          {!setupComplete && hasAccount && activeCount > 0 ? (
            <section className="rounded-[20px] border border-[#DBEAFE] bg-gradient-to-br from-[#EFF6FF] via-white to-white p-5 shadow-[0_12px_32px_-18px_rgba(29,78,216,0.2)]">
              <div className="flex items-start gap-3">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#1D4ED8] text-white shadow-[0_6px_14px_-6px_rgba(29,78,216,0.45)]">
                  <Lightning className="h-4.5 w-4.5" weight="fill" />
                </span>
                <div className="min-w-0">
                  <h2 className="font-display text-sm font-semibold text-[#0B0D12]">
                    Run your 5-second live test
                  </h2>
                  <p className="mt-1 text-xs leading-relaxed text-[#525866]">
                    Comment{" "}
                    <strong className="text-[#0B0D12]">
                      {primaryActivePlaybook?.trigger_keywords[0] || "your keyword"}
                    </strong>{" "}
                    on any Reel to confirm your auto-DM fires live.
                  </p>
                  <button
                    type="button"
                    onClick={() => setTestModalOpen(true)}
                    className="mt-3 inline-flex h-8 items-center gap-1.5 rounded-full bg-[#1D4ED8] px-4 text-xs font-semibold text-white transition-all hover:bg-[#1E40AF] active:scale-[0.98]"
                  >
                    Test my automation
                    <ArrowRight className="h-3 w-3" weight="bold" />
                  </button>
                </div>
              </div>
            </section>
          ) : !setupComplete ? (
            <section className="rounded-[20px] border border-[#E4E7EC]/90 bg-white p-5 shadow-[0_12px_32px_-18px_rgba(11,13,18,0.12),0_1px_2px_rgba(11,13,18,0.04)]">
              <div className="flex items-center justify-between pb-3">
                <h2 className="font-display text-sm font-semibold text-[#0B0D12]">
                  Quick setup
                </h2>
                <Link
                  href="/dashboard/onboarding"
                  className="text-xs font-medium text-[#1D4ED8] hover:underline"
                >
                  Setup wizard
                </Link>
              </div>
              <ul className="divide-y divide-[#F2F4F7]">
                {setupSteps.map((step) => (
                  <li key={step.label}>
                    {"action" in step && step.action === "connect" ? (
                      <button
                        type="button"
                        onClick={() => openConnectInstagramModal({ returnTo: "/dashboard" })}
                        className="flex w-full items-center justify-between py-2.5 text-left text-xs transition-colors hover:text-[#1D4ED8]"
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
                      </button>
                    ) : (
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
                    )}
                  </li>
                ))}
              </ul>
            </section>
          ) : null}
        </div>
      </div>

      <TestAutomationModal
        open={testModalOpen}
        onClose={() => setTestModalOpen(false)}
        primaryHandle={primaryHandle}
        playbookName={primaryActivePlaybook?.name ?? null}
        keyword={primaryActivePlaybook?.trigger_keywords[0] ?? null}
      />
    </div>
  );
}
