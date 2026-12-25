import type { Metadata } from "next";
import Link from "next/link";
import { LegalPageShell } from "@/components/legal/LegalPageShell";
import { getBusinessIdentity } from "@/lib/legal-entity";
import { buildLegalPageGraph, serializeJsonLd } from "@/lib/seo-schema";

export const metadata: Metadata = {
  title: "Cookie & Local Storage Policy",
  description:
    "Exact inventory of strictly necessary first-party cookies and local browser storage used by InboxHog Cloud. Zero advertising or cross-site tracking cookies.",
  alternates: { canonical: "/cookies" },
  openGraph: {
    type: "website",
    locale: "en_US",
    url: "https://inboxhog.com/cookies",
    siteName: "InboxHog",
    title: "Cookie & Local Storage Policy — InboxHog",
    description:
      "Strictly necessary authentication, CSRF, and bot-protection cookies only — zero ad trackers.",
    images: [{ url: "/brand/inboxhog-og.png", width: 1200, height: 630, alt: "InboxHog Cookie Policy" }],
  },
  twitter: {
    card: "summary_large_image",
    title: "Cookie & Local Storage Policy — InboxHog",
    description: "Strictly necessary cookies only — zero advertising trackers on InboxHog Cloud.",
    images: ["/brand/inboxhog-og.png"],
  },
};

const TOC = [
  { id: "summary", label: "1. Strictly necessary only" },
  { id: "cookie-table", label: "2. Cookies & storage inventory" },
  { id: "no-trackers", label: "3. What we never use" },
  { id: "manage", label: "4. Managing browser cookies" },
] as const;

