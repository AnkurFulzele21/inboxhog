export const SITE_URL = "https://inboxhog.com";
export const SITE_NAME = "InboxHog";
export const SUPPORT_EMAIL = "support@inboxhog.com";
export const GITHUB_REPO_URL = "https://github.com/AnkurFulzele21/inboxhog";
export const NPM_PACKAGE_URL = "https://www.npmjs.com/package/inboxhog";
export const LOGO_URL = `${SITE_URL}/brand/inboxhog-icon-512.png`;
export const OG_IMAGE_URL = `${SITE_URL}/brand/inboxhog-og.png`;
export const SCHEMA_LAST_MODIFIED = "2026-12-26";

export const HOME_FAQS = [
  {
    q: "What is InboxHog and what does it automate?",
    a: "InboxHog is an agentic Instagram scheduling and inbound DM platform built on the Instagram Platform API. Schedule Reels on a visual calendar, build custom multi-step Comment-to-DM automations with optional Follow-Gate checks, capture emails, qualify leads with a safe AI Closer, and operate everything from Web Studio, CLI, or Claude & ChatGPT over Remote MCP.",
  },
  {
    q: "How do you keep AI replies safe and on-brand?",
    a: "Every new automation defaults to Draft & Approve mode. Even in Auto-Send mode, a strict approved-URL whitelist blocks any link not explicitly added by you, manual replies pause AI automatically, and Meta's 24-hour messaging window is always enforced.",
  },
  {
    q: "Which Instagram accounts can I connect?",
    a: "Any Instagram Professional account (Creator or Business) connects cleanly through Instagram / Meta Login in about 90 seconds, with instant account switching and one-click disconnect anytime.",
  },
  {
    q: "How do Claude, ChatGPT, and Antigravity connect securely?",
    a: "No API keys ever need to be pasted into chat. Both our Remote MCP endpoint (/api/mcp) and the npx inboxhog CLI use browser OAuth 2.1 with PKCE and revocable scoped sessions.",
  },
  {
    q: "Are contacts really unlimited on every plan?",
    a: "Yes. Store unlimited leads and emails across Starter, Pro, and Agency with flat monthly or yearly billing — export clean CSV or JSON anytime with zero lock-in.",
  },
  {
    q: "Can I self-host InboxHog on my own server?",
    a: "Yes. For engineering teams that prefer running their own infrastructure, InboxHog's source code is available under GNU AGPL-3.0 with Docker Compose setup instructions in our API docs.",
  },
] as const;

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
    sameAs: [
      GITHUB_REPO_URL,
      NPM_PACKAGE_URL,
      "https://instagram.com/ankur_mp4",
    ],
  };
}

export function buildWebSiteNode() {
  return {
    "@type": "WebSite",
    "@id": WEBSITE_ID,
    name: SITE_NAME,
    alternateName: ["InboxHog.com", "InboxHog Cloud"],
    url: `${SITE_URL}/`,
    inLanguage: "en",
    description:
      "The agentic Instagram scheduling and DM automation platform built on the Instagram Platform API.",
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
          "1 Instagram Professional account, unlimited contacts, 5,000 automated DMs/mo, 300 Reels/mo, 250 AI Closer replies/mo, CLI & Remote MCP.",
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
          "5 Instagram Professional accounts, unlimited contacts, 50,000 automated DMs/mo, 750 Reels/mo, 2,500 AI Closer replies/mo, REST API keys & n8n/Make/Zapier webhooks.",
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
          "25 Instagram Professional accounts, unlimited contacts, 200,000 automated DMs/mo, 2,500 Reels/mo, 10,000 AI Closer replies/mo, BYO LLM keys & priority onboarding.",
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

export function buildHomeFaqNode() {
  return {
    "@type": "FAQPage",
    "@id": `${SITE_URL}/#faq`,
    mainEntity: HOME_FAQS.map((faq) => ({
      "@type": "Question",
      name: faq.q,
      acceptedAnswer: {
        "@type": "Answer",
        text: faq.a,
      },
    })),
  };
}

export function buildSiteNavigationNodes() {
  const items = [
    { name: "Pricing", path: "/pricing" },
    { name: "Sign In", path: "/login" },
    { name: "Docs & API Reference", path: "/docs" },
    { name: "Instagram MCP Server", path: "/mcp" },
    { name: "Help Center", path: "/help" },
    { name: "Compare", path: "/compare" },
  ];
  return items.map((item) => ({
    "@type": "SiteNavigationElement",
    "@id": `${absoluteUrl(item.path)}#nav`,
    name: item.name,
    url: absoluteUrl(item.path),
  }));
}

export function buildHomeGraph() {
  return {
    "@context": "https://schema.org",
    "@graph": [
      buildOrganizationNode(),
      buildWebSiteNode(),
      buildSoftwareApplicationNode(),
      buildSoftwareSourceCodeNode(),
      buildHomeFaqNode(),
      ...buildSiteNavigationNodes(),
    ],
  };
}

export function buildMcpLandingGraph() {
  return {
    "@context": "https://schema.org",
    "@graph": [
      buildOrganizationNode(),
      buildSoftwareApplicationNode(),
      buildTechArticleNode({
        headline: "Instagram MCP Server for Claude, ChatGPT & Antigravity",
        description:
          "Connect Claude, ChatGPT, Cursor, or Antigravity to Instagram via InboxHog's hosted OAuth 2.1 Remote MCP server (/api/mcp) with 8 Zod-strict tools.",
        path: "/mcp",
      }),
      buildBreadcrumbList([
        { name: "Home", path: "/" },
        { name: "Instagram MCP Server", path: "/mcp" },
      ]),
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
