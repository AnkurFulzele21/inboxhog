import type { Metadata } from "next";
import Link from "next/link";
import { LegalPageShell } from "@/components/legal/LegalPageShell";
import { getBusinessIdentity } from "@/lib/legal-entity";
import { buildLegalPageGraph, serializeJsonLd } from "@/lib/seo-schema";

export const metadata: Metadata = {
  title: "Cookie & Local Storage Policy",
  description:
    "Exact inventory of essential first-party cookies, browser storage keys, cookieless PostHog analytics, and first-party DataFast attribution on InboxHog Cloud. Zero ad trackers.",
  alternates: { canonical: "/cookies" },
  openGraph: {
    type: "website",
    locale: "en_US",
    url: "https://inboxhog.com/cookies",
    siteName: "InboxHog",
    title: "Cookie & Local Storage Policy — InboxHog",
    description:
      "Essential auth/OAuth/workspace cookies, cookieless PostHog, and privacy-first DataFast attribution — zero ad trackers.",
    images: [{ url: "/brand/inboxhog-og.png", width: 1200, height: 630, alt: "InboxHog Cookie Policy" }],
  },
  twitter: {
    card: "summary_large_image",
    title: "Cookie & Local Storage Policy — InboxHog",
    description: "Exact cookies, localStorage, and sessionStorage inventory for InboxHog Cloud.",
    images: ["/brand/inboxhog-og.png"],
  },
};

