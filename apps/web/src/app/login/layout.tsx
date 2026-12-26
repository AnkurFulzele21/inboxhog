import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Sign In",
  description:
    "Sign in or create your InboxHog account to schedule Instagram Reels, run Comment-to-DM automations, and connect Claude, ChatGPT, or Antigravity.",
  alternates: {
    canonical: "/login",
  },
  robots: {
    index: true,
    follow: true,
  },
  openGraph: {
    type: "website",
    locale: "en_US",
    url: "https://inboxhog.com/login",
    siteName: "InboxHog",
    title: "Sign In — InboxHog",
    description:
      "Sign in or create your InboxHog account to schedule Instagram Reels, automate DMs, and connect AI agents via Remote MCP.",
    images: [
      {
        url: "/brand/inboxhog-og.png",
        width: 1200,
        height: 630,
        alt: "Sign In to InboxHog",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "Sign In — InboxHog",
    description:
      "Sign in or create your InboxHog account for Instagram Reels, DM automation, and Remote MCP.",
    images: ["/brand/inboxhog-og.png"],
  },
};

export default function LoginLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return children;
}
