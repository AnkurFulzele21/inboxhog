import type { Metadata } from "next";
import "@fontsource-variable/instrument-sans";
import "@fontsource-variable/figtree";
import "@fontsource/instrument-serif";
import "@fontsource/instrument-serif/400-italic.css";
import { fontVariables } from "@/lib/fonts";
import { ScrollResetOnReload } from "@/components/ScrollResetOnReload";
import { AnalyticsProviders } from "@/components/analytics/AnalyticsProviders";
import { SmoothScrollProvider } from "@/components/landing/SmoothScrollProvider";
import "./globals.css";

export const metadata: Metadata = {
  metadataBase: new URL("https://inboxhog.com"),
  title: {
    default: "InboxHog — The Agentic Instagram Scheduling & Inbound DM Platform",
    template: "%s — InboxHog",
  },
  description:
    "Run your Instagram Reels, Comment-to-DM automations, and AI lead closing on autopilot from Web Studio, CLI, or Claude & ChatGPT.",
  keywords: [
    "agentic Instagram scheduling",
    "Instagram DM automation",
    "Instagram Reel scheduler",
    "Instagram MCP server",
    "Comment to DM",
    "AI DM closer",
    "Instagram Platform API automation",
  ],
  applicationName: "InboxHog",
  authors: [{ name: "Buildkar Media", url: "https://inboxhog.com" }],
  creator: "Buildkar Media",
  publisher: "Buildkar Media",
  alternates: {
    canonical: "/",
  },
  openGraph: {
    type: "website",
    locale: "en_US",
    url: "https://inboxhog.com/",
    siteName: "InboxHog",
    title: "InboxHog — The Agentic Instagram Scheduling & Inbound DM Platform",
    description:
      "Schedule Reels, catch every comment, and turn Instagram DMs into qualified leads via Web Studio, CLI, or ChatGPT & Claude Remote MCP.",
    images: [
      {
        url: "/brand/inboxhog-og.png",
        width: 1200,
        height: 630,
        alt: "InboxHog — The Agentic Instagram Scheduling & Inbound DM Platform",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "InboxHog — The Agentic Instagram Scheduling & Inbound DM Platform",
    description:
      "Schedule Reels, automate Comment-to-DM flows, and close leads via Web Studio, CLI, or Remote MCP.",
    images: ["/brand/inboxhog-og.png"],
  },
  icons: {
    icon: [
      { url: "/favicon.ico", sizes: "any" },
      { url: "/brand/inboxhog-icon-192.png", sizes: "192x192", type: "image/png" },
      { url: "/brand/inboxhog-icon-512.png", sizes: "512x512", type: "image/png" },
    ],
    apple: [{ url: "/apple-icon.png", sizes: "180x180", type: "image/png" }],
  },
  other: {
    "facebook-domain-verification": "zaa2j08s7nhlkf53dd5f848xfyqjy8",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={fontVariables}>
      <body className="min-h-screen bg-[var(--color-bg-canvas)] text-[var(--color-text-primary)] font-sans antialiased selection:bg-[var(--color-bg-sky)] selection:text-[var(--color-text-primary)]">
        <ScrollResetOnReload />
        <AnalyticsProviders />
        <SmoothScrollProvider>{children}</SmoothScrollProvider>
      </body>
    </html>
  );
}
