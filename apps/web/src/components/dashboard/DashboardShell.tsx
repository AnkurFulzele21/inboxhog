"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { motion, useReducedMotion } from "motion/react";
import {
  BookOpen,
  CaretDown,
  ChartBar,
  ChatCircleDots,
  Check,
  ClockCounterClockwise,
  CreditCard,
  FilmSlate,
  GearSix,
  House,
  Lifebuoy,
  PlayCircle,
  Plus,
  Robot,
  SignOut,
  SquaresFour,
  UserCircle,
  Users,
  X,
} from "@phosphor-icons/react";
import { InboxHogLogo } from "@/components/landing/InboxHogLogo";
import { ConfirmDialogHost } from "@/components/ui/confirm-dialog";
import { Sidebar, SidebarBody, SidebarLink, useSidebar } from "@/components/ui/sidebar";
import { cn } from "@/lib/utils";
import {
  type ConnectInstagramModalPayload,
  type DashboardTourStep,
  DashboardToastViewport,
  onOpenConnectInstagramModal,
  onOpenDashboardTourModal,
  onOpenScheduledActivity,
  openConnectInstagramModal,
  openDashboardTourModal,
} from "./DashboardNotifications";
import { ScheduledActivityDrawer } from "./ScheduledActivityDrawer";
import { InstagramConnectModal } from "./InstagramConnectModal";
import { PostConnectWizardModal } from "./PostConnectWizardModal";
import { DashboardTourModal } from "./DashboardTourModal";
import { FeedbackModal } from "./FeedbackModal";

function getWorkspacePageLabel(pathname: string): string {
  if (pathname.startsWith("/dashboard/schedule")) return "Automations";
  if (pathname.startsWith("/dashboard/leads")) return "Contacts";
  if (pathname.startsWith("/dashboard/ai")) return "InboxHog AI";
  if (pathname.startsWith("/dashboard/inbox")) return "Inbox";
  if (pathname.startsWith("/dashboard/analytics")) return "Analytics";
  if (pathname.startsWith("/dashboard/agents")) return "Agent Connect";
  if (pathname.startsWith("/dashboard/accounts")) return "Accounts";
  if (pathname.startsWith("/dashboard/billing")) return "Billing";
  if (pathname.startsWith("/dashboard/onboarding")) return "Onboarding";
  if (pathname.startsWith("/dashboard/settings")) return "Settings";
  return "Home";
}

export interface ShellAccount {
  id: string;
  handle: string;
  is_active: boolean;
}

const NAV_GROUPS = [
  {
    label: "Workspace",
    items: [
      { href: "/dashboard", label: "Home", icon: House },
      { href: "/dashboard/leads", label: "Contacts", icon: Users },
      { href: "/dashboard/schedule", label: "Automations", icon: FilmSlate },
      { href: "/dashboard/ai", label: "InboxHog AI", icon: Robot },
      { href: "/dashboard/inbox", label: "Inbox", icon: ChatCircleDots },
      { href: "/dashboard/analytics", label: "Analytics", icon: ChartBar },
    ],
  },
  {
    label: "Platform",
    items: [
      { href: "/dashboard/agents", label: "Agent Connect", icon: SquaresFour },
      { href: "/dashboard/settings", label: "Settings", icon: GearSix },
    ],
  },
];

interface DashboardShellProps {
  workspaceName: string;
  userEmail: string;
  userFullName?: string | null;
  userAvatarUrl?: string | null;
  plan: string;
  accounts?: ShellAccount[];
  initialSelectedAccountId?: string | null;
  schemaMissing?: boolean;
  children: React.ReactNode;
}

