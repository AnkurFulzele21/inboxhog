import type { Metadata } from "next";
import Link from "next/link";
import { LegalPageShell } from "@/components/legal/LegalPageShell";
import { SUB_PROCESSORS, getBusinessIdentity } from "@/lib/legal-entity";
import { buildLegalPageGraph, serializeJsonLd } from "@/lib/seo-schema";

export const metadata: Metadata = {
  title: "Data Processing Addendum (DPA)",
  description:
    "GDPR Article 28, UK GDPR, and India DPDP Act 2023 Data Processing Addendum and authorized sub-processors for InboxHog Cloud (Buildkar Media, GSTIN 27AILPF1568M1ZU).",
  alternates: { canonical: "/dpa" },
  openGraph: {
    type: "website",
    locale: "en_US",
    url: "https://inboxhog.com/dpa",
    siteName: "InboxHog",
    title: "Data Processing Addendum (DPA) — InboxHog",
    description:
      "Controller-Processor terms, SCCs, 72-hour breach notification, TOMs, and full sub-processor list for InboxHog Cloud.",
    images: [{ url: "/brand/inboxhog-og.png", width: 1200, height: 630, alt: "InboxHog Data Processing Addendum" }],
  },
  twitter: {
    card: "summary_large_image",
    title: "Data Processing Addendum (DPA) — InboxHog",
    description: "GDPR Art. 28 & DPDP Act 2023 data processing terms for InboxHog Cloud.",
    images: ["/brand/inboxhog-og.png"],
  },
};

const TOC = [
  { id: "roles-scope", label: "1. Roles & processing details" },
  { id: "obligations", label: "2. Processor obligations" },
  { id: "toms", label: "3. Security measures (TOMs)" },
  { id: "sub-processors", label: "4. Authorized sub-processors" },
  { id: "transfers", label: "5. Cross-border transfers & SCCs" },
  { id: "public-authority", label: "6. Public authority requests" },
  { id: "breach-dsr", label: "7. Breach notice & DSR help" },
  { id: "termination", label: "8. Return & deletion" },
] as const;

