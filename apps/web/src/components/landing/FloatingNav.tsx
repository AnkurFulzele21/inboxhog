"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { List, X } from "@phosphor-icons/react";
import { Code, CreditCard, GitCompareArrows, HelpCircle, Home } from "lucide-react";
import { NavBar, type NavItem } from "@/components/ui/tubelight-navbar";
import { InboxHogLogo } from "./InboxHogLogo";

const NAV_ITEMS: NavItem[] = [
  { name: "Home", url: "#hero", icon: Home },
  { name: "Pricing", url: "/pricing", icon: CreditCard },
  { name: "Compare", url: "/compare", icon: GitCompareArrows },
  { name: "Help", url: "/help", icon: HelpCircle },
  { name: "Docs", url: "/docs", icon: Code },
];

const MOBILE_LINKS = [
  { label: "Home", href: "#hero" },
  { label: "Pricing", href: "/pricing" },
  { label: "Instagram MCP", href: "/mcp" },
  { label: "Compare", href: "/compare" },
  { label: "Help", href: "/help" },
  { label: "API & Docs", href: "/docs" },
];

/**
 * Desktop: 3-column viewport-centered floating Cobalt Tubelight navbar.
 * Mobile (< md): sleek frosted pill header with brand mark, primary CTA,
 * and an animated touch-friendly dropdown menu sheet.
 */