function SidebarNavInner({
  workspaceName,
  userEmail,
  userFullName,
  userAvatarUrl,
  plan,
  accounts,
  selectedAccountId,
  switchingAccount,
  onSelectAccount,
  onOpenFeedback,
  initials,
  activeRoute,
  onNavigate,
}: {
  workspaceName: string;
  userEmail: string;
  userFullName: string | null;
  userAvatarUrl: string | null;
  plan: string;
  accounts: ShellAccount[];
  selectedAccountId: string | null;
  switchingAccount: boolean;
  onSelectAccount: (accountId: string | null) => void;
  onOpenFeedback: () => void;
  initials: string;
  activeRoute: string;
  onNavigate: (e: React.MouseEvent<HTMLAnchorElement>, href: string) => void;
}) {
  const { open, mobileOpen, animate } = useSidebar();
  const prefersReducedMotion = useReducedMotion();
  const expanded = !animate || open || mobileOpen;

  const [acctMenuOpen, setAcctMenuOpen] = useState(false);
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);

  const acctMenuRef = useRef<HTMLDivElement>(null);
  const profileMenuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!expanded) {
      setAcctMenuOpen(false);
      setProfileMenuOpen(false);
    }
  }, [expanded]);

  useEffect(() => {
    const onOutside = (e: MouseEvent) => {
      if (acctMenuRef.current && !acctMenuRef.current.contains(e.target as Node)) {
        setAcctMenuOpen(false);
      }
      if (profileMenuRef.current && !profileMenuRef.current.contains(e.target as Node)) {
        setProfileMenuOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setAcctMenuOpen(false);
        setProfileMenuOpen(false);
      }
    };
    document.addEventListener("mousedown", onOutside);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onOutside);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, []);

  const currentAccount = selectedAccountId
    ? accounts.find((a) => a.id === selectedAccountId) ?? null
    : null;
  const switcherTitle = currentAccount
    ? `@${currentAccount.handle.replace(/^@+/, "")}`
    : accounts.length > 1
      ? `All accounts (${accounts.length})`
      : accounts[0]
        ? `@${accounts[0].handle.replace(/^@+/, "")}`
        : workspaceName;

  return (
    <>
      <div className="flex min-h-0 flex-1 flex-col overflow-y-auto overflow-x-hidden">
        {/* Brand mark */}
        <Link
          href="/dashboard"
          prefetch={true}
          onClick={(e) => onNavigate(e, "/dashboard")}
          className="flex h-9 items-center gap-2.5 overflow-hidden rounded-lg px-2 py-1"
          title={expanded ? undefined : "InboxHog"}
        >
          <InboxHogLogo size={26} withWordmark={false} />
          <motion.span
            initial={false}
            animate={{
              opacity: expanded ? 1 : 0,
              width: expanded ? "auto" : 0,
            }}
            transition={
              prefersReducedMotion ? { duration: 0 } : { duration: 0.18, ease: "easeOut" }
            }
            className="font-display overflow-hidden whitespace-nowrap text-[1.1rem] font-semibold tracking-[-0.03em] text-[#0B0D12]"
          >
            InboxHog
          </motion.span>
        </Link>

        {/* Top Multi-Account Switcher */}
        <div ref={acctMenuRef} className="relative mt-4">
          <button
            type="button"
            aria-haspopup="menu"
            aria-expanded={acctMenuOpen}
            aria-label="Switch Instagram account"
            onClick={() => setAcctMenuOpen((prev) => !prev)}
            title={expanded ? undefined : switcherTitle}
            className="flex w-full items-center gap-2.5 overflow-hidden rounded-xl border border-[#E4E7EC] bg-white px-2 py-2 text-left shadow-[0_1px_2px_rgba(16,24,40,0.03)] transition-colors hover:border-[#BFDBFE]"
          >
            <span className="flex h-7 w-7 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-[#1D4ED8] text-[0.68rem] font-semibold text-white">
              {currentAccount || accounts.length === 1 ? (
                <img
                  src="/logos/instagram.webp"
                  alt="Instagram"
                  className="h-full w-full object-cover"
                />
              ) : (
                initials
              )}
            </span>
            <motion.div
              initial={false}
              animate={{
                opacity: expanded ? 1 : 0,
                width: expanded ? "auto" : 0,
              }}
              transition={
                prefersReducedMotion ? { duration: 0 } : { duration: 0.18, ease: "easeOut" }
              }
              className="flex min-w-0 flex-1 items-center justify-between gap-1 overflow-hidden whitespace-nowrap"
            >
              <div className="min-w-0">
                <p className="truncate text-xs font-semibold text-[#0B0D12]">
                  {switchingAccount ? "Switching…" : switcherTitle}
                </p>
                <p className="flex items-center gap-1.5 text-[11px] font-medium capitalize text-[#525866]">
                  <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-[#1D4ED8]" />
                  {plan.endsWith("_trial")
                    ? `${plan.replace(/_trial$/, "")} trial`
                    : `${plan} plan`}
                </p>
              </div>
              <CaretDown className="h-3.5 w-3.5 shrink-0 text-[#667085]" />
            </motion.div>
          </button>

          {acctMenuOpen && expanded && (
            <div
              role="menu"
              aria-label="Connected Instagram accounts"
              className="absolute inset-x-0 top-[calc(100%+6px)] z-50 rounded-2xl border border-[#E4E7EC] bg-white p-1.5 shadow-[0_16px_40px_rgba(11,13,18,0.12)]"
            >
              <p className="px-2.5 pb-1 pt-1 text-[11px] font-medium text-[#667085]">
                Connected accounts
              </p>
              {accounts.length === 0 ? (
                <p className="px-2.5 py-2 text-xs text-[#525866]">
                  No Instagram account linked yet.
                </p>
              ) : (
                <ul className="max-h-48 space-y-0.5 overflow-y-auto">
                  {accounts.length > 1 && (
                    <li role="none">
                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          setAcctMenuOpen(false);
                          onSelectAccount(null);
                        }}
                        className={cn(
                          "flex w-full items-center justify-between gap-2 rounded-xl px-2.5 py-1.5 text-left text-xs transition-colors",
                          selectedAccountId === null
                            ? "bg-[#EFF6FF] font-semibold text-[#1D4ED8]"
                            : "text-[#344054] hover:bg-[#F8F9FB]"
                        )}
                      >
                        <span className="truncate">
                          All accounts ({accounts.length})
                        </span>
                        {selectedAccountId === null && (
                          <Check className="h-3.5 w-3.5 shrink-0" weight="bold" />
                        )}
                      </button>
                    </li>
                  )}
                  {accounts.map((acct) => {
                    const selected =
                      accounts.length === 1
                        ? true
                        : acct.id === selectedAccountId;
                    return (
                      <li key={acct.id} role="none">
                        <button
                          type="button"
                          role="menuitem"
                          onClick={() => {
                            setAcctMenuOpen(false);
                            onSelectAccount(acct.id);
                          }}
                          className={cn(
                            "flex w-full items-center justify-between gap-2 rounded-xl px-2.5 py-1.5 text-left text-xs transition-colors",
                            selected
                              ? "bg-[#EFF6FF] font-semibold text-[#1D4ED8]"
                              : "text-[#344054] hover:bg-[#F8F9FB]"
                          )}
                        >
                          <span className="truncate">
                            @{acct.handle.replace(/^@+/, "")}
                          </span>
                          {selected && <Check className="h-3.5 w-3.5 shrink-0" weight="bold" />}
                        </button>
                      </li>
                    );
                  })}
                </ul>
              )}
              <div className="mt-1.5 space-y-0.5 border-t border-[#F2F4F7] pt-1.5">
                <Link
                  href="/dashboard/accounts"
                  onClick={(e) => {
                    setAcctMenuOpen(false);
                    onNavigate(e, "/dashboard/accounts");
                  }}
                  className="flex items-center gap-2 rounded-xl px-2.5 py-1.5 text-xs font-medium text-[#344054] hover:bg-[#F8F9FB] hover:text-[#1D4ED8]"
                >
                  <SquaresFour className="h-3.5 w-3.5" />
                  Manage accounts
                </Link>
                <button
                  type="button"
                  onClick={() => {
                    setAcctMenuOpen(false);
                    openConnectInstagramModal({ returnTo: activeRoute || "/dashboard" });
                  }}
                  className="flex w-full items-center gap-2 rounded-xl px-2.5 py-1.5 text-left text-xs font-semibold text-[#1D4ED8] transition-colors hover:bg-[#EFF6FF]"
                >
                  <Plus className="h-3.5 w-3.5" weight="bold" />
                  Add Instagram account
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Grouped Navigation (8 Company Modules) */}
        <nav aria-label="Dashboard" className="mt-5 space-y-4">
          {NAV_GROUPS.map((group) => (
            <div key={group.label}>
              <motion.p
                initial={false}
                animate={{
                  opacity: expanded ? 1 : 0,
                  height: expanded ? 20 : 8,
                }}
                transition={
                  prefersReducedMotion ? { duration: 0 } : { duration: 0.16, ease: "easeOut" }
                }
                aria-hidden={!expanded}
                className="font-display overflow-hidden whitespace-nowrap px-2.5 text-xs font-medium text-[#667085]"
              >
                {group.label}
              </motion.p>
              <div className="space-y-0.5">
                {group.items.map((item) => {
                  const Icon = item.icon;
                  const active =
                    item.href === "/dashboard"
                      ? activeRoute === "/dashboard"
                      : activeRoute.startsWith(item.href);

                  return (
                    <SidebarLink
                      key={item.href}
                      active={active}
                      onClick={(e) => onNavigate(e, item.href)}
                      link={{
                        href: item.href,
                        label: item.label,
                        icon: (
                          <Icon
                            className={cn(
                              "h-[18px] w-[18px] shrink-0",
                              active ? "text-[#1D4ED8]" : "text-[#667085]"
                            )}
                            weight={active ? "fill" : "regular"}
                          />
                        ),
                      }}
                    />
                  );
                })}
              </div>
            </div>
          ))}
        </nav>
      </div>

      {/* Bottom Ask Ankur / Feedback + User Profile Popover */}
      <div ref={profileMenuRef} className="relative shrink-0 space-y-1 border-t border-[#E4E7EC] pt-3">
        <button
          type="button"
          title={expanded ? undefined : "Ask Ankur / Feedback"}
          onClick={onOpenFeedback}
          className="flex h-9 w-full items-center gap-2.5 overflow-hidden rounded-xl px-2 text-left text-xs font-medium text-[#475467] transition-colors hover:bg-[#EFF6FF] hover:text-[#1D4ED8]"
        >
          <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-[#F5F7FA] text-[#1D4ED8]">
            <Lifebuoy className="h-4 w-4" weight="fill" />
          </span>
          <motion.span
            initial={false}
            animate={{
              opacity: expanded ? 1 : 0,
              width: expanded ? "auto" : 0,
            }}
            transition={
              prefersReducedMotion ? { duration: 0 } : { duration: 0.18, ease: "easeOut" }
            }
            aria-hidden={!expanded}
            className="overflow-hidden whitespace-nowrap text-xs font-medium"
          >
            Ask Ankur / Feedback
          </motion.span>
        </button>
        {profileMenuOpen && expanded && (
          <div
            role="menu"
            aria-label="Account menu"
            className="absolute inset-x-0 bottom-[calc(100%+8px)] z-50 rounded-2xl border border-[#E4E7EC] bg-white p-1.5 shadow-[0_16px_40px_rgba(11,13,18,0.14)]"
          >
            <div className="border-b border-[#F2F4F7] px-2.5 pb-2 pt-1.5">
              <p className="truncate text-xs font-semibold text-[#0B0D12]">
                {workspaceName}
              </p>
              <p className="truncate text-[11px] text-[#667085]">{userEmail}</p>
            </div>
            <div className="mt-1 space-y-0.5">
              <Link
                href="/dashboard/settings?tab=profile"
                onClick={(e) => {
                  setProfileMenuOpen(false);
                  onNavigate(e, "/dashboard/settings");
                }}
                className="flex items-center gap-2 rounded-xl px-2.5 py-1.5 text-xs text-[#344054] hover:bg-[#F8F9FB] hover:text-[#1D4ED8]"
              >
                <UserCircle className="h-3.5 w-3.5" />
                My profile
              </Link>
              <Link
                href="/dashboard/billing"
                onClick={(e) => {
                  setProfileMenuOpen(false);
                  onNavigate(e, "/dashboard/billing");
                }}
                className="flex items-center gap-2 rounded-xl px-2.5 py-1.5 text-xs text-[#344054] hover:bg-[#F8F9FB] hover:text-[#1D4ED8]"
              >
                <CreditCard className="h-3.5 w-3.5" />
                Billing &amp; plan
              </Link>
              <button
                type="button"
                onClick={() => {
                  setProfileMenuOpen(false);
                  openDashboardTourModal();
                }}
                className="flex w-full items-center gap-2 rounded-xl px-2.5 py-1.5 text-left text-xs text-[#344054] hover:bg-[#F8F9FB] hover:text-[#1D4ED8]"
              >
                <PlayCircle className="h-3.5 w-3.5 text-[#1D4ED8]" weight="fill" />
                Interactive walkthrough
              </button>
              <Link
                href="/docs"
                className="flex items-center gap-2 rounded-xl px-2.5 py-1.5 text-xs text-[#344054] hover:bg-[#F8F9FB] hover:text-[#1D4ED8]"
              >
                <BookOpen className="h-3.5 w-3.5" />
                API &amp; MCP docs
              </Link>
            </div>
            <div className="mt-1 border-t border-[#F2F4F7] pt-1">
              <form action="/auth/signout" method="post">
                <button
                  type="submit"
                  className="flex w-full items-center gap-2 rounded-xl px-2.5 py-1.5 text-xs font-medium text-red-700 hover:bg-red-50"
                >
                  <SignOut className="h-3.5 w-3.5" />
                  Sign out
                </button>
              </form>
            </div>
          </div>
        )}

        <button
          type="button"
          aria-haspopup="menu"
          aria-expanded={profileMenuOpen}
          title={expanded ? undefined : userFullName || userEmail}
          onClick={() => setProfileMenuOpen((prev) => !prev)}
          className="flex h-10 w-full items-center gap-2.5 overflow-hidden rounded-xl px-2 text-left text-xs font-medium text-[#344054] transition-colors hover:bg-[#F5F7FA] hover:text-[#0B0D12]"
        >
          {userAvatarUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={userAvatarUrl}
              alt={userFullName || userEmail}
              referrerPolicy="no-referrer"
              className="h-6 w-6 shrink-0 rounded-full border border-[#E4E7EC] object-cover"
            />
          ) : (
            <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#EFF6FF] text-[#1D4ED8]">
              <UserCircle className="h-5 w-5" weight="fill" />
            </span>
          )}
          <motion.span
            initial={false}
            animate={{
              opacity: expanded ? 1 : 0,
              width: expanded ? "auto" : 0,
            }}
            transition={
              prefersReducedMotion ? { duration: 0 } : { duration: 0.18, ease: "easeOut" }
            }
            aria-hidden={!expanded}
            className="flex min-w-0 flex-1 items-center justify-between gap-1 overflow-hidden whitespace-nowrap"
          >
            <span className="truncate text-xs text-[#475467]">
              {userFullName || userEmail}
            </span>
            <CaretDown className="h-3 w-3 shrink-0 rotate-180 text-[#667085]" />
          </motion.span>
        </button>
      </div>
    </>
  );
}

