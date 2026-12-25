"use client";

import { Suspense, useEffect, useRef } from "react";
import Script from "next/script";
import { usePathname, useSearchParams } from "next/navigation";
import posthog from "posthog-js";

const DATAFAST_WEBSITE_ID =
  process.env.NEXT_PUBLIC_DATAFAST_WEBSITE_ID?.trim() ?? "";
const DATAFAST_DOMAIN =
  process.env.NEXT_PUBLIC_DATAFAST_DOMAIN?.trim() || "inboxhog.com";
const POSTHOG_KEY = process.env.NEXT_PUBLIC_POSTHOG_KEY?.trim() ?? "";
const POSTHOG_HOST =
  process.env.NEXT_PUBLIC_POSTHOG_HOST?.trim() || "https://us.i.posthog.com";

function PostHogPageView() {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const initializedRef = useRef(false);

  useEffect(() => {
    if (!POSTHOG_KEY || initializedRef.current) return;
    initializedRef.current = true;
    posthog.init(POSTHOG_KEY, {
      api_host: POSTHOG_HOST,
      person_profiles: "identified_only",
      capture_pageview: false,
      capture_pageleave: true,
      persistence: "memory",
      disable_session_recording: true,
    });
  }, []);

  useEffect(() => {
    if (!POSTHOG_KEY || !pathname) return;
    const qs = searchParams?.toString();
    const url = qs
      ? `${window.location.origin}${pathname}?${qs}`
      : `${window.location.origin}${pathname}`;
    posthog.capture("$pageview", { $current_url: url });
  }, [pathname, searchParams]);

  return null;
}

export function AnalyticsProviders() {
  return (
    <>
      {DATAFAST_WEBSITE_ID ? (
        <Script
          id="datafast-script"
          defer
          src="https://datafa.st/js/script.js"
          data-website-id={DATAFAST_WEBSITE_ID}
          data-domain={DATAFAST_DOMAIN}
          strategy="afterInteractive"
        />
      ) : null}
      {POSTHOG_KEY ? (
        <Suspense fallback={null}>
          <PostHogPageView />
        </Suspense>
      ) : null}
    </>
  );
}
