"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  ChatCircleDots,
  CreditCard,
  FilmSlate,
  GearSix,
  House,
  List,
  Robot,
  SignOut,
  Users,
  X,
} from "@phosphor-icons/react";
import { InboxHogLogo } from "@/components/landing/InboxHogLogo";
import { cn } from "@/lib/utils";

const NAV_ITEMS = [
  { href: "/dashboard", label: "Overview", icon: House },
  { href: "/dashboard/schedule", label: "Schedule + Playbook", icon: FilmSlate },
  { href: "/dashboard/inbox", label: "Inbox", icon: ChatCircleDots },
  { href: "/dashboard/leads", label: "Leads", icon: Users },
  { href: "/dashboard/agents", label: "Agent Connect", icon: Robot },
  { href: "/dashboard/billing", label: "Billing", icon: CreditCard },
  { href: "/dashboard/settings", label: "Settings", icon: GearSix },
];

interface DashboardShellProps {
  workspaceName: string;
  userEmail: string;
  plan: string;
  schemaMissing?: boolean;
  children: React.ReactNode;
}

export function DashboardShell({
  workspaceName,
  userEmail,
  plan,
  schemaMissing = false,
  children,
}: DashboardShellProps) {
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);

  const navContent = (
    <div className="flex h-full flex-col justify-between p-4">
      <div>
        <div className="flex items-center justify-between px-2 py-1">
          <Link href="/dashboard" onClick={() => setMobileOpen(false)}>
            <InboxHogLogo size={24} inverted wordmarkClassName="text-[1.1rem]" />
          </Link>
          <button
            type="button"
            onClick={() => setMobileOpen(false)}
            aria-label="Close navigation"
            className="rounded-lg p-1.5 text-[#94A3B8] hover:bg-white/10 hover:text-white lg:hidden"
          >
            <X className="h-4 w-4" weight="bold" />
          </button>
        </div>

        <div className="mt-5 rounded-xl border border-white/10 bg-white/[0.03] px-3 py-2.5">
          <p className="truncate text-xs font-semibold text-white">{workspaceName}</p>
          <p className="mt-0.5 flex items-center gap-1.5 font-mono text-[0.68rem] uppercase tracking-wider text-[#60A5FA]">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
            {plan} plan
          </p>
        </div>

        <nav aria-label="Dashboard" className="mt-5 space-y-1">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active =
              item.href === "/dashboard"
                ? pathname === "/dashboard"
                : pathname.startsWith(item.href);

            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setMobileOpen(false)}
                className={cn(
                  "flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors",
                  active
                    ? "bg-[#1D4ED8] text-white"
                    : "text-[#CBD5E1] hover:bg-white/8 hover:text-white"
                )}
              >
                <Icon className="h-4.5 w-4.5 shrink-0" weight={active ? "fill" : "regular"} />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>
      </div>

      <div className="space-y-2 border-t border-white/10 pt-4">
        <p className="truncate px-2 font-mono text-[0.7rem] text-[#94A3B8]">
          {userEmail}
        </p>
        <form action="/auth/signout" method="post">
          <button
            type="submit"
            className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-xs font-medium text-[#CBD5E1] transition-colors hover:bg-white/8 hover:text-white"
          >
            <SignOut className="h-4 w-4" />
            Sign out
          </button>
        </form>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-[#0B0D12] text-white">
      {/* Desktop Sidebar */}
      <aside className="hidden w-64 shrink-0 border-r border-white/10 bg-[#0F1219] lg:block">
        <div className="sticky top-0 h-screen">{navContent}</div>
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-black/60 backdrop-blur-sm"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="relative z-10 h-full w-64 border-r border-white/10 bg-[#0F1219]">
            {navContent}
          </aside>
        </div>
      )}

      {/* Main Content */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex h-16 items-center justify-between border-b border-white/10 bg-[#0B0D12]/90 px-4 backdrop-blur-md lg:hidden">
          <button
            type="button"
            onClick={() => setMobileOpen(true)}
            aria-label="Open navigation"
            className="rounded-lg border border-white/10 p-2 text-white hover:bg-white/10"
          >
            <List className="h-5 w-5" />
          </button>
          <InboxHogLogo size={22} inverted wordmarkClassName="text-[1.05rem]" />
          <span className="w-9" aria-hidden="true" />
        </header>

        <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 md:px-8 md:py-10">
          {schemaMissing && (
            <div className="mb-6 rounded-2xl border border-amber-400/30 bg-amber-500/10 p-4 text-sm text-amber-100">
              <p className="font-semibold">Database migration not applied yet</p>
              <p className="mt-1 text-xs leading-relaxed text-amber-200/90">
                Paste <code className="font-mono">supabase/migrations/0001_initial_schema.sql</code>{" "}
                into your Supabase SQL Editor and run it, then refresh this page to
                activate your isolated workspace and RLS policies.
              </p>
            </div>
          )}
          {children}
        </main>
      </div>
    </div>
  );
}
