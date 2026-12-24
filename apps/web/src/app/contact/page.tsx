import Link from "next/link";
import { InboxHogLogo } from "@/components/landing/InboxHogLogo";

export const metadata = {
  title: "Contact Us — InboxHog",
  description:
    "Support, billing, compliance, and business contact details for InboxHog Cloud.",
};

export default function ContactPage() {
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
        <p className="font-mono text-xs tracking-[0.08em] text-[#1D4ED8]">
          Support &amp; Billing
        </p>
        <h1 className="font-display mt-2 text-4xl font-medium tracking-[-0.035em]">
          Contact Us
        </h1>
        <p className="mt-4 text-base leading-relaxed text-[#475569]">
          Questions about InboxHog Cloud subscriptions, refunds, Meta Instagram setup, or
          security? Reach our team directly using the details below.
        </p>

        <div className="mt-10 grid gap-5 sm:grid-cols-2">
          <div className="rounded-2xl border border-[#E4E7EC] bg-white p-6">
            <h2 className="font-display text-base font-semibold text-[#0B0D12]">
              Email Support
            </h2>
            <p className="mt-2 text-sm text-[#475569]">
              General support, billing, cancellations, and refund requests:
            </p>
            <a
              href="mailto:support@inboxhog.com"
              className="mt-3 inline-block font-mono text-sm font-medium text-[#1D4ED8] hover:underline"
            >
              support@inboxhog.com
            </a>
          </div>

          <div className="rounded-2xl border border-[#E4E7EC] bg-white p-6">
            <h2 className="font-display text-base font-semibold text-[#0B0D12]">
              Support Hours &amp; Response Time
            </h2>
            <p className="mt-2 text-sm text-[#475569]">
              Monday – Saturday, 10:00 – 19:00 IST (UTC+05:30).
            </p>
            <p className="mt-3 font-mono text-xs text-[#0B0D12]">
              Target response: within 24 business hours
            </p>
          </div>
        </div>

        <div className="mt-6 rounded-2xl border border-[#E4E7EC] bg-[#FAFAFB] p-6 text-sm leading-[1.7] text-[#334155]">
          <h2 className="font-display text-base font-semibold text-[#0B0D12]">
            Business &amp; Grievance Officer Information
          </h2>
          <dl className="mt-3 space-y-1.5">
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
          <p className="mt-3 text-xs text-[#667085]">
            Registered street address and support phone number are provided on customer
            invoices and payment gateway KYC filings.
          </p>
        </div>

        <div className="mt-8 flex flex-wrap gap-4 border-t border-[#E4E7EC] pt-6 text-sm text-[#475569]">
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
        </div>
      </main>
    </div>
  );
}
