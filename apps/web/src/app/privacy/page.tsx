import type { Metadata } from "next";
import Link from "next/link";
import { InboxHogLogo } from "@/components/landing/InboxHogLogo";

export const metadata: Metadata = {
  title: "Privacy Policy",
  description:
    "How InboxHog (Buildkar Media) collects, encrypts, processes, retains, and deletes Instagram and workspace data under GDPR, CCPA/CPRA, and India's DPDP Act 2023.",
  alternates: {
    canonical: "/privacy",
  },
  openGraph: {
    type: "website",
    locale: "en_US",
    url: "https://inboxhog.com/privacy",
    siteName: "InboxHog",
    title: "Privacy Policy — InboxHog",
    description:
      "GDPR, CCPA/CPRA, and India DPDP Act 2023 privacy disclosures, sub-processors, cookie policy, and retention schedules for InboxHog Cloud.",
    images: [
      {
        url: "/brand/inboxhog-og.png",
        width: 1200,
        height: 630,
        alt: "InboxHog Privacy Policy",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "Privacy Policy — InboxHog",
    description:
      "How InboxHog protects encrypted Meta OAuth tokens, tenant data, and user privacy.",
    images: ["/brand/inboxhog-og.png"],
  },
};

const SUB_PROCESSORS = [
  {
    name: "Meta Platforms, Inc.",
    purpose: "Official Instagram Graph API for OAuth login, Reel publishing, comments, and DMs",
    region: "United States / Global",
  },
  {
    name: "Supabase, Inc.",
    purpose: "Hosted PostgreSQL database with Row Level Security (RLS), authentication, and Realtime",
    region: "United States / EU / Asia-Pacific",
  },
  {
    name: "Upstash, Inc. (QStash)",
    purpose: "Delayed message queue and retry scheduler for Reel publishing and anti-ban DM jitter",
    region: "United States / EU / Global",
  },
  {
    name: "Cloudflare, Inc.",
    purpose: "R2 object storage for direct presigned Reel MP4 uploads and Turnstile bot verification",
    region: "Global Edge Network",
  },
  {
    name: "AI Model Providers (OpenAI, Anthropic, Google Gemini)",
    purpose: "Optional DM drafting and lead qualification inside your workspace Playbooks (or BYO key)",
    region: "United States / Global",
  },
  {
    name: "Dodo Payments",
    purpose: "Global Merchant of Record for subscription billing, tax calculation, and invoicing",
    region: "Global",
  },
  {
    name: "Razorpay Software Pvt. Ltd.",
    purpose: "Payment processing for INR, UPI, and card subscriptions in India",
    region: "India",
  },
  {
    name: "Resend, Inc.",
    purpose: "Transactional email delivery for authentication links, billing, and workspace alerts",
    region: "United States / Global",
  },
] as const;

export default function PrivacyPage() {
  return (
    <div className="min-h-screen bg-white text-[#0B0D12]">
      <header className="border-b border-[#E4E7EC] px-5 py-5 md:px-10">
        <div className="mx-auto flex max-w-4xl items-center justify-between">
          <Link href="/">
            <InboxHogLogo size={26} />
          </Link>
          <Link href="/" className="text-sm font-medium text-[#475569] hover:text-[#0B0D12]">
            Back to home
          </Link>
        </div>
      </header>

      <main className="mx-auto max-w-3xl px-5 py-14 md:px-8">
        <p className="text-sm font-medium text-[#1D4ED8]">Effective December 25, 2026</p>
        <h1 className="font-editorial-serif mt-2 text-[clamp(2.5rem,5vw,3.5rem)] font-normal leading-[1.06] tracking-[-0.025em] text-[#0B0D12]">
          Privacy <span className="italic text-[#1D4ED8]">Policy</span>
        </h1>
        <p className="mt-4 text-base leading-relaxed text-[#475569]">
          This Privacy Policy explains how Buildkar Media (Proprietor: Ankur Fulzele,
          India), operating <strong className="font-semibold text-[#0B0D12]">InboxHog</strong>{" "}
          (https://inboxhog.com), collects, encrypts, processes, retains, and deletes
          personal data for InboxHog Cloud. Self-hosted deployments under GNU AGPL-3.0-only
          are operated directly by you on your own infrastructure.
        </p>

        <div className="mt-10 space-y-10 text-[0.96875rem] leading-[1.7] text-[#475569]">
          <section>
            <h2 className="font-editorial-serif text-2xl font-normal text-[#0B0D12]">
              1. Data We Collect
            </h2>
            <p className="mt-2.5">
              When you sign in or connect a Professional Instagram account, we collect and
              store only the data required to run your workspace automations:
            </p>
            <ul className="mt-3 list-disc space-y-1.5 pl-5">
              <li>
                <strong className="font-semibold text-[#0B0D12]">Account &amp; workspace data:</strong>{" "}
                email address, authentication identifiers, workspace name, team role, and
                subscription tier metadata.
              </li>
              <li>
                <strong className="font-semibold text-[#0B0D12]">Instagram connection data:</strong>{" "}
                Instagram Professional account ID, handle, profile metadata, and OAuth
                access tokens returned by Meta.
              </li>
              <li>
                <strong className="font-semibold text-[#0B0D12]">Automation &amp; inbox data:</strong>{" "}
                Playbook rules, approved URL lists, scheduled Reel metadata, incoming
                comment and DM webhook payloads, AI drafts, and leads captured in your CRM.
              </li>
              <li>
                <strong className="font-semibold text-[#0B0D12]">Agent &amp; billing records:</strong>{" "}
                OAuth 2.1 client records, hashed API key digests (never plaintext keys),
                outgoing webhook endpoints, and payment references from Dodo Payments or
                Razorpay. We do not store full payment card numbers.
              </li>
            </ul>
          </section>

          <section>
            <h2 className="font-editorial-serif text-2xl font-normal text-[#0B0D12]">
              2. Security &amp; Encryption
            </h2>
            <p className="mt-2.5">
              All Meta OAuth access tokens and optional bring-your-own AI provider API keys
              are encrypted at rest using AES-256-GCM before database storage. Every tenant
              table in PostgreSQL is protected by strict Row Level Security (RLS) scoped to
              your workspace ID. Static API keys are stored strictly as cryptographic hashes,
              and incoming Meta and billing webhooks are verified using constant-time
              HMAC-SHA256 signatures.
            </p>
          </section>

          <section>
            <h2 className="font-editorial-serif text-2xl font-normal text-[#0B0D12]">
              3. How We Use Your Data
            </h2>
            <p className="mt-2.5">
              We process Instagram and workspace data strictly to execute actions you
              explicitly configure: publishing scheduled Reels, replying to comments,
              drafting or sending DMs within Meta&apos;s 24-hour messaging window, surfacing
              threads in your Realtime Inbox, exporting leads you request, and operating
              authenticated CLI or Remote MCP tool calls. We never sell your personal
              information, never run third-party advertising trackers, and never train
              shared AI models on your private DMs.
            </p>
          </section>

          <section>
            <h2 className="font-editorial-serif text-2xl font-normal text-[#0B0D12]">
              4. Sub-processors Disclosure
            </h2>
            <p className="mt-2.5">
              InboxHog Cloud relies on the following vetted infrastructure providers to
              deliver the service. Each sub-processor receives only the minimum data
              needed for its stated function:
            </p>
            <div className="mt-4 overflow-x-auto rounded-2xl border border-[#E4E7EC]">
              <table className="w-full min-w-[540px] border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-[#E4E7EC] bg-[#F7F8FA] text-[#0B0D12]">
                    <th className="px-4 py-3 font-semibold">Provider</th>
                    <th className="px-4 py-3 font-semibold">Purpose</th>
                    <th className="px-4 py-3 font-semibold">Region</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E4E7EC] bg-white text-[#475569]">
                  {SUB_PROCESSORS.map((row) => (
                    <tr key={row.name}>
                      <td className="px-4 py-3 font-medium text-[#0B0D12]">{row.name}</td>
                      <td className="px-4 py-3">{row.purpose}</td>
                      <td className="px-4 py-3 whitespace-nowrap">{row.region}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          <section>
            <h2 className="font-editorial-serif text-2xl font-normal text-[#0B0D12]">
              5. Cookie Policy
            </h2>
            <p className="mt-2.5">
              InboxHog uses <strong className="font-semibold text-[#0B0D12]">strictly necessary cookies only</strong>{" "}
              for user authentication, session security, OAuth PKCE state verification, and
              Cloudflare Turnstile bot protection on login forms. We do not set advertising
              cookies, cross-site tracking pixels, or behavioral marketing beacons.
            </p>
          </section>

          <section>
            <h2 className="font-editorial-serif text-2xl font-normal text-[#0B0D12]">
              6. Retention &amp; Deletion Schedule
            </h2>
            <ul className="mt-2.5 list-disc space-y-1.5 pl-5">
              <li>
                <strong className="font-semibold text-[#0B0D12]">Instagram OAuth tokens:</strong>{" "}
                purged immediately when you disconnect an account in{" "}
                <strong className="font-semibold text-[#0B0D12]">Dashboard → Accounts</strong>{" "}
                or revoke access inside Instagram / Meta.
              </li>
              <li>
                <strong className="font-semibold text-[#0B0D12]">Uploaded Reel video media:</strong>{" "}
                pending or published MP4 objects stored in Cloudflare R2 are subject to
                automatic post-publish lifecycle cleanup (typically within 7 days of
                publishing or cancellation) while lightweight post metadata stays in your
                workspace history until deleted.
              </li>
              <li>
                <strong className="font-semibold text-[#0B0D12]">Workspace records &amp; leads:</strong>{" "}
                retained while your account remains active and permanently removed within 7
                business days of a verified deletion request (or immediately for
                automated Meta deletion callbacks).
              </li>
              <li>
                <strong className="font-semibold text-[#0B0D12]">Invoices &amp; legal records:</strong>{" "}
                minimal tax and payment transaction records may be retained as required by
                applicable accounting and tax laws.
              </li>
            </ul>
            <p className="mt-3">
              For step-by-step instructions and automated Meta callback status lookup, see
              our{" "}
              <Link href="/data-deletion" className="font-medium text-[#1D4ED8] hover:underline">
                Data Deletion Instructions
              </Link>
              .
            </p>
          </section>

          <section>
            <h2 className="font-editorial-serif text-2xl font-normal text-[#0B0D12]">
              7. Regional Privacy Rights (GDPR, CCPA/CPRA &amp; India DPDP Act 2023)
            </h2>
            <div className="mt-3 space-y-4">
              <div className="rounded-2xl border border-[#E4E7EC] bg-[#F7F8FA] p-5">
                <h3 className="text-base font-semibold text-[#0B0D12]">
                  EU &amp; UK Residents (GDPR / UK GDPR)
                </h3>
                <p className="mt-1.5 text-sm leading-relaxed">
                  We process personal data under lawful bases of contract performance (to
                  deliver requested automation features), legitimate interest (security,
                  fraud prevention, and abuse mitigation), and consent (where you connect
                  an Instagram account or optional AI provider). You have the right to
                  access, rectify, export (portability), restrict, object to processing,
                  and request erasure of your personal data.
                </p>
              </div>

              <div className="rounded-2xl border border-[#E4E7EC] bg-[#F7F8FA] p-5">
                <h3 className="text-base font-semibold text-[#0B0D12]">
                  California Residents (CCPA / CPRA)
                </h3>
                <p className="mt-1.5 text-sm leading-relaxed">
                  <strong className="font-semibold text-[#0B0D12]">
                    We do not sell or share personal information
                  </strong>{" "}
                  for cross-context behavioral advertising, and we do not discriminate
                  against users who exercise their statutory privacy rights. You may
                  request to know, correct, or delete personal information we hold about
                  you by emailing{" "}
                  <a
                    href="mailto:support@inboxhog.com"
                    className="font-medium text-[#1D4ED8] hover:underline"
                  >
                    support@inboxhog.com
                  </a>
                  .
                </p>
              </div>

              <div className="rounded-2xl border border-[#E4E7EC] bg-[#F7F8FA] p-5">
                <h3 className="text-base font-semibold text-[#0B0D12]">
                  India (Digital Personal Data Protection Act, 2023)
                </h3>
                <p className="mt-1.5 text-sm leading-relaxed">
                  The Data Fiduciary responsible for InboxHog Cloud is{" "}
                  <strong className="font-semibold text-[#0B0D12]">
                    Buildkar Media (Proprietor: Ankur Fulzele), India
                  </strong>
                  . You may exercise rights of access, correction, erasure, consent
                  withdrawal, and grievance redressal by contacting our Grievance Officer
                  listed below.
                </p>
              </div>
            </div>
          </section>

          <section>
            <h2 className="font-editorial-serif text-2xl font-normal text-[#0B0D12]">
              8. Contact &amp; Grievance Officer
            </h2>
            <p className="mt-2.5">
              For privacy requests, data exports, erasure, or complaints, contact our
              Grievance Officer (<strong className="font-semibold text-[#0B0D12]">Ankur Fulzele</strong>,
              Buildkar Media, India) at{" "}
              <a
                href="mailto:support@inboxhog.com"
                className="font-medium text-[#1D4ED8] hover:underline"
              >
                support@inboxhog.com
              </a>
              . We acknowledge requests promptly and aim to resolve them within 24
              business hours (and always within statutory timelines).
            </p>
          </section>

          <nav
            aria-label="Legal navigation"
            className="flex flex-wrap gap-x-5 gap-y-2 border-t border-[#E4E7EC] pt-6 text-sm text-[#475569]"
          >
            <Link href="/terms" className="hover:text-[#0B0D12]">
              Terms of Service
            </Link>
            <Link href="/refund" className="hover:text-[#0B0D12]">
              Refund Policy
            </Link>
            <Link href="/data-deletion" className="font-medium text-[#1D4ED8] hover:underline">
              Data Deletion
            </Link>
            <Link href="/contact" className="hover:text-[#0B0D12]">
              Contact Us
            </Link>
          </nav>
        </div>
      </main>
    </div>
  );
}
