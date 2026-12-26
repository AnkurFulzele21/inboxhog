import type { Metadata } from "next";
import Link from "next/link";
import { LegalPageShell } from "@/components/legal/LegalPageShell";
import { getBusinessIdentity } from "@/lib/legal-entity";
import { buildLegalPageGraph, serializeJsonLd } from "@/lib/seo-schema";

export const metadata: Metadata = {
  title: "Terms of Service",
  description:
    "Terms of Service governing InboxHog Cloud (Buildkar Media, GSTIN 27AILPF1568M1ZU, UDYAM-MH-10-0032909), Meta Platform compliance, billing & auto-renewal, GNU AGPL-3.0-only licensing, and Indian law.",
  alternates: { canonical: "/terms" },
  openGraph: {
    type: "website",
    locale: "en_US",
    url: "https://inboxhog.com/terms",
    siteName: "InboxHog",
    title: "Terms of Service — InboxHog",
    description:
      "Terms for InboxHog Cloud subscriptions, Meta Platform compliance, billing, and GNU AGPL-3.0-only open-source rights.",
    images: [{ url: "/brand/inboxhog-og.png", width: 1200, height: 630, alt: "InboxHog Terms of Service" }],
  },
  twitter: {
    card: "summary_large_image",
    title: "Terms of Service — InboxHog",
    description: "Terms governing InboxHog Cloud, operated by Buildkar Media (India).",
    images: ["/brand/inboxhog-og.png"],
  },
};

const TOC = [
  { id: "eligibility", label: "1. Eligibility & scope" },
  { id: "platform-compliance", label: "2. Meta Platform compliance" },
  { id: "accounts-security", label: "3. Accounts & credentials" },
  { id: "ai-automations", label: "4. AI & automation duty" },
  { id: "billing", label: "5. Billing & renewal" },
  { id: "suspension", label: "6. Suspension & termination" },
  { id: "license-ip", label: "7. AGPL-3.0 & IP" },
  { id: "disclaimers", label: "8. Warranties & liability" },
  { id: "indemnity", label: "9. Indemnification" },
  { id: "law", label: "10. Governing law & changes" },
] as const;

