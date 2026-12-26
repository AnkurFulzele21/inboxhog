"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import {
  ArrowRight,
  CaretDown,
  ChartLineUp,
  ChatCircleDots,
  CheckCircle,
  Cloud,
  Desktop,
  FilmSlate,
  InstagramLogo,
  LockSimple,
  Robot,
  ShieldCheck,
  TerminalWindow,
  UserCheck,
  Users,
} from "@phosphor-icons/react";
import { InboxHogLogo } from "@/components/landing/InboxHogLogo";
import { MetaPermissionsDisclosure } from "@/components/dashboard/MetaPermissionsDisclosure";
import { AnimatedBeam } from "@/components/ui/animated-beam";
import { StatusNotice } from "@/components/ui/status-notice";
import { cn } from "@/lib/utils";

const SCOPE_LABELS: Record<string, string> = {
  "reels:write": "Upload & schedule Instagram Reels",
  "playbooks:write": "Create & manage DM automations",
  "inbox:read": "Read inbox conversations & pending drafts",
  "inbox:write": "Approve drafts & send Instagram replies",
  "leads:read": "View & export captured leads",
  "stats:read": "View daily performance metrics",
  "mcp:tools": "Run InboxHog tools from your AI agent",
};

const SCOPE_ICONS: Record<string, typeof ShieldCheck> = {
  "reels:write": FilmSlate,
  "playbooks:write": ChatCircleDots,
  "inbox:read": ChatCircleDots,
  "inbox:write": ChatCircleDots,
  "leads:read": Users,
  "stats:read": ChartLineUp,
  "mcp:tools": Robot,
};

function formatDestinationHost(redirectUri: string): string {
  try {
    const parsed = new URL(redirectUri);
    const isLoopback =
      parsed.hostname === "127.0.0.1" ||
      parsed.hostname === "localhost" ||
      parsed.hostname === "[::1]";
    if (isLoopback) {
      return parsed.port
        ? `Local app on this device (${parsed.hostname}:${parsed.port})`
        : "Local app on this device";
    }
    return parsed.hostname;
  } catch {
    return "Connected application";
  }
}

function CobaltHogMark({ size = 32 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 28 28"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      className="shrink-0"
    >
      <path
        d="M6.5 8.5L4.5 4.8L9.6 6.7C10.9 6.3 12.4 6 14 6C15.6 6 17.1 6.3 18.4 6.7L23.5 4.8L21.5 8.5C23.1 10.1 24 12.2 24 14.6V17.5C24 21.1 21.1 24 17.5 24H10.5C6.9 24 4 21.1 4 17.5V14.6C4 12.2 4.9 10.1 6.5 8.5Z"
        fill="#FFFFFF"
      />
      <rect x="9.5" y="13.2" width="9" height="5.6" rx="2.8" fill="#1D4ED8" />
      <circle cx="12.2" cy="16" r="1.05" fill="#FFFFFF" />
      <circle cx="15.8" cy="16" r="1.05" fill="#FFFFFF" />
    </svg>
  );
}

export interface OAuthAuthorizeExperienceProps {
  clientId: string;
  clientName: string;
  redirectUri: string;
  state: string;
  codeChallenge: string;
  scopes: string[];
  scopeSummaryText: string;
  workspaceName: string;
  canManageProxies: boolean;
  isDynamicClient: boolean;
  connectedAccounts: Array<{ id: string; handle: string }>;
  connectMetaHref: string;
  metaConnected: boolean;
  metaError: string | null;
}

