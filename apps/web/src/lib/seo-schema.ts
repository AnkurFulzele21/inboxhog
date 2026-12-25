export const SITE_URL = "https://inboxhog.com";
export const SITE_NAME = "InboxHog";
export const SUPPORT_EMAIL = "support@inboxhog.com";
export const GITHUB_REPO_URL = "https://github.com/AnkurFulzele21/inboxhog";
export const NPM_PACKAGE_URL = "https://www.npmjs.com/package/inboxhog";
export const LOGO_URL = `${SITE_URL}/brand/inboxhog-icon-512.png`;
export const OG_IMAGE_URL = `${SITE_URL}/brand/inboxhog-og.png`;
export const SCHEMA_LAST_MODIFIED = "2026-12-25";

const ORG_ID = `${SITE_URL}/#organization`;
const WEBSITE_ID = `${SITE_URL}/#website`;
const SOFTWARE_ID = `${SITE_URL}/#software`;
const SOURCE_ID = `${SITE_URL}/#source`;

export interface BreadcrumbItem {
  name: string;
  path: string;
}

/**
 * Safely serialize JSON-LD for inline <script type="application/ld+json">
 * by escaping "<" so closing </script> sequences can never break out.
 */
export function serializeJsonLd(data: unknown): string {
  return JSON.stringify(data).replace(/</g, "\\u003c");
}

function absoluteUrl(path: string): string {
  if (path.startsWith("http://") || path.startsWith("https://")) return path;
  return `${SITE_URL}${path.startsWith("/") ? path : `/${path}`}`;
}

export function buildOrganizationNode() {
  return {
    "@type": "Organization",
    "@id": ORG_ID,
    name: SITE_NAME,
    legalName: "Buildkar Media",
    url: SITE_URL,
    logo: {
      "@type": "ImageObject",
      url: LOGO_URL,
      width: 512,
      height: 512,
    },
    image: OG_IMAGE_URL,
    telephone: process.env.NEXT_PUBLIC_BUSINESS_PHONE?.trim() || "+91 9130593679",
    email: SUPPORT_EMAIL,
    taxID: process.env.NEXT_PUBLIC_BUSINESS_GSTIN?.trim() || "27AILPF1568M1ZU",
    identifier: [
      {
        "@type": "PropertyValue",
        name: "MSME Udyam Registration Number",
        value: process.env.NEXT_PUBLIC_BUSINESS_UDYAM_ID?.trim() || "UDYAM-MH-10-0032909",
      },
      {
        "@type": "PropertyValue",
        name: "GSTIN",
        value: process.env.NEXT_PUBLIC_BUSINESS_GSTIN?.trim() || "27AILPF1568M1ZU",
      },
    ],
    founder: {
      "@type": "Person",
      name: "Ankur Fulzele",
    },
    address: {
      "@type": "PostalAddress",
      streetAddress: "Kannamwar Nagar, Chamorshi Road, Near Savidhan Chowk",
      addressLocality: "Gadchiroli",
      addressRegion: "Maharashtra",
      postalCode: "442605",
      addressCountry: "IN",
    },
    contactPoint: {
      "@type": "ContactPoint",
      contactType: "customer support",
      email: SUPPORT_EMAIL,
      telephone: process.env.NEXT_PUBLIC_BUSINESS_PHONE?.trim() || "+91 9130593679",
      url: `${SITE_URL}/contact`,
      availableLanguage: ["English", "Hindi"],
    },
    sameAs: [GITHUB_REPO_URL, NPM_PACKAGE_URL],
  };
}

export function buildWebSiteNode() {
  return {
    "@type": "WebSite",
    "@id": WEBSITE_ID,
    name: SITE_NAME,
    url: SITE_URL,
    inLanguage: "en",
    description:
      "The agentic social media scheduling and inbound Instagram DM automation platform built on the Instagram Platform API.",
    publisher: { "@id": ORG_ID },
  };
}

