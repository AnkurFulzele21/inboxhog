"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import {
  ArrowElbowDownLeft,
  Code,
  Cpu,
  FileText,
  MagnifyingGlass,
  X,
} from "@phosphor-icons/react";
import { SEARCH_INDEX } from "@/lib/public-docs-data";
import { cn } from "@/lib/utils";

export function SiteSearchModal({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const router = useRouter();
  const prefersReducedMotion = useReducedMotion();
  const [query, setQuery] = useState("");
  const [activeIndex, setActiveIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!open) return;
    setQuery("");
    setActiveIndex(0);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const id = requestAnimationFrame(() => inputRef.current?.focus());
    return () => {
      cancelAnimationFrame(id);
      document.body.style.overflow = prevOverflow;
    };
  }, [open]);

  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) {
      return SEARCH_INDEX.slice(0, 10);
    }
    return SEARCH_INDEX.filter(
      (item) =>
        item.title.toLowerCase().includes(q) ||
        item.subtitle.toLowerCase().includes(q) ||
        item.group.toLowerCase().includes(q)
    ).slice(0, 14);
  }, [query]);

  useEffect(() => {
    setActiveIndex(0);
  }, [query]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        onClose();
      } else if (e.key === "ArrowDown") {
        e.preventDefault();
        setActiveIndex((prev) =>
          results.length === 0 ? 0 : (prev + 1) % results.length
        );
      } else if (e.key === "ArrowUp") {
        e.preventDefault();
        setActiveIndex((prev) =>
          results.length === 0 ? 0 : (prev - 1 + results.length) % results.length
        );
      } else if (e.key === "Enter" && results[activeIndex]) {
        e.preventDefault();
        const target = results[activeIndex];
        onClose();
        router.push(target.href);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, onClose, results, activeIndex, router]);

  const grouped = useMemo(() => {
    const map = new Map<string, Array<{ item: (typeof SEARCH_INDEX)[number]; flatIdx: number }>>();
    results.forEach((item, flatIdx) => {
      const list = map.get(item.group) ?? [];
      list.push({ item, flatIdx });
      map.set(item.group, list);
    });
    return Array.from(map.entries());
  }, [results]);

  return (
    <AnimatePresence>
      {open ? (
        <div
          className="fixed inset-0 z-50 flex items-start justify-center p-3 pt-4 sm:px-4 sm:pt-[12vh]"
          role="dialog"
          aria-modal="true"
          aria-label="Search help and API"
        >
          <motion.div
            aria-hidden="true"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={prefersReducedMotion ? { duration: 0 } : { duration: 0.16 }}
            className="fixed inset-0 bg-[#0B0D12]/35 backdrop-blur-[3px]"
            onClick={onClose}
          />
          <motion.div
            initial={{ opacity: 0, scale: 0.98, y: -8 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.98, y: -6 }}
            transition={
              prefersReducedMotion
                ? { duration: 0 }
                : { duration: 0.18, ease: [0.22, 1, 0.36, 1] }
            }
            className="relative z-10 flex max-h-[82dvh] w-full max-w-[calc(100vw-24px)] flex-col overflow-hidden rounded-2xl border border-[#E4E7EC] bg-white shadow-[0_24px_64px_rgba(11,13,18,0.18)] sm:max-w-xl"
          >
            {/* Search input */}
            <div className="flex shrink-0 items-center gap-2.5 border-b border-[#E4E7EC] px-3.5 py-3 sm:gap-3 sm:px-4 sm:py-3.5">
              <MagnifyingGlass className="h-4.5 w-4.5 shrink-0 text-[#667085]" />
              <input
                ref={inputRef}
                type="search"
                aria-label="Search help and API"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search help articles, endpoints, MCP tools..."
                className="min-w-0 flex-1 bg-transparent text-[16px] text-[#0B0D12] placeholder:text-[#98A2B3] focus:outline-none sm:text-sm"
              />
              <button
                type="button"
                aria-label="Close search"
                onClick={onClose}
                className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[#E4E7EC] bg-[#F8F9FB] text-[#344054] hover:bg-[#F2F4F7] sm:hidden"
              >
                <X className="h-4 w-4" weight="bold" />
              </button>
              <button
                type="button"
                onClick={onClose}
                className="hidden shrink-0 rounded-md border border-[#E4E7EC] bg-[#F8F9FB] px-2 py-0.5 font-mono text-[0.68rem] text-[#525866] hover:bg-[#F2F4F7] sm:inline-block"
              >
                esc
              </button>
            </div>

            {/* Results */}
            <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-2">
              {results.length === 0 ? (
                <p className="px-4 py-10 text-center text-sm text-[#667085]">
                  No guides or endpoints match &ldquo;{query}&rdquo;.
                </p>
              ) : (
                <div className="space-y-3">
                  {grouped.map(([groupName, entries]) => (
                    <div key={groupName}>
                      <p className="font-display px-3 pb-1 pt-1.5 text-xs font-semibold text-[#475569]">
                        {groupName}
                      </p>
                      <ul className="space-y-0.5">
                        {entries.map(({ item, flatIdx }) => {
                          const selected = flatIdx === activeIndex;
                          const Icon =
                            item.group === "API & MCP"
                              ? Code
                              : item.group === "Pages"
                                ? Cpu
                                : FileText;
                          return (
                            <li key={item.id}>
                              <button
                                type="button"
                                onMouseEnter={() => setActiveIndex(flatIdx)}
                                onClick={() => {
                                  onClose();
                                  router.push(item.href);
                                }}
                                className={cn(
                                  "flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left transition-colors",
                                  selected
                                    ? "bg-[#EFF6FF] text-[#0B0D12]"
                                    : "text-[#344054] hover:bg-[#F8F9FB]"
                                )}
                              >
                                <span
                                  className={cn(
                                    "flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border",
                                    selected
                                      ? "border-[#BFDBFE] bg-white text-[#1D4ED8]"
                                      : "border-[#E4E7EC] bg-[#F8F9FB] text-[#525866]"
                                  )}
                                >
                                  <Icon className="h-4 w-4" />
                                </span>
                                <span className="min-w-0 flex-1">
                                  <span className="block truncate text-sm font-medium text-[#0B0D12]">
                                    {item.title}
                                  </span>
                                  <span className="block truncate text-xs text-[#667085]">
                                    {item.subtitle}
                                  </span>
                                </span>
                                {selected ? (
                                  <ArrowElbowDownLeft className="h-3.5 w-3.5 shrink-0 text-[#1D4ED8]" />
                                ) : null}
                              </button>
                            </li>
                          );
                        })}
                      </ul>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Footer legend */}
            <div className="hidden shrink-0 flex-wrap items-center gap-4 border-t border-[#E4E7EC] bg-[#F8F9FB] px-4 py-2 text-[0.7rem] text-[#667085] sm:flex">
              <span>
                <kbd className="rounded border border-[#D0D5DD] bg-white px-1.5 py-0.5 font-mono text-[0.65rem]">↑</kbd>{" "}
                <kbd className="rounded border border-[#D0D5DD] bg-white px-1.5 py-0.5 font-mono text-[0.65rem]">↓</kbd>{" "}
                to move
              </span>
              <span>
                <kbd className="rounded border border-[#D0D5DD] bg-white px-1.5 py-0.5 font-mono text-[0.65rem]">↵</kbd>{" "}
                to open
              </span>
              <span>
                <kbd className="rounded border border-[#D0D5DD] bg-white px-1.5 py-0.5 font-mono text-[0.65rem]">esc</kbd>{" "}
                to close
              </span>
            </div>
          </motion.div>
        </div>
      ) : null}
    </AnimatePresence>
  );
}
