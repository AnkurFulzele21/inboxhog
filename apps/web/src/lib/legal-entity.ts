export interface SubProcessor {
  name: string;
  purpose: string;
  dataProcessed: string;
  region: string;
}

export interface LegalNavItem {
  label: string;
  href: string;
}

export const LEGAL_NAV_ITEMS: readonly LegalNavItem[] = [
  { label: "Privacy Policy", href: "/privacy" },
  { label: "Terms of Service", href: "/terms" },
  { label: "Refund Policy", href: "/refund" },
  { label: "Acceptable Use", href: "/acceptable-use" },
  { label: "Cookie Policy", href: "/cookies" },
  { label: "Security", href: "/security" },
  { label: "DPA", href: "/dpa" },
  { label: "Data Deletion", href: "/data-deletion" },
  { label: "Contact", href: "/contact" },
] as const;

export const SUB_PROCESSORS: readonly SubProcessor[] = [
  {
    name: "Meta Platforms, Inc.",
    purpose:
      "Instagram Platform API for Meta Login OAuth, Reel publishing, comment replies, and direct messaging",
    dataProcessed: "Instagram account ID, handle, media metadata, comments, DM content",
    region: "United States / Global",
  },
  {
    name: "Hostinger International Ltd.",
    purpose:
      "Dedicated VPS compute hosting serving the InboxHog Cloud web application, API, and Remote MCP endpoint",
    dataProcessed: "Transient HTTP request payloads, application runtime logs, and encrypted environment secrets",
    region: "EU / Global",
  },
  {
    name: "Supabase, Inc.",
    purpose:
      "Hosted PostgreSQL database with Row Level Security (RLS), authentication, and Realtime inbox delivery",
    dataProcessed: "Workspace config, encrypted tokens, team memberships/invitations, conversation threads, captured leads",
    region: "United States / EU / Asia-Pacific",
  },
  {
    name: "Google LLC (Google OAuth 2.0 / OIDC)",
    purpose:
      "Optional single sign-on authentication for InboxHog Cloud workspace login",
    dataProcessed: "Email address, display name, and profile avatar URL (only when you choose Sign in with Google)",
    region: "United States / Global",
  },
  {
    name: "Upstash, Inc. (QStash)",
    purpose:
      "Delayed job queue and retry scheduler for Reel publishing and paced comment/DM replies",
    dataProcessed: "Signed webhook event references, scheduled post IDs, timing metadata",
    region: "United States / EU / Global",
  },
  {
    name: "Cloudflare, Inc.",
    purpose:
      "Edge network, DNS/WAF, Cloudflare Tunnel ingress, Cloudflare Email Routing (support@inboxhog.com), R2 object storage for Reel MP4 uploads and optional profile avatars, and Turnstile bot protection",
    dataProcessed: "Uploaded Reel video files (auto-deleted post-publish/cancel), optional profile avatars, email routing metadata, request IP metadata",
    region: "Global Edge Network",
  },
  {
    name: "Google LLC (Gemini API)",
    purpose:
      "Default managed AI model provider for optional DM drafting and lead qualification inside workspace Automations (or via customer BYO key)",
    dataProcessed: "Recent DM thread context, workspace knowledge snippets, approved link labels",
    region: "United States / Global",
  },
  {
    name: "OpenAI, L.L.C. & Anthropic, PBC",
    purpose:
      "Optional AI model providers used strictly when a workspace configures a bring-your-own (BYO) API key on Agency or self-hosted deployments",
    dataProcessed: "Recent DM thread context, workspace knowledge snippets, approved link labels",
    region: "United States / Global",
  },
  {
    name: "Dodo Payments",
    purpose:
      "Global Merchant of Record for USD/international subscription billing, VAT/sales tax calculation, invoicing, and refunds",
    dataProcessed: "Customer email, billing country, subscription plan, tax/invoice metadata",
    region: "Global",
  },
  {
    name: "Razorpay Software Pvt. Ltd.",
    purpose:
      "Payment processing for INR, UPI, and domestic card subscriptions in India (direct merchant: Buildkar Media, GSTIN 27AILPF1568M1ZU)",
    dataProcessed: "Customer email, phone, billing address, subscription ID, payment status",
    region: "India",
  },
  {
    name: "Resend, Inc.",
    purpose:
      "Transactional email delivery for authentication links, team invitation emails, onboarding welcome emails, 2-hour streak expiry reminders, billing notices, and in-dashboard feedback forwarding",
    dataProcessed: "Recipient email address, team invite metadata, transactional message body",
    region: "United States / Global",
  },
  {
    name: "PostHog, Inc.",
    purpose:
      "Cookieless in-memory product funnel analytics and server-side conversion telemetry (session recording disabled)",
    dataProcessed: "Anonymized/pseudonymous page views, funnel events, and server-side checkout/trial conversion events (no cookies)",
    region: "United States (us.i.posthog.com)",
  },
  {
    name: "DataFast",
    purpose:
      "Privacy-first revenue attribution linking signups and paid subscriptions back to acquisition channels",
    dataProcessed: "First-party visitor attribution ID (datafast_visitor_id cookie when enabled), referrer/UTM parameters, and conversion metadata",
    region: "Global (datafa.st)",
  },
] as const;

