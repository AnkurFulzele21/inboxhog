"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowCounterClockwise,
  CaretDown,
  CheckCircle,
  Eye,
  EyeSlash,
  MagnifyingGlass,
  Plus,
  PushPin,
  PushPinSlash,
  ShieldCheck,
  Trash,
  WarningCircle,
} from "@phosphor-icons/react";
import { confirmAction } from "@/components/ui/confirm-dialog";
import { StatusNotice } from "@/components/ui/status-notice";
import { MetaPermissionsDisclosure } from "./MetaPermissionsDisclosure";
import { cn } from "@/lib/utils";
import {
  notifyDashboard,
  openConnectInstagramModal,
} from "./DashboardNotifications";

export interface ManagedAccountRow {
  id: string;
  channel: string;
  handle: string;
  is_active: boolean;
  is_pinned: boolean;
  is_hidden: boolean;
  daily_dm_count: number;
  hourly_dm_count?: number;
  meta_usage_pct?: number;
  circuit_breaker_until?: string | null;
  circuit_breaker_reason?: string | null;
  needs_reconnect?: boolean;
  chat_count: number;
  token_expires_at: string | null;
}

export function AccountsManagerClient({
  initialAccounts,
  plan,
  role,
  totalLeads,
  maxHourlyDms = 50,
  maxDailyDms = 200,
  migrationRequired = false,
  initialNotice = null,
  initialError = null,
}: {
  initialAccounts: ManagedAccountRow[];
  plan: string;
  role: string;
  totalLeads: number;
  maxHourlyDms?: number;
  maxDailyDms?: number;
  migrationRequired?: boolean;
  initialNotice?: string | null;
  initialError?: string | null;
}) {
  const isAdmin = role === "owner" || role === "admin";
  const router = useRouter();
  const [accounts, setAccounts] = useState<ManagedAccountRow[]>(initialAccounts);
  const [search, setSearch] = useState("");
  const [showHidden, setShowHidden] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [clearingId, setClearingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(initialError);
  const [notice, setNotice] = useState<string | null>(initialNotice);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  const visibleAccounts = useMemo(() => {
    const q = search.trim().toLowerCase();
    return accounts
      .filter((a) => (showHidden ? true : !a.is_hidden))
      .filter((a) =>
        q ? a.handle.toLowerCase().includes(q) || a.channel.toLowerCase().includes(q) : true
      )
      .sort((a, b) => Number(b.is_pinned) - Number(a.is_pinned));
  }, [accounts, search, showHidden]);

  const hiddenCount = accounts.filter((a) => a.is_hidden).length;

  const toggleFlag = async (
    acct: ManagedAccountRow,
    field: "isPinned" | "isHidden"
  ) => {
    if (!isAdmin || busyId === acct.id) return;
    setError(null);
    setNotice(null);
    const key = field === "isPinned" ? "is_pinned" : "is_hidden";
    const nextVal = !acct[key];
    setBusyId(acct.id);
    setAccounts((prev) =>
      prev.map((row) => (row.id === acct.id ? { ...row, [key]: nextVal } : row))
    );
    try {
      const res = await fetch("/api/accounts", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ accountId: acct.id, [field]: nextVal }),
      });
      const json = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) {
        throw new Error(json.error || "Failed to update account.");
      }
      setNotice(
        field === "isPinned"
          ? nextVal
            ? `Pinned @${acct.handle.replace(/^@+/, "")} to the top.`
            : `Unpinned @${acct.handle.replace(/^@+/, "")}.`
          : nextVal
            ? `Hidden @${acct.handle.replace(/^@+/, "")} from default view.`
            : `Restored @${acct.handle.replace(/^@+/, "")}.`
      );
    } catch (err) {
      setAccounts((prev) =>
        prev.map((row) => (row.id === acct.id ? { ...row, [key]: !nextVal } : row))
      );
      setError(err instanceof Error ? err.message : "Failed to update account.");
    } finally {
      setBusyId(null);
    }
  };

  const handleClearCircuitBreaker = async (acct: ManagedAccountRow) => {
    if (!isAdmin || clearingId === acct.id) return;
    setError(null);
    setNotice(null);
    setClearingId(acct.id);
    try {
      const res = await fetch("/api/accounts", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ accountId: acct.id, clearCircuitBreaker: true }),
      });
      const json = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) throw new Error(json.error || "Could not resume sending.");
      setAccounts((prev) =>
        prev.map((a) =>
          a.id === acct.id
            ? {
                ...a,
                circuit_breaker_until: null,
                circuit_breaker_reason: null,
              }
            : a
        )
      );
      notifyDashboard({
        message: `Resumed automated sending for @${acct.handle.replace(/^@+/, "")}.`,
        tone: "success",
      });
      setNotice(`Sending cooldown cleared for @${acct.handle.replace(/^@+/, "")}.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not resume sending.");
    } finally {
      setClearingId(null);
    }
  };

  const handleDisconnectAccount = async (acct: ManagedAccountRow) => {
    if (!isAdmin || busyId === acct.id) return;
    const cleanHandle = acct.handle.replace(/^@+/, "");
    const confirmed = await confirmAction({
      title: `Disconnect @${cleanHandle}?`,
      description:
        "This permanently removes its encrypted token, linked automations, scheduled posts, and conversation history.",
      confirmLabel: "Disconnect account",
      tone: "danger",
    });
    if (!confirmed) return;

    setError(null);
    setNotice(null);
    setBusyId(acct.id);
    try {
      const res = await fetch("/api/auth/meta/disconnect", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ accountId: acct.id }),
      });
      const json = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) {
        throw new Error(json.error || "Could not disconnect account.");
      }
      setAccounts((prev) => prev.filter((row) => row.id !== acct.id));
      notifyDashboard({ message: `Disconnected @${cleanHandle}.`, tone: "info" });
      setNotice(`Disconnected @${cleanHandle}.`);
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not disconnect account.");
    } finally {
      setBusyId(null);
    }
  };

  const nowMs = mounted ? Date.now() : 0;

  return (
    <div className="space-y-5">
      {error && (
        <StatusNotice tone="error" message={error} onDismiss={() => setError(null)} />
      )}
      {notice && (
        <StatusNotice tone="success" message={notice} onDismiss={() => setNotice(null)} />
      )}
      {migrationRequired && (
        <StatusNotice
          tone="info"
          message="Extended channel health metrics are temporarily unavailable."
        />
      )}

      {/* Unified Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="relative">
            <MagnifyingGlass className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-[#667085]" />
            <input
              type="search"
              aria-label="Search connected accounts"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search accounts…"
              className="w-64 rounded-full border border-[#D0D5DD] bg-white py-2 pl-9 pr-4 text-base text-[#0B0D12] shadow-[0_1px_2px_rgba(11,13,18,0.03)] transition-colors focus:border-[#1D4ED8] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#1D4ED8]/20 sm:text-xs"
            />
          </div>

          {hiddenCount > 0 && (
            <button
              type="button"
              aria-pressed={showHidden}
              onClick={() => setShowHidden((p) => !p)}
              className={cn(
                "inline-flex items-center gap-1.5 rounded-full border px-3.5 py-2 text-xs font-medium transition-all active:scale-[0.98]",
                showHidden
                  ? "border-[#1D4ED8] bg-[#EFF6FF] text-[#1D4ED8]"
                  : "border-[#E4E7EC] bg-white text-[#475467] hover:bg-[#F8F9FB]"
              )}
            >
              {showHidden ? (
                <Eye className="h-3.5 w-3.5" />
              ) : (
                <EyeSlash className="h-3.5 w-3.5" />
              )}
              {showHidden ? "Showing hidden" : `Show hidden (${hiddenCount})`}
            </button>
          )}
        </div>

        {isAdmin && (
          <button
            type="button"
            onClick={() =>
              openConnectInstagramModal({ returnTo: "/dashboard/accounts" })
            }
            className="inline-flex h-9.5 items-center gap-2 rounded-full bg-[#1D4ED8] px-4.5 text-xs font-semibold text-white shadow-[0_8px_22px_-6px_rgba(29,78,216,0.4)] transition-all duration-150 hover:bg-[#1E40AF] active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1D4ED8]"
          >
            <Plus className="h-3.5 w-3.5" weight="bold" />
            Add Instagram account
          </button>
        )}
      </div>

      {/* Compact Collapsible Pre-OAuth Disclosure */}
      {isAdmin && (
        <details className="group rounded-[18px] border border-[#E4E7EC]/90 bg-white shadow-[0_4px_16px_-10px_rgba(11,13,18,0.06)]">
          <summary className="flex cursor-pointer list-none items-center justify-between gap-2 px-4 py-3 text-xs font-medium text-[#344054] transition-colors hover:text-[#0B0D12] [&::-webkit-details-marker]:hidden">
            <span className="flex items-center gap-2">
              <ShieldCheck
                className="h-4 w-4 shrink-0 text-[#1D4ED8]"
                weight="fill"
              />
              <span>Instagram Platform API permissions &amp; safety (4 scopes)</span>
            </span>
            <CaretDown
              className="h-3.5 w-3.5 shrink-0 text-[#667085] transition-transform duration-150 group-open:rotate-180"
              weight="bold"
            />
          </summary>
          <div className="border-t border-[#F2F4F7] p-3">
            <MetaPermissionsDisclosure
              compact
              className="border-0 bg-transparent p-1"
            />
          </div>
        </details>
      )}

      {/* Account Cards */}
      {visibleAccounts.length === 0 ? (
        <div className="rounded-[20px] border border-[#E4E7EC] bg-white px-6 py-14 text-center shadow-[0_12px_32px_-18px_rgba(11,13,18,0.12),0_1px_2px_rgba(11,13,18,0.04)]">
          <span className="mx-auto flex h-12 w-12 items-center justify-center overflow-hidden rounded-2xl border border-[#E4E7EC] bg-[#F8F9FB] shadow-[0_6px_16px_-8px_rgba(11,13,18,0.15)]">
            <img
              src="/logos/instagram.webp"
              alt="Instagram"
              className="h-full w-full object-cover"
            />
          </span>
          <p className="font-display mt-4 text-sm font-semibold text-[#0B0D12]">
            {accounts.length === 0
              ? "No Instagram account connected yet"
              : "No accounts match your filter"}
          </p>
          <p className="mx-auto mt-1 max-w-sm text-xs leading-relaxed text-[#525866]">
            {accounts.length === 0
              ? "Click Add Instagram account above to connect your Creator or Business profile with secure OAuth."
              : "Try clearing your search or enabling hidden accounts."}
          </p>
          {search.trim() !== "" && (
            <button
              type="button"
              onClick={() => {
                setSearch("");
                setShowHidden(false);
              }}
              className="mt-4 inline-flex h-8 items-center rounded-full border border-[#E4E7EC] bg-[#F8F9FB] px-4 text-xs font-semibold text-[#344054] transition-colors hover:bg-[#EFF6FF] hover:text-[#1D4ED8]"
            >
              Clear filters
            </button>
          )}
        </div>
      ) : (
        <div className="grid gap-4">
          {visibleAccounts.map((acct) => {
            const cleanHandle = acct.handle.replace(/^@+/, "");
            const hourlyCount = acct.hourly_dm_count ?? 0;
            const dailyCount = acct.daily_dm_count ?? 0;
            const usagePct = Math.max(0, Math.min(100, acct.meta_usage_pct ?? 0));
            const dailyPct =
              maxDailyDms > 0
                ? Math.min(100, Math.round((dailyCount / maxDailyDms) * 100))
                : 0;
            const breakerUntilMs = acct.circuit_breaker_until
              ? new Date(acct.circuit_breaker_until).getTime()
              : 0;
            const breakerOpen =
              mounted &&
              Number.isFinite(breakerUntilMs) &&
              breakerUntilMs > nowMs;

            const statusTone = acct.needs_reconnect || breakerOpen
              ? "warn"
              : acct.is_active
                ? "active"
                : "paused";

            const tokenLabel =
              acct.token_expires_at &&
              !Number.isNaN(new Date(acct.token_expires_at).getTime())
                ? `Token expires ${new Date(acct.token_expires_at).toISOString().slice(0, 10)}`
                : "System User token · Auto-refreshing";

            return (
              <article
                key={acct.id}
                className="rounded-[20px] border border-[#E4E7EC] bg-white p-5 shadow-[0_12px_32px_-18px_rgba(11,13,18,0.12),0_1px_2px_rgba(11,13,18,0.04)] transition-shadow duration-200 hover:shadow-[0_18px_40px_-18px_rgba(29,78,216,0.14)]"
              >
                {/* Top row: identity + actions */}
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div className="flex min-w-0 items-center gap-3.5">
                    <div className="relative shrink-0">
                      <span className="flex h-11 w-11 items-center justify-center overflow-hidden rounded-2xl border border-[#E4E7EC] bg-white shadow-[0_4px_12px_-6px_rgba(11,13,18,0.18)]">
                        <img
                          src="/logos/instagram.webp"
                          alt="Instagram"
                          className="h-full w-full object-cover"
                        />
                      </span>
                      <span
                        aria-hidden="true"
                        className={cn(
                          "absolute -bottom-0.5 -right-0.5 h-3 w-3 rounded-full ring-2 ring-white",
                          statusTone === "warn"
                            ? "bg-[#B42318]"
                            : statusTone === "active"
                              ? "bg-[#1D4ED8]"
                              : "bg-[#98A2B3]"
                        )}
                      />
                    </div>

                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <h2 className="font-display truncate text-base font-semibold tracking-[-0.02em] text-[#0B0D12]">
                          @{cleanHandle}
                        </h2>
                        <span className="rounded-full bg-[#EFF6FF] px-2.5 py-0.5 text-[11px] font-semibold capitalize text-[#1D4ED8]">
                          {plan.endsWith("_trial")
                            ? `${plan.replace(/_trial$/, "")} trial`
                            : plan}
                        </span>
                        <span
                          className={cn(
                            "inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-medium",
                            statusTone === "warn"
                              ? "bg-[#FEF3F2] text-[#B42318]"
                              : statusTone === "active"
                                ? "bg-[#F8FAFC] text-[#344054] ring-1 ring-[#E4E7EC]"
                                : "bg-[#F2F4F7] text-[#667085]"
                          )}
                        >
                          {statusTone === "warn" ? (
                            <WarningCircle className="h-3 w-3" weight="fill" />
                          ) : (
                            <CheckCircle className="h-3 w-3 text-[#1D4ED8]" weight="fill" />
                          )}
                          {acct.needs_reconnect
                            ? "Reconnect required"
                            : breakerOpen
                              ? "Cooldown active"
                              : acct.is_active
                                ? "Active"
                                : "Paused"}
                        </span>
                      </div>
                      <p className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-[#667085]">
                        <span className="capitalize">{acct.channel}</span>
                        <span aria-hidden="true">·</span>
                        <span className="capitalize">{role}</span>
                        <span aria-hidden="true">·</span>
                        <span className="tabular-nums">{tokenLabel}</span>
                      </p>
                    </div>
                  </div>

                  {/* Action Cluster */}
                  <div className="flex flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      disabled={!isAdmin || busyId === acct.id}
                      aria-label={acct.is_pinned ? "Unpin account" : "Pin account"}
                      title={acct.is_pinned ? "Unpin" : "Pin to top"}
                      onClick={() => void toggleFlag(acct, "isPinned")}
                      className={cn(
                        "inline-flex h-8 w-8 items-center justify-center rounded-full border transition-all active:scale-[0.95] disabled:opacity-40",
                        acct.is_pinned
                          ? "border-[#1D4ED8] bg-[#EFF6FF] text-[#1D4ED8]"
                          : "border-[#E4E7EC] bg-white text-[#667085] hover:bg-[#F8F9FB] hover:text-[#0B0D12]"
                      )}
                    >
                      {acct.is_pinned ? (
                        <PushPin className="h-3.5 w-3.5" weight="fill" />
                      ) : (
                        <PushPinSlash className="h-3.5 w-3.5" />
                      )}
                    </button>

                    <button
                      type="button"
                      disabled={!isAdmin || busyId === acct.id}
                      aria-label={acct.is_hidden ? "Show account" : "Hide account"}
                      title={acct.is_hidden ? "Restore account" : "Hide from default view"}
                      onClick={() => void toggleFlag(acct, "isHidden")}
                      className={cn(
                        "inline-flex h-8 w-8 items-center justify-center rounded-full border transition-all active:scale-[0.95] disabled:opacity-40",
                        acct.is_hidden
                          ? "border-[#0B0D12] bg-[#F5F6F8] text-[#0B0D12]"
                          : "border-[#E4E7EC] bg-white text-[#667085] hover:bg-[#F8F9FB] hover:text-[#0B0D12]"
                      )}
                    >
                      {acct.is_hidden ? (
                        <EyeSlash className="h-3.5 w-3.5" weight="fill" />
                      ) : (
                        <Eye className="h-3.5 w-3.5" />
                      )}
                    </button>

                    {isAdmin && (
                      <button
                        type="button"
                        disabled={busyId === acct.id}
                        aria-label={`Disconnect @${cleanHandle}`}
                        title="Disconnect account"
                        onClick={() => void handleDisconnectAccount(acct)}
                        className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-[#E4E7EC] bg-white text-[#667085] transition-all hover:border-[#FECDCA] hover:bg-[#FEF3F2] hover:text-[#B42318] active:scale-[0.95] disabled:opacity-40"
                      >
                        <Trash className="h-3.5 w-3.5" />
                      </button>
                    )}

                    <Link
                      href="/dashboard/inbox"
                      className="ml-1 inline-flex h-8 items-center rounded-full border border-[#DBEAFE] bg-[#EFF6FF] px-3.5 text-xs font-semibold text-[#1D4ED8] transition-all hover:bg-[#1D4ED8] hover:text-white active:scale-[0.97]"
                    >
                      Open Inbox
                    </Link>
                  </div>
                </div>

                {/* Telemetry Strip (Merged from Settings -> Channels) */}
                <div className="mt-4 grid grid-cols-2 gap-3 rounded-2xl border border-[#F2F4F7] bg-[#F8FAFC] p-3.5 sm:grid-cols-4">
                  <div>
                    <p className="text-[11px] font-medium text-[#667085]">
                      Hourly DMs
                    </p>
                    <p className="mt-0.5 text-sm font-semibold text-[#0B0D12] tabular-nums">
                      {hourlyCount}
                      <span className="font-normal text-[#667085]">/{maxHourlyDms}</span>
                    </p>
                  </div>

                  <div>
                    <div className="flex items-center justify-between gap-2 text-[11px] font-medium text-[#667085]">
                      <span>Daily DMs</span>
                      <span className="tabular-nums text-[#475467]">{dailyPct}%</span>
                    </div>
                    <p className="mt-0.5 text-sm font-semibold text-[#0B0D12] tabular-nums">
                      {dailyCount}
                      <span className="font-normal text-[#667085]">/{maxDailyDms}</span>
                    </p>
                    <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-[#E4E7EC]">
                      <div
                        className={cn(
                          "h-full rounded-full transition-all duration-300",
                          dailyPct >= 90 ? "bg-[#B42318]" : "bg-[#1D4ED8]"
                        )}
                        style={{ width: `${Math.max(dailyCount > 0 ? 4 : 0, dailyPct)}%` }}
                      />
                    </div>
                  </div>

                  <div>
                    <p className="text-[11px] font-medium text-[#667085]">
                      Meta API usage
                    </p>
                    <p className="mt-0.5 text-sm font-semibold text-[#0B0D12] tabular-nums">
                      {usagePct}%
                    </p>
                    <p className="mt-0.5 text-[10.5px] text-[#667085]">
                      Stop opt-out active
                    </p>
                  </div>

                  <div>
                    <p className="text-[11px] font-medium text-[#667085]">
                      Chats &amp; leads
                    </p>
                    <p className="mt-0.5 text-sm font-semibold text-[#0B0D12] tabular-nums">
                      {acct.chat_count}{" "}
                      <span className="text-xs font-normal text-[#667085]">
                        chats · {totalLeads} leads
                      </span>
                    </p>
                  </div>
                </div>

                {/* Inline Reconnect Alert */}
                {acct.needs_reconnect && (
                  <div className="mt-3 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#FECDCA] bg-[#FEF3F2] px-3.5 py-2.5 text-xs text-[#B42318]">
                    <span>
                      Access token expired or was revoked. Reconnect Instagram to resume sending.
                    </span>
                    {isAdmin && (
                      <button
                        type="button"
                        onClick={() =>
                          openConnectInstagramModal({
                            returnTo: "/dashboard/accounts",
                            handleToReconnect: cleanHandle,
                          })
                        }
                        className="inline-flex shrink-0 items-center gap-1 rounded-full bg-white px-3 py-1 text-[11px] font-semibold text-[#1D4ED8] shadow-[0_1px_2px_rgba(11,13,18,0.08)] hover:bg-[#EFF6FF]"
                      >
                        <ArrowCounterClockwise className="h-3 w-3" weight="bold" />
                        Reconnect
                      </button>
                    )}
                  </div>
                )}

                {/* Inline Circuit Breaker Alert */}
                {breakerOpen && (
                  <div className="mt-3 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#FECDCA] bg-[#FEF3F2] px-3.5 py-2.5 text-xs text-[#B42318]">
                    <span>
                      {acct.circuit_breaker_reason ||
                        "Safety shield paused automated sending temporarily."}{" "}
                      (until{" "}
                      <span suppressHydrationWarning>
                        {new Intl.DateTimeFormat(undefined, {
                          hour: "numeric",
                          minute: "2-digit",
                        }).format(new Date(breakerUntilMs))}
                      </span>
                      )
                    </span>
                    {isAdmin && (
                      <button
                        type="button"
                        disabled={clearingId === acct.id}
                        onClick={() => void handleClearCircuitBreaker(acct)}
                        className="shrink-0 rounded-full border border-[#D0D5DD] bg-white px-3 py-1 text-[11px] font-semibold text-[#0B0D12] hover:border-[#1D4ED8] hover:text-[#1D4ED8] disabled:opacity-50"
                      >
                        {clearingId === acct.id ? "Resuming…" : "Resume sending"}
                      </button>
                    )}
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
