import type { Metadata } from "next";
import Link from "next/link";
import { InboxHogLogo } from "@/components/landing/InboxHogLogo";

export const metadata: Metadata = {
  title: "Refund, Cancellation & Delivery Policy",
  description:
    "Transparent 7-day refund eligibility, subscription cancellation, and instant digital SaaS delivery policy for InboxHog Cloud.",
  alternates: {
    canonical: "/refund",
  },
  openGraph: {
    type: "website",
    locale: "en_US",
    url: "https://inboxhog.com/refund",
    siteName: "InboxHog",
    title: "Refund, Cancellation & Delivery Policy — InboxHog",
    description:
      "Instant digital provisioning, easy cancellation, and 7-day first-time charge guarantee for InboxHog Cloud subscriptions.",
    images: [
      {
        url: "/brand/inboxhog-og.png",
        width: 1200,
        height: 630,
        alt: "InboxHog Refund & Cancellation Policy",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "Refund, Cancellation & Delivery Policy — InboxHog",
    description:
      "Transparent refund eligibility and subscription cancellation policy for InboxHog Cloud.",
    images: ["/brand/inboxhog-og.png"],
  },
};

export default function RefundPolicyPage() {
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
          Refund, Cancellation &amp;{" "}
          <span className="italic text-[#1D4ED8]">Delivery Policy</span>
        </h1>
        <p className="mt-4 text-base leading-relaxed text-[#475569]">
          This policy applies to all paid InboxHog Cloud subscriptions operated by
          Buildkar Media (India) and billed through Dodo Payments (global Merchant of
          Record) or Razorpay (India · INR, UPI, and cards). Self-hosted deployments under
          GNU AGPL-3.0-only are free forever.
        </p>

        <div className="mt-10 space-y-10 text-[0.96875rem] leading-[1.7] text-[#475569]">
          <section>
            <h2 className="font-editorial-serif text-2xl font-normal text-[#0B0D12]">
              1. Instant Digital Delivery (Shipping Policy)
            </h2>
            <p className="mt-2.5">
              InboxHog is a digital Software-as-a-Service (SaaS) platform. No physical
              products are shipped. Paid workspace features, quotas, and API access are
              provisioned electronically to your InboxHog account immediately upon payment
              confirmation (typically within seconds via signed webhook verification).
            </p>
          </section>

          <section>
            <h2 className="font-editorial-serif text-2xl font-normal text-[#0B0D12]">
              2. Free Trial &amp; Subscription Cancellation
            </h2>
            <p className="mt-2.5">
              Eligible new workspaces may receive a 7-day free trial before the first
              recurring charge. You may cancel your subscription at any time from{" "}
              <strong className="font-semibold text-[#0B0D12]">Dashboard → Billing</strong>{" "}
              (or by emailing{" "}
              <a
                href="mailto:support@inboxhog.com"
                className="font-medium text-[#1D4ED8] hover:underline"
              >
                support@inboxhog.com
              </a>
              ) before your next renewal date. Cancellation stops all future renewals; your
              workspace remains active through the end of the current paid billing period.
            </p>
          </section>

          <section>
            <h2 className="font-editorial-serif text-2xl font-normal text-[#0B0D12]">
              3. Refund Eligibility &amp; Processing Time
            </h2>
            <ul className="mt-2.5 list-disc space-y-2 pl-5">
              <li>
                <strong className="font-semibold text-[#0B0D12]">
                  7-day first-time charge guarantee:
                </strong>{" "}
                If you are unsatisfied with InboxHog Cloud within 7 calendar days of your
                first paid charge, contact us for a full refund.
              </li>
              <li>
                <strong className="font-semibold text-[#0B0D12]">
                  Duplicate or erroneous charges:
                </strong>{" "}
                Accidental duplicate renewals or billing errors are refunded in full once
                verified.
              </li>
              <li>
                <strong className="font-semibold text-[#0B0D12]">
                  Non-refundable usage:
                </strong>{" "}
                Renewal cycles after 7 days are generally non-refundable once monthly quotas
                have been consumed, except where required by applicable law.
              </li>
              <li>
                <strong className="font-semibold text-[#0B0D12]">
                  Refund timeline:
                </strong>{" "}
                Approved refunds are issued back to your original payment method via
                Razorpay or Dodo Payments within{" "}
                <strong className="font-semibold text-[#0B0D12]">5–7 business days</strong>{" "}
                (exact posting time depends on your bank or card issuer).
              </li>
            </ul>
          </section>

          <section>
            <h2 className="font-editorial-serif text-2xl font-normal text-[#0B0D12]">
              4. How to Request a Refund
            </h2>
            <p className="mt-2.5">
              Email{" "}
              <a
                href="mailto:support@inboxhog.com"
                className="font-medium text-[#1D4ED8] hover:underline"
              >
                support@inboxhog.com
              </a>{" "}
              from your workspace email address with your invoice or payment transaction ID
              and a brief note explaining the request. We review all billing requests within
              24 business hours.
            </p>
          </section>

          <nav
            aria-label="Legal navigation"
            className="flex flex-wrap gap-x-5 gap-y-2 border-t border-[#E4E7EC] pt-6 text-sm text-[#475569]"
          >
            <Link href="/contact" className="font-medium text-[#1D4ED8] hover:underline">
              Contact support
            </Link>
            <Link href="/terms" className="hover:text-[#0B0D12]">
              Terms of Service
            </Link>
            <Link href="/privacy" className="hover:text-[#0B0D12]">
              Privacy Policy
            </Link>
            <Link href="/data-deletion" className="hover:text-[#0B0D12]">
              Data Deletion
            </Link>
          </nav>
        </div>
      </main>
    </div>
  );
}