export function buildSoftwareApplicationNode() {
  return {
    "@type": "SoftwareApplication",
    "@id": SOFTWARE_ID,
    name: SITE_NAME,
    url: SITE_URL,
    applicationCategory: "BusinessApplication",
    operatingSystem: "Web, Linux, macOS, Windows, Docker",
    description:
      "The agentic social media scheduling and inbound Instagram DM automation platform for direct Reel publishing, custom multi-step Comment-to-DM Automations, and AI Closer agents via Web Studio, CLI, and Remote MCP.",
    license: "https://spdx.org/licenses/AGPL-3.0-only.html",
    isAccessibleForFree: true,
    image: OG_IMAGE_URL,
    screenshot: OG_IMAGE_URL,
    publisher: { "@id": ORG_ID },
    author: { "@id": ORG_ID },
    featureList: [
      "Custom multi-step Comment-to-DM Automations",
      "Direct Instagram Reel Scheduler",
      "AI Closer with Approved URL Whitelist Guardrails",
      "Remote OAuth 2.1 MCP Server (/api/mcp) with 8 tools",
      "Zero-dependency CLI (npx inboxhog)",
      "Unlimited contacts with flat monthly pricing",
      "Self-hostable under GNU AGPL-3.0-only via Docker Compose",
    ],
    offers: [
      {
        "@type": "Offer",
        name: "Self-Hosted (Open Source)",
        price: "0",
        priceCurrency: "USD",
        description:
          "Free forever under GNU AGPL-3.0-only. Deploy with Docker Compose on your own infrastructure.",
        url: `${SITE_URL}/docs#self-hosting`,
      },
      {
        "@type": "Offer",
        name: "Starter",
        price: "29",
        priceCurrency: "USD",
        description:
          "1 Instagram Professional account, unlimited contacts, 5,000 automated DMs/mo, 300 Reels/mo.",
        url: `${SITE_URL}/pricing`,
        priceSpecification: {
          "@type": "UnitPriceSpecification",
          price: "29",
          priceCurrency: "USD",
          unitCode: "MON",
          billingDuration: 1,
        },
      },
      {
        "@type": "Offer",
        name: "Pro",
        price: "79",
        priceCurrency: "USD",
        description:
          "5 Instagram Professional accounts, unlimited contacts, 50,000 automated DMs/mo, AI Closer, CLI & Remote MCP.",
        url: `${SITE_URL}/pricing`,
        priceSpecification: {
          "@type": "UnitPriceSpecification",
          price: "79",
          priceCurrency: "USD",
          unitCode: "MON",
          billingDuration: 1,
        },
      },
      {
        "@type": "Offer",
        name: "Agency",
        price: "199",
        priceCurrency: "USD",
        description:
          "25 Instagram Professional accounts, unlimited contacts, 200,000 automated DMs/mo, BYO LLM keys & priority onboarding.",
        url: `${SITE_URL}/pricing`,
        priceSpecification: {
          "@type": "UnitPriceSpecification",
          price: "199",
          priceCurrency: "USD",
          unitCode: "MON",
          billingDuration: 1,
        },
      },
    ],
  };
}

export function buildSoftwareSourceCodeNode() {
  return {
    "@type": "SoftwareSourceCode",
    "@id": SOURCE_ID,
    name: "InboxHog Source Code",
    codeRepository: GITHUB_REPO_URL,
    license: "https://spdx.org/licenses/AGPL-3.0-only.html",
    programmingLanguage: ["TypeScript", "SQL"],
    runtimePlatform: "Node.js 18+, Next.js 16, Docker",
    downloadUrl: NPM_PACKAGE_URL,
    author: { "@id": ORG_ID },
    targetProduct: { "@id": SOFTWARE_ID },
    description:
      "Monorepo containing the InboxHog Next.js web dashboard, shared security/guardrail libraries, Remote MCP server, and the inboxhog npm CLI (packages/cli).",
  };
}

export function buildBreadcrumbList(items: BreadcrumbItem[]) {
  return {
    "@type": "BreadcrumbList",
    itemListElement: items.map((item, index) => ({
      "@type": "ListItem",
      position: index + 1,
      name: item.name,
      item: absoluteUrl(item.path),
    })),
  };
}

export function buildContactPageNode() {
  return {
    "@type": "ContactPage",
    "@id": `${SITE_URL}/contact#webpage`,
    url: `${SITE_URL}/contact`,
    name: "Contact InboxHog",
    description:
      "Support, billing, compliance, privacy, and Grievance Officer contact details for InboxHog Cloud (operated by Buildkar Media).",
    isPartOf: { "@id": WEBSITE_ID },
    about: { "@id": ORG_ID },
    inLanguage: "en",
  };
}

export function buildTechArticleNode(params: {
  headline: string;
  description: string;
  path: string;
  dateModified?: string;
}) {
  const url = absoluteUrl(params.path);
  return {
    "@type": "TechArticle",
    "@id": `${url}#article`,
    headline: params.headline,
    description: params.description,
    url,
    mainEntityOfPage: url,
    image: OG_IMAGE_URL,
    dateModified: params.dateModified ?? SCHEMA_LAST_MODIFIED,
    inLanguage: "en",
    author: { "@id": ORG_ID },
    publisher: { "@id": ORG_ID },
    about: { "@id": SOFTWARE_ID },
  };
}

