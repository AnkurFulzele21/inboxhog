"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { List, MagnifyingGlass, X } from "@phosphor-icons/react";
import { InboxHogLogo } from "@/components/landing/InboxHogLogo";
import { SiteSearchModal } from "./SiteSearchModal";
import { cn } from "@/lib/utils";

const PUBLIC_LINKS = [
  { href: "/pricing", label: "Pricing" },
  { href: "/mcp", label: "MCP" },
  { href: "/compare", label: "Compare" },
  { href: "/help", label: "Help" },
  { href: "/docs", label: "Docs" },
];

export function PublicHeader({ showSearch = true }: { showSearch?: boolean }) {
  const pathname = usePathname();
  const [searchOpen, setSearchOpen] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    if (!showSearch) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setSearchOpen((prev) => !prev);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [showSearch]);

  useEffect(() => {
    setMobileOpen(false);
  }, [pathname]);

  return (
    <>
      <header className="sticky top-0 z-40 border-b border-[#E4E7EC] bg-white/92 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-[1360px] items-center justify-between gap-4 px-4 md:px-8">
          {/* Brand */}
          <Link
            href="/"
            className="inline-flex shrink-0 items-center rounded-lg focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#1D4ED8]"
          >
            <InboxHogLogo size={26} wordmarkClassName="text-[1.15rem]" />
          </Link>

          {/* Center Search Trigger */}
          {showSearch ? (
            <button
              type="button"
              onClick={() => setSearchOpen(true)}
              className="hidden h-9 w-full max-w-[290px] items-center justify-between gap-2 rounded-full border border-[#E4E7EC] bg-[#F8F9FB] px-3.5 text-xs text-[#667085] transition-colors hover:border-[#D0D5DD] hover:bg-white md:flex"
            >
              <span className="flex items-center gap-2 truncate">
                <MagnifyingGlass className="h-3.5 w-3.5 shrink-0 text-[#667085]" />
                Search help and API
              </span>
              <kbd className="rounded border border-[#D0D5DD] bg-white px-1.5 py-0.5 font-mono text-[0.65rem] text-[#525866]">
                ⌘K
              </kbd>
            </button>
          ) : null}

          {/* Right Navigation */}
          <div className="hidden items-center gap-5 md:flex">
            <nav aria-label="Primary" className="flex items-center gap-5">
              {PUBLIC_LINKS.map((item) => {
                const active = pathname.startsWith(item.href);
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    aria-current={active ? "page" : undefined}
                    className={cn(
                      "text-sm font-medium transition-colors",
                      active
                        ? "text-[#1D4ED8]"
                        : "text-[#475467] hover:text-[#0B0D12]"
                    )}
                  >
                    {item.label}
                  </Link>
                );
              })}
            </nav>

            <div className="flex items-center gap-2.5 border-l border-[#E4E7EC] pl-5">
              <Link
                href="/login"
                className="text-sm font-medium text-[#344054] transition-colors hover:text-[#0B0D12]"
              >
                Sign in
              </Link>
              <Link
                href="/login?mode=signup"
                className="inline-flex h-9 items-center justify-center rounded-full bg-[#1D4ED8] px-4 text-sm font-semibold text-white shadow-[0_4px_14px_rgba(29,78,216,0.2)] transition-colors hover:bg-[#1E40AF]"
              >
                Get started
              </Link>
            </div>
          </div>

          {/* Mobile Controls */}
          <div className="flex items-center gap-2 md:hidden">
            {showSearch ? (
              <button
                type="button"
                onClick={() => setSearchOpen(true)}
                aria-label="Search help and API"
                className="rounded-lg border border-[#E4E7EC] p-2 text-[#344054] hover:bg-[#F2F4F7]"
              >
                <MagnifyingGlass className="h-4.5 w-4.5" />
              </button>
            ) : null}
            <button
              type="button"
              onClick={() => setMobileOpen((v) => !v)}
              aria-label={mobileOpen ? "Close menu" : "Open menu"}
              aria-expanded={mobileOpen}
              className="rounded-lg border border-[#E4E7EC] p-2 text-[#344054] hover:bg-[#F2F4F7]"
            >
              {mobileOpen ? (
                <X className="h-4.5 w-4.5" />
              ) : (
                <List className="h-4.5 w-4.5" />
              )}
            </button>
          </div>
        </div>

        {/* Mobile Menu */}
        {mobileOpen ? (
          <div className="border-t border-[#E4E7EC] bg-white px-4 py-4 md:hidden">
            <nav aria-label="Mobile" className="flex flex-col gap-1">
              {PUBLIC_LINKS.map((item) => {
                const active = pathname.startsWith(item.href);
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    className={cn(
                      "rounded-lg px-3 py-2 text-sm font-medium",
                      active
                        ? "bg-[#EFF6FF] text-[#1D4ED8]"
                        : "text-[#344054] hover:bg-[#F8F9FB]"
                    )}
                  >
                    {item.label}
                  </Link>
                );
              })}
            </nav>
            <div className="mt-3 flex gap-2 border-t border-[#E4E7EC] pt-3">
              <Link
                href="/login"
                className="flex-1 rounded-full border border-[#D0D5DD] py-2 text-center text-sm font-medium text-[#344054]"
              >
                Sign in
              </Link>
              <Link
                href="/login?mode=signup"
                className="flex-1 rounded-full bg-[#1D4ED8] py-2 text-center text-sm font-semibold text-white"
              >
                Get started
              </Link>
            </div>
          </div>
        ) : null}
      </header>

      {showSearch ? (
        <SiteSearchModal open={searchOpen} onClose={() => setSearchOpen(false)} />
      ) : null}
    </>
  );
}
