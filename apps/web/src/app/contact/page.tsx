import type { Metadata } from "next";
import Link from "next/link";
import { LegalPageShell } from "@/components/legal/LegalPageShell";
import { getBusinessIdentity } from "@/lib/legal-entity";
import { buildContactGraph, serializeJsonLd } from "@/lib/seo-schema";

export const metadata: Metadata = {
  title: "Contact Us",
  description:
    "Verified support, billing, privacy, Grievance Officer, registered address, phone, GSTIN, and MSME Udyam registration details for InboxHog Cloud (Buildkar Media).",
  alternates: { canonical: "/contact" },
  openGraph: {
    type: "website",
    locale: "en_US",
    url: "https://inboxhog.com/contact",
    siteName: "InboxHog",
    title: "Contact Us — InboxHog",
    description:
      "Reach Buildkar Media (GSTIN 27AILPF1568M1ZU · UDYAM-MH-10-0032909 · Gadchiroli, Maharashtra, India) for support, billing, privacy, or security inquiries.",
    images: [{ url: "/brand/inboxhog-og.png", width: 1200, height: 630, alt: "Contact InboxHog Support" }],
  },
  twitter: {
    card: "summary_large_image",
    title: "Contact Us — InboxHog",
    description: "Verified support, billing, and Grievance Officer details for Buildkar Media / InboxHog.",
    images: ["/brand/inboxhog-og.png"],
  },
};

const TOC = [
  { id: "channels", label: "Support channels" },
  { id: "business-details", label: "Registered business details" },
  { id: "grievance", label: "Grievance Officer" },
  { id: "security-abuse", label: "Security & abuse reports" },
] as const;

