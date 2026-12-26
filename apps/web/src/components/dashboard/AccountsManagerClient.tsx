"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  BookmarkSimple,
  Eye,
  EyeSlash,
  InstagramLogo,
  MagnifyingGlass,
  Plus,
  PushPin,
  PushPinSlash,
  Trash,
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
  chat_count: number;
  token_expires_at: string | null;
}

export interface WorkspaceTemplateRow {
  id: string;
  name: string;
  description: string;
  created_at: string;
}

const STARTER_TEMPLATES = [
  {
    id: "tpl-lead-magnet",
    name: "Lead Magnet Drop",
    desc: "Comment keyword GUIDE → public reply + DM link + email capture.",
  },
  {
    id: "tpl-follow-link",
    name: "Follow-for-Link Growth",
    desc: "Turn viral Reel comments into new followers and qualified DMs.",
  },
  {
    id: "tpl-ai-closer",
    name: "AI Q&A Closer",
    desc: "Answer inbound pricing questions using your approved links only.",
  },
];

export function AccountsManagerClient({
  initialAccounts,
  initialTemplates,
  plan,
  role,
  totalLeads,
  migrationRequired,
  initialNotice = null,
  initialError = null,
}: {
  initialAccounts: ManagedAccountRow[];
  initialTemplates: WorkspaceTemplateRow[];
  plan: string;
  role: string;
  totalLeads: number;
  migrationRequired: boolean;
  initialNotice?: string | null;
  initialError?: string | null;
}) {
  const isAdmin = role === "owner" || role === "admin";
  const router = useRouter();
  const [tab, setTab] = useState<"accounts" | "templates">("accounts");
  const [accounts, setAccounts] = useState<ManagedAccountRow[]>(initialAccounts);
  const [search, setSearch] = useState("");
  const [showHidden, setShowHidden] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(initialError);
  const [notice, setNotice] = useState<string | null>(initialNotice);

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

  return (
    <div className="space-y-6">
      {/* Top Tabs matching ManyChat Manage Accounts */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E4E7EC]">
        <div className="flex flex-wrap items-center gap-6">
          <button
            type="button"
            onClick={() => setTab("accounts")}
            className={cn(
              "border-b-2 pb-3 text-sm font-semibold transition-colors",
              tab === "accounts"
                ? "border-[#1D4ED8] text-[#1D4ED8]"
                : "border-transparent text-[#525866] hover:text-[#0B0D12]"
            )}
          >
            Accounts ({accounts.length})
          </button>
          <button
            type="button"
            onClick={() => setTab("templates")}
            className={cn(
              "border-b-2 pb-3 text-sm font-semibold transition-colors",
              tab === "templates"
                ? "border-[#1D4ED8] text-[#1D4ED8]"
                : "border-transparent text-[#525866] hover:text-[#0B0D12]"
            )}
          >
            My Templates
          </button>
          <Link
            href="/dashboard/agents"
            className="border-b-2 border-transparent pb-3 text-sm font-medium text-[#525866] hover:text-[#0B0D12]"
          >
            API &amp; MCP
          </Link>
          <Link
            href="/dashboard/settings"
            className="border-b-2 border-transparent pb-3 text-sm font-medium text-[#525866] hover:text-[#0B0D12]"
          >
            Settings
          </Link>
        </div>
      </div>

      {error && (
        <StatusNotice tone="error" message={error} onDismiss={() => setError(null)} />
      )}
      {notice && (
        <StatusNotice tone="success" message={notice} onDismiss={() => setNotice(null)} />
      )}

      {tab === "accounts" ? (
        <div className="space-y-4">
          {/* Toolbar */}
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
                  className="w-60 rounded-full border border-[#D0D5DD] bg-white py-2 pl-9 pr-4 text-base text-[#0B0D12] focus:border-[#1D4ED8] focus:outline-none sm:text-xs"
                />
              </div>

              {hiddenCount > 0 && (
                <button
                  type="button"
                  aria-pressed={showHidden}
                  onClick={() => setShowHidden((p) => !p)}
                  className={cn(
                    "inline-flex items-center gap-1.5 rounded-full border px-3.5 py-2 text-xs font-medium transition-colors",
                    showHidden
                      ? "border-[#1D4ED8] bg-[#EFF6FF] text-[#1D4ED8]"
                      : "border-[#E4E7EC] bg-white text-[#475467] hover:bg-[#F8F9FB]"
                  )}
                >
                  {showHidden ? <Eye className="h-3.5 w-3.5" /> : <EyeSlash className="h-3.5 w-3.5" />}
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
                className="inline-flex items-center gap-2 rounded-full bg-[#1D4ED8] px-4.5 py-2 text-xs font-semibold text-white shadow-[0_6px_16px_rgba(29,78,216,0.2)] hover:bg-[#1E40AF]"
              >
                <Plus className="h-3.5 w-3.5" weight="bold" />
                Add new account
              </button>
            )}
          </div>

          {isAdmin && (
            <MetaPermissionsDisclosure compact />
          )}

          {/* Multi-Account Table */}
          <div className="overflow-x-auto rounded-2xl border border-[#E4E7EC] bg-white shadow-[0_1px_3px_rgba(16,24,40,0.03)]">
            <table className="w-full min-w-[700px] text-left text-xs">
              <thead>
                <tr className="font-display border-b border-[#E4E7EC] bg-[#F8F9FB] text-xs font-semibold text-[#475467]">
                  <th className="px-5 py-3.5">Account</th>
                  <th className="px-4 py-3.5">Subscription</th>
                  <th className="px-4 py-3.5">Role</th>
                  <th className="px-4 py-3.5">Inbox chats</th>
                  <th className="px-4 py-3.5">Leads</th>
                  <th className="px-4 py-3.5 text-right">Pin</th>
                  <th className="px-4 py-3.5 text-right">Hide</th>
                  {isAdmin && <th className="px-4 py-3.5 text-right">Remove</th>}
                  <th className="px-5 py-3.5 text-right">Open</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F2F4F7]">
                {visibleAccounts.length === 0 ? (
                  <tr>
                    <td colSpan={isAdmin ? 9 : 8} className="px-5 py-12 text-center text-sm text-[#525866]">
                      No accounts match this view. Click <strong>Add new account</strong> to connect Instagram.
                    </td>
                  </tr>
                ) : (
                  visibleAccounts.map((acct) => (
                    <tr key={acct.id} className="hover:bg-[#F8F9FB]/70">
                      <td className="px-5 py-3.5">
                        <div className="flex items-center gap-3">
                          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#EFF6FF] text-[#1D4ED8]">
                            <InstagramLogo className="h-4.5 w-4.5" weight="fill" />
                          </span>
                          <div>
                            <p className="font-semibold text-[#0B0D12]">
                              @{acct.handle.replace(/^@+/, "")}
                            </p>
                            <p className="text-[11px] capitalize text-[#667085]">
                              {acct.channel} · {acct.is_active ? "Active" : "Paused"}
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3.5">
                        <span className="rounded-full bg-[#EFF6FF] px-2.5 py-0.5 text-[11px] font-semibold capitalize text-[#1D4ED8]">
                          {plan}
                        </span>
                      </td>
                      <td className="px-4 py-3.5 capitalize text-[#475467]">{role}</td>
                      <td className="px-4 py-3.5 font-medium text-[#0B0D12] tabular-nums">
                        {acct.chat_count}
                      </td>
                      <td className="px-4 py-3.5 font-medium text-[#0B0D12] tabular-nums">
                        {totalLeads}
                      </td>
                      <td className="px-4 py-3.5 text-right">
                        <button
                          type="button"
                          disabled={!isAdmin || busyId === acct.id}
                          aria-label={acct.is_pinned ? "Unpin account" : "Pin account"}
                          onClick={() => void toggleFlag(acct, "isPinned")}
                          className={cn(
                            "inline-flex h-8 w-8 items-center justify-center rounded-full border transition-colors disabled:opacity-40",
                            acct.is_pinned
                              ? "border-[#1D4ED8] bg-[#EFF6FF] text-[#1D4ED8]"
                              : "border-[#E4E7EC] text-[#667085] hover:bg-[#F2F4F7]"
                          )}
                        >
                          {acct.is_pinned ? (
                            <PushPin className="h-3.5 w-3.5" weight="fill" />
                          ) : (
                            <PushPinSlash className="h-3.5 w-3.5" />
                          )}
                        </button>
                      </td>
                      <td className="px-4 py-3.5 text-right">
                        <button
                          type="button"
                          disabled={!isAdmin || busyId === acct.id}
                          aria-label={acct.is_hidden ? "Show account" : "Hide account"}
                          onClick={() => void toggleFlag(acct, "isHidden")}
                          className={cn(
                            "inline-flex h-8 w-8 items-center justify-center rounded-full border transition-colors disabled:opacity-40",
                            acct.is_hidden
                              ? "border-[#D0D5DD] bg-[#F5F6F8] text-[#0B0D12]"
                              : "border-[#E4E7EC] text-[#667085] hover:bg-[#F2F4F7]"
                          )}
                        >
                          {acct.is_hidden ? (
                            <EyeSlash className="h-3.5 w-3.5" weight="fill" />
                          ) : (
                            <Eye className="h-3.5 w-3.5" />
                          )}
                        </button>
                      </td>
                      {isAdmin && (
                        <td className="px-4 py-3.5 text-right">
                          <button
                            type="button"
                            disabled={busyId === acct.id}
                            aria-label={`Disconnect @${acct.handle.replace(/^@+/, "")}`}
                            onClick={() => void handleDisconnectAccount(acct)}
                            className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-[#E4E7EC] text-[#667085] transition-colors hover:border-[#FECDCA] hover:bg-[#FEF3F2] hover:text-[#B42318] disabled:opacity-40"
                          >
                            <Trash className="h-3.5 w-3.5" />
                          </button>
                        </td>
                      )}
                      <td className="px-5 py-3.5 text-right">
                        <Link
                          href="/dashboard/inbox"
                          className="rounded-full border border-[#DBEAFE] bg-[#EFF6FF] px-3 py-1 text-[11px] font-semibold text-[#1D4ED8] hover:bg-[#1D4ED8] hover:text-white"
                        >
                          Inbox
                        </Link>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="font-display text-base font-semibold text-[#0B0D12]">
                Reusable Automation Templates
              </h2>
              <p className="text-xs text-[#525866]">
                Launch proven Comment-to-DM recipes across every client or brand account.
              </p>
            </div>
            <Link
              href="/dashboard/schedule"
              className="inline-flex items-center gap-1.5 rounded-full bg-[#1D4ED8] px-4 py-2 text-xs font-semibold text-white hover:bg-[#1E40AF]"
            >
              <Plus className="h-3.5 w-3.5" weight="bold" />
              New Automation
            </Link>
          </div>

          <div className="grid gap-4 md:grid-cols-3">
            {STARTER_TEMPLATES.map((tpl) => (
              <div
                key={tpl.id}
                className="flex flex-col justify-between rounded-2xl border border-[#E4E7EC] bg-white p-5 shadow-[0_1px_2px_rgba(16,24,40,0.03)]"
              >
                <div>
                  <span className="inline-flex h-8 w-8 items-center justify-center rounded-xl bg-[#EFF6FF] text-[#1D4ED8]">
                    <BookmarkSimple className="h-4 w-4" weight="fill" />
                  </span>
                  <h3 className="font-display mt-3 text-sm font-semibold text-[#0B0D12]">
                    {tpl.name}
                  </h3>
                  <p className="mt-1 text-xs leading-relaxed text-[#525866]">
                    {tpl.desc}
                  </p>
                </div>
                <Link
                  href="/dashboard/schedule"
                  className="mt-4 inline-flex w-fit items-center rounded-full bg-[#EFF6FF] px-3.5 py-1.5 text-xs font-semibold text-[#1D4ED8] hover:bg-[#1D4ED8] hover:text-white"
                >
                  Use template →
                </Link>
              </div>
            ))}

            {initialTemplates.map((tpl) => (
              <div
                key={tpl.id}
                className="flex flex-col justify-between rounded-2xl border border-[#DBEAFE] bg-white p-5"
              >
                <div>
                  <span className="rounded-full bg-[#EFF6FF] px-2.5 py-0.5 text-[11px] font-semibold text-[#1D4ED8]">
                    Workspace template
                  </span>
                  <h3 className="font-display mt-3 text-sm font-semibold text-[#0B0D12]">
                    {tpl.name}
                  </h3>
                  <p className="mt-1 text-xs text-[#525866]">
                    {tpl.description || "Custom saved automation recipe."}
                  </p>
                </div>
                <Link
                  href="/dashboard/schedule"
                  className="mt-4 text-xs font-semibold text-[#1D4ED8] hover:underline"
                >
                  Open in Builder →
                </Link>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
