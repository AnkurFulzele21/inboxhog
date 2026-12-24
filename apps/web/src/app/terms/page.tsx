import type { Metadata } from "next";
import Link from "next/link";
import { InboxHogLogo } from "@/components/landing/InboxHogLogo";

export const metadata: Metadata = {
  title: "Terms of Service",
  description:
    "Terms governing the use of InboxHog Cloud (Buildkar Media), Meta Platform compliance, billing and auto-renewal, GNU AGPL-3.0-only licensing, and Indian governing law.",
  alternates: {
    canonical: "/terms",
  },
  openGraph: {
    type: "website",
    locale: "en_US",
    url: "https://inboxhog.com/terms",
    siteName: "InboxHog",
    title: "Terms of Service — InboxHog",
    description:
      "Terms of Service for InboxHog Cloud subscriptions, Meta Platform compliance, billing transparency, and GNU AGPL-3.0-only rights.",
    images: [
      {
        url: "/brand/inboxhog-og.png",
        width: 1200,
        height: 630,
        alt: "InboxHog Terms of Service",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "Terms of Service — InboxHog",
    description:
      "Terms governing InboxHog Cloud, operated by Buildkar Media (India).",
    images: ["/brand/inboxhog-og.png"],
  },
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
        <p className="text-sm font-medium text-[#1D4ED8]">Effective December 25, 2026</p>
        <h1 className="font-editorial-serif mt-2 text-[clamp(2.5rem,5vw,3.5rem)] font-normal leading-[1.06] tracking-[-0.025em] text-[#0B0D12]">
          Terms of <span className="italic text-[#1D4ED8]">Service</span>
        </h1>
        <p className="mt-4 text-base leading-relaxed text-[#475569]">
          These Terms of Service govern your access to and use of InboxHog Cloud
          (https://inboxhog.com), operated by{" "}
          <strong className="font-semibold text-[#0B0D12]">
            Buildkar Media (Proprietor: Ankur Fulzele), India
          </strong>
          . Self-hosted deployments are governed separately by the GNU AGPL-3.0-only
          license included in the source repository.
        </p>

        <div className="mt-10 space-y-10 text-[0.96875rem] leading-[1.7] text-[#475569]">
          <section>
            <h2 className="font-editorial-serif text-2xl font-normal text-[#0B0D12]">
              1. Acceptable Use &amp; Meta Platform Compliance
            </h2>
            <p className="mt-2.5">
              You must comply with Meta&apos;s Platform Terms, Instagram Community
              Guidelines, Developer Policies, and Instagram&apos;s 24-hour messaging window
              rules. You may not use InboxHog for spam, unsolicited bulk messaging,
              harassment, phishing, deceptive links, malware distribution, or any unlawful
              purpose. We may suspend workspaces that violate Meta policies or generate
              abuse reports.
            </p>
          </section>

          <section>
            <h2 className="font-editorial-serif text-2xl font-normal text-[#0B0D12]">
              2. Account, Credentials &amp; Automation Responsibility
            </h2>
            <p className="mt-2.5">
              You are responsible for safeguarding your login credentials, OAuth 2.1 agent
              connections, and static API keys, as well as the Playbook instructions,
              approved URLs, Reel media, and safety mode (Draft &amp; Approve vs.
              Auto-Send) enabled in your workspace. Automated AI outputs should be reviewed
              in Draft &amp; Approve mode before enabling Auto-Send for sensitive offers.
            </p>
          </section>

          <section>
            <h2 className="font-editorial-serif text-2xl font-normal text-[#0B0D12]">
              3. Billing, Auto-Renewal &amp; Cancellation
            </h2>
            <p className="mt-2.5">
              Paid InboxHog Cloud subscriptions are billed securely through{" "}
              <strong className="font-semibold text-[#0B0D12]">Dodo Payments</strong>{" "}
              (our global Merchant of Record handling international tax calculation and
              invoicing) or{" "}
              <strong className="font-semibold text-[#0B0D12]">Razorpay</strong>{" "}
              (for INR, UPI, and card payments in India).
            </p>
            <ul className="mt-3 list-disc space-y-1.5 pl-5">
              <li>
                <strong className="font-semibold text-[#0B0D12]">Auto-renewal:</strong>{" "}
                subscriptions renew automatically at the end of each monthly or annual
                billing cycle at the price shown at checkout unless cancelled beforehand.
              </li>
              <li>
                <strong className="font-semibold text-[#0B0D12]">Easy cancellation:</strong>{" "}
                cancel any time from{" "}
                <strong className="font-semibold text-[#0B0D12]">Dashboard → Billing</strong>{" "}
                or by emailing{" "}
                <a
                  href="mailto:support@inboxhog.com"
                  className="font-medium text-[#1D4ED8] hover:underline"
                >
                  support@inboxhog.com
                </a>{" "}
                before your next renewal date to prevent future charges.
              </li>
              <li>
                <strong className="font-semibold text-[#0B0D12]">Refunds &amp; delivery:</strong>{" "}
                digital provisioning, 7-day first-time refund eligibility, and timelines
                are detailed in our{" "}
                <Link href="/refund" className="font-medium text-[#1D4ED8] hover:underline">
                  Refund, Cancellation &amp; Delivery Policy
                </Link>
                .
              </li>
            </ul>
          </section>

          <section>
            <h2 className="font-editorial-serif text-2xl font-normal text-[#0B0D12]">
              4. Open-Source License &amp; Intellectual Property
            </h2>
            <p className="mt-2.5">
              The InboxHog source code is licensed under{" "}
              <strong className="font-semibold text-[#0B0D12]">GNU AGPL-3.0-only</strong>.
              If you modify InboxHog and operate it as a networked service, you must make
              your complete corresponding modified source code available to users under
              GNU AGPL-3.0-only. You retain full ownership of your Instagram content,
              Playbook copy, Reel videos, and captured leads. InboxHog Cloud trademarks,
              logos, and hosted infrastructure remain the property of Buildkar Media.
            </p>
          </section>

          <section>
            <h2 className="font-editorial-serif text-2xl font-normal text-[#0B0D12]">
              5. Availability &amp; Limitation of Liability
            </h2>
            <p className="mt-2.5">
              InboxHog depends on third-party platforms including the Meta Instagram Graph
              API, cloud storage, queues, and AI model providers. The service is provided
              &ldquo;as is&rdquo; and &ldquo;as available&rdquo; without warranties of
              uninterrupted delivery, API stability, or specific marketing results. To the
              maximum extent permitted by applicable law, Buildkar Media&apos;s aggregate
              liability arising out of or relating to these Terms or InboxHog Cloud shall
              not exceed the total fees paid by you to us in the three (3) months
              preceding the event giving rise to the claim, and we shall not be liable for
              indirect, incidental, special, consequential, or punitive damages, including
              lost profits or third-party account restrictions.
            </p>
          </section>

          <section>
            <h2 className="font-editorial-serif text-2xl font-normal text-[#0B0D12]">
              6. Indemnification
            </h2>
            <p className="mt-2.5">
              You agree to indemnify and hold harmless Buildkar Media, its proprietor,
              and contributors from any third-party claims, damages, fines, or expenses
              (including reasonable legal fees) arising from your violation of these Terms,
              Meta Platform Terms, applicable privacy or anti-spam laws, or content sent
              through your connected Instagram accounts.
            </p>
          </section>

          <section>
            <h2 className="font-editorial-serif text-2xl font-normal text-[#0B0D12]">
              7. Privacy, Governing Law &amp; Contact
            </h2>
            <p className="mt-2.5">
              Personal data handling is governed by our{" "}
              <Link href="/privacy" className="font-medium text-[#1D4ED8] hover:underline">
                Privacy Policy
              </Link>
              . These Terms are governed by and construed in accordance with the laws of
              India, and courts of competent jurisdiction in India shall have exclusive
              jurisdiction over disputes, except where mandatory consumer-protection laws
              provide otherwise. Questions? Email{" "}
              <a
                href="mailto:support@inboxhog.com"
                className="font-medium text-[#1D4ED8] hover:underline"
              >
                support@inboxhog.com
              </a>{" "}
              or visit{" "}
              <Link href="/contact" className="font-medium text-[#1D4ED8] hover:underline">
                Contact Us
              </Link>
              .
            </p>
          </section>

          <nav
            aria-label="Legal navigation"
            className="flex flex-wrap gap-x-5 gap-y-2 border-t border-[#E4E7EC] pt-6 text-sm text-[#475569]"
          >
            <Link href="/privacy" className="hover:text-[#0B0D12]">
              Privacy Policy
            </Link>
            <Link href="/refund" className="font-medium text-[#1D4ED8] hover:underline">
              Refund Policy
            </Link>
            <Link href="/data-deletion" className="hover:text-[#0B0D12]">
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