export function FloatingNav() {
  const prefersReducedMotion = useReducedMotion();
  const [activeTab, setActiveTab] = useState("Home");
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    const sections = NAV_ITEMS.filter((item) => item.url.startsWith("#"))
      .map((item) => ({
        name: item.name,
        el: document.querySelector<HTMLElement>(item.url),
      }))
      .filter((s): s is { name: string; el: HTMLElement } => Boolean(s.el));

    if (!sections.length) return;

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            const match = sections.find((s) => s.el === entry.target);
            if (match) setActiveTab(match.name);
          }
        }
      },
      {
        rootMargin: "-42% 0px -48% 0px",
        threshold: 0,
      }
    );

    sections.forEach((s) => observer.observe(s.el));
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (!mobileOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setMobileOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [mobileOpen]);

  return (
    <>
      <AnimatePresence>
        {mobileOpen && (
          <motion.div
            aria-hidden="true"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: prefersReducedMotion ? 0 : 0.18 }}
            onClick={() => setMobileOpen(false)}
            className="fixed inset-0 z-30 bg-[#0B0D12]/20 backdrop-blur-[2px] md:hidden"
          />
        )}
      </AnimatePresence>

      <header className="pointer-events-none fixed inset-x-0 top-0 z-40 px-3.5 pt-3.5 md:px-10 md:pt-5">
        {/* Mobile Frosted Floating Pill Bar (< md) */}
        <div className="pointer-events-auto relative mx-auto md:hidden">
          <div className="flex items-center justify-between gap-2 rounded-full border border-[#E4E7EC]/85 bg-white/90 px-3.5 py-2 shadow-[0_8px_28px_rgba(15,23,42,0.08)] backdrop-blur-lg">
            <Link
              href="/"
              onClick={() => setMobileOpen(false)}
              className="inline-flex shrink-0 items-center rounded-lg focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#1D4ED8]"
            >
              <InboxHogLogo size={24} wordmarkClassName="text-[1.05rem]" />
            </Link>

            <div className="flex items-center gap-2">
              <Link
                href="/login?mode=signup"
                className="inline-flex h-8 items-center justify-center rounded-full bg-[#1D4ED8] px-3.5 text-xs font-semibold text-white shadow-[0_4px_12px_rgba(29,78,216,0.22)] transition-colors hover:bg-[#1E40AF] active:scale-[0.98]"
              >
                Get started
              </Link>
              <button
                type="button"
                aria-label={mobileOpen ? "Close menu" : "Open menu"}
                aria-expanded={mobileOpen}
                aria-controls="mobile-nav-sheet"
                onClick={() => setMobileOpen((prev) => !prev)}
                className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-[#E4E7EC] bg-white text-[#0B0D12] transition-colors hover:bg-[#F8F9FB] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1D4ED8]"
              >
                {mobileOpen ? (
                  <X className="h-4.5 w-4.5" weight="bold" />
                ) : (
                  <List className="h-4.5 w-4.5" weight="bold" />
                )}
              </button>
            </div>
          </div>

          <AnimatePresence>
            {mobileOpen && (
              <motion.nav
                id="mobile-nav-sheet"
                aria-label="Mobile navigation"
                initial={
                  prefersReducedMotion
                    ? { opacity: 0 }
                    : { opacity: 0, y: -8, scale: 0.98 }
                }
                animate={
                  prefersReducedMotion
                    ? { opacity: 1 }
                    : { opacity: 1, y: 0, scale: 1 }
                }
                exit={
                  prefersReducedMotion
                    ? { opacity: 0 }
                    : { opacity: 0, y: -8, scale: 0.98 }
                }
                transition={{
                  duration: prefersReducedMotion ? 0.1 : 0.2,
                  ease: [0.22, 1, 0.36, 1],
                }}
                className="mt-2.5 overflow-hidden rounded-[24px] border border-[#E4E7EC] bg-white/96 p-3 shadow-[0_24px_64px_rgba(11,13,18,0.14)] backdrop-blur-xl"
              >
                <div className="flex flex-col gap-0.5">
                  {MOBILE_LINKS.map((item) => {
                    const isHash = item.href.startsWith("#");
                    const cls =
                      "flex h-11 items-center rounded-xl px-4 text-[0.95rem] font-medium text-[#0B0D12] transition-colors hover:bg-[#F4F8FF] hover:text-[#1D4ED8]";
                    return isHash ? (
                      <a
                        key={item.label}
                        href={item.href}
                        onClick={() => setMobileOpen(false)}
                        className={cls}
                      >
                        {item.label}
                      </a>
                    ) : (
                      <Link
                        key={item.label}
                        href={item.href}
                        onClick={() => setMobileOpen(false)}
                        className={cls}
                      >
                        {item.label}
                      </Link>
                    );
                  })}
                </div>

                <div className="mt-2.5 grid grid-cols-2 gap-2 border-t border-[#EAECF0] pt-3">
                  <Link
                    href="/login"
                    onClick={() => setMobileOpen(false)}
                    className="inline-flex h-11 items-center justify-center rounded-full border border-[#E4E7EC] bg-white text-sm font-medium text-[#0B0D12] transition-colors hover:bg-[#F8F9FB]"
                  >
                    Sign in
                  </Link>
                  <Link
                    href="/login?mode=signup"
                    onClick={() => setMobileOpen(false)}
                    className="inline-flex h-11 items-center justify-center rounded-full bg-[#1D4ED8] text-sm font-semibold text-white shadow-[0_6px_18px_rgba(29,78,216,0.22)] transition-colors hover:bg-[#1E40AF]"
                  >
                    Get started
                  </Link>
                </div>
              </motion.nav>
            )}
          </AnimatePresence>
        </div>

        {/* Desktop Dead-Center Tubelight Pill (md+) */}
        <div className="mx-auto hidden max-w-[1440px] grid-cols-[1fr_auto_1fr] items-center gap-3 md:grid">
          <div className="justify-self-start">
            <Link
              href="/"
              className="pointer-events-auto inline-flex rounded-lg focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#1D4ED8]"
            >
              <InboxHogLogo size={30} wordmarkClassName="text-[1.3rem]" />
            </Link>
          </div>

          <div className="pointer-events-auto justify-self-center">
            <NavBar items={NAV_ITEMS} activeTab={activeTab} onSelect={setActiveTab} />
          </div>

          <div className="pointer-events-auto flex items-center justify-self-end gap-2.5">
            <Link
              href="/login"
              className="inline-flex rounded-full border border-[#E4E7EC]/80 bg-white/82 px-4.5 py-2.5 text-[0.9375rem] font-medium text-[#0B0D12] shadow-[0_6px_20px_rgba(15,23,42,0.05)] backdrop-blur-md transition-colors hover:bg-white"
            >
              Sign in
            </Link>
            <Link
              href="/login?mode=signup"
              className="inline-flex items-center justify-center rounded-full bg-[#1D4ED8] px-5 py-2.5 text-[0.9375rem] font-medium text-white shadow-[0_6px_20px_rgba(29,78,216,0.24)] transition-all duration-200 hover:bg-[#1E40AF] active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1D4ED8]"
            >
              Get started
            </Link>
          </div>
        </div>
      </header>
    </>
  );
}
