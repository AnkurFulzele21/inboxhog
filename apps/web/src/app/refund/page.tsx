import type { Metadata } from "next";
import Link from "next/link";
import { LegalPageShell } from "@/components/legal/LegalPageShell";
import { getBusinessIdentity } from "@/lib/legal-entity";
import { buildLegalPageGraph, serializeJsonLd } from "@/lib/seo-schema";

export const metadata: Metadata = {
  title: "Refund, Cancellation & Delivery Policy",
  description:
    "Instant digital SaaS delivery, 7-day no-card free trial, easy cancellation, and transparent 7-day refund policy for InboxHog Cloud (Buildkar Media, GSTIN 27AILPF1568M1ZU, Razorpay & Dodo Payments).",
  alternates: { canonical: "/refund" },
  openGraph: {
    type: "website",
    locale: "en_US",
    url: "https://inboxhog.com/refund",
    siteName: "InboxHog",
    title: "Refund, Cancellation & Delivery Policy — InboxHog",
    description:
      "Instant digital provisioning, easy cancellation, and 7-day first-time refund guarantee for InboxHog Cloud.",
    images: [{ url: "/brand/inboxhog-og.png", width: 1200, height: 630, alt: "InboxHog Refund & Cancellation Policy" }],
  },
  twitter: {
    card: "summary_large_image",
    title: "Refund, Cancellation & Delivery Policy — InboxHog",
    description: "Transparent refund eligibility and subscription cancellation policy for InboxHog Cloud.",
    images: ["/brand/inboxhog-og.png"],
  },
};

const TOC = [
  { id: "delivery", label: "1. Instant digital delivery" },
  { id: "trial-cancellation", label: "2. Trial & cancellation" },
  { id: "refund-eligibility", label: "3. Refund eligibility" },
  { id: "annual-plans", label: "4. Annual plans & upgrades" },
  { id: "disputes", label: "5. Disputes & chargebacks" },
  { id: "how-to-request", label: "6. How to request a refund" },
] as const;