export function buildDemoVideoNode() {
  return {
    "@type": "VideoObject",
    "@id": `${SITE_URL}/#demo-video`,
    name: "InboxHog 30-Second Product Walkthrough — Reel Scheduler & AI DM Closer",
    description:
      "Watch how InboxHog schedules an Instagram Reel, triggers a Comment-to-DM automation, captures emails, and exposes 8 Remote MCP tools for AI agents.",
    thumbnailUrl: [`${SITE_URL}/videos/inboxhog-demo-poster.jpg`],
    contentUrl: `${SITE_URL}/videos/inboxhog-demo.mp4`,
    uploadDate: "2026-12-25",
    duration: "PT30S",
    publisher: { "@id": ORG_ID },
  };
}

export function buildHomeGraph() {
  return {
    "@context": "https://schema.org",
    "@graph": [
      buildOrganizationNode(),
      buildWebSiteNode(),
      buildSoftwareApplicationNode(),
      buildSoftwareSourceCodeNode(),
      buildDemoVideoNode(),
    ],
  };
}

export function buildBofuCompareGraph(params: {
  slug: string;
  headline: string;
  description: string;
  breadcrumbLabel: string;
  faqs: Array<{ q: string; a: string }>;
}) {
  const path = `/compare/${params.slug}`;
  return {
    "@context": "https://schema.org",
    "@graph": [
      buildOrganizationNode(),
      buildTechArticleNode({
        headline: params.headline,
        description: params.description,
        path,
      }),
      {
        "@type": "FAQPage",
        mainEntity: params.faqs.map((faq) => ({
          "@type": "Question",
          name: faq.q,
          acceptedAnswer: {
            "@type": "Answer",
            text: faq.a,
          },
        })),
      },
      buildBreadcrumbList([
        { name: "Home", path: "/" },
        { name: "Compare", path: "/compare" },
        { name: params.breadcrumbLabel, path },
      ]),
    ],
  };
}

export function buildPricingGraph() {
  return {
    "@context": "https://schema.org",
    "@graph": [
      buildOrganizationNode(),
      buildSoftwareApplicationNode(),
      buildBreadcrumbList([
        { name: "Home", path: "/" },
        { name: "Pricing", path: "/pricing" },
      ]),
    ],
  };
}

export function buildCompareGraph() {
  return {
    "@context": "https://schema.org",
    "@graph": [
      buildOrganizationNode(),
      buildTechArticleNode({
        headline: "Compare InboxHog vs ManyChat, LinkDM, InstantDM, Inrō & CreatorFlow",
        description:
          "Feature, pricing, AI agent, Remote MCP, CLI, and open-source comparison of InboxHog against popular Instagram DM automation tools.",
        path: "/compare",
      }),
      buildBreadcrumbList([
        { name: "Home", path: "/" },
        { name: "Compare", path: "/compare" },
      ]),
    ],
  };
}

export function buildDocsGraph() {
  return {
    "@context": "https://schema.org",
    "@graph": [
      buildOrganizationNode(),
      buildSoftwareSourceCodeNode(),
      buildTechArticleNode({
        headline: "InboxHog API, Remote MCP & Self-Hosting Documentation",
        description:
          "Developer documentation for InboxHog REST API v1, Streamable HTTP MCP server with 8 tools, OAuth 2.1 CLI, signed outgoing webhooks, and Docker Compose self-hosting.",
        path: "/docs",
      }),
      buildBreadcrumbList([
        { name: "Home", path: "/" },
        { name: "Docs", path: "/docs" },
      ]),
    ],
  };
}

export function buildHelpGraph() {
  return {
    "@context": "https://schema.org",
    "@graph": [
      buildOrganizationNode(),
      buildTechArticleNode({
        headline: "InboxHog Help Center",
        description:
          "Plain-English setup guides for connecting Instagram, multi-step Automations, Reel scheduling, AI URL whitelist guardrails, Realtime Inbox, CLI, and Remote MCP.",
        path: "/help",
      }),
      buildBreadcrumbList([
        { name: "Home", path: "/" },
        { name: "Help Center", path: "/help" },
      ]),
    ],
  };
}

export function buildContactGraph() {
  return {
    "@context": "https://schema.org",
    "@graph": [
      buildOrganizationNode(),
      buildContactPageNode(),
      buildBreadcrumbList([
        { name: "Home", path: "/" },
        { name: "Contact", path: "/contact" },
      ]),
    ],
  };
}

export function buildLegalPageGraph(params: {
  name: string;
  description: string;
  path: string;
}) {
  const url = absoluteUrl(params.path);
  return {
    "@context": "https://schema.org",
    "@graph": [
      buildOrganizationNode(),
      {
        "@type": "WebPage",
        "@id": `${url}#webpage`,
        url,
        name: params.name,
        description: params.description,
        isPartOf: { "@id": WEBSITE_ID },
        about: { "@id": ORG_ID },
        dateModified: SCHEMA_LAST_MODIFIED,
        inLanguage: "en",
      },
      buildBreadcrumbList([
        { name: "Home", path: "/" },
        { name: params.name, path: params.path },
      ]),
    ],
  };
}
