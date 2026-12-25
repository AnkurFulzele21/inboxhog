import type { Metadata } from "next";
import "@fontsource-variable/instrument-sans";
import "@fontsource-variable/figtree";
import "@fontsource/instrument-serif";
import "@fontsource/instrument-serif/400-italic.css";
import { fontVariables } from "@/lib/fonts";
import { ScrollResetOnReload } from "@/components/ScrollResetOnReload";
import { AnalyticsProviders } from "@/components/analytics/AnalyticsProviders";
import "./globals.css";

export const metadata: Metadata = {
  metadataBase: new URL("https://inboxhog.com"),
  title: {
    default: "InboxHog — Open-Source Instagram Reel Scheduler & AI DM Closer",
    template: "%s — InboxHog",
  },
  description:
    "Open-source ManyChat alternative for Instagram DM automation, direct-to-R2 Reel scheduling, and AI closer agents. Unlimited contacts on flat monthly pricing or self-host free under GNU AGPL-3.0.",
  keywords: [
    "open-source ManyChat alternative",
    "Instagram DM automation",
    "Instagram Reel scheduler",
    "Instagram MCP server",
    "Comment to DM",
    "AI DM closer",
    "self-hosted Instagram automation",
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
    title: "InboxHog — Open-Source Instagram Reel Scheduler & AI DM Closer",
    description:
      "Schedule Reels, catch every comment, and turn Instagram DMs into qualified leads via Web UI, CLI, or ChatGPT/Claude Remote MCP. Unlimited contacts, zero viral overage.",
    images: [
      {
        url: "/brand/inboxhog-og.png",
        width: 1200,
        height: 630,
        alt: "InboxHog — Open-Source Instagram Reel Scheduler & AI DM Closer",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "InboxHog — Open-Source Instagram Reel Scheduler & AI DM Closer",
    description:
      "Schedule Reels, automate Comment-to-DM Automations, and close leads via Web UI, npx inboxhog CLI, or Remote MCP. Self-host free under GNU AGPL-3.0.",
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
        {children}
      </body>
    </html>
  );
}