const TOC = [
  { id: "summary", label: "1. Cookie categories" },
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
                "Complete inventory of cookies, localStorage, and sessionStorage used on inboxhog.com.",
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
        summary="InboxHog uses essential first-party cookies for sign-in, OAuth security, and workspace/account selection, minimal browser storage for onboarding and checkout recovery, cookieless in-memory PostHog analytics, and a first-party DataFast revenue-attribution cookie when enabled. We never use third-party advertising cookies or cross-site tracking pixels."
        toc={TOC}
        activePath="/cookies"
      >
        <section id="summary" className="scroll-mt-24">
          <h2 className="font-editorial-serif text-2xl font-normal text-[#0B0D12]">
            1. Cookie &amp; Analytics Categories
          </h2>
          <ul className="mt-2.5 list-disc space-y-1.5 pl-5">
            <li>
              <strong className="font-semibold text-[#0B0D12]">Strictly necessary / functional cookies:</strong>{" "}
              Required for authentication, OAuth CSRF/PKCE protection, bot mitigation, and
              remembering your active workspace and selected Instagram account inside the
              dashboard. Under EU ePrivacy/UK PECR/GDPR and India&apos;s DPDP Act 2023,
              strictly necessary cookies do not require advertising consent.
            </li>
            <li>
              <strong className="font-semibold text-[#0B0D12]">Cookieless product analytics (PostHog):</strong>{" "}
              Configured strictly in memory (<code className="font-mono text-xs">persistence: &quot;memory&quot;</code>)
              with session recording disabled — sets zero browser cookies or persistent
              localStorage identifiers.
            </li>
            <li>
              <strong className="font-semibold text-[#0B0D12]">Privacy-first attribution (DataFast):</strong>{" "}
              When enabled, sets a first-party <code className="font-mono text-xs">datafast_visitor_id</code>{" "}
              cookie solely to attribute signups and paid subscriptions back to our own
              pages and campaigns. Never shared with ad networks or used for cross-site
              retargeting.
            </li>
          </ul>
        </section>

        <section id="cookie-table" className="scroll-mt-24">
          <h2 className="font-editorial-serif text-2xl font-normal text-[#0B0D12]">
            2. Cookies &amp; Browser Storage Inventory
          </h2>
          <div className="mt-4 overflow-x-auto rounded-2xl border border-[#E4E7EC]">
            <table className="w-full min-w-[640px] border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-[#E4E7EC] bg-[#F7F8FA] text-[#0B0D12]">
                  <th className="px-4 py-3 font-semibold">Name / Prefix</th>
                  <th className="px-4 py-3 font-semibold">Type &amp; Attributes</th>
                  <th className="px-4 py-3 font-semibold">Purpose</th>
                  <th className="px-4 py-3 font-semibold">Duration</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E4E7EC] bg-white">
                <tr>
                  <td className="px-4 py-3 font-mono text-xs font-medium text-[#0B0D12]">
                    sb-*-auth-token* &amp; sb-*-auth-token-code-verifier
                  </td>
                  <td className="px-4 py-3">First-party cookie (Supabase Auth)</td>
                  <td className="px-4 py-3">Maintains signed-in workspace session (including chunked tokens) and PKCE verifier</td>
                  <td className="px-4 py-3 whitespace-nowrap">Session / up to 7d refresh</td>
                </tr>
                <tr>
                  <td className="px-4 py-3 font-mono text-xs font-medium text-[#0B0D12]">
                    ih_google_oauth
                  </td>
                  <td className="px-4 py-3">HttpOnly, SameSite=Lax, Secure (path=/api/auth/google)</td>
                  <td className="px-4 py-3">AES-256-GCM encrypted Google OAuth PKCE &amp; CSRF state during Sign in with Google</td>
                  <td className="px-4 py-3 whitespace-nowrap">10 minutes</td>
                </tr>
                <tr>
                  <td className="px-4 py-3 font-mono text-xs font-medium text-[#0B0D12]">
                    ih_oauth_pending
                  </td>
                  <td className="px-4 py-3">HttpOnly, SameSite=Lax, Secure (path=/)</td>
                  <td className="px-4 py-3">HMAC-SHA256 signed backup preserving an OAuth 2.1 agent return path across login, trial, and Meta Login hops</td>
                  <td className="px-4 py-3 whitespace-nowrap">15 minutes</td>
                </tr>
                <tr>
                  <td className="px-4 py-3 font-mono text-xs font-medium text-[#0B0D12]">
                    inboxhog_meta_oauth_state
                  </td>
                  <td className="px-4 py-3">HttpOnly, SameSite=Lax, Secure</td>
                  <td className="px-4 py-3">Signed CSRF state verification during Meta Login OAuth</td>
                  <td className="px-4 py-3 whitespace-nowrap">10 minutes</td>
                </tr>
                <tr>
                  <td className="px-4 py-3 font-mono text-xs font-medium text-[#0B0D12]">
                    inboxhog_workspace_id
                  </td>
                  <td className="px-4 py-3">HttpOnly, SameSite=Lax, Secure</td>
                  <td className="px-4 py-3">Remembers your active workspace across dashboard routes</td>
                  <td className="px-4 py-3 whitespace-nowrap">30 days</td>
                </tr>
                <tr>
                  <td className="px-4 py-3 font-mono text-xs font-medium text-[#0B0D12]">
                    inboxhog_account_id
                  </td>
                  <td className="px-4 py-3">HttpOnly, SameSite=Lax, Secure</td>
                  <td className="px-4 py-3">Remembers your selected Instagram account filter (or All accounts)</td>
                  <td className="px-4 py-3 whitespace-nowrap">30 days</td>
                </tr>
                <tr>
                  <td className="px-4 py-3 font-mono text-xs font-medium text-[#0B0D12]">
                    cf_clearance / __cf_bm
                  </td>
                  <td className="px-4 py-3">Security cookie (Cloudflare)</td>
                  <td className="px-4 py-3">Bot mitigation, DDoS protection, and Turnstile verification</td>
                  <td className="px-4 py-3 whitespace-nowrap">30 min – 24h</td>
                </tr>
                <tr>
                  <td className="px-4 py-3 font-mono text-xs font-medium text-[#0B0D12]">
                    datafast_visitor_id
                  </td>
                  <td className="px-4 py-3">First-party attribution cookie (DataFast)</td>
                  <td className="px-4 py-3">Read server-side during trial/checkout to attribute revenue (when enabled); zero cross-site ad tracking</td>
                  <td className="px-4 py-3 whitespace-nowrap">Per DataFast default</td>
                </tr>
                <tr>
                  <td className="px-4 py-3 font-mono text-xs font-medium text-[#0B0D12]">
                    inboxhog_pending_welcome, inboxhog_welcomed_v1
                  </td>
                  <td className="px-4 py-3">localStorage (First-party)</td>
                  <td className="px-4 py-3">Shows the one-time welcome celebration once after completing onboarding</td>
                  <td className="px-4 py-3 whitespace-nowrap">Until cleared</td>
                </tr>
                <tr>
                  <td className="px-4 py-3 font-mono text-xs font-medium text-[#0B0D12]">
                    ih_checkout_attempt
                  </td>
                  <td className="px-4 py-3">sessionStorage (First-party)</td>
                  <td className="px-4 py-3">Detects aborted/back-button checkout exits so buttons reset cleanly and notify the user</td>
                  <td className="px-4 py-3 whitespace-nowrap">Current browser tab</td>
                </tr>
                <tr>
                  <td className="px-4 py-3 font-mono text-xs font-medium text-[#0B0D12]">
                    PostHog
                  </td>
                  <td className="px-4 py-3">In-memory only (no cookies)</td>
                  <td className="px-4 py-3">Privacy-first product funnel events with <code className="font-mono text-xs">persistence: &quot;memory&quot;</code> and session recording disabled</td>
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
            privacy settings (Chrome, Safari, Firefox, Edge, Brave). Blocking essential
            cookies — especially{" "}
            <code className="rounded bg-[#F1F5F9] px-1.5 py-0.5 font-mono text-xs text-[#0B0D12]">sb-*-auth-token*</code>,{" "}
            <code className="rounded bg-[#F1F5F9] px-1.5 py-0.5 font-mono text-xs text-[#0B0D12]">ih_google_oauth</code>,{" "}
            <code className="rounded bg-[#F1F5F9] px-1.5 py-0.5 font-mono text-xs text-[#0B0D12]">ih_oauth_pending</code>,{" "}
            <code className="rounded bg-[#F1F5F9] px-1.5 py-0.5 font-mono text-xs text-[#0B0D12]">inboxhog_meta_oauth_state</code>,{" "}
            <code className="rounded bg-[#F1F5F9] px-1.5 py-0.5 font-mono text-xs text-[#0B0D12]">inboxhog_workspace_id</code>, or{" "}
            <code className="rounded bg-[#F1F5F9] px-1.5 py-0.5 font-mono text-xs text-[#0B0D12]">inboxhog_account_id</code>{" "}
            — will disrupt sign-in, OAuth pairing, or account switching. Clearing or
            blocking{" "}
            <code className="rounded bg-[#F1F5F9] px-1.5 py-0.5 font-mono text-xs text-[#0B0D12]">datafast_visitor_id</code>{" "}
            will not affect product functionality. For more detail, see our{" "}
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
