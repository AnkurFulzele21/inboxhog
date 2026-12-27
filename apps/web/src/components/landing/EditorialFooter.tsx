"use client";

import MeadowRiseFooter from "@/components/ui/meadow-rise-footer";
import { InboxHogLogo } from "./InboxHogLogo";

/**
 * Animated rolling-ridge closing CTA & footer re-skinned in InboxHog's
 * Monid Cobalt Clean palette — transitioning seamlessly from #FFFFFF FAQ into
 * ice-blue atmospheric hills darkening to deep midnight navy (#0B132B).
 */
export function EditorialFooter() {
  return (
    <div className="w-full">
      <MeadowRiseFooter
        name="InboxHog"
        brandHref="/"
        logo={<InboxHogLogo size={28} withWordmark={false} inverted />}
        heading={"Turn your *next Reel*\ninto InboxHog leads."}
        subheading=""
        cta={{ label: "Start your 7-day trial", href: "/login?mode=signup" }}
        tagline="The agentic social media scheduling & inbound platform for Instagram Reels, DMs, and AI leads."
        newsletter={false}
        columns={[
          {
            title: "Product",
            links: [
              { label: "Pricing", href: "/pricing" },
              { label: "Sign In", href: "/login" },
              { label: "Compare", href: "/compare" },
              { label: "vs ManyChat", href: "/compare/manychat" },
              { label: "vs Postiz", href: "/compare/postiz" },
              { label: "Help Center", href: "/help" },
              { label: "API & MCP Docs", href: "/docs" },
            ],
          },
          {
            title: "Developers",
            links: [
              { label: "GitHub Repo", href: "https://github.com/AnkurFulzele21/inboxhog" },
              { label: "npm (inboxhog)", href: "https://www.npmjs.com/package/inboxhog" },
              { label: "CLI (npx inboxhog)", href: "/docs#cli" },
              { label: "Instagram MCP Server", href: "/mcp" },
            ],
          },
          {
            title: "Resources",
            links: [
              { label: "Self-Host Guide", href: "/docs#self-hosting" },
              { label: "System Health", href: "/api/health" },
              { label: "llms.txt", href: "/llms.txt" },
              { label: "Sitemap", href: "/sitemap.xml" },
              { label: "Webhooks Guide", href: "/docs#webhooks" },
              { label: "Discord Support", href: "https://discord.gg/NgKGDU7yxb" },
              {
                label: "Book Setup Call",
                href:
                  process.env.NEXT_PUBLIC_BOOKING_URL?.trim() ||
                  "mailto:support@inboxhog.com?subject=15-min%20InboxHog%20Setup%20Call",
              },
            ],
          },
        ]}
        socials={[
          {
            icon: "instagram",
            href: "https://instagram.com/ankur_mp4",
            label: "InboxHog Founder on Instagram",
          },
          ...(process.env.NEXT_PUBLIC_SOCIAL_X_URL?.trim()
            ? [
                {
                  icon: "x" as const,
                  href: process.env.NEXT_PUBLIC_SOCIAL_X_URL.trim(),
                  label: "InboxHog on X",
                },
              ]
            : []),
          ...(process.env.NEXT_PUBLIC_SOCIAL_LINKEDIN_URL?.trim()
            ? [
                {
                  icon: "linkedin" as const,
                  href: process.env.NEXT_PUBLIC_SOCIAL_LINKEDIN_URL.trim(),
                  label: "InboxHog on LinkedIn",
                },
              ]
            : []),
          ...(process.env.NEXT_PUBLIC_SOCIAL_YOUTUBE_URL?.trim()
            ? [
                {
                  icon: "youtube" as const,
                  href: process.env.NEXT_PUBLIC_SOCIAL_YOUTUBE_URL.trim(),
                  label: "InboxHog on YouTube",
                },
              ]
            : []),
        ]}
        copyright="© 2026 Buildkar Media (GSTIN 27AILPF1568M1ZU · UDYAM-MH-10-0032909 · Gadchiroli, Maharashtra, India) · InboxHog is operated by Buildkar Media and is not affiliated with, endorsed by, or sponsored by Meta Platforms, Inc. or Instagram. · GNU AGPL-3.0"
        legal={[
          { label: "Privacy Policy", href: "/privacy" },
          { label: "Terms", href: "/terms" },
          { label: "Refund Policy", href: "/refund" },
          { label: "Acceptable Use", href: "/acceptable-use" },
          { label: "Cookies", href: "/cookies" },
          { label: "Security", href: "/security" },
          { label: "DPA", href: "/dpa" },
          { label: "Data Deletion", href: "/data-deletion" },
          { label: "Contact", href: "/contact" },
        ]}
        fontFamily="var(--font-display)"
        serifFamily="var(--font-serif)"
        height="clamp(540px, 72svh, 660px)"
        heroHeight="clamp(260px, 34svh, 340px)"
        palette={{
          sky: ["#FFFFFF", "#E6F1FC"],
          haze: "#DCEBF8",
          glow: "#FFFFFF",
          hills: [
            ["#C5DCF5", "#A8C6E8"],
            ["#9AC0EE", "#739FD8"],
            ["#6B9BE3", "#4979C6"],
            ["#4176D4", "#2855B0"],
            ["#2251B8", "#163582"],
            ["#142B66", "#0B132B"],
          ],
          ground: "#0B132B",
          ink: "#0B0D12",
          sub: "#334155",
          pill: "#FFFFFF",
          pillInk: "#0B0D12",
          text: "#F1F5F9",
          muted: "#94A3B8",
          line: "rgba(241, 245, 249, 0.16)",
        }}
      />
    </div>
  );
}