export default function ContactPage() {
  const biz = getBusinessIdentity();

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: serializeJsonLd(buildContactGraph()) }}
      />
      <LegalPageShell
        eyebrow="Support, Billing & Legal"
        title="Contact"
        italicTitle="InboxHog"
        summary={`Questions about InboxHog Cloud subscriptions, refunds, Meta Login setup, privacy requests, or security? Reach ${biz.legalName} directly using the verified business details below.`}
        toc={TOC}
        activePath="/contact"
      >
        <section id="channels" className="scroll-mt-24">
          <h2 className="font-editorial-serif text-2xl font-normal text-[#0B0D12]">
            Support Channels
          </h2>
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <div className="rounded-2xl border border-[#E4E7EC] bg-white p-6">
              <h3 className="font-display text-base font-semibold text-[#0B0D12]">
                Email Support &amp; Billing
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-[#475569]">
                General support, technical setup, cancellations, refund requests, and
                data-deletion inquiries:
              </p>
              <a
                href={`mailto:${biz.supportEmail}`}
                className="mt-4 inline-block text-sm font-semibold text-[#1D4ED8] hover:underline"
              >
                {biz.supportEmail}
              </a>
            </div>

            <div className="rounded-2xl border border-[#E4E7EC] bg-white p-6">
              <h3 className="font-display text-base font-semibold text-[#0B0D12]">
                Telephone &amp; Hours
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-[#475569]">
                {biz.supportHours}. Target response:{" "}
                <strong className="font-semibold text-[#0B0D12]">{biz.responseSla}</strong>.
              </p>
              <a
                href={biz.supportPhoneHref}
                className="mt-4 inline-block text-sm font-semibold text-[#0B0D12] hover:text-[#1D4ED8] hover:underline"
              >
                {biz.supportPhone}
              </a>
            </div>

            <div className="rounded-2xl border border-[#E4E7EC] bg-white p-6 sm:col-span-2">
              <h3 className="font-display text-base font-semibold text-[#0B0D12]">
                Discord Community &amp; Live Support
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-[#475569]">
                Fastest help for self-hosting, Meta OAuth setup, Comment-to-DM workflows,
                and MCP agent integrations — plus feature voting in{" "}
                <strong className="font-semibold text-[#0B0D12]">#feature-requests</strong>.
              </p>
              <a
                href={biz.discordUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="mt-4 inline-flex items-center gap-1.5 rounded-full bg-[#5865F2] px-4 py-2 text-xs font-semibold text-white transition-opacity hover:opacity-90"
              >
                Join InboxHog on Discord →
              </a>
            </div>
          </div>
        </section>

        <section
          id="business-details"
          className="scroll-mt-24 rounded-2xl border border-[#E4E7EC] bg-[#F7F8FA] p-6"
        >
          <h2 className="font-editorial-serif text-2xl font-normal text-[#0B0D12]">
            Registered Business Details
          </h2>
          <dl className="mt-4 space-y-2.5 text-sm">
            <div className="grid gap-1 sm:grid-cols-[210px_1fr]">
              <dt className="font-medium text-[#0B0D12]">Product &amp; Website</dt>
              <dd>{biz.productName} ({biz.siteUrl})</dd>
            </div>
            <div className="grid gap-1 sm:grid-cols-[210px_1fr]">
              <dt className="font-medium text-[#0B0D12]">Legal Entity Name</dt>
              <dd>{biz.legalName}</dd>
            </div>
            <div className="grid gap-1 sm:grid-cols-[210px_1fr]">
              <dt className="font-medium text-[#0B0D12]">Entity Type</dt>
              <dd>{biz.entityType}</dd>
            </div>
            <div className="grid gap-1 sm:grid-cols-[210px_1fr]">
              <dt className="font-medium text-[#0B0D12]">Proprietor</dt>
              <dd>{biz.proprietor}</dd>
            </div>
            <div className="grid gap-1 sm:grid-cols-[210px_1fr]">
              <dt className="font-medium text-[#0B0D12]">MSME Udyam Registration</dt>
              <dd className="font-mono text-xs font-medium text-[#0B0D12]">{biz.udyamId}</dd>
            </div>
            {biz.gstin ? (
              <div className="grid gap-1 sm:grid-cols-[210px_1fr]">
                <dt className="font-medium text-[#0B0D12]">GSTIN</dt>
                <dd className="font-mono text-xs font-medium text-[#0B0D12]">{biz.gstin}</dd>
              </div>
            ) : null}
            <div className="grid gap-1 sm:grid-cols-[210px_1fr]">
              <dt className="font-medium text-[#0B0D12]">NIC Activity</dt>
              <dd>{biz.nicActivity}</dd>
            </div>
            <div className="grid gap-1 sm:grid-cols-[210px_1fr]">
              <dt className="font-medium text-[#0B0D12]">Official Registered Address</dt>
              <dd>{biz.registeredAddress}</dd>
            </div>
            <div className="grid gap-1 sm:grid-cols-[210px_1fr]">
              <dt className="font-medium text-[#0B0D12]">Registered Telephone</dt>
              <dd>
                <a href={biz.supportPhoneHref} className="hover:text-[#1D4ED8] hover:underline">
                  {biz.supportPhone}
                </a>
              </dd>
            </div>
            <div className="grid gap-1 sm:grid-cols-[210px_1fr]">
              <dt className="font-medium text-[#0B0D12]">Open-Source License</dt>
              <dd>{biz.license}</dd>
            </div>
          </dl>
        </section>

        <section id="grievance" className="scroll-mt-24">
          <h2 className="font-editorial-serif text-2xl font-normal text-[#0B0D12]">
            Grievance Officer (India IT Rules &amp; DPDP Act 2023)
          </h2>
          <p className="mt-2.5">
            In accordance with the Information Technology (Intermediary Guidelines and
            Digital Media Ethics Code) Rules and the Digital Personal Data Protection Act,
            2023, privacy complaints, consent withdrawals, and statutory grievances may be
            addressed to:
          </p>
          <p className="mt-3 text-sm text-[#0B0D12]">
            <strong>{biz.grievanceOfficer}</strong> — Grievance Officer, {biz.legalName} ·{" "}
            {biz.registeredAddress} ·{" "}
            <a href={`mailto:${biz.supportEmail}`} className="font-medium text-[#1D4ED8] hover:underline">
              {biz.supportEmail}
            </a>{" "}
            ·{" "}
            <a href={biz.supportPhoneHref} className="font-medium hover:text-[#1D4ED8]">
              {biz.supportPhone}
            </a>
            .
          </p>
        </section>

        <section id="security-abuse" className="scroll-mt-24">
          <h2 className="font-editorial-serif text-2xl font-normal text-[#0B0D12]">
            Security Disclosures &amp; Abuse Reporting
          </h2>
          <p className="mt-2.5">
            To report a security vulnerability or suspected spam/abuse sent through an
            InboxHog Cloud workspace, email{" "}
            <a href={`mailto:${biz.supportEmail}`} className="font-medium text-[#1D4ED8] hover:underline">
              {biz.supportEmail}
            </a>{" "}
            with the subject <strong>&ldquo;Security Report&rdquo;</strong> or{" "}
            <strong>&ldquo;Abuse Report&rdquo;</strong>. See our{" "}
            <Link href="/security" className="font-medium text-[#1D4ED8] hover:underline">
              Security Overview
            </Link>{" "}
            and{" "}
            <Link href="/acceptable-use" className="font-medium text-[#1D4ED8] hover:underline">
              Acceptable Use Policy
            </Link>
            . Legal notices, GDPR/DPDP data subject requests, and public-authority data
            requests may also be directed to{" "}
            <a href={`mailto:${biz.supportEmail}`} className="font-medium text-[#1D4ED8] hover:underline">
              {biz.supportEmail}
            </a>{" "}
            — see our{" "}
            <Link href="/privacy#public-authority" className="font-medium text-[#1D4ED8] hover:underline">
              Public Authority Requests policy
            </Link>{" "}
            and{" "}
            <Link href="/dpa" className="font-medium text-[#1D4ED8] hover:underline">
              DPA
            </Link>
            .
          </p>
        </section>
      </LegalPageShell>
    </>
  );
}
