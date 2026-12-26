import type { MetadataRoute } from "next";

const SITE_URL = "https://inboxhog.com";
const DISALLOWED = ["/dashboard/", "/api/", "/oauth/", "/auth/", "/subscribe", "/invite/"];

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      { userAgent: "Googlebot", allow: "/", disallow: DISALLOWED },
      { userAgent: "Bingbot", allow: "/", disallow: DISALLOWED },
      { userAgent: "OAI-SearchBot", allow: "/", disallow: DISALLOWED },
      { userAgent: "ChatGPT-User", allow: "/", disallow: DISALLOWED },
      { userAgent: "Claude-SearchBot", allow: "/", disallow: DISALLOWED },
      { userAgent: "PerplexityBot", allow: "/", disallow: DISALLOWED },
      { userAgent: "Applebot", allow: "/", disallow: DISALLOWED },
      { userAgent: "*", allow: "/", disallow: DISALLOWED },
    ],
    sitemap: `${SITE_URL}/sitemap.xml`,
    host: SITE_URL,
  };
}
