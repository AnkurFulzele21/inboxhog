import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "InboxHog — Open-Source, Agent-First Instagram Growth OS",
  description:
    "Schedule Instagram Reels, catch every comment & DM, qualify leads with AI, and close calls or sales via Web UI, CLI, or ChatGPT/Claude MCP.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="min-h-screen bg-[#0b0f17] text-[#f5f7fb] font-sans antialiased">
        {children}
      </body>
    </html>
  );
}
