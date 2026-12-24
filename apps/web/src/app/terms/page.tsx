import Link from "next/link";
import { InboxHogLogo } from "@/components/landing/InboxHogLogo";

export const metadata = {
  title: "Terms of Service — InboxHog",
  description: "Terms governing the use of InboxHog Cloud and open-source software.",
};

export default function TermsPage() {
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
          Effective: December 2026
        </p>
        <h1 className="font-display mt-2 text-4xl font-medium tracking-[-0.035em]">
          Terms of Service
        </h1>
        <p className="mt-4 text-base leading-relaxed text-[#475569]">
          These terms apply to InboxHog Cloud. Self-hosted deployments are governed by
          the GNU AGPL-3.0 license included in the repository.
        </p>

        <div className="mt-10 space-y-8 text-[0.96875rem] leading-[1.7] text-[#334155]">
          <section>
            <h2 className="font-display text-xl font-semibold text-[#0B0D12]">
              1. Acceptable Use &amp; Meta Compliance
            </h2>
            <p className="mt-2">
              You must follow Meta&apos;s Platform Terms, Instagram Community Guidelines, and
              24-hour messaging window policies. InboxHog must not be used for spam,
              unsolicited bulk messaging, phishing, or misleading links.
            </p>
          </section>

          <section>
            <h2 className="font-display text-xl font-semibold text-[#0B0D12]">
              2. Account &amp; Automation Responsibility
            </h2>
            <p className="mt-2">
              You are responsible for the Playbook instructions, approved links, and safety
              mode (Draft &amp; Approve vs. Auto-Send) you enable for your connected Instagram
              accounts.
            </p>
          </section>

          <section>
            <h2 className="font-display text-xl font-semibold text-[#0B0D12]">
              3. Billing, Payments &amp; Cancellation
            </h2>
            <p className="mt-2">
              Paid Cloud subscriptions are billed securely through{" "}
              <strong className="font-semibold text-[#0B0D12]">Dodo Payments</strong>{" "}
              (our global Merchant of Record handling international tax invoicing) or{" "}
              <strong className="font-semibold text-[#0B0D12]">Razorpay</strong>{" "}
              (for INR, UPI, and card payments in India). You may cancel before renewal
              at any time to stop future charges. See our{" "}
              <Link href="/refund" className="font-medium text-[#1D4ED8] hover:underline">
                Refund, Cancellation &amp; Delivery Policy
              </Link>{" "}
              or{" "}
              <Link href="/contact" className="font-medium text-[#1D4ED8] hover:underline">
                Contact Us
              </Link>{" "}
              for billing assistance.
            </p>
          </section>

          <section>
            <h2 className="font-display text-xl font-semibold text-[#0B0D12]">
              4. Availability, Privacy &amp; Governing Law
            </h2>
            <p className="mt-2">
              InboxHog depends on third-party APIs including Meta Graph API and AI providers.
              The service is provided &ldquo;as is&rdquo; without warranties of uninterrupted
              delivery. Personal data handling is governed by our{" "}
              <Link href="/privacy" className="font-medium text-[#1D4ED8] hover:underline">
                Privacy Policy
              </Link>
              . These terms are governed by the laws of India.
            </p>
          </section>
        </div>
      </main>
    </div>
  );
}
