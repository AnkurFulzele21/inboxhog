import type { Metadata } from "next";
import "@fontsource-variable/instrument-sans";
import "@fontsource-variable/figtree";
import "@fontsource/instrument-serif";
import "@fontsource/instrument-serif/400-italic.css";
import { fontVariables } from "@/lib/fonts";
import "./globals.css";

export const metadata: Metadata = {
  title: "InboxHog — Your Instagram growth, finally figured out.",
  description:
    "Open-source, agent-first Instagram Reel publisher and AI DM closer. Schedule Reels, catch every comment, and turn DMs into leads via Web UI, CLI, or ChatGPT/Claude MCP.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={fontVariables}>
      <body className="min-h-screen bg-[var(--color-bg-canvas)] text-[var(--color-text-primary)] font-sans antialiased selection:bg-[var(--color-bg-sky)] selection:text-[var(--color-text-primary)]">
        {children}
      </body>
    </html>
  );
}
