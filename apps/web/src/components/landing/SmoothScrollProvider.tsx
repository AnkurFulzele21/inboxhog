"use client";

import { useEffect, useRef } from "react";
import { usePathname } from "next/navigation";
import Lenis from "lenis";

/**
 * Provides silky 60fps weighted inertia scrolling across all public pages on
 * fine-pointer desktop screens, while keeping native scrolling on touch/mobile
 * devices and inside the authenticated `/dashboard/*` app shell.
 */
export function SmoothScrollProvider({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const isDashboard = pathname?.startsWith("/dashboard") ?? false;
  const lenisRef = useRef<Lenis | null>(null);

  useEffect(() => {
    if (isDashboard) {
      lenisRef.current?.destroy();
      lenisRef.current = null;
      return;
    }

    const prefersReduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (prefersReduced) {
      return;
    }

    const isDesktopFinePointer =
      window.matchMedia("(pointer: fine)").matches && window.innerWidth >= 1024;

    if (!isDesktopFinePointer) {
      const handleMobileAnchorClick = (event: MouseEvent) => {
        const target = event.target as HTMLElement | null;
        const anchor = target?.closest<HTMLAnchorElement>('a[href^="#"]');
        if (!anchor) return;
        const href = anchor.getAttribute("href");
        if (!href || href === "#") return;
        const el = document.querySelector<HTMLElement>(href);
        if (!el) return;
        event.preventDefault();
        el.scrollIntoView({ behavior: "smooth", block: "start" });
      };

      document.addEventListener("click", handleMobileAnchorClick);
      return () => {
        document.removeEventListener("click", handleMobileAnchorClick);
      };
    }

    const lenis = new Lenis({
      lerp: 0.065,
      wheelMultiplier: 0.78,
      touchMultiplier: 1,
      smoothWheel: true,
      prevent: (node) => Boolean(node.closest("[data-lenis-prevent], [role='dialog']")),
    });
    lenisRef.current = lenis;

    const handleAnchorClick = (event: MouseEvent) => {
      const target = event.target as HTMLElement | null;
      const anchor = target?.closest<HTMLAnchorElement>('a[href^="#"]');
      if (!anchor) return;
      const href = anchor.getAttribute("href");
      if (!href || href === "#") return;
      const el = document.querySelector<HTMLElement>(href);
      if (!el) return;

      event.preventDefault();
      lenis.scrollTo(el, {
        offset: -72,
        duration: 1.5,
        easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
      });
    };

    document.addEventListener("click", handleAnchorClick);

    let rafId = 0;
    const raf = (time: number) => {
      lenis.raf(time);
      rafId = window.requestAnimationFrame(raf);
    };
    rafId = window.requestAnimationFrame(raf);

    return () => {
      document.removeEventListener("click", handleAnchorClick);
      window.cancelAnimationFrame(rafId);
      lenis.destroy();
      if (lenisRef.current === lenis) {
        lenisRef.current = null;
      }
    };
  }, [isDashboard]);

  // Reset scroll cleanly to the top on public route transitions without a hash
  useEffect(() => {
    if (isDashboard) return;
    if (typeof window === "undefined" || window.location.hash) return;
    if (lenisRef.current) {
      lenisRef.current.scrollTo(0, { immediate: true });
    } else {
      window.scrollTo({ top: 0, behavior: "instant" as ScrollBehavior });
    }
  }, [pathname, isDashboard]);

  return <>{children}</>;
}
