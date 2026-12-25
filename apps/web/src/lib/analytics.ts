import posthog from "posthog-js";

declare global {
  interface Window {
    datafast?: (
      eventName: string,
      properties?: Record<string, string | number | boolean>
    ) => void;
  }
}

/**
 * Privacy-first client funnel tracker forwarding events to both DataFast
 * (revenue attribution) and PostHog (product funnel analytics) when configured.
 * Silently no-ops if neither analytics provider is active.
 */
export function trackAnalyticsEvent(
  eventName: string,
  properties?: Record<string, string | number | boolean>
): void {
  if (typeof window === "undefined") return;
  try {
    if (typeof window.datafast === "function") {
      window.datafast(eventName, properties);
    }
  } catch {
    // Ignore third-party script errors.
  }
  try {
    if (process.env.NEXT_PUBLIC_POSTHOG_KEY?.trim()) {
      posthog.capture(eventName, properties);
    }
  } catch {
    // Ignore analytics errors.
  }
}
