"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { motion } from "motion/react";
import { cn } from "@/lib/utils";

export interface NavItem {
  name: string;
  url: string;
  icon: React.ComponentType<{ className?: string; strokeWidth?: number }>;
}

interface NavBarProps {
  items: NavItem[];
  activeTab?: string;
  onSelect?: (name: string) => void;
  className?: string;
}

/**
 * Centered glowing Tubelight Navbar adapted to InboxHog's Monid Cobalt Clean palette.
 * Uses Next.js <Link> for route transitions and <a> for hash anchors.
 */
export function NavBar({ items, activeTab: controlledActive, onSelect, className }: NavBarProps) {
  const [internalActive, setInternalActive] = useState(items[0]?.name ?? "");
  const activeTab = controlledActive ?? internalActive;

  useEffect(() => {
    if (controlledActive !== undefined) {
      setInternalActive(controlledActive);
    }
  }, [controlledActive]);

  const handleClick = (item: NavItem) => {
    setInternalActive(item.name);
    onSelect?.(item.name);
  };

  return (
    <nav
      aria-label="Primary"
      className={cn(
        "flex items-center gap-1 rounded-full border border-[#E4E7EC]/80 bg-white/85 px-1.5 py-1.5 shadow-[0_8px_28px_rgba(15,23,42,0.08)] backdrop-blur-lg",
        className
      )}
    >
      {items.map((item) => {
        const Icon = item.icon;
        const isActive = activeTab === item.name;
        const isHash = item.url.startsWith("#");
        const linkClasses = cn(
          "relative cursor-pointer whitespace-nowrap rounded-full px-3.5 py-2 text-[0.9375rem] font-medium transition-colors duration-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1D4ED8] md:px-5",
          isActive
            ? "text-[#1E40AF]"
            : "text-[#475569] hover:text-[#0B0D12]"
        );

        const content = (
          <>
            <span className="relative z-10 hidden md:inline">{item.name}</span>
            <span className="relative z-10 flex items-center justify-center md:hidden" title={item.name}>
              <Icon className="h-[18px] w-[18px]" strokeWidth={2.2} />
            </span>

            {isActive && (
              <motion.div
                layoutId="tubelight-lamp"
                initial={false}
                transition={{
                  type: "spring",
                  stiffness: 300,
                  damping: 30,
                }}
                className="pointer-events-none absolute inset-0 -z-0 w-full rounded-full bg-[#EFF6FF]"
              >
                {/* Signature top glowing Cobalt tubelight bar */}
                <div className="absolute -top-2 left-1/2 h-1 w-8 -translate-x-1/2 rounded-t-full bg-[#1D4ED8]">
                  <div className="absolute -left-2 -top-2 h-6 w-12 rounded-full bg-[#1D4ED8]/25 blur-md" />
                  <div className="absolute -top-1 h-6 w-8 rounded-full bg-[#1D4ED8]/25 blur-md" />
                  <div className="absolute left-2 top-0 h-4 w-4 rounded-full bg-[#60A5FA]/35 blur-sm" />
                </div>
              </motion.div>
            )}
          </>
        );

        return isHash ? (
          <a
            key={item.name}
            href={item.url}
            onClick={() => handleClick(item)}
            className={linkClasses}
          >
            {content}
          </a>
        ) : (
          <Link
            key={item.name}
            href={item.url}
            onClick={() => handleClick(item)}
            className={linkClasses}
          >
            {content}
          </Link>
        );
      })}
    </nav>
  );
}