export default function RefundPolicyPage() {
  const biz = getBusinessIdentity();

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: serializeJsonLd(
            buildLegalPageGraph({
              name: "Refund, Cancellation & Delivery Policy",
              description:
                "Digital delivery, cancellation, and refund terms for InboxHog Cloud subscriptions.",
              path: "/refund",
            })
          ),
        }}
      />
      <LegalPageShell
        eyebrow="Billing & Payments"
        title="Refund, Cancellation &"
        italicTitle="Delivery Policy"
        effectiveDate={biz.effectiveDate}
        summary={`This policy governs all paid InboxHog Cloud subscriptions operated by ${biz.legalName} (GSTIN ${biz.gstin}, ${biz.udyamId}, ${biz.city}, ${biz.state}, ${biz.country}) and processed via Dodo Payments (global Merchant of Record) or Razorpay (India · INR, UPI, and domestic cards). Self-hosted deployments under ${biz.license} are free forever.`}
        toc={TOC}
        activePath="/refund"
      >
        <section id="delivery" className="scroll-mt-24">
          <h2 className="font-editorial-serif text-2xl font-normal text-[#0B0D12]">
            1. Instant Digital Delivery (Shipping Policy)
          </h2>
          <p className="mt-2.5">
            InboxHog Cloud is a 100% digital Software-as-a-Service (SaaS) platform.{" "}
            <strong className="font-semibold text-[#0B0D12]">
              No physical goods are shipped.
            </strong>{" "}
            Upon payment confirmation (or activation of an eligible 7-day trial), paid
            plan quotas, AI Closer access, CLI/Remote MCP access, and workspace features
            are provisioned electronically to your account immediately — typically within
            seconds via cryptographically signed webhook verification. If access does not
            appear within 5 minutes, email{" "}
            <a
              href={`mailto:${biz.supportEmail}`}
              className="font-medium text-[#1D4ED8] hover:underline"
            >
              {biz.supportEmail}
            </a>{" "}
            with your payment reference.
          </p>
        </section>

        <section id="trial-cancellation" className="scroll-mt-24">
          <h2 className="font-editorial-serif text-2xl font-normal text-[#0B0D12]">
            2. Free Trial &amp; Subscription Cancellation
          </h2>
          <p className="mt-2.5">
            Eligible new workspaces may activate a one-time 7-day free trial on Starter or
            Pro with <strong className="font-semibold text-[#0B0D12]">no credit card required</strong>{" "}
            and <strong className="font-semibold text-[#0B0D12]">zero automatic charge</strong>{" "}
            when the trial ends. You can cancel any paid subscription anytime from{" "}
            <strong className="font-semibold text-[#0B0D12]">Dashboard → Billing</strong>{" "}
            (or by emailing {biz.supportEmail}) before your next renewal date.
            Cancellation takes effect at the end of your current paid billing period, stops
            all future recurring charges, and never carries hidden fees or cancellation
            penalties.
          </p>
        </section>

        <section id="refund-eligibility" className="scroll-mt-24">
          <h2 className="font-editorial-serif text-2xl font-normal text-[#0B0D12]">
            3. Refund Eligibility &amp; Processing Timeline
          </h2>
          <div className="mt-4 overflow-x-auto rounded-2xl border border-[#E4E7EC]">
            <table className="w-full min-w-[520px] border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-[#E4E7EC] bg-[#F7F8FA] text-[#0B0D12]">
                  <th className="px-4 py-3 font-semibold">Scenario</th>
                  <th className="px-4 py-3 font-semibold">Refund Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E4E7EC] bg-white">
                <tr>
                  <td className="px-4 py-3 font-medium text-[#0B0D12]">First paid charge (within 7 calendar days)</td>
                  <td className="px-4 py-3">Full 100% refund upon request</td>
                </tr>
                <tr>
                  <td className="px-4 py-3 font-medium text-[#0B0D12]">Duplicate or erroneous billing</td>
                  <td className="px-4 py-3">Full 100% refund once verified</td>
                </tr>
                <tr>
                  <td className="px-4 py-3 font-medium text-[#0B0D12]">Subsequent recurring renewals (monthly or annual)</td>
                  <td className="px-4 py-3">Non-refundable once quotas/period begin (except where required by law)</td>
                </tr>
                <tr>
                  <td className="px-4 py-3 font-medium text-[#0B0D12]">Suspension for spam / policy abuse</td>
                  <td className="px-4 py-3">Non-refundable due to breach of Terms / Acceptable Use</td>
                </tr>
              </tbody>
            </table>
          </div>
          <p className="mt-3">
            Approved refunds are credited back to your original payment method (card, UPI,
            or bank account) via Razorpay or Dodo Payments within{" "}
            <strong className="font-semibold text-[#0B0D12]">5–7 business days</strong>.
            Actual statement posting depends on your bank or card issuer.
          </p>
        </section>

        <section id="annual-plans" className="scroll-mt-24">
          <h2 className="font-editorial-serif text-2xl font-normal text-[#0B0D12]">
            4. Annual Plans, Upgrades &amp; Invoices
          </h2>
          <p className="mt-2.5">
            Annual subscriptions include a discounted rate (20% off monthly pricing) and
            qualify for the same 7-day full refund guarantee from the initial annual
            charge. You may upgrade or change plans anytime from{" "}
            <strong className="font-semibold text-[#0B0D12]">Dashboard → Billing</strong>.
          </p>
          <ul className="mt-3 list-disc space-y-1.5 pl-5">
            <li>
              <strong className="font-semibold text-[#0B0D12]">Dodo Payments (Global Merchant of Record):</strong>{" "}
              handles USD/international refund execution, VAT/sales tax adjustments, and
              automated tax invoices.
            </li>
            <li>
              <strong className="font-semibold text-[#0B0D12]">Razorpay (India INR / UPI / Cards):</strong>{" "}
              handles domestic INR/UPI refunds (typically 5–7 business days to original
              source) with GST-compliant receipts and credit notes issued by{" "}
              <strong className="font-semibold text-[#0B0D12]">
                {biz.legalName} (GSTIN {biz.gstin})
              </strong>
              .
            </li>
          </ul>
        </section>

        <section id="disputes" className="scroll-mt-24">
          <h2 className="font-editorial-serif text-2xl font-normal text-[#0B0D12]">
            5. Chargebacks &amp; Payment Disputes
          </h2>
          <p className="mt-2.5">
            If you notice an unexpected charge, please contact us at {biz.supportEmail} or{" "}
            <a href={biz.supportPhoneHref} className="font-medium text-[#0B0D12] hover:text-[#1D4ED8]">
              {biz.supportPhone}
            </a>{" "}
            before opening a bank chargeback — we respond within 24 business hours and
            resolve legitimate billing errors directly and much faster than card-network
            disputes.
          </p>
        </section>

        <section id="how-to-request" className="scroll-mt-24">
          <h2 className="font-editorial-serif text-2xl font-normal text-[#0B0D12]">
            6. How to Request a Refund
          </h2>
          <p className="mt-2.5">
            Email{" "}
            <a
              href={`mailto:${biz.supportEmail}`}
              className="font-medium text-[#1D4ED8] hover:underline"
            >
              {biz.supportEmail}
            </a>{" "}
            from your workspace email address with:
          </p>
          <ul className="mt-2.5 list-disc space-y-1 pl-5">
            <li>Your invoice number or Razorpay / Dodo Payments transaction ID</li>
            <li>The plan name and charge date</li>
            <li>A brief note on why you are requesting a refund</li>
          </ul>
          <p className="mt-3 text-sm">
            We acknowledge billing inquiries within{" "}
            <strong className="font-semibold text-[#0B0D12]">{biz.responseSla}</strong>{" "}
            ({biz.supportHours}). Need help first? Visit our{" "}
            <Link href="/contact" className="font-medium text-[#1D4ED8] hover:underline">
              Contact page
            </Link>
            .
          </p>
        </section>
      </LegalPageShell>
    </>
  );
}
