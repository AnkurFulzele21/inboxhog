"use client";

import { useEffect } from "react";
import Lenis from "lenis";

/**
 * Provides slow, weighty, velvety inertia scrolling matching Fruitful.com,
 * plus smooth delegated anchor link scrolling for in-page navigation.
 * Honors `prefers-reduced-motion: reduce` automatically and cleans up on unmount.
 */
export function SmoothScrollProvider({ children }: { children: React.ReactNode }) {
  useEffect(() => {
    const prefersReduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (prefersReduced) {
      return;
    }

    const lenis = new Lenis({
      lerp: 0.042,
      wheelMultiplier: 0.55,
      touchMultiplier: 0.9,
      smoothWheel: true,
    });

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
        duration: 1.75,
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
    };
  }, []);

  return <>{children}</>;
}
