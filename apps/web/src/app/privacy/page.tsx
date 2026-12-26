import type { Metadata } from "next";
import Link from "next/link";
import { LegalPageShell } from "@/components/legal/LegalPageShell";
import { SUB_PROCESSORS, getBusinessIdentity } from "@/lib/legal-entity";
import { buildLegalPageGraph, serializeJsonLd } from "@/lib/seo-schema";

export const metadata: Metadata = {
  title: "Privacy Policy",
  description:
    "How InboxHog (Buildkar Media, GSTIN 27AILPF1568M1ZU, UDYAM-MH-10-0032909) collects, encrypts, processes, retains, and deletes Instagram Platform API and workspace data under GDPR, CCPA/CPRA, and India's DPDP Act 2023.",
  alternates: { canonical: "/privacy" },
  openGraph: {
    type: "website",
    locale: "en_US",
    url: "https://inboxhog.com/privacy",
    siteName: "InboxHog",
    title: "Privacy Policy — InboxHog",
    description:
      "Meta & Instagram Platform data disclosures, GDPR, CCPA/CPRA, India DPDP Act 2023 rights, sub-processors, and retention schedules.",
    images: [{ url: "/brand/inboxhog-og.png", width: 1200, height: 630, alt: "InboxHog Privacy Policy" }],
  },
  twitter: {
    card: "summary_large_image",
    title: "Privacy Policy — InboxHog",
    description: "How InboxHog protects encrypted Meta OAuth tokens, tenant data, and user privacy.",
    images: ["/brand/inboxhog-og.png"],
  },
};

const TOC = [
  { id: "data-collected", label: "1. Data we collect" },
  { id: "meta-platform-data", label: "2. Meta & Instagram Platform data" },
  { id: "security", label: "3. Security & encryption" },
  { id: "use-and-bases", label: "4. Purposes & lawful bases" },
  { id: "automated-decisions", label: "5. Automated processing & AI" },
  { id: "sub-processors", label: "6. Sub-processors" },
  { id: "transfers", label: "7. International transfers" },
  { id: "retention", label: "8. Retention & deletion" },
  { id: "public-authority", label: "9. Public authority requests" },
  { id: "breach-children", label: "10. Breach notice & children" },
  { id: "regional-rights", label: "11. GDPR, CCPA & DPDP rights" },
  { id: "grievance", label: "12. Grievance Officer" },
] as const;

