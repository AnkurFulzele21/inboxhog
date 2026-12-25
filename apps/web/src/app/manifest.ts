import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "InboxHog",
    short_name: "InboxHog",
    description:
      "The agentic social media scheduling & inbound platform built on the Instagram Platform API.",
    start_url: "/",
    display: "standalone",
    background_color: "#FFFFFF",
    theme_color: "#0132CD",
    icons: [
      {
        src: "/brand/inboxhog-icon-192.png",
        sizes: "192x192",
        type: "image/png",
      },
      {
        src: "/brand/inboxhog-icon-512.png",
        sizes: "512x512",
        type: "image/png",
      },
    ],
  };
}
