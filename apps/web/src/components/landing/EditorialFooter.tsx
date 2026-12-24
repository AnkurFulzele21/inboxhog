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
        subheading="Self-host free under GNU AGPL-3.0, or launch on Cloud with a 7-day trial."
        cta={{ label: "Start your 7-day trial", href: "#pricing" }}
        tagline="Open-source, agent-first Instagram Reel publisher and AI DM closer."
        newsletter={false}
        columns={[
          {
            title: "Product",
            links: [
              { label: "Pricing", href: "/pricing" },
              { label: "Compare", href: "/compare" },
              { label: "Help Center", href: "/help" },
              { label: "API & MCP Docs", href: "/docs" },
            ],
          },
          {
            title: "Developers",
            links: [
              { label: "GitHub Repo", href: "https://github.com/AnkurFulzele21/inboxhog" },
              { label: "System Health", href: "/api/health" },
              { label: "CLI (npx inboxhog)", href: "/docs#cli" },
              { label: "Remote MCP (/api/mcp)", href: "/docs#mcp" },
            ],
          },
          {
            title: "Resources",
            links: [
              { label: "Self-Host Guide", href: "/docs#self-hosting" },
              { label: "llms.txt", href: "/llms.txt" },
              { label: "Webhooks Guide", href: "/docs#webhooks" },
            ],
          },
        ]}
        socials={[
          { icon: "x", href: "https://x.com", label: "InboxHog on X" },
          { icon: "instagram", href: "https://instagram.com", label: "InboxHog on Instagram" },
          { icon: "youtube", href: "https://youtube.com", label: "InboxHog on YouTube" },
          { icon: "linkedin", href: "https://linkedin.com", label: "InboxHog on LinkedIn" },
        ]}
        copyright="© 2026 InboxHog · Official Meta Instagram Graph API · GNU AGPL-3.0"
        legal={[
          { label: "Privacy Policy", href: "/privacy" },
          { label: "Terms of Service", href: "/terms" },
          { label: "Refund Policy", href: "/refund" },
          { label: "Contact", href: "/contact" },
          { label: "Data Deletion", href: "/data-deletion" },
        ]}
        fontFamily="var(--font-display)"
        serifFamily="var(--font-serif)"
        height="760px"
        heroHeight="clamp(360px, 47svh, 450px)"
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