export default function PrivacyPage() {
  const biz = getBusinessIdentity();

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: serializeJsonLd(
            buildLegalPageGraph({
              name: "Privacy Policy",
              description:
                "Privacy Policy and Instagram Platform data disclosures for InboxHog Cloud operated by Buildkar Media.",
              path: "/privacy",
            })
          ),
        }}
      />
      <LegalPageShell
        eyebrow="Privacy & Data Protection"
        title="Privacy"
        italicTitle="Policy"
        effectiveDate={biz.effectiveDate}
        summary={`This Privacy Policy explains how ${biz.legalName} (${biz.entityType}, GSTIN ${biz.gstin}, Udyam ${biz.udyamId}), operating InboxHog Cloud (${biz.siteUrl}), collects, encrypts, processes, retains, and deletes personal data. Self-hosted deployments under ${biz.license} run directly on your own infrastructure under your own privacy policy.`}
        toc={TOC}
        activePath="/privacy"
      >
        <section id="data-collected" className="scroll-mt-24">
          <h2 className="font-editorial-serif text-2xl font-normal text-[#0B0D12]">
            1. Data We Collect
          </h2>
          <p className="mt-2.5">
            When you create a workspace, subscribe, or connect an Instagram Professional
            account, we process only the information required to operate your configured
            workflows:
          </p>
          <ul className="mt-3 list-disc space-y-1.5 pl-5">
            <li>
              <strong className="font-semibold text-[#0B0D12]">Account, profile &amp; team data:</strong>{" "}
              email address, authentication IDs (including Google OAuth email, display name,
              and avatar URL when you sign in with Google), optional bio, job title, and
              R2-hosted profile avatar, workspace name, timezone, team memberships and
              invitations (<code className="font-mono text-xs">workspace_members</code>,{" "}
              <code className="font-mono text-xs">workspace_invitations</code>), group
              assignments, and subscription plan status.
            </li>
            <li>
              <strong className="font-semibold text-[#0B0D12]">Instagram connection data:</strong>{" "}
              Instagram Professional account ID, handle, profile picture URL, Meta Unified
              Login app-scoped user ID (for automated data deletion matching), and OAuth
              access tokens issued via Meta Login.
            </li>
            <li>
              <strong className="font-semibold text-[#0B0D12]">Automation, Reel &amp; inbox data:</strong>{" "}
              Automation keywords, approved URL whitelists, scheduled Reel metadata and
              captions, uploaded MP4 files during scheduling, incoming comment/DM webhook
              events, AI draft replies, manual replies, and leads captured in your CRM.
            </li>
            <li>
              <strong className="font-semibold text-[#0B0D12]">Support, feedback &amp; transactional comms:</strong>{" "}
              in-dashboard Feedback and &ldquo;Ask Ankur&rdquo; submissions (stored in{" "}
              <code className="font-mono text-xs">audit_logs</code> and forwarded via
              Resend/ops alert), onboarding welcome emails, team invite emails, and
              optional 2-hour publishing-streak expiry reminders.
            </li>
            <li>
              <strong className="font-semibold text-[#0B0D12]">Agent &amp; billing records:</strong>{" "}
              OAuth 2.1 client records, SHA-256 hashed static API key digests (never
              plaintext keys), HTTPS outbound webhook URLs, encrypted webhook signing
              secrets, and invoice/payment references from Dodo Payments or Razorpay. We
              never collect or store full payment card numbers or CVV codes.
            </li>
            <li>
              <strong className="font-semibold text-[#0B0D12]">Technical &amp; security logs:</strong>{" "}
              IP address (for rate limiting and Cloudflare Turnstile bot checks), audit
              log entries, and redacted error telemetry.
            </li>
          </ul>
        </section>

        <section id="meta-platform-data" className="scroll-mt-24">
          <h2 className="font-editorial-serif text-2xl font-normal text-[#0B0D12]">
            2. Meta &amp; Instagram Platform Data
          </h2>
          <p className="mt-2.5">
            InboxHog integrates with Meta&apos;s Instagram Platform API using Meta Login
            for Business. We request only the 4 scopes needed to run your scheduling and
            inbound workflows:
          </p>
          <div className="mt-4 overflow-x-auto rounded-2xl border border-[#E4E7EC]">
            <table className="w-full min-w-[540px] border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-[#E4E7EC] bg-[#F7F8FA] text-[#0B0D12]">
                  <th className="px-4 py-3 font-semibold">Scope</th>
                  <th className="px-4 py-3 font-semibold">Platform Data Accessed</th>
                  <th className="px-4 py-3 font-semibold">Strict Purpose</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E4E7EC] bg-white">
                <tr>
                  <td className="px-4 py-3 font-mono text-xs font-medium text-[#0B0D12]">
                    instagram_basic
                  </td>
                  <td className="px-4 py-3">Account ID, handle, avatar, media list</td>
                  <td className="px-4 py-3">Display connected profile and attach Automations to Reels</td>
                </tr>
                <tr>
                  <td className="px-4 py-3 font-mono text-xs font-medium text-[#0B0D12]">
                    instagram_manage_comments
                  </td>
                  <td className="px-4 py-3">Incoming comments on connected media</td>
                  <td className="px-4 py-3">Match trigger keywords and send configured public replies</td>
                </tr>
                <tr>
                  <td className="px-4 py-3 font-mono text-xs font-medium text-[#0B0D12]">
                    instagram_manage_messages
                  </td>
                  <td className="px-4 py-3">Inbound/outbound DM webhooks within 24h</td>
                  <td className="px-4 py-3">Deliver Comment-to-DM replies, Realtime Inbox, and STOP opt-out</td>
                </tr>
                <tr>
                  <td className="px-4 py-3 font-mono text-xs font-medium text-[#0B0D12]">
                    instagram_content_publish
                  </td>
                  <td className="px-4 py-3">Media container &amp; publish status</td>
                  <td className="px-4 py-3">Publish scheduled Reels explicitly queued by you</td>
                </tr>
              </tbody>
            </table>
          </div>
          <p className="mt-3 text-sm">
            InboxHog Cloud uses Meta Unified Login scopes (<code className="font-mono text-xs">instagram_basic</code>,{" "}
            <code className="font-mono text-xs">instagram_manage_comments</code>,{" "}
            <code className="font-mono text-xs">instagram_manage_messages</code>,{" "}
            <code className="font-mono text-xs">instagram_content_publish</code>); self-hosted
            or legacy Instagram Business Login deployments map equivalently to the{" "}
            <code className="font-mono text-xs">instagram_business_*</code> scope family.{" "}
            {biz.metaDisclaimer}
          </p>
          <ul className="mt-4 list-disc space-y-1.5 pl-5">
            <li>
              <strong className="font-semibold text-[#0B0D12]">Zero ad/profiling use:</strong>{" "}
              We never sell Meta Platform Data, never use it for cross-app behavioral
              advertising, creditworthiness, or surveillance, and never train shared
              foundation AI models on your private Instagram messages.
            </li>
            <li>
              <strong className="font-semibold text-[#0B0D12]">Zero sharing beyond service delivery:</strong>{" "}
              Platform Data is transferred only to authorized sub-processors strictly to
              fulfill actions you configure, or to your own workspace webhook/agent when
              explicitly authorized by you.
            </li>
            <li>
              <strong className="font-semibold text-[#0B0D12]">Immediate revocation:</strong>{" "}
              Disconnect any account in <strong className="font-semibold text-[#0B0D12]">Dashboard → Accounts</strong>{" "}
              or remove InboxHog inside Instagram Settings. On disconnect, we unsubscribe
              app webhooks, purge encrypted OAuth tokens immediately, and cascade-delete
              the connected account&apos;s Automations, scheduled posts, and synced DM
              threads (matching our{" "}
              <Link href="/data-deletion" className="font-medium text-[#1D4ED8] hover:underline">
                Data Deletion Instructions
              </Link>
              ).
            </li>
          </ul>
        </section>

        <section id="security" className="scroll-mt-24">
          <h2 className="font-editorial-serif text-2xl font-normal text-[#0B0D12]">
            3. Security &amp; Encryption
          </h2>
          <p className="mt-2.5">
            All Meta OAuth access tokens, optional bring-your-own AI provider keys, and
            webhook signing secrets are encrypted at rest with{" "}
            <strong className="font-semibold text-[#0B0D12]">AES-256-GCM</strong> before
            storage. Every tenant table in PostgreSQL enforces Row Level Security (RLS)
            scoped to your workspace ID. Static API keys are hashed with SHA-256,
            incoming Meta and payment webhooks are verified with constant-time HMAC-SHA256
            signatures, and all traffic runs over TLS. See our full{" "}
            <Link href="/security" className="font-medium text-[#1D4ED8] hover:underline">
              Security &amp; Data Protection Overview
            </Link>
            .
          </p>
        </section>

        <section id="use-and-bases" className="scroll-mt-24">
          <h2 className="font-editorial-serif text-2xl font-normal text-[#0B0D12]">
            4. Purposes &amp; Lawful Bases (GDPR Art. 6)
          </h2>
          <ul className="mt-2.5 list-disc space-y-1.5 pl-5">
            <li>
              <strong className="font-semibold text-[#0B0D12]">Contract performance (Art. 6(1)(b)):</strong>{" "}
              provisioning your workspace, scheduling Reels, executing Automations,
              delivering Realtime Inbox threads, processing billing, and handling support.
            </li>
            <li>
              <strong className="font-semibold text-[#0B0D12]">Consent (Art. 6(1)(a)):</strong>{" "}
              connecting your Instagram Professional account via Meta Login, enabling
              optional AI reply drafting, and opting into workspace email alerts.
            </li>
            <li>
              <strong className="font-semibold text-[#0B0D12]">Legitimate interests (Art. 6(1)(f)):</strong>{" "}
              rate limiting, fraud and bot prevention (Cloudflare Turnstile), platform
              security monitoring, and maintaining service reliability.
            </li>
            <li>
              <strong className="font-semibold text-[#0B0D12]">Legal obligation (Art. 6(1)(c)):</strong>{" "}
              maintaining tax invoices, accounting records, and responding to valid legal
              or regulatory requests.
            </li>
          </ul>
        </section>

        <section id="automated-decisions" className="scroll-mt-24">
          <h2 className="font-editorial-serif text-2xl font-normal text-[#0B0D12]">
            5. Automated Processing, AI Disclosure &amp; Human Review
          </h2>
          <p className="mt-2.5">
            InboxHog does not make automated decisions producing legal or similarly
            significant effects on individuals. Optional AI Closer features draft or
            send conversational replies strictly constrained by your workspace prompt and
            approved URL whitelist. Workspaces start in{" "}
            <strong className="font-semibold text-[#0B0D12]">Draft &amp; Approve</strong>{" "}
            mode, can pause AI per thread instantly by sending a manual reply, and may
            enable the <strong className="font-semibold text-[#0B0D12]">automated-assistant disclosure</strong>{" "}
            toggle under <strong className="font-semibold text-[#0B0D12]">Dashboard → InboxHog AI → Skills &amp; goals</strong>.
            Recipients can opt out of automated messages anytime by replying{" "}
            <code className="rounded bg-[#F1F5F9] px-1.5 py-0.5 font-mono text-xs text-[#0B0D12]">STOP</code>{" "}
            (or <code className="font-mono text-xs">STOP ALL</code>,{" "}
            <code className="font-mono text-xs">UNSUBSCRIBE</code>,{" "}
            <code className="font-mono text-xs">UNSUB</code>,{" "}
            <code className="font-mono text-xs">OPT OUT</code>,{" "}
            <code className="font-mono text-xs">CANCEL</code>,{" "}
            <code className="font-mono text-xs">NO MORE</code>,{" "}
            <code className="font-mono text-xs">QUIT</code>,{" "}
            <code className="font-mono text-xs">END</code>, or{" "}
            <code className="font-mono text-xs">REMOVE ME</code>) and re-opt-in by replying{" "}
            <code className="rounded bg-[#F1F5F9] px-1.5 py-0.5 font-mono text-xs text-[#0B0D12]">START</code>{" "}
            (or <code className="font-mono text-xs">RESUME</code>,{" "}
            <code className="font-mono text-xs">UNSTOP</code>,{" "}
            <code className="font-mono text-xs">OPT IN</code>).
          </p>
        </section>

        <section id="sub-processors" className="scroll-mt-24">
          <h2 className="font-editorial-serif text-2xl font-normal text-[#0B0D12]">
            6. Sub-processors Disclosure
          </h2>
          <p className="mt-2.5">
            We share only the minimum necessary data with the vetted infrastructure
            providers below. See our{" "}
            <Link href="/dpa" className="font-medium text-[#1D4ED8] hover:underline">
              Data Processing Addendum (DPA)
            </Link>{" "}
            for full processor commitments.
          </p>
          <div className="mt-4 overflow-x-auto rounded-2xl border border-[#E4E7EC]">
            <table className="w-full min-w-[580px] border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-[#E4E7EC] bg-[#F7F8FA] text-[#0B0D12]">
                  <th className="px-4 py-3 font-semibold">Provider</th>
                  <th className="px-4 py-3 font-semibold">Purpose</th>
                  <th className="px-4 py-3 font-semibold">Region</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E4E7EC] bg-white">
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
          <p className="mt-3 text-sm">
            We use essential first-party cookies for auth, OAuth security, and workspace/account
            selection, cookieless in-memory PostHog analytics (session recording disabled),
            and a privacy-first first-party attribution cookie (
            <code className="font-mono text-xs">datafast_visitor_id</code>) when DataFast
            is enabled — with zero third-party advertising or cross-site tracking pixels.
            Review our{" "}
            <Link href="/cookies" className="font-medium text-[#1D4ED8] hover:underline">
              Cookie &amp; Local Storage Policy
            </Link>
            .
          </p>
        </section>

        <section id="transfers" className="scroll-mt-24">
          <h2 className="font-editorial-serif text-2xl font-normal text-[#0B0D12]">
            7. International Data Transfers
          </h2>
          <p className="mt-2.5">
            {biz.legalName} operates from India and uses global cloud infrastructure in
            the United States, European Union, and Asia-Pacific. Where personal data is
            transferred from the EEA, UK, or Switzerland to countries without an adequacy
            decision, transfers are safeguarded by European Commission Standard Contractual
            Clauses (SCCs), the UK International Data Transfer Addendum, and strong
            encryption in transit and at rest.
          </p>
        </section>

        <section id="retention" className="scroll-mt-24">
          <h2 className="font-editorial-serif text-2xl font-normal text-[#0B0D12]">
            8. Retention &amp; Deletion Schedule
          </h2>
          <div className="mt-4 overflow-x-auto rounded-2xl border border-[#E4E7EC]">
            <table className="w-full min-w-[520px] border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-[#E4E7EC] bg-[#F7F8FA] text-[#0B0D12]">
                  <th className="px-4 py-3 font-semibold">Data Category</th>
                  <th className="px-4 py-3 font-semibold">Retention Period</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E4E7EC] bg-white">
                <tr>
                  <td className="px-4 py-3 font-medium text-[#0B0D12]">Instagram OAuth tokens</td>
                  <td className="px-4 py-3">Deleted immediately on disconnect or Meta revocation</td>
                </tr>
                <tr>
                  <td className="px-4 py-3 font-medium text-[#0B0D12]">Uploaded Reel MP4 files (R2)</td>
                  <td className="px-4 py-3">Deleted immediately on publish or cancel (35-day R2 lifecycle safety rule)</td>
                </tr>
                <tr>
                  <td className="px-4 py-3 font-medium text-[#0B0D12]">Optional profile avatars (R2)</td>
                  <td className="px-4 py-3">Retained while account is active; deleted on replacement or account erasure</td>
                </tr>
                <tr>
                  <td className="px-4 py-3 font-medium text-[#0B0D12]">Team invitations</td>
                  <td className="px-4 py-3">7-day token expiry or deleted immediately on acceptance/revocation</td>
                </tr>
                <tr>
                  <td className="px-4 py-3 font-medium text-[#0B0D12]">Feedback &amp; security audit logs</td>
                  <td className="px-4 py-3">Retained up to 12 months for support, security, and opt-out compliance proof</td>
                </tr>
                <tr>
                  <td className="px-4 py-3 font-medium text-[#0B0D12]">Conversations, Automations &amp; Leads</td>
                  <td className="px-4 py-3">Retained while account is active; erased within 7 business days of deletion request</td>
                </tr>
                <tr>
                  <td className="px-4 py-3 font-medium text-[#0B0D12]">Static API keys &amp; OAuth grants</td>
                  <td className="px-4 py-3">Revocable immediately in Dashboard → Agent Connect</td>
                </tr>
                <tr>
                  <td className="px-4 py-3 font-medium text-[#0B0D12]">Tax invoices &amp; payment records</td>
                  <td className="px-4 py-3">Retained as required by Indian and applicable tax law (up to 8 years)</td>
                </tr>
              </tbody>
            </table>
          </div>
          <p className="mt-3">
            See step-by-step instructions and automated Meta callback status lookup on our{" "}
            <Link href="/data-deletion" className="font-medium text-[#1D4ED8] hover:underline">
              Data Deletion Instructions
            </Link>{" "}
            page.
          </p>
        </section>

        <section id="public-authority" className="scroll-mt-24">
          <h2 className="font-editorial-serif text-2xl font-normal text-[#0B0D12]">
            9. Public Authority &amp; Government Data Requests
          </h2>
          <p className="mt-2.5">
            {biz.legalName} maintains formal internal policies governing any demand or
            request from public authorities or law enforcement for personal data:
          </p>
          <ul className="mt-3 list-disc space-y-1.5 pl-5">
            <li>
              <strong className="font-semibold text-[#0B0D12]">Legal validity review:</strong>{" "}
              Every request undergoes mandatory review to verify legal authority, proper
              jurisdiction, and procedural validity before any response is considered.
            </li>
            <li>
              <strong className="font-semibold text-[#0B0D12]">Challenging unlawful requests:</strong>{" "}
              We commit to challenging, narrowing, or refusing any request that appears
              unlawful, overbroad, ambiguous, or non-binding under applicable law.
            </li>
            <li>
              <strong className="font-semibold text-[#0B0D12]">Data minimization:</strong>{" "}
              When compelled by a valid legal order, we disclose only the strict minimum
              categories and volume of personal data specifically required.
            </li>
            <li>
              <strong className="font-semibold text-[#0B0D12]">Customer notice:</strong>{" "}
              We promptly notify affected workspace owners unless explicitly prohibited by
              applicable law or court order.
            </li>
            <li>
              <strong className="font-semibold text-[#0B0D12]">Written documentation:</strong>{" "}
              We maintain an internal record of every public-authority request, including
              the requesting agency, actors involved, legal reasoning, and our response.
            </li>
          </ul>
          <p className="mt-2.5 text-sm">
            Official legal notices or public-authority requests should be directed to{" "}
            <a href={`mailto:${biz.supportEmail}`} className="font-medium text-[#1D4ED8] hover:underline">
              {biz.supportEmail}
            </a>{" "}
            (subject: <strong>&ldquo;Legal / Public Authority Request&rdquo;</strong>).
          </p>
        </section>

        <section id="breach-children" className="scroll-mt-24">
          <h2 className="font-editorial-serif text-2xl font-normal text-[#0B0D12]">
            10. Breach Notification &amp; Children&apos;s Privacy
          </h2>
          <p className="mt-2.5">
            If we become aware of a confirmed personal data breach affecting your
            workspace, we will notify affected customers and applicable supervisory
            authorities without undue delay — and within{" "}
            <strong className="font-semibold text-[#0B0D12]">72 hours</strong> where
            required by GDPR or India&apos;s DPDP Act. InboxHog is designed strictly for
            business and adult creator use and is not intended for individuals under 18.
            We do not knowingly collect personal data from minors.
          </p>
        </section>

        <section id="regional-rights" className="scroll-mt-24">
          <h2 className="font-editorial-serif text-2xl font-normal text-[#0B0D12]">
            11. Regional Privacy Rights (GDPR, CCPA/CPRA &amp; India DPDP Act 2023)
          </h2>
          <p className="mt-2.5 text-sm">
            <strong className="font-semibold text-[#0B0D12]">Controller vs. Processor roles:</strong>{" "}
            {biz.legalName} acts as a <strong>Data Controller / Data Fiduciary</strong> for
            your workspace account, billing, support, and security records, and as a{" "}
            <strong>Data Processor</strong> for end-user Instagram comments, DMs, and
            captured leads processed strictly on your behalf under our{" "}
            <Link href="/dpa" className="font-medium text-[#1D4ED8] hover:underline">
              Data Processing Addendum
            </Link>
            .
          </p>
          <div className="mt-3 space-y-4">
            <div className="rounded-2xl border border-[#E4E7EC] bg-[#F7F8FA] p-5">
              <h3 className="text-base font-semibold text-[#0B0D12]">
                EU, EEA &amp; UK Residents (GDPR / UK GDPR)
              </h3>
              <p className="mt-1.5 text-sm leading-relaxed">
                You have the right to access, rectify, export (data portability),
                restrict, object to processing, withdraw consent, and request erasure of
                your personal data, as well as the right to lodge a complaint with your
                local supervisory authority.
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
                for cross-context behavioral advertising and do not discriminate against
                you for exercising your statutory rights to know, correct, or delete data.
              </p>
            </div>
            <div className="rounded-2xl border border-[#E4E7EC] bg-[#F7F8FA] p-5">
              <h3 className="text-base font-semibold text-[#0B0D12]">
                India (Digital Personal Data Protection Act, 2023)
              </h3>
              <p className="mt-1.5 text-sm leading-relaxed">
                The Data Fiduciary for InboxHog Cloud is{" "}
                <strong className="font-semibold text-[#0B0D12]">
                  {biz.legalName} (GSTIN {biz.gstin} · {biz.udyamId})
                </strong>
                , {biz.registeredAddress}. You may exercise rights of access, correction,
                erasure, consent withdrawal, nomination, and grievance redressal using the
                contact details below. If a grievance remains unresolved, you also retain
                the right to escalate a complaint to the{" "}
                <strong className="font-semibold text-[#0B0D12]">
                  Data Protection Board of India
                </strong>{" "}
                under the Digital Personal Data Protection Act, 2023.
              </p>
            </div>
          </div>
        </section>

        <section id="grievance" className="scroll-mt-24">
          <h2 className="font-editorial-serif text-2xl font-normal text-[#0B0D12]">
            12. Privacy Contact &amp; Grievance Officer
          </h2>
          <p className="mt-2.5">
            Direct all privacy requests, data exports, erasure requests, or complaints to
            our Grievance Officer:
          </p>
          <ul className="mt-3 space-y-1.5 text-sm text-[#0B0D12]">
            <li>
              <strong>Name:</strong> {biz.grievanceOfficer} ({biz.legalName} ·{" "}
              <span className="font-mono text-xs">GSTIN {biz.gstin} · {biz.udyamId}</span>)
            </li>
            <li>
              <strong>Address:</strong> {biz.registeredAddress}
            </li>
            <li>
              <strong>Email:</strong>{" "}
              <a
                href={`mailto:${biz.supportEmail}`}
                className="font-medium text-[#1D4ED8] hover:underline"
              >
                {biz.supportEmail}
              </a>
            </li>
            <li>
              <strong>Telephone:</strong>{" "}
              <a href={biz.supportPhoneHref} className="font-medium hover:text-[#1D4ED8]">
                {biz.supportPhone}
              </a>
            </li>
            <li>
              <strong>Response target:</strong> {biz.responseSla} ({biz.supportHours})
            </li>
          </ul>
        </section>
      </LegalPageShell>
    </>
  );
}