export function DashboardShell({
  workspaceName,
  userEmail,
  userFullName = null,
  userAvatarUrl = null,
  plan,
  accounts = [],
  initialSelectedAccountId = null,
  schemaMissing = false,
  children,
}: DashboardShellProps) {
  const pathname = usePathname();
  const router = useRouter();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [pendingHref, setPendingHref] = useState<string | null>(null);
  const [activityOpen, setActivityOpen] = useState(false);
  const [tourOpen, setTourOpen] = useState(false);
  const [tourStep, setTourStep] = useState<DashboardTourStep | undefined>(undefined);
  const [feedbackOpen, setFeedbackOpen] = useState(false);
  const [selectedAccountId, setSelectedAccountId] = useState<string | null>(
    initialSelectedAccountId
  );
  const [switchingAccount, setSwitchingAccount] = useState(false);
  const [connectModal, setConnectModal] = useState<{
    open: boolean;
    returnTo: string;
    handleToReconnect: string | null;
  }>({ open: false, returnTo: "/dashboard", handleToReconnect: null });
  const [liveName, setLiveName] = useState<string | null>(userFullName);
  const [liveAvatar, setLiveAvatar] = useState<string | null>(userAvatarUrl);

  useEffect(() => {
    setLiveName(userFullName);
    setLiveAvatar(userAvatarUrl);
  }, [userFullName, userAvatarUrl]);

  useEffect(() => {
    const onProfile = (e: Event) => {
      const detail = (e as CustomEvent<{ fullName?: string | null; avatarUrl?: string | null }>).detail;
      if (detail) {
        if ("fullName" in detail) setLiveName(detail.fullName || null);
        if ("avatarUrl" in detail) setLiveAvatar(detail.avatarUrl || null);
      }
    };
    window.addEventListener("inboxhog:profile-updated", onProfile);
    return () => window.removeEventListener("inboxhog:profile-updated", onProfile);
  }, []);

  useEffect(() => {
    setPendingHref(null);
  }, [pathname]);

  useEffect(() => {
    return onOpenScheduledActivity(() => setActivityOpen(true));
  }, []);

  useEffect(() => {
    setSelectedAccountId(initialSelectedAccountId);
  }, [initialSelectedAccountId]);

  useEffect(() => {
    return onOpenDashboardTourModal((step) => {
      setTourStep(step);
      setTourOpen(true);
    });
  }, []);

  const handleSelectAccount = async (nextAccountId: string | null) => {
    if (nextAccountId === selectedAccountId || switchingAccount) return;
    const prev = selectedAccountId;
    setSelectedAccountId(nextAccountId);
    setSwitchingAccount(true);
    try {
      const res = await fetch("/api/accounts/active", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ accountId: nextAccountId ?? "all" }),
      });
      if (!res.ok) {
        throw new Error("Could not switch account.");
      }
      router.refresh();
    } catch {
      setSelectedAccountId(prev);
    } finally {
      setSwitchingAccount(false);
    }
  };

  const activeFilterAccount = selectedAccountId
    ? accounts.find((a) => a.id === selectedAccountId) ?? null
    : null;

  useEffect(() => {
    return onOpenConnectInstagramModal(
      (payload: ConnectInstagramModalPayload) => {
        setConnectModal({
          open: true,
          returnTo: payload.returnTo || pathname || "/dashboard",
          handleToReconnect: payload.handleToReconnect ?? null,
        });
      }
    );
  }, [pathname]);

  useEffect(() => {
    if (!pendingHref) return;
    const t = setTimeout(() => setPendingHref(null), 6000);
    return () => clearTimeout(t);
  }, [pendingHref]);

  const isInboxRoute =
    pathname.startsWith("/dashboard/inbox") ||
    pendingHref?.startsWith("/dashboard/inbox");
  const isOnboardingRoute = pathname.startsWith("/dashboard/onboarding");

  const activeRoute = pendingHref ?? pathname;
  const navigating = Boolean(pendingHref && pendingHref !== pathname);

  const initials =
    workspaceName
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((w) => w[0]?.toUpperCase() ?? "")
      .join("") || "IH";

  const handleNavigate = (
    e: React.MouseEvent<HTMLAnchorElement>,
    href: string
  ) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) {
      return;
    }
    setMobileOpen(false);
    if (href !== pathname) {
      setPendingHref(href);
    }
  };

  if (isOnboardingRoute) {
    return (
      <div className="min-h-dvh bg-[#F8FAFC] text-[#0B0D12]">
        <header className="sticky top-0 z-30 border-b border-[#E4E7EC] bg-white/95 backdrop-blur-md">
          <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
            <Link href="/dashboard" className="inline-flex items-center">
              <InboxHogLogo size={26} wordmarkClassName="text-[1.08rem]" />
            </Link>
            <div className="flex items-center gap-2.5">
              <span className="hidden max-w-[220px] truncate rounded-full border border-[#E4E7EC] bg-[#F8F9FB] px-3 py-1 text-xs font-medium text-[#475467] sm:inline-block">
                {liveName || userEmail}
              </span>
              <form action="/auth/signout" method="post">
                <button
                  type="submit"
                  className="inline-flex h-8 items-center gap-1.5 rounded-full border border-[#E4E7EC] bg-white px-3 text-xs font-medium text-[#344054] transition-colors hover:bg-[#F2F4F7] hover:text-[#0B0D12]"
                >
                  <SignOut className="h-3.5 w-3.5" />
                  <span>Sign out</span>
                </button>
              </form>
            </div>
          </div>
        </header>
        <main className="mx-auto flex min-h-[calc(100dvh-64px)] max-w-6xl flex-col justify-center px-4 py-8 sm:px-6 sm:py-10">
          {children}
        </main>
        <DashboardToastViewport onOpenActivity={() => setActivityOpen(true)} />
        <ConfirmDialogHost />
      </div>
    );
  }

  return (
    <div className="flex h-dvh flex-col overflow-hidden bg-[#EEF2F6] text-[#0B0D12] lg:flex-row lg:gap-2.5 lg:p-2.5">
      {navigating ? (
        <div
          aria-hidden="true"
          className="fixed inset-x-0 top-0 z-50 h-0.5 overflow-hidden bg-[#DBEAFE]"
        >
          <div className="h-full w-1/3 animate-pulse bg-[#1D4ED8]" />
        </div>
      ) : null}

      <Sidebar
        open={sidebarOpen}
        setOpen={setSidebarOpen}
        mobileOpen={mobileOpen}
        setMobileOpen={setMobileOpen}
      >
        <SidebarBody
          mobileHeaderBrand={
            <InboxHogLogo size={22} wordmarkClassName="text-[1.05rem]" />
          }
          mobilePageTitle={getWorkspacePageLabel(activeRoute)}
          mobileHeaderRight={
            <div className="flex shrink-0 items-center gap-1.5">
              <button
                type="button"
                aria-label="Open interactive tour"
                onClick={() => setTourOpen(true)}
                className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-[#DBEAFE] bg-[#EFF6FF] text-[#1D4ED8] transition-colors hover:bg-[#1D4ED8] hover:text-white"
              >
                <PlayCircle className="h-4 w-4" weight="fill" />
              </button>
              <button
                type="button"
                onClick={() => setActivityOpen(true)}
                className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-full border border-[#EAECEF] bg-white px-3 text-xs font-medium text-[#344054] transition-colors hover:border-[#D0D5DD] hover:bg-[#F8F9FB] hover:text-[#0B0D12]"
              >
                <ClockCounterClockwise className="h-3.5 w-3.5 text-[#1D4ED8]" />
                <span>Activity</span>
              </button>
            </div>
          }
        >
          <SidebarNavInner
            workspaceName={workspaceName}
            userEmail={userEmail}
            userFullName={liveName}
            userAvatarUrl={liveAvatar}
            plan={plan}
            accounts={accounts}
            selectedAccountId={selectedAccountId}
            switchingAccount={switchingAccount}
            onSelectAccount={(id) => void handleSelectAccount(id)}
            onOpenFeedback={() => {
              setMobileOpen(false);
              setFeedbackOpen(true);
            }}
            initials={initials}
            activeRoute={activeRoute}
            onNavigate={handleNavigate}
          />
        </SidebarBody>
      </Sidebar>

      <div
        className={cn(
          "flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden lg:rounded-[22px] lg:border lg:border-[#E4E7EC]/90 lg:shadow-[0_8px_28px_-14px_rgba(11,13,18,0.07)]",
          isInboxRoute ? "bg-white" : "bg-[#F8F9FB]"
        )}
      >
        {!isInboxRoute && (
          <header className="hidden h-[52px] shrink-0 items-center justify-between gap-3 border-b border-[#EAECEF] bg-white px-5 sm:px-7 lg:flex">
            <div className="flex min-w-0 items-center gap-2.5">
              <span className="font-display truncate text-sm font-semibold tracking-[-0.015em] text-[#0B0D12]">
                {getWorkspacePageLabel(activeRoute)}
              </span>
              {activeFilterAccount && (
                <button
                  type="button"
                  onClick={() => void handleSelectAccount(null)}
                  title="Clear account filter"
                  className="inline-flex h-6 shrink-0 items-center gap-1 rounded-full border border-[#BFDBFE] bg-[#EFF6FF] px-2.5 text-[11px] font-semibold text-[#1D4ED8] transition-colors hover:bg-[#DBEAFE]"
                >
                  <span>@{activeFilterAccount.handle.replace(/^@+/, "")}</span>
                  <X className="h-3 w-3" weight="bold" />
                </button>
              )}
            </div>
            <div className="flex shrink-0 items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  setTourStep(undefined);
                  setTourOpen(true);
                }}
                className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-full border border-[#DBEAFE] bg-[#EFF6FF] px-3 text-xs font-semibold text-[#1D4ED8] transition-all hover:bg-[#1D4ED8] hover:text-white active:scale-[0.97]"
              >
                <PlayCircle className="h-3.5 w-3.5" weight="fill" />
                <span>Interactive tour</span>
              </button>
              <button
                type="button"
                onClick={() => setActivityOpen(true)}
                className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-full border border-[#EAECEF] bg-white px-3 text-xs font-medium text-[#344054] transition-all hover:border-[#D0D5DD] hover:bg-[#F8F9FB] hover:text-[#0B0D12] active:scale-[0.97]"
              >
                <ClockCounterClockwise className="h-3.5 w-3.5 text-[#1D4ED8]" />
                <span>Scheduled activity</span>
              </button>
            </div>
          </header>
        )}
        {schemaMissing && (
          <div className="shrink-0 border-b border-[#EAECEF] bg-[#FAFAFB] px-5 py-2.5 text-xs text-[#525866]">
            Workspace sync is temporarily unavailable. Please refresh shortly.
          </div>
        )}
        <main
          className={cn(
            "min-h-0 min-w-0 flex-1 overscroll-contain",
            isInboxRoute ? "overflow-hidden" : "overflow-y-auto p-4 pb-6 sm:p-6 lg:p-8"
          )}
        >
          {children}
        </main>
      </div>

      {/* Native Mobile Bottom Tab Bar */}
      <nav
        aria-label="Mobile quick navigation"
        className="grid shrink-0 grid-cols-5 border-t border-[#E4E7EC] bg-white/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-md lg:hidden"
      >
        {[
          { href: "/dashboard", label: "Home", icon: House },
          { href: "/dashboard/schedule", label: "Automations", icon: FilmSlate },
          { href: "/dashboard/inbox", label: "Inbox", icon: ChatCircleDots },
          { href: "/dashboard/leads", label: "Contacts", icon: Users },
        ].map((tab) => {
          const Icon = tab.icon;
          const active =
            tab.href === "/dashboard"
              ? activeRoute === "/dashboard"
              : activeRoute.startsWith(tab.href);
          return (
            <Link
              key={tab.href}
              href={tab.href}
              prefetch={true}
              aria-current={active ? "page" : undefined}
              onClick={(e) => handleNavigate(e, tab.href)}
              className={cn(
                "relative flex min-h-[58px] flex-col items-center justify-center gap-0.5 px-1 text-[10.5px] font-medium transition-colors",
                active ? "font-semibold text-[#1D4ED8]" : "text-[#667085] active:text-[#0B0D12]"
              )}
            >
              {active && (
                <span
                  aria-hidden="true"
                  className="absolute top-0 h-0.5 w-8 rounded-full bg-[#1D4ED8]"
                />
              )}
              <Icon className="h-[20px] w-[20px]" weight={active ? "fill" : "regular"} />
              <span className="max-w-full truncate">{tab.label}</span>
            </Link>
          );
        })}
        <button
          type="button"
          onClick={() => setMobileOpen(true)}
          aria-expanded={mobileOpen}
          className={cn(
            "relative flex min-h-[58px] flex-col items-center justify-center gap-0.5 px-1 text-[10.5px] font-medium transition-colors",
            mobileOpen ? "font-semibold text-[#1D4ED8]" : "text-[#667085] active:text-[#0B0D12]"
          )}
        >
          <SquaresFour className="h-[20px] w-[20px]" weight={mobileOpen ? "fill" : "regular"} />
          <span>More</span>
        </button>
      </nav>

      <ScheduledActivityDrawer
        open={activityOpen}
        onClose={() => setActivityOpen(false)}
      />
      <InstagramConnectModal
        open={connectModal.open}
        returnTo={connectModal.returnTo}
        handleToReconnect={connectModal.handleToReconnect}
        onClose={() =>
          setConnectModal((prev) => ({ ...prev, open: false }))
        }
      />
      <PostConnectWizardModal accounts={accounts} />
      <DashboardTourModal
        open={tourOpen}
        initialStep={tourStep}
        onClose={() => setTourOpen(false)}
      />
      <FeedbackModal
        open={feedbackOpen}
        onClose={() => setFeedbackOpen(false)}
        currentPage={pathname}
      />
      <DashboardToastViewport onOpenActivity={() => setActivityOpen(true)} />
      <ConfirmDialogHost />
    </div>
  );
}
