"use client";

import { useEffect } from "react";

/**
 * Ensures full browser reloads always land cleanly at the top of the page
 * instead of restoring a mid-page scroll offset from the previous session.
 */
export function ScrollResetOnReload() {
  useEffect(() => {
    if (typeof window === "undefined") return;

    if ("scrollRestoration" in window.history) {
      window.history.scrollRestoration = "manual";
    }

    const navEntries = performance.getEntriesByType?.("navigation") ?? [];
    const navTiming = navEntries[0] as PerformanceNavigationTiming | undefined;
    const isReload = navTiming?.type === "reload";

    if (isReload || !window.location.hash) {
      window.scrollTo({ top: 0, left: 0, behavior: "instant" as ScrollBehavior });
      const raf = window.requestAnimationFrame(() => {
        window.scrollTo({ top: 0, left: 0, behavior: "instant" as ScrollBehavior });
      });
      return () => window.cancelAnimationFrame(raf);
    }
  }, []);

  return null;
}