export default function CookiesPage() {
  const biz = getBusinessIdentity();

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: serializeJsonLd(
            buildLegalPageGraph({
              name: "Cookie & Local Storage Policy",
              description:
                "Complete inventory of strictly necessary cookies and local storage used on inboxhog.com.",
              path: "/cookies",
            })
          ),
        }}
      />
      <LegalPageShell
        eyebrow="Cookies & Storage"
        title="Cookie & Local"
        italicTitle="Storage Policy"
        effectiveDate={biz.effectiveDate}
        summary="InboxHog uses strictly necessary first-party cookies and minimal browser storage required to keep you signed in, verify OAuth logins securely, and block automated login abuse. We do not use advertising cookies or cross-site tracking pixels."
        toc={TOC}
        activePath="/cookies"
      >
        <section id="summary" className="scroll-mt-24">
          <h2 className="font-editorial-serif text-2xl font-normal text-[#0B0D12]">
            1. Why Consent Banners Aren&apos;t Needed for Strictly Necessary Cookies
          </h2>
          <p className="mt-2.5">
            Under the EU ePrivacy Directive, UK PECR, GDPR, and India&apos;s DPDP Act
            2023, cookies strictly necessary to provide a service explicitly requested by
            the user (authentication, CSRF protection, session continuity, and bot
            prevention) do not require advertising consent. If InboxHog ever introduces
            non-essential analytics or marketing cookies, we will update this policy and
            obtain opt-in consent before loading them.
          </p>
        </section>

        <section id="cookie-table" className="scroll-mt-24">
          <h2 className="font-editorial-serif text-2xl font-normal text-[#0B0D12]">
            2. Cookies &amp; Browser Storage Inventory
          </h2>
          <div className="mt-4 overflow-x-auto rounded-2xl border border-[#E4E7EC]">
            <table className="w-full min-w-[600px] border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-[#E4E7EC] bg-[#F7F8FA] text-[#0B0D12]">
                  <th className="px-4 py-3 font-semibold">Name / Prefix</th>
                  <th className="px-4 py-3 font-semibold">Type &amp; Provider</th>
                  <th className="px-4 py-3 font-semibold">Purpose</th>
                  <th className="px-4 py-3 font-semibold">Duration</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E4E7EC] bg-white">
                <tr>
                  <td className="px-4 py-3 font-mono text-xs font-medium text-[#0B0D12]">
                    sb-*-auth-token
                  </td>
                  <td className="px-4 py-3">First-party cookie (Supabase Auth)</td>
                  <td className="px-4 py-3">Maintains your signed-in workspace session securely</td>
                  <td className="px-4 py-3 whitespace-nowrap">Session / up to 7d refresh</td>
                </tr>
                <tr>
                  <td className="px-4 py-3 font-mono text-xs font-medium text-[#0B0D12]">
                    inboxhog_meta_oauth_state
                  </td>
                  <td className="px-4 py-3">HttpOnly, SameSite=Lax cookie</td>
                  <td className="px-4 py-3">Signed CSRF state verification during Meta Login OAuth</td>
                  <td className="px-4 py-3 whitespace-nowrap">10 minutes</td>
                </tr>
                <tr>
                  <td className="px-4 py-3 font-mono text-xs font-medium text-[#0B0D12]">
                    cf_clearance / __cf_bm
                  </td>
                  <td className="px-4 py-3">Security cookie (Cloudflare)</td>
                  <td className="px-4 py-3">Bot mitigation, DDoS protection, and Turnstile challenge verification</td>
                  <td className="px-4 py-3 whitespace-nowrap">30 min – 24h</td>
                </tr>
                <tr>
                  <td className="px-4 py-3 font-mono text-xs font-medium text-[#0B0D12]">
                    UI preferences
                  </td>
                  <td className="px-4 py-3">LocalStorage (First-party)</td>
                  <td className="px-4 py-3">Remembers dashboard UI state (e.g., sidebar/view preferences)</td>
                  <td className="px-4 py-3 whitespace-nowrap">Until cleared</td>
                </tr>
                <tr>
                  <td className="px-4 py-3 font-mono text-xs font-medium text-[#0B0D12]">
                    DataFast &amp; PostHog
                  </td>
                  <td className="px-4 py-3">Cookieless / in-memory analytics</td>
                  <td className="px-4 py-3">Privacy-first funnel &amp; revenue attribution (session recording disabled, no cross-site ad tracking)</td>
                  <td className="px-4 py-3 whitespace-nowrap">Tab memory only</td>
                </tr>
              </tbody>
            </table>
          </div>
        </section>

        <section id="no-trackers" className="scroll-mt-24">
          <h2 className="font-editorial-serif text-2xl font-normal text-[#0B0D12]">
            3. What We Never Use
          </h2>
          <ul className="mt-2.5 list-disc space-y-1.5 pl-5">
            <li>No third-party advertising networks or retargeting pixels.</li>
            <li>No cross-site behavioral profiling or data-broker scripts.</li>
            <li>No browser fingerprinting for marketing purposes.</li>
            <li>No session-replay tools recording sensitive dashboard inputs or credentials.</li>
          </ul>
        </section>

        <section id="manage" className="scroll-mt-24">
          <h2 className="font-editorial-serif text-2xl font-normal text-[#0B0D12]">
            4. Managing or Deleting Cookies
          </h2>
          <p className="mt-2.5">
            You can inspect, block, or delete cookies anytime in your browser&apos;s
            privacy settings (Chrome, Safari, Firefox, Edge, Brave). Blocking strictly
            necessary cookies (especially{" "}
            <code className="rounded bg-[#F1F5F9] px-1.5 py-0.5 font-mono text-xs text-[#0B0D12]">
              sb-*-auth-token
            </code>{" "}
            or{" "}
            <code className="rounded bg-[#F1F5F9] px-1.5 py-0.5 font-mono text-xs text-[#0B0D12]">
              inboxhog_meta_oauth_state
            </code>
            ) will prevent you from staying signed in or completing Meta Login. For more
            detail on how we handle personal data, see our{" "}
            <Link href="/privacy" className="font-medium text-[#1D4ED8] hover:underline">
              Privacy Policy
            </Link>
            .
          </p>
        </section>
      </LegalPageShell>
    </>
  );
}