export default function TermsPage() {
  const biz = getBusinessIdentity();

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: serializeJsonLd(
            buildLegalPageGraph({
              name: "Terms of Service",
              description:
                "Terms of Service governing InboxHog Cloud operated by Buildkar Media.",
              path: "/terms",
            })
          ),
        }}
      />
      <LegalPageShell
        eyebrow="Agreement"
        title="Terms of"
        italicTitle="Service"
        effectiveDate={biz.effectiveDate}
        summary={`These Terms of Service form a binding agreement between you and ${biz.legalName} (${biz.entityType}, GSTIN ${biz.gstin}, Udyam ${biz.udyamId}, ${biz.registeredAddress}) governing access to InboxHog Cloud (${biz.siteUrl}). Self-hosted deployments are governed separately by ${biz.license}.`}
        toc={TOC}
        activePath="/terms"
      >
        <section id="eligibility" className="scroll-mt-24">
          <h2 className="font-editorial-serif text-2xl font-normal text-[#0B0D12]">
            1. Eligibility &amp; Scope
          </h2>
          <p className="mt-2.5">
            You must be at least 18 years old and legally able to enter into a binding
            contract (or acting with authority on behalf of a business entity) to use
            InboxHog Cloud. By creating an account, starting a trial, connecting an
            Instagram Professional account, or purchasing a subscription, you agree to
            these Terms, our{" "}
            <Link href="/privacy" className="font-medium text-[#1D4ED8] hover:underline">
              Privacy Policy
            </Link>
            ,{" "}
            <Link href="/acceptable-use" className="font-medium text-[#1D4ED8] hover:underline">
              Acceptable Use Policy
            </Link>
            , and{" "}
            <Link href="/refund" className="font-medium text-[#1D4ED8] hover:underline">
              Refund, Cancellation &amp; Delivery Policy
            </Link>
            .
          </p>
        </section>

        <section id="platform-compliance" className="scroll-mt-24">
          <h2 className="font-editorial-serif text-2xl font-normal text-[#0B0D12]">
            2. Meta Platform Compliance &amp; Acceptable Use
          </h2>
          <p className="mt-2.5">
            You must comply at all times with Meta&apos;s Platform Terms, Developer
            Policies, Instagram Community Guidelines, and Instagram&apos;s 24-hour
            messaging window and 7-day Private Reply rules. You may only connect Instagram
            Professional (Creator or Business) accounts that you own or are expressly
            authorized to manage. Prohibited activities — including spam, unsolicited bulk
            messaging, phishing, deceptive links, impersonation, and opt-out violations —
            are detailed in our{" "}
            <Link href="/acceptable-use" className="font-medium text-[#1D4ED8] hover:underline">
              Acceptable Use &amp; Anti-Spam Policy
            </Link>
            .
          </p>
        </section>

        <section id="accounts-security" className="scroll-mt-24">
          <h2 className="font-editorial-serif text-2xl font-normal text-[#0B0D12]">
            3. Accounts, API Keys &amp; Connected Agents
          </h2>
          <p className="mt-2.5">
            You are responsible for safeguarding your login credentials, OAuth 2.1 CLI and
            Remote MCP client grants, static{" "}
            <code className="rounded bg-[#F1F5F9] px-1.5 py-0.5 font-mono text-xs text-[#0B0D12]">
              ih_live_
            </code>{" "}
            API keys, and webhook signing secrets. Any action executed using your
            workspace credentials (including via Claude, ChatGPT, Antigravity, n8n, or
            Zapier) is treated as authorized by you. Notify us immediately at{" "}
            <a
              href={`mailto:${biz.supportEmail}`}
              className="font-medium text-[#1D4ED8] hover:underline"
            >
              {biz.supportEmail}
            </a>{" "}
            if you suspect unauthorized access.
          </p>
        </section>

        <section id="ai-automations" className="scroll-mt-24">
          <h2 className="font-editorial-serif text-2xl font-normal text-[#0B0D12]">
            4. AI Closer, Automations &amp; Content Responsibility
          </h2>
          <p className="mt-2.5">
            You retain full legal responsibility for your Reel videos, captions, trigger
            keywords, approved URL whitelists, knowledge base entries, and outbound DMs.
            InboxHog enforces a hard <strong className="font-semibold text-[#0B0D12]">Approved URL Whitelist</strong>{" "}
            check before sending AI replies and honors automated{" "}
            <code className="rounded bg-[#F1F5F9] px-1.5 py-0.5 font-mono text-xs text-[#0B0D12]">STOP</code>{" "}
            opt-outs and{" "}
            <code className="rounded bg-[#F1F5F9] px-1.5 py-0.5 font-mono text-xs text-[#0B0D12]">START</code>{" "}
            re-opt-ins automatically. Automated AI outputs may occasionally contain
            inaccuracies; we recommend testing new flows in{" "}
            <strong className="font-semibold text-[#0B0D12]">Draft &amp; Approve</strong>{" "}
            mode before enabling Auto-Send, and enabling automated-assistant disclosure
            where required by local regulations or platform guidelines.
          </p>
        </section>

        <section id="billing" className="scroll-mt-24">
          <h2 className="font-editorial-serif text-2xl font-normal text-[#0B0D12]">
            5. Subscriptions, Free Trial, Auto-Renewal &amp; Taxes
          </h2>
          <p className="mt-2.5">
            Paid InboxHog Cloud subscriptions are processed through one of two payment
            channels depending on your region and currency selection:
          </p>
          <ul className="mt-3 list-disc space-y-1.5 pl-5">
            <li>
              <strong className="font-semibold text-[#0B0D12]">Dodo Payments (Global Merchant of Record):</strong>{" "}
              processes USD and international card payments, handles applicable VAT/sales
              tax calculation, and issues Dodo tax invoices.
            </li>
            <li>
              <strong className="font-semibold text-[#0B0D12]">Razorpay (India — Direct Merchant):</strong>{" "}
              processes INR, UPI, and domestic card payments directly for{" "}
              <strong className="font-semibold text-[#0B0D12]">
                {biz.legalName} (GSTIN {biz.gstin})
              </strong>{" "}
              and issues GST-compliant tax invoices/receipts.
            </li>
            <li>
              <strong className="font-semibold text-[#0B0D12]">7-day no-card free trial:</strong>{" "}
              One trial per eligible new workspace on Starter or Pro with capped trial
              quotas. <strong className="font-semibold text-[#0B0D12]">No credit card is required</strong>{" "}
              and there is <strong className="font-semibold text-[#0B0D12]">zero automatic charge</strong>{" "}
              when a trial expires.
            </li>
            <li>
              <strong className="font-semibold text-[#0B0D12]">Auto-renewal &amp; transparent pricing:</strong>{" "}
              Paid subscriptions renew automatically at the end of each monthly or annual
              billing cycle at the stated plan rate with zero hidden fees unless cancelled
              before renewal.
            </li>
            <li>
              <strong className="font-semibold text-[#0B0D12]">Cancellation, refunds &amp; disputes:</strong>{" "}
              Cancel anytime from <strong className="font-semibold text-[#0B0D12]">Dashboard → Billing</strong>{" "}
              (effective at the end of your current billing period) or by emailing{" "}
              {biz.supportEmail}. Refund rules, 5–7 business day processing timelines, and
              chargeback/dispute resolution steps are specified in our{" "}
              <Link href="/refund" className="font-medium text-[#1D4ED8] hover:underline">
                Refund, Cancellation &amp; Delivery Policy
              </Link>
              .
            </li>
          </ul>
        </section>

        <section id="suspension" className="scroll-mt-24">
          <h2 className="font-editorial-serif text-2xl font-normal text-[#0B0D12]">
            6. Suspension &amp; Termination
          </h2>
          <p className="mt-2.5">
            You may terminate your use at any time by cancelling your subscription and
            disconnecting connected Instagram accounts. We may suspend or terminate access
            immediately if a workspace breaches these Terms, violates Meta Platform Terms,
            triggers abuse complaints, fails payment, or threatens platform security. Upon
            termination, access to hosted features ceases; data deletion follows our{" "}
            <Link href="/data-deletion" className="font-medium text-[#1D4ED8] hover:underline">
              Data Deletion Instructions
            </Link>
            .
          </p>
        </section>

        <section id="license-ip" className="scroll-mt-24">
          <h2 className="font-editorial-serif text-2xl font-normal text-[#0B0D12]">
            7. Open-Source License &amp; Intellectual Property
          </h2>
          <p className="mt-2.5">
            InboxHog&apos;s source code is licensed under{" "}
            <strong className="font-semibold text-[#0B0D12]">{biz.license}</strong>. If
            you modify InboxHog and run it as a networked service, you must make the
            complete corresponding modified source code available under {biz.license}. You
            retain full ownership of your Reels, captions, Automation copy, knowledge
            base, and captured leads. InboxHog Cloud trademarks, brand assets, domain, and
            hosted infrastructure remain the property of {biz.legalName}.{" "}
            {biz.metaDisclaimer}
          </p>
        </section>

        <section id="disclaimers" className="scroll-mt-24">
          <h2 className="font-editorial-serif text-2xl font-normal text-[#0B0D12]">
            8. Warranty Disclaimer &amp; Limitation of Liability
          </h2>
          <p className="mt-2.5">
            InboxHog Cloud relies on third-party infrastructure including Meta&apos;s
            Instagram Platform API, cloud databases, queues, and AI model providers. The
            service is provided &ldquo;as is&rdquo; and &ldquo;as available&rdquo; without
            warranties of uninterrupted availability, specific engagement outcomes, or
            third-party API permanence. To the maximum extent permitted by law,{" "}
            {biz.legalName}&apos;s aggregate liability arising out of or relating to these
            Terms or InboxHog Cloud shall not exceed the total fees actually paid by you
            to us during the three (3) months preceding the claim. We are not liable for
            indirect, incidental, special, consequential, or punitive damages, including
            lost revenue, lost data, or account actions taken by Meta Platforms, Inc.
          </p>
        </section>

        <section id="indemnity" className="scroll-mt-24">
          <h2 className="font-editorial-serif text-2xl font-normal text-[#0B0D12]">
            9. Indemnification &amp; Force Majeure
          </h2>
          <p className="mt-2.5">
            You agree to indemnify and hold harmless {biz.legalName}, its proprietor, and
            contributors from claims, damages, fines, and reasonable legal fees arising
            from your violation of these Terms, Meta Platform Terms, anti-spam or privacy
            laws, or any content transmitted via your connected accounts. Neither party is
            liable for delays caused by events beyond reasonable control, including
            upstream cloud, telecom, or Meta platform outages.
          </p>
        </section>

        <section id="law" className="scroll-mt-24">
          <h2 className="font-editorial-serif text-2xl font-normal text-[#0B0D12]">
            10. Governing Law, Disputes &amp; Updates
          </h2>
          <p className="mt-2.5">
            These Terms are governed by the laws of India. Subject to mandatory consumer
            protection rights, any dispute not resolved amicably within 30 days of written
            notice to {biz.supportEmail} shall be subject to the exclusive jurisdiction of
            the competent courts in{" "}
            <strong className="font-semibold text-[#0B0D12]">{biz.jurisdiction}</strong>.
            We may update these Terms from time to time by posting a revised version with
            an updated effective date; continued use after material changes takes effect
            constitutes acceptance.
          </p>
        </section>
      </LegalPageShell>
    </>
  );
}