export const DISCORD_INVITE_URL = "https://discord.gg/NgKGDU7yxb";

export interface BusinessIdentity {
  productName: string;
  siteUrl: string;
  legalName: string;
  entityType: string;
  udyamId: string;
  gstin: string | null;
  proprietor: string;
  grievanceOfficer: string;
  nicActivity: string;
  streetAddress: string;
  city: string;
  state: string;
  postalCode: string;
  country: string;
  countryCode: string;
  registeredAddress: string;
  supportPhone: string;
  supportPhoneHref: string;
  supportEmail: string;
  discordUrl: string;
  supportHours: string;
  responseSla: string;
  jurisdiction: string;
  license: string;
  effectiveDate: string;
  metaDisclaimer: string;
}

function phoneToTelHref(phone: string): string {
  const cleaned = phone.replace(/[^\d+]/g, "");
  return `tel:${cleaned || "+919130593679"}`;
}

/**
 * Verified operator identity derived from Buildkar Media's official Government of India
 * MSME Udyam Registration Certificate (UDYAM-MH-10-0032909) and Form GST REG-06
 * Registration Certificate (GSTIN 27AILPF1568M1ZU, issued 25/12/2026).
 * Optional NEXT_PUBLIC_BUSINESS_* env vars allow updating fields without code changes.
 */
export function getBusinessIdentity(): BusinessIdentity {
  const registeredAddress =
    process.env.NEXT_PUBLIC_BUSINESS_ADDRESS?.trim() ||
    "Kannamwar Nagar, Chamorshi Road, Near Savidhan Chowk, Gadchiroli, Maharashtra 442605, India";
  const supportPhone =
    process.env.NEXT_PUBLIC_BUSINESS_PHONE?.trim() || "+91 9130593679";
  const udyamId =
    process.env.NEXT_PUBLIC_BUSINESS_UDYAM_ID?.trim() || "UDYAM-MH-10-0032909";
  const gstin =
    process.env.NEXT_PUBLIC_BUSINESS_GSTIN?.trim() || "27AILPF1568M1ZU";

  return {
    productName: "InboxHog",
    siteUrl: "https://inboxhog.com",
    legalName: "Buildkar Media",
    entityType: "Micro Enterprise (Sole Proprietorship · MSME & GST Registered)",
    udyamId,
    gstin,
    proprietor: "Ankur Fulzele",
    grievanceOfficer: "Ankur Fulzele",
    nicActivity: "62011 — Computer programming activities (Services)",
    streetAddress: "Kannamwar Nagar, Chamorshi Road, Near Savidhan Chowk",
    city: "Gadchiroli",
    state: "Maharashtra",
    postalCode: "442605",
    country: "India",
    countryCode: "IN",
    registeredAddress,
    supportPhone,
    supportPhoneHref: phoneToTelHref(supportPhone),
    supportEmail: "support@inboxhog.com",
    discordUrl: DISCORD_INVITE_URL,
    supportHours: "Monday – Saturday, 10:00 – 19:00 IST (UTC+05:30)",
    responseSla: "Within 24 business hours",
    jurisdiction: "Gadchiroli, Maharashtra, India",
    license: "GNU AGPL-3.0-only",
    effectiveDate: "December 26, 2026",
    metaDisclaimer:
      "InboxHog is operated by Buildkar Media and is not affiliated with, endorsed by, or sponsored by Meta Platforms, Inc. or Instagram.",
  };
}
