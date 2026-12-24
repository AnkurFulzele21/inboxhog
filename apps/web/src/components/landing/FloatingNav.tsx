"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Code, CreditCard, GitCompareArrows, HelpCircle, Home } from "lucide-react";
import { NavBar, type NavItem } from "@/components/ui/tubelight-navbar";
import { InboxHogLogo } from "./InboxHogLogo";

const NAV_ITEMS: NavItem[] = [
  { name: "Home", url: "#hero", icon: Home },
  { name: "Pricing", url: "/pricing", icon: CreditCard },
  { name: "Compare", url: "/compare", icon: GitCompareArrows },
  { name: "Help", url: "/help", icon: HelpCircle },
  { name: "API", url: "/docs", icon: Code },
];

/**
 * True 3-column viewport-centered floating header so the glowing Cobalt
 * Tubelight pill sits mathematically dead center on every desktop screen width.
 */
export function FloatingNav() {
  const [activeTab, setActiveTab] = useState("Home");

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

  return (
    <header className="pointer-events-none fixed inset-x-0 top-0 z-40 px-4 pt-4 md:px-10 md:pt-5">
      <div className="mx-auto grid max-w-[1440px] grid-cols-[1fr_auto] items-center gap-3 md:grid-cols-[1fr_auto_1fr]">
        {/* Left: Crisp Logo */}
        <div className="justify-self-start">
          <Link
            href="/"
            className="pointer-events-auto inline-flex rounded-lg focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#1D4ED8]"
          >
            <InboxHogLogo size={30} wordmarkClassName="text-[1.3rem] hidden sm:inline" />
          </Link>
        </div>

        {/* Center: Mathematically Dead-Center Tubelight Pill */}
        <div className="pointer-events-auto justify-self-center">
          <NavBar items={NAV_ITEMS} activeTab={activeTab} onSelect={setActiveTab} />
        </div>

        {/* Right: Actions (hidden on tiny mobile so pill stays crisp) */}
        <div className="pointer-events-auto hidden items-center justify-self-end gap-2.5 md:flex">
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
  );
}
