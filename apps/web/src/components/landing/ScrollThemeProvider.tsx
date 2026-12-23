"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";

export type ScrollThemeName =
  | "hero"
  | "statement"
  | "walkthrough"
  | "macbook"
  | "sky"
  | "metrics"
  | "calculator"
  | "pricing"
  | "faq";

interface ThemeDef {
  bg: string;
  dark: boolean;
}

export const SCROLL_THEMES: Record<ScrollThemeName, ThemeDef> = {
  hero: { bg: "#EAF3FF", dark: false },
  statement: { bg: "#FFFFFF", dark: false },
  walkthrough: { bg: "#F3F6FA", dark: false },
  macbook: { bg: "#0F1117", dark: true },
  sky: { bg: "#DCEBFF", dark: false },
  metrics: { bg: "#FFFFFF", dark: false },
  calculator: { bg: "#F4F7FC", dark: false },
  pricing: { bg: "#EAF2FF", dark: false },
  faq: { bg: "#FFFFFF", dark: false },
};

interface ScrollThemeContextValue {
  theme: ScrollThemeName;
  bg: string;
  dark: boolean;
  setTheme: (theme: ScrollThemeName) => void;
}

const ScrollThemeContext = createContext<ScrollThemeContextValue>({
  theme: "hero",
  bg: SCROLL_THEMES.hero.bg,
  dark: SCROLL_THEMES.hero.dark,
  setTheme: () => {},
});

export function useScrollTheme() {
  return useContext(ScrollThemeContext);
}

/**
 * Renders a single fixed GPU-friendly ambient background canvas that smoothly
 * cross-fades across Palette 1 (Monid Cobalt Clean) tones as sections scroll through
 * the middle of the viewport — zero per-pixel scroll-listener paint thrashing.
 */
export function ScrollThemeProvider({ children }: { children: React.ReactNode }) {
  const [theme, setThemeState] = useState<ScrollThemeName>("hero");

  const setTheme = useCallback((next: ScrollThemeName) => {
    setThemeState((prev) => (prev === next ? prev : next));
  }, []);

  const active = SCROLL_THEMES[theme];

  const value = useMemo(
    () => ({
      theme,
      bg: active.bg,
      dark: active.dark,
      setTheme,
    }),
    [theme, active.bg, active.dark, setTheme]
  );

  return (
    <ScrollThemeContext.Provider value={value}>
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 -z-10 transition-colors duration-[1100ms] ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none"
        style={{ backgroundColor: active.bg }}
      />
      {children}
    </ScrollThemeContext.Provider>
  );
}

/**
 * Marks a landing section as a scroll-theme band. When it crosses the viewport
 * center band (`-40% 0px -40% 0px`), it smoothly shifts the global canvas color.
 */
export function ScrollThemeBand({
  theme,
  children,
}: {
  theme: ScrollThemeName;
  children: React.ReactNode;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const { setTheme } = useScrollTheme();

  useEffect(() => {
    const el = ref.current;
    if (!el) return;

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            setTheme(theme);
          }
        }
      },
      {
        rootMargin: "-40% 0px -40% 0px",
        threshold: 0,
      }
    );

    observer.observe(el);
    return () => observer.disconnect();
  }, [theme, setTheme]);

  return (
    <div ref={ref} data-scroll-theme={theme} className="relative">
      {children}
    </div>
  );
}
