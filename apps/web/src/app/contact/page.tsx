import type { Metadata } from "next";
import Link from "next/link";
import { InboxHogLogo } from "@/components/landing/InboxHogLogo";
import { buildContactGraph, serializeJsonLd } from "@/lib/seo-schema";

export const metadata: Metadata = {
  title: "Contact Us",
  description:
    "Support, billing, compliance, privacy, and Grievance Officer contact details for InboxHog Cloud, operated by Buildkar Media.",
  alternates: {
    canonical: "/contact",
  },
  openGraph: {
    type: "website",
    locale: "en_US",
    url: "https://inboxhog.com/contact",
    siteName: "InboxHog",
    title: "Contact Us — InboxHog",
    description:
      "Support, billing, refund, Meta setup, and Grievance Officer details for InboxHog Cloud.",
    images: [
      {
        url: "/brand/inboxhog-og.png",
        width: 1200,
        height: 630,
        alt: "Contact InboxHog Support",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "Contact Us — InboxHog",
    description:
      "Reach Buildkar Media for InboxHog Cloud support, billing, privacy, or security inquiries.",
    images: ["/brand/inboxhog-og.png"],
  },
};

export default function ContactPage() {
  return (
    <div className="min-h-screen bg-white text-[#0B0D12]">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: serializeJsonLd(buildContactGraph()) }}
      />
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
        <p className="text-sm font-medium text-[#1D4ED8]">Support &amp; Billing</p>
        <h1 className="font-editorial-serif mt-2 text-[clamp(2.5rem,5vw,3.5rem)] font-normal leading-[1.06] tracking-[-0.025em] text-[#0B0D12]">
          Contact <span className="italic text-[#1D4ED8]">InboxHog</span>
        </h1>
        <p className="mt-4 text-base leading-relaxed text-[#475569]">
          Questions about InboxHog Cloud subscriptions, refunds, Meta Instagram setup,
          privacy requests, or security? Reach our team directly using the details below.
        </p>

        <div className="mt-10 grid gap-5 sm:grid-cols-2">
          <div className="rounded-2xl border border-[#E4E7EC] bg-white p-6">
            <h2 className="font-editorial-serif text-2xl font-normal text-[#0B0D12]">
              Email Support
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-[#475569]">
              General support, billing, cancellations, refund requests, and privacy or
              data-deletion inquiries:
            </p>
            <a
              href="mailto:support@inboxhog.com"
              className="mt-4 inline-block text-sm font-semibold text-[#1D4ED8] hover:underline"
            >
              support@inboxhog.com
            </a>
          </div>

          <div className="rounded-2xl border border-[#E4E7EC] bg-white p-6">
            <h2 className="font-editorial-serif text-2xl font-normal text-[#0B0D12]">
              Hours &amp; Response Time
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-[#475569]">
              Monday – Saturday, 10:00 – 19:00 IST (UTC+05:30).
            </p>
            <p className="mt-4 text-sm font-medium text-[#0B0D12]">
              Target response: within 24 business hours
            </p>
          </div>
        </div>

        <div className="mt-6 rounded-2xl border border-[#E4E7EC] bg-[#F7F8FA] p-6 text-sm leading-[1.7] text-[#475569]">
          <h2 className="font-editorial-serif text-2xl font-normal text-[#0B0D12]">
            Business &amp; Grievance Officer Information
          </h2>
          <dl className="mt-4 space-y-2">
            <div>
              <dt className="inline font-medium text-[#0B0D12]">Product: </dt>
              <dd className="inline">InboxHog (https://inboxhog.com)</dd>
            </div>
            <div>
              <dt className="inline font-medium text-[#0B0D12]">Legal Entity / Operator: </dt>
              <dd className="inline">Buildkar Media (Proprietor: Ankur Fulzele)</dd>
            </div>
            <div>
              <dt className="inline font-medium text-[#0B0D12]">Grievance Officer: </dt>
              <dd className="inline">
                Ankur Fulzele ·{" "}
                <a
                  href="mailto:support@inboxhog.com"
                  className="font-medium text-[#1D4ED8] hover:underline"
                >
                  support@inboxhog.com
                </a>
              </dd>
            </div>
            <div>
              <dt className="inline font-medium text-[#0B0D12]">Registered Country: </dt>
              <dd className="inline">India</dd>
            </div>
            <div>
              <dt className="inline font-medium text-[#0B0D12]">Open-source license: </dt>
              <dd className="inline">GNU AGPL-3.0-only</dd>
            </div>
          </dl>
          <p className="mt-4 text-xs text-[#525866]">
            Registered street address and support telephone details are provided on
            customer invoices and payment gateway verification records.
          </p>
        </div>

        <nav
          aria-label="Legal and support links"
          className="mt-10 flex flex-wrap gap-x-5 gap-y-2 border-t border-[#E4E7EC] pt-6 text-sm text-[#475569]"
        >
          <Link href="/help" className="hover:text-[#0B0D12]">
            Help Center
          </Link>
          <Link href="/docs" className="hover:text-[#0B0D12]">
            API &amp; MCP Docs
          </Link>
          <Link href="/refund" className="font-medium text-[#1D4ED8] hover:underline">
            Refund Policy
          </Link>
          <Link href="/privacy" className="hover:text-[#0B0D12]">
            Privacy Policy
          </Link>
          <Link href="/terms" className="hover:text-[#0B0D12]">
            Terms of Service
          </Link>
          <Link href="/data-deletion" className="hover:text-[#0B0D12]">
            Data Deletion
          </Link>
        </nav>
      </main>
    </div>
  );
}