export default function DpaPage() {
  const biz = getBusinessIdentity();

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: serializeJsonLd(
            buildLegalPageGraph({
              name: "Data Processing Addendum (DPA)",
              description:
                "GDPR Article 28 and India DPDP Act 2023 Data Processing Addendum for InboxHog Cloud.",
              path: "/dpa",
            })
          ),
        }}
      />
      <LegalPageShell
        eyebrow="GDPR Art. 28 · DPDP Act 2023"
        title="Data Processing"
        italicTitle="Addendum"
        effectiveDate={biz.effectiveDate}
        summary={`This Data Processing Addendum ("DPA") forms part of the Terms of Service between you ("Customer" / Controller / Data Fiduciary) and ${biz.legalName} (GSTIN ${biz.gstin}, ${biz.udyamId}, "Processor" / Data Processor) wherever InboxHog Cloud processes personal data on your behalf.`}
        toc={TOC}
        activePath="/dpa"
      >
        <section id="roles-scope" className="scroll-mt-24">
          <h2 className="font-editorial-serif text-2xl font-normal text-[#0B0D12]">
            1. Roles &amp; Details of Processing
          </h2>
          <dl className="mt-3 space-y-2 rounded-2xl border border-[#E4E7EC] bg-[#F7F8FA] p-5 text-sm">
            <div>
              <dt className="inline font-semibold text-[#0B0D12]">Subject matter &amp; duration: </dt>
              <dd className="inline">
                Provision of InboxHog Cloud scheduling, Comment-to-DM automation, Realtime
                Inbox, CRM lead storage, and agent integrations for the duration of your
                subscription until account deletion.
              </dd>
            </div>
            <div>
              <dt className="inline font-semibold text-[#0B0D12]">Nature &amp; purpose: </dt>
              <dd className="inline">
                Storing, organizing, transmitting, drafting, and deleting Instagram
                interaction data strictly according to your workspace settings and
                documented instructions.
              </dd>
            </div>
            <div>
              <dt className="inline font-semibold text-[#0B0D12]">Data subjects: </dt>
              <dd className="inline">
                Customer team members, connected Instagram account owners, and end users
                who comment on or message connected Instagram Professional accounts.
              </dd>
            </div>
            <div>
              <dt className="inline font-semibold text-[#0B0D12]">Categories of personal data: </dt>
              <dd className="inline">
                Instagram handles, scoped IDs, comment and DM text, voluntarily shared
                names/emails, workspace login details, team invitations and group
                assignments, optional R2-hosted profile avatars, in-dashboard feedback
                submissions, and technical audit metadata. No special-category (sensitive)
                health, biometric, or financial card data is intended to be processed
                inside DMs.
              </dd>
            </div>
          </dl>
        </section>

        <section id="obligations" className="scroll-mt-24">
          <h2 className="font-editorial-serif text-2xl font-normal text-[#0B0D12]">
            2. Processor Obligations &amp; Confidentiality
          </h2>
          <ul className="mt-2.5 list-disc space-y-1.5 pl-5">
            <li>Process Customer Personal Data only on documented instructions from Customer (including configuration inside InboxHog, API calls, CLI, and MCP commands), unless required by law.</li>
            <li>Ensure personnel with access to personal data are bound by strict confidentiality obligations and access is limited to least-privilege operational need.</li>
            <li>Never sell Customer Personal Data, never combine it across tenants, and never use private DM content to train shared foundation models.</li>
          </ul>
        </section>

        <section id="toms" className="scroll-mt-24">
          <h2 className="font-editorial-serif text-2xl font-normal text-[#0B0D12]">
            3. Technical &amp; Organizational Measures (TOMs)
          </h2>
          <p className="mt-2.5">
            {biz.legalName} maintains appropriate technical and organizational security
            controls including TLS in transit, AES-256-GCM encryption for OAuth tokens and
            secrets, PostgreSQL Row Level Security (RLS), SHA-256 hashed static API keys,
            constant-time HMAC-SHA256 webhook verification, OAuth 2.1 + PKCE agent auth,
            Approved URL Whitelist guardrails, Cloudflare WAF/Turnstile, and post-publish
            R2 video cleanup. Full details are published on our{" "}
            <Link href="/security" className="font-medium text-[#1D4ED8] hover:underline">
              Security Overview
            </Link>
            .
          </p>
        </section>

        <section id="sub-processors" className="scroll-mt-24">
          <h2 className="font-editorial-serif text-2xl font-normal text-[#0B0D12]">
            4. Authorized Sub-processors
          </h2>
          <p className="mt-2.5">
            Customer grants general written authorization for {biz.legalName} to engage
            the sub-processors listed below under written data protection obligations no
            less protective than this DPA. Material changes will be reflected on this
            page prior to processing new data.
          </p>
          <div className="mt-4 overflow-x-auto rounded-2xl border border-[#E4E7EC]">
            <table className="w-full min-w-[600px] border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-[#E4E7EC] bg-[#F7F8FA] text-[#0B0D12]">
                  <th className="px-4 py-3 font-semibold">Sub-processor</th>
                  <th className="px-4 py-3 font-semibold">Data Processed</th>
                  <th className="px-4 py-3 font-semibold">Region</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E4E7EC] bg-white">
                {SUB_PROCESSORS.map((row) => (
                  <tr key={row.name}>
                    <td className="px-4 py-3 font-medium text-[#0B0D12]">{row.name}</td>
                    <td className="px-4 py-3">{row.dataProcessed}</td>
                    <td className="px-4 py-3 whitespace-nowrap">{row.region}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <section id="transfers" className="scroll-mt-24">
          <h2 className="font-editorial-serif text-2xl font-normal text-[#0B0D12]">
            5. International Transfers &amp; SCCs
          </h2>
          <p className="mt-2.5">
            Where processing involves a restricted transfer of EEA, Swiss, or UK personal
            data to {biz.legalName} in India or a sub-processor outside an adequate
            jurisdiction, the parties rely on the European Commission&apos;s Standard
            Contractual Clauses (Module Two: Controller to Processor) and the UK
            International Data Transfer Addendum, supplemented by encryption in transit
            and at rest.
          </p>
        </section>

        <section id="public-authority" className="scroll-mt-24">
          <h2 className="font-editorial-serif text-2xl font-normal text-[#0B0D12]">
            6. Public Authority &amp; Government Request Handling
          </h2>
          <p className="mt-2.5">
            In alignment with GDPR Article 28, EU SCC Clause 15, and Meta Platform data
            handling standards, when {biz.legalName} receives a request from a public
            authority or law-enforcement body for Customer Personal Data:
          </p>
          <ul className="mt-2.5 list-disc space-y-1.5 pl-5">
            <li>We review the legality, jurisdiction, and validity of the request before responding.</li>
            <li>We challenge unlawful, overbroad, or non-binding requests where legal grounds exist.</li>
            <li>We apply strict data minimization, disclosing only the minimum information required by a valid legal order.</li>
            <li>We notify Customer promptly unless prohibited by applicable law or court order.</li>
            <li>We document each request, the actors involved, legal reasoning, and our response.</li>
          </ul>
        </section>

        <section id="breach-dsr" className="scroll-mt-24">
          <h2 className="font-editorial-serif text-2xl font-normal text-[#0B0D12]">
            7. Personal Data Breach Notice &amp; Data Subject Requests
          </h2>
          <p className="mt-2.5">
            We will notify Customer without undue delay — and within{" "}
            <strong className="font-semibold text-[#0B0D12]">72 hours</strong> of
            confirming a personal data breach affecting Customer Personal Data — with
            available facts, affected categories, and remediation steps. We provide
            reasonable assistance (including CSV/JSON lead export and account disconnect
            tools) so Customer can respond to Data Subject Requests under GDPR, UK GDPR,
            CCPA/CPRA, or India&apos;s DPDP Act 2023.
          </p>
        </section>

        <section id="termination" className="scroll-mt-24">
          <h2 className="font-editorial-serif text-2xl font-normal text-[#0B0D12]">
            8. Deletion or Return on Termination &amp; Signed Copies
          </h2>
          <p className="mt-2.5">
            Upon termination or verified request via{" "}
            <a
              href={`mailto:${biz.supportEmail}`}
              className="font-medium text-[#1D4ED8] hover:underline"
            >
              {biz.supportEmail}
            </a>
            , we delete Customer Personal Data per the timelines in our{" "}
            <Link href="/data-deletion" className="font-medium text-[#1D4ED8] hover:underline">
              Data Deletion Instructions
            </Link>{" "}
            (immediate token purge and webhook unsubscribe; full workspace erasure within
            7 business days), except where retention is required by law. Need a
            countersigned PDF copy for enterprise procurement? Email {biz.supportEmail}.
          </p>
        </section>
      </LegalPageShell>
    </>
  );
}