export function OAuthAuthorizeExperience({
  clientId,
  clientName,
  redirectUri,
  state,
  codeChallenge,
  scopes,
  scopeSummaryText,
  workspaceName,
  canManageProxies,
  isDynamicClient,
  connectedAccounts,
  connectMetaHref,
  metaConnected,
  metaError,
}: OAuthAuthorizeExperienceProps) {
  const prefersReducedMotion = useReducedMotion();
  const [target, setTarget] = useState<"cloud" | "self_hosted">("cloud");
  const [skippedInstagram, setSkippedInstagram] = useState(false);
  const [proxyLabel, setProxyLabel] = useState("My Self-Hosted InboxHog");
  const [instanceUrl, setInstanceUrl] = useState("");
  const [apiKey, setApiKey] = useState("");
  const [detailsOpen, setDetailsOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const bridgeRef = useRef<HTMLDivElement>(null);
  const clientNodeRef = useRef<HTMLDivElement>(null);
  const hubNodeRef = useRef<HTMLDivElement>(null);
  const targetNodeRef = useRef<HTMLDivElement>(null);

  const staggerItem = (index: number) =>
    prefersReducedMotion
      ? {}
      : {
          initial: { opacity: 0, y: 12, filter: "blur(5px)" },
          animate: { opacity: 1, y: 0, filter: "blur(0px)" },
          transition: {
            duration: 0.38,
            delay: 0.05 + index * 0.06,
            ease: [0.22, 1, 0.36, 1] as const,
          },
        };

  const needsInstagramStep =
    target === "cloud" &&
    connectedAccounts.length === 0 &&
    !skippedInstagram &&
    canManageProxies;

  const compactClientName =
    clientName.replace(/\s*\([^)]*\)\s*$/, "").trim() || clientName;
  const activeWorkspaceLabel =
    target === "self_hosted"
      ? proxyLabel.trim() || "your self-hosted instance"
      : workspaceName;
  const destinationLabel = formatDestinationHost(redirectUri);
  const isCliClient = /cli/i.test(clientName) || /cli/i.test(clientId);
  const ClientIcon = isCliClient ? TerminalWindow : Robot;
  const primaryHandle = connectedAccounts[0]?.handle.replace(/^@+/, "");

  const handleApprove = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const res = await fetch("/api/oauth/approve", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          clientId,
          redirectUri,
          state,
          codeChallenge,
          scopes,
          target,
          ...(target === "self_hosted"
            ? {
                proxyLabel: proxyLabel.trim(),
                instanceUrl: instanceUrl.trim(),
                apiKey: apiKey.trim(),
              }
            : {}),
        }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        redirectUrl?: string;
        error?: string;
      };
      if (!res.ok || !data.redirectUrl) {
        throw new Error(data.error || "Authorization failed.");
      }
      window.location.href = data.redirectUrl;
    } catch (err) {
      setError(err instanceof Error ? err.message : "Authorization failed.");
      setSubmitting(false);
    }
  };

  const handleDeny = () => {
    void fetch("/api/oauth/approve", { method: "DELETE", keepalive: true }).catch(() => {});
    try {
      const u = new URL(redirectUri);
      u.searchParams.set("error", "access_denied");
      if (state) u.searchParams.set("state", state);
      window.location.href = u.toString();
    } catch {
      window.location.href = "/dashboard/agents";
    }
  };

  const stepBadgeLabel =
    target === "self_hosted"
      ? "Self-hosted"
      : needsInstagramStep
        ? "Step 1 of 2"
        : metaConnected
          ? "Step 2 of 2"
          : workspaceName;

  const selfHostedIncomplete =
    target === "self_hosted" &&
    (!proxyLabel.trim() || !instanceUrl.trim() || !apiKey.trim());

  const panelRows = needsInstagramStep
    ? [
        {
          icon: ShieldCheck,
          title: "Meta OAuth sign-in",
          detail: "We never see or store your Instagram password.",
        },
        {
          icon: UserCheck,
          title: "Choose your profile",
          detail: "Pick any connected creator or business account.",
        },
        {
          icon: ArrowRight,
          title: `Return straight to ${clientName}`,
          detail: "We bring you right back here to finish pairing.",
        },
      ]
    : [
        {
          icon: FilmSlate,
          title: "Schedule Reels & automations",
          detail: "Attach keyword comment replies to upcoming posts.",
        },
        {
          icon: ChatCircleDots,
          title: "Draft & reply in Instagram DMs",
          detail: "Approve AI replies or answer leads right from chat.",
        },
        {
          icon: ChartLineUp,
          title: "Track leads & daily outcomes",
          detail: "Inspect captured emails, hot leads, and send volume.",
        },
      ];

  return (
    <div className="grid min-h-screen grid-cols-1 bg-white text-[#0B0D12] lg:grid-cols-[minmax(0,1fr)_minmax(0,1.08fr)]">
      {/* Left Column — Spacious 2-step editorial consent */}
      <div className="flex min-h-screen flex-col justify-between px-6 py-7 sm:px-12">
        <header className="flex items-center justify-between gap-4">
          <Link
            href="/dashboard/agents"
            className="inline-flex items-center rounded-lg focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#1D4ED8]"
          >
            <InboxHogLogo size={28} wordmarkClassName="text-[1.2rem]" />
          </Link>

          <span className="inline-flex items-center rounded-full border border-[#E4E7EC] bg-[#F8F9FB] px-3.5 py-1 text-xs font-medium text-[#475467]">
            {stepBadgeLabel}
          </span>
        </header>

        <main className="mx-auto flex w-full max-w-[460px] flex-1 flex-col justify-center py-10">
          <AnimatePresence mode="wait" initial={false}>
          {needsInstagramStep ? (
            <motion.div
              key="oauth-step-instagram"
              initial={prefersReducedMotion ? false : { opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: -10 }}
              transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
              className="space-y-7"
            >
              <motion.div {...staggerItem(0)}>
                <h1 className="font-editorial-serif text-[clamp(2.8rem,4.4vw,3.75rem)] font-normal leading-[1.04] tracking-[-0.025em] text-[#0B0D12]">
                  Connect your{" "}
                  <span className="italic text-[#1D4ED8]">Instagram</span>
                </h1>
                <p className="mt-4 text-[16px] leading-[1.6] text-[#475467]">
                  Link your creator or business profile once through Meta.
                  You&apos;ll come right back here to finish pairing{" "}
                  <strong className="font-semibold text-[#0B0D12]">
                    {clientName}
                  </strong>
                  .
                </p>
              </motion.div>

              {metaError ? (
                <StatusNotice tone="error" message={metaError} />
              ) : null}

              <motion.div {...staggerItem(1)}>
                <MetaPermissionsDisclosure compact />
              </motion.div>

              <motion.div {...staggerItem(2)} className="flex flex-col gap-3.5">
                <a
                  href={connectMetaHref}
                  className="inline-flex h-[52px] w-full items-center justify-center gap-2.5 rounded-full bg-[#1D4ED8] px-6 text-[15px] font-semibold text-white shadow-[0_6px_18px_rgba(29,78,216,0.16)] transition-all hover:bg-[#1E40AF] active:scale-[0.985]"
                >
                  <InstagramLogo className="h-5 w-5" weight="fill" />
                  <span>Continue with Instagram</span>
                  <ArrowRight className="h-4 w-4" weight="bold" />
                </a>

                <button
                  type="button"
                  onClick={() => setSkippedInstagram(true)}
                  className="inline-flex h-12 w-full items-center justify-center rounded-full border border-[#E4E7EC] bg-white px-6 text-sm font-medium text-[#0B0D12] transition-colors hover:bg-[#F8F9FB]"
                >
                  Skip for now — pair without Instagram
                </button>
              </motion.div>

              <motion.div
                {...staggerItem(3)}
                className="flex flex-wrap items-center justify-center gap-x-5 gap-y-2 pt-1 text-[13px] text-[#667085]"
              >
                <button
                  type="button"
                  onClick={() => {
                    setTarget("self_hosted");
                    setDetailsOpen(true);
                  }}
                  className="font-medium text-[#475467] transition-colors hover:text-[#1D4ED8] hover:underline"
                >
                  Use self-hosted instance
                </button>
                <span aria-hidden="true" className="text-[#D0D5DD]">
                  ·
                </span>
                <button
                  type="button"
                  onClick={handleDeny}
                  className="font-medium text-[#667085] transition-colors hover:text-[#0B0D12] hover:underline"
                >
                  Cancel
                </button>
              </motion.div>
            </motion.div>
          ) : (
            <motion.form
              key="oauth-step-approve"
              onSubmit={handleApprove}
              initial={prefersReducedMotion ? false : { opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: -10 }}
              transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
              className="space-y-6"
            >
              <motion.div {...staggerItem(0)}>
                <h1 className="font-editorial-serif text-[clamp(2.85rem,4.5vw,3.85rem)] font-normal leading-[1.04] tracking-[-0.025em] text-[#0B0D12]">
                  You&apos;re{" "}
                  <span className="italic text-[#1D4ED8]">in</span>
                </h1>
                <p className="mt-4 text-[16px] leading-[1.6] text-[#475467]">
                  <strong className="font-semibold text-[#0B0D12]">
                    {compactClientName}
                  </strong>{" "}
                  will be able to {scopeSummaryText} for{" "}
                  <strong className="font-semibold text-[#0B0D12]">
                    {activeWorkspaceLabel}
                  </strong>
                  . You can revoke access anytime.
                </p>
              </motion.div>

              {metaConnected ? (
                <StatusNotice
                  tone="success"
                  message={`Instagram connected. Click Allow below to return straight to ${compactClientName}.`}
                />
              ) : null}

              {metaError ? (
                <StatusNotice tone="error" message={metaError} />
              ) : null}

              {error ? (
                <StatusNotice
                  tone="error"
                  message={error}
                  onDismiss={() => setError(null)}
                />
              ) : null}

              {target === "cloud" ? (
                connectedAccounts.length > 0 ? (
                  <div className="flex flex-wrap items-center gap-2.5">
                    {connectedAccounts.map((acct) => (
                      <span
                        key={acct.id}
                        className="inline-flex items-center gap-2 rounded-full border border-[#E4E7EC] bg-white px-3.5 py-1.5 text-[13px] font-medium text-[#0B0D12] shadow-[0_1px_3px_rgba(11,13,18,0.05)]"
                      >
                        <InstagramLogo
                          className="h-4 w-4 text-[#1D4ED8]"
                          weight="fill"
                        />
                        <span
                          aria-hidden="true"
                          className="h-1.5 w-1.5 rounded-full bg-[#1D4ED8]"
                        />
                        <span>@{acct.handle.replace(/^@+/, "")}</span>
                      </span>
                    ))}
                    {canManageProxies ? (
                      <a
                        href={connectMetaHref}
                        className="px-1 text-[13px] font-medium text-[#1D4ED8] hover:underline"
                      >
                        + Add account
                      </a>
                    ) : null}
                  </div>
                ) : (
                  <div className="flex items-center justify-between gap-3 rounded-2xl border border-[#E4E7EC] bg-[#F8F9FB] px-4 py-3 text-[13px] text-[#475467]">
                    <span>
                      {canManageProxies
                        ? "No Instagram account linked yet."
                        : "An admin can connect Instagram in Dashboard → Accounts anytime."}
                    </span>
                    {canManageProxies ? (
                      <a
                        href={connectMetaHref}
                        className="shrink-0 font-semibold text-[#1D4ED8] hover:underline"
                      >
                        Connect Instagram
                      </a>
                    ) : null}
                  </div>
                )
              ) : !detailsOpen ? (
                <div className="flex items-center justify-between gap-3 rounded-full border border-[#DBEAFE] bg-[#EFF6FF] px-4 py-2 text-[13px] text-[#1E40AF]">
                  <span className="truncate font-medium">
                    Self-hosted target:{" "}
                    {instanceUrl.trim() || "Setup required"}
                  </span>
                  <button
                    type="button"
                    onClick={() => setDetailsOpen(true)}
                    className="shrink-0 font-semibold text-[#1D4ED8] hover:underline"
                  >
                    Edit
                  </button>
                </div>
              ) : null}

              <div className="flex flex-col gap-3.5 pt-1">
                <button
                  type="submit"
                  disabled={submitting || selfHostedIncomplete}
                  className="inline-flex h-[52px] w-full items-center justify-center gap-2 rounded-full bg-[#1D4ED8] px-6 text-[15px] font-semibold text-white shadow-[0_6px_18px_rgba(29,78,216,0.16)] transition-colors hover:bg-[#1E40AF] active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <span>
                    {submitting
                      ? "Authorizing…"
                      : metaConnected
                        ? `Allow & return to ${compactClientName}`
                        : `Allow ${compactClientName}`}
                  </span>
                  {metaConnected && !submitting ? (
                    <ArrowRight className="h-4 w-4" weight="bold" />
                  ) : null}
                </button>

                <button
                  type="button"
                  disabled={submitting}
                  onClick={handleDeny}
                  className="inline-flex h-[52px] w-full items-center justify-center rounded-full border border-[#E4E7EC] bg-white px-6 text-[15px] font-medium text-[#0B0D12] transition-colors hover:bg-[#F8F9FB] disabled:opacity-50"
                >
                  Cancel
                </button>
              </div>

              {/* Quiet collapsible Permissions & connection details */}
              <div className="pt-1">
                <button
                  type="button"
                  aria-expanded={detailsOpen}
                  aria-controls="oauth-details-panel"
                  onClick={() => setDetailsOpen((o) => !o)}
                  className="inline-flex items-center gap-2 rounded-full py-1.5 text-[13px] font-medium text-[#525866] transition-colors hover:text-[#0B0D12]"
                >
                  <ShieldCheck
                    className="h-4 w-4 text-[#1D4ED8]"
                    weight="fill"
                  />
                  <span>Permissions &amp; connection details</span>
                  <CaretDown
                    className={cn(
                      "h-3.5 w-3.5 transition-transform duration-200",
                      detailsOpen && "rotate-180"
                    )}
                  />
                </button>

                <AnimatePresence initial={false}>
                  {detailsOpen ? (
                    <motion.div
                      id="oauth-details-panel"
                      initial={
                        prefersReducedMotion
                          ? false
                          : { opacity: 0, height: 0 }
                      }
                      animate={{ opacity: 1, height: "auto" }}
                      exit={
                        prefersReducedMotion
                          ? { opacity: 0 }
                          : { opacity: 0, height: 0 }
                      }
                      transition={
                        prefersReducedMotion
                          ? { duration: 0 }
                          : { duration: 0.22, ease: [0.22, 1, 0.36, 1] }
                      }
                      className="overflow-hidden"
                    >
                      <div className="mb-4 mt-3 space-y-5 rounded-2xl border border-[#E4E7EC] bg-white p-5 shadow-[0_12px_32px_rgba(11,13,18,0.06)]">
                        {/* Plain-English Permissions */}
                        <div>
                          <p className="text-[13px] font-semibold text-[#0B0D12]">
                            Permissions requested
                          </p>
                          <ul className="mt-3 space-y-2.5">
                            {scopes.map((scope) => {
                              const ScopeIcon =
                                SCOPE_ICONS[scope] ?? CheckCircle;
                              return (
                                <li
                                  key={scope}
                                  className="flex items-center gap-3 text-[13.5px] text-[#344054]"
                                >
                                  <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#EFF6FF] text-[#1D4ED8]">
                                    <ScopeIcon
                                      className="h-3.5 w-3.5"
                                      weight="fill"
                                    />
                                  </span>
                                  <span>{SCOPE_LABELS[scope] ?? "Access your workspace"}</span>
                                </li>
                              );
                            })}
                          </ul>
                        </div>

                        {/* Human-readable Destination */}
                        <div className="border-t border-[#EAECF0] pt-4">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <p className="text-[13px] font-semibold text-[#0B0D12]">
                              Connecting to
                            </p>
                            <span className="rounded-full border border-[#E4E7EC] bg-[#F8F9FB] px-2.5 py-0.5 text-[11.5px] font-medium text-[#525866]">
                              {isDynamicClient
                                ? "Dynamic MCP client"
                                : "Verified client"}
                            </span>
                          </div>
                          <p className="mt-1.5 text-[13.5px] text-[#475467]">
                            {destinationLabel}
                          </p>
                        </div>

                        {/* Target Workspace vs Self-hosted Switcher */}
                        {canManageProxies ? (
                          <div className="space-y-3 border-t border-[#EAECF0] pt-4">
                            <p className="text-[13px] font-semibold text-[#0B0D12]">
                              Target workspace
                            </p>
                            <div className="grid grid-cols-2 rounded-xl border border-[#E4E7EC] bg-[#F5F6F8] p-1">
                              <button
                                type="button"
                                aria-pressed={target === "cloud"}
                                onClick={() => setTarget("cloud")}
                                className={cn(
                                  "flex items-center justify-center gap-2 rounded-lg px-3 py-2 text-[13px] font-medium transition-all",
                                  target === "cloud"
                                    ? "bg-white text-[#0B0D12] shadow-[0_1px_2px_rgba(11,13,18,0.08)]"
                                    : "text-[#667085] hover:text-[#0B0D12]"
                                )}
                              >
                                <Cloud
                                  className="h-3.5 w-3.5 shrink-0 text-[#1D4ED8]"
                                  weight="fill"
                                />
                                <span className="truncate">{workspaceName}</span>
                              </button>
                              <button
                                type="button"
                                aria-pressed={target === "self_hosted"}
                                onClick={() => setTarget("self_hosted")}
                                className={cn(
                                  "flex items-center justify-center gap-2 rounded-lg px-3 py-2 text-[13px] font-medium transition-all",
                                  target === "self_hosted"
                                    ? "bg-white text-[#0B0D12] shadow-[0_1px_2px_rgba(11,13,18,0.08)]"
                                    : "text-[#667085] hover:text-[#0B0D12]"
                                )}
                              >
                                <Desktop
                                  className="h-3.5 w-3.5 shrink-0 text-[#1D4ED8]"
                                  weight="fill"
                                />
                                <span className="truncate">Self-hosted</span>
                              </button>
                            </div>

                            {target === "self_hosted" ? (
                              <div className="space-y-3 pt-1">
                                <div>
                                  <label
                                    htmlFor="proxy-label"
                                    className="block text-xs font-medium text-[#475467]"
                                  >
                                    Workspace label
                                  </label>
                                  <input
                                    id="proxy-label"
                                    type="text"
                                    required
                                    value={proxyLabel}
                                    onChange={(e) =>
                                      setProxyLabel(e.target.value)
                                    }
                                    className="mt-1 h-10 w-full rounded-xl border border-[#D0D5DD] bg-[#F8F9FB] px-3 text-base text-[#0B0D12] transition-colors focus:border-[#1D4ED8] focus:bg-white focus:outline-none sm:text-[13.5px]"
                                  />
                                </div>
                                <div>
                                  <label
                                    htmlFor="proxy-url"
                                    className="block text-xs font-medium text-[#475467]"
                                  >
                                    Instance HTTPS URL
                                  </label>
                                  <input
                                    id="proxy-url"
                                    type="url"
                                    required
                                    placeholder="https://hog.yourdomain.com"
                                    value={instanceUrl}
                                    onChange={(e) =>
                                      setInstanceUrl(e.target.value)
                                    }
                                    className="mt-1 h-10 w-full rounded-xl border border-[#D0D5DD] bg-[#F8F9FB] px-3 text-base text-[#0B0D12] placeholder:text-[#98A2B3] transition-colors focus:border-[#1D4ED8] focus:bg-white focus:outline-none sm:text-[13.5px]"
                                  />
                                </div>
                                <div>
                                  <label
                                    htmlFor="proxy-key"
                                    className="block text-xs font-medium text-[#475467]"
                                  >
                                    Self-hosted API key
                                  </label>
                                  <input
                                    id="proxy-key"
                                    type="password"
                                    required
                                    autoComplete="off"
                                    value={apiKey}
                                    onChange={(e) => setApiKey(e.target.value)}
                                    placeholder="Paste your instance API key"
                                    className="mt-1 h-10 w-full rounded-xl border border-[#D0D5DD] bg-[#F8F9FB] px-3 text-base text-[#0B0D12] placeholder:text-[#98A2B3] transition-colors focus:border-[#1D4ED8] focus:bg-white focus:outline-none sm:text-[13.5px]"
                                  />
                                </div>
                              </div>
                            ) : null}
                          </div>
                        ) : null}
                      </div>
                    </motion.div>
                  ) : null}
                </AnimatePresence>
              </div>
            </motion.form>
          )}
          </AnimatePresence>
        </main>

        <footer className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-[#667085]">
          <Link href="/dashboard/agents" className="hover:text-[#0B0D12] hover:underline">
            Revoke access anytime in Agent Connect
          </Link>
          <span aria-hidden="true">·</span>
          <Link href="/terms" className="underline hover:text-[#0B0D12]">
            Terms
          </Link>
          <span aria-hidden="true">·</span>
          <Link href="/privacy" className="underline hover:text-[#0B0D12]">
            Privacy Policy
          </Link>
        </footer>
      </div>

      {/* Right Column — Atmospheric Cobalt Studio & Visual Pairing Bridge */}
      <div className="relative hidden flex-col justify-between overflow-hidden border-l border-[#E4E7EC] bg-gradient-to-b from-[#F4F8FF] via-[#EDF4FF] to-[#E3EEFF] px-12 py-12 lg:flex xl:px-16 xl:py-14">
        <img
          src="/images/hero-cobalt-meadow.jpg"
          alt=""
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 bottom-0 h-[55%] w-full object-cover opacity-[0.14] [mask-image:linear-gradient(to_top,rgba(0,0,0,0.85),transparent)]"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 opacity-35 [background-image:radial-gradient(rgba(29,78,216,0.22)_1px,transparent_1px)] [background-size:24px_24px] [mask-image:radial-gradient(ellipse_at_center,black_20%,transparent_72%)]"
        />

        <div className="relative max-w-md">
          <h2 className="font-editorial-serif text-[2.45rem] font-normal leading-[1.08] tracking-[-0.02em] text-[#0B0D12] xl:text-[2.85rem]">
            {needsInstagramStep ? (
              <>
                Connect once.
                <br />
                Automate{" "}
                <span className="italic text-[#1D4ED8]">everywhere.</span>
              </>
            ) : (
              <>
                Your AI agent,
                <br />
                plugged into{" "}
                <span className="italic text-[#1D4ED8]">Instagram.</span>
              </>
            )}
          </h2>
          <p className="mt-3.5 text-[15px] leading-relaxed text-[#475467]">
            {needsInstagramStep
              ? "Secure Meta Login links your profile cleanly so both your dashboard and AI agents stay in sync."
              : "Every Reel schedule, comment automation, and DM draft works right from your connected client."}
          </p>
        </div>

        {/* Elevated Visual Pairing Card */}
        <div className="relative my-auto py-8">
          <div className="mx-auto max-w-[490px] rounded-[28px] border border-[#D8E2F0] bg-white/95 p-7 shadow-[0_24px_64px_rgba(29,78,216,0.10)] backdrop-blur-sm">
            {/* 3-node live AnimatedBeam connection bridge */}
            <div ref={bridgeRef} className="relative flex items-center justify-between gap-2 pb-6">
              {/* Client node */}
              <div className="relative z-10 flex w-[124px] flex-col items-center gap-2 text-center">
                <div
                  ref={clientNodeRef}
                  className="flex h-12 w-12 items-center justify-center rounded-2xl border border-[#E4E7EC] bg-[#F5F6F8] text-[#0B0D12] shadow-[0_4px_12px_-4px_rgba(11,13,18,0.12)]"
                >
                  <ClientIcon className="h-5 w-5" weight="duotone" />
                </div>
                <span className="w-full truncate text-[12.5px] font-semibold text-[#0B0D12]">
                  {compactClientName}
                </span>
              </div>

              {/* Spacing for AnimatedBeam 1 */}
              <div className="mb-6 flex-1" aria-hidden="true" />

              {/* Signature Cobalt InboxHog badge */}
              <div className="relative z-10 flex flex-col items-center gap-2 text-center">
                <div
                  ref={hubNodeRef}
                  className="flex h-14 w-14 items-center justify-center rounded-2xl bg-[#1D4ED8] shadow-[0_10px_24px_rgba(29,78,216,0.32)]"
                >
                  <CobaltHogMark size={32} />
                </div>
                <span className="text-[12.5px] font-semibold text-[#1D4ED8]">
                  InboxHog
                </span>
              </div>

              {/* Spacing for AnimatedBeam 2 */}
              <div className="mb-6 flex-1" aria-hidden="true" />

              {/* Target node (Instagram or Self-hosted) */}
              <div className="relative z-10 flex w-[124px] flex-col items-center gap-2 text-center">
                {target === "self_hosted" ? (
                  <>
                    <div
                      ref={targetNodeRef}
                      className="flex h-12 w-12 items-center justify-center rounded-2xl border border-[#DBEAFE] bg-[#EFF6FF] text-[#1D4ED8] shadow-[0_4px_12px_-4px_rgba(29,78,216,0.2)]"
                    >
                      <Desktop className="h-5 w-5" weight="fill" />
                    </div>
                    <span className="inline-flex w-full items-center justify-center gap-1 truncate text-[12.5px] font-semibold text-[#0B0D12]">
                      <span
                        aria-hidden="true"
                        className="h-1.5 w-1.5 shrink-0 rounded-full bg-[#1D4ED8]"
                      />
                      <span className="truncate">
                        {proxyLabel.trim() || "Self-hosted"}
                      </span>
                    </span>
                  </>
                ) : (
                  <>
                    <div
                      ref={targetNodeRef}
                      className={cn(
                        "flex h-12 w-12 items-center justify-center rounded-2xl border shadow-[0_4px_12px_-4px_rgba(29,78,216,0.14)]",
                        primaryHandle
                          ? "border-[#DBEAFE] bg-[#EFF6FF] text-[#1D4ED8]"
                          : "border-dashed border-[#D0D5DD] bg-[#F8F9FB] text-[#667085]"
                      )}
                    >
                      <InstagramLogo
                        className="h-5 w-5"
                        weight={primaryHandle ? "fill" : "regular"}
                      />
                    </div>
                    <span className="inline-flex w-full items-center justify-center gap-1 truncate text-[12.5px] font-semibold text-[#0B0D12]">
                      {primaryHandle ? (
                        <>
                          <span
                            aria-hidden="true"
                            className="h-1.5 w-1.5 shrink-0 rounded-full bg-[#1D4ED8]"
                          />
                          <span className="truncate">@{primaryHandle}</span>
                        </>
                      ) : (
                        <span className="text-[#667085]">Your Instagram</span>
                      )}
                    </span>
                  </>
                )}
              </div>

              <AnimatedBeam
                containerRef={bridgeRef}
                fromRef={clientNodeRef}
                toRef={hubNodeRef}
                duration={2.6}
                repeatDelay={0.6}
                pathColor="#93C5FD"
                pathOpacity={0.35}
                gradientStartColor="#60A5FA"
                gradientStopColor="#1D4ED8"
              />
              <AnimatedBeam
                containerRef={bridgeRef}
                fromRef={hubNodeRef}
                toRef={targetNodeRef}
                duration={2.6}
                delay={0.9}
                repeatDelay={0.6}
                pathColor="#93C5FD"
                pathOpacity={0.35}
                gradientStartColor="#1D4ED8"
                gradientStopColor="#60A5FA"
              />
            </div>

            {/* Clean capability / step rows */}
            <div className="divide-y divide-[#EAECF0] border-t border-[#EAECF0]">
              {panelRows.map((row) => {
                const RowIcon = row.icon;
                return (
                  <div
                    key={row.title}
                    className="flex items-start gap-3.5 py-4 first:pt-5 last:pb-1"
                  >
                    <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#EFF6FF] text-[#1D4ED8]">
                      <RowIcon className="h-4 w-4" weight="fill" />
                    </span>
                    <div className="min-w-0">
                      <p className="text-[14px] font-semibold text-[#0B0D12]">
                        {row.title}
                      </p>
                      <p className="mt-0.5 text-[13px] leading-relaxed text-[#525866]">
                        {row.detail}
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* Bottom trust strip */}
        <div className="relative flex items-center gap-2 text-[13px] font-medium text-[#475467]">
          <LockSimple className="h-4 w-4 text-[#1D4ED8]" weight="fill" />
          <span>OAuth 2.1 with PKCE · Revocable anytime from Agent Connect</span>
        </div>
      </div>
    </div>
  );
}
