import type { Metadata } from "next";
import Link from "next/link";
import { LegalPageShell } from "@/components/legal/LegalPageShell";
import { getBusinessIdentity } from "@/lib/legal-entity";
import { buildLegalPageGraph, serializeJsonLd } from "@/lib/seo-schema";

export const metadata: Metadata = {
  title: "Security & Data Protection",
  description:
    "Encryption, PostgreSQL RLS tenant isolation, OAuth 2.1 + PKCE, HMAC-SHA256 webhooks, AI prompt-injection guardrails, and vulnerability disclosure for InboxHog Cloud.",
  alternates: { canonical: "/security" },
  openGraph: {
    type: "website",
    locale: "en_US",
    url: "https://inboxhog.com/security",
    siteName: "InboxHog",
    title: "Security & Data Protection — InboxHog",
    description:
      "Real implemented security controls protecting Instagram tokens, tenant data, and AI agents on InboxHog Cloud.",
    images: [{ url: "/brand/inboxhog-og.png", width: 1200, height: 630, alt: "InboxHog Security Overview" }],
  },
  twitter: {
    card: "summary_large_image",
    title: "Security & Data Protection — InboxHog",
    description: "AES-256-GCM encryption, RLS, OAuth 2.1 + PKCE, and responsible disclosure.",
    images: ["/brand/inboxhog-og.png"],
  },
};

const TOC = [
  { id: "encryption", label: "1. Encryption & secrets" },
  { id: "isolation", label: "2. Tenant isolation & auth" },
  { id: "webhooks-api", label: "3. Webhooks, CLI & MCP" },
  { id: "ai-safety", label: "4. AI safety guardrails" },
  { id: "infra", label: "5. Infrastructure & media" },
  { id: "disclosure", label: "6. Vulnerability disclosure" },
] as const;

export default function SecurityPage() {
  const biz = getBusinessIdentity();

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: serializeJsonLd(
            buildLegalPageGraph({
              name: "Security & Data Protection",
              description:
                "Technical and organizational security architecture of InboxHog Cloud.",
              path: "/security",
            })
          ),
        }}
      />
      <LegalPageShell
        eyebrow="Trust & Architecture"
        title="Security & Data"
        italicTitle="Protection"
        effectiveDate={biz.effectiveDate}
        summary={`InboxHog is open source under ${biz.license}, so you can audit every security control directly in our repository. Below are the technical and organizational safeguards active on InboxHog Cloud today.`}
        toc={TOC}
        activePath="/security"
      >
        <section id="encryption" className="scroll-mt-24">
          <h2 className="font-editorial-serif text-2xl font-normal text-[#0B0D12]">
            1. Encryption in Transit &amp; at Rest
          </h2>
          <ul className="mt-2.5 list-disc space-y-1.5 pl-5">
            <li>
              <strong className="font-semibold text-[#0B0D12]">TLS everywhere:</strong>{" "}
              All browser, API, CLI, Remote MCP, and webhook traffic is encrypted in
              transit over HTTPS/TLS via Cloudflare edge termination.
            </li>
            <li>
              <strong className="font-semibold text-[#0B0D12]">AES-256-GCM envelope encryption:</strong>{" "}
              Meta OAuth access tokens, optional bring-your-own LLM API keys, outbound
              webhook signing secrets, and self-hosted MCP proxy keys are encrypted at
              rest with AES-256-GCM using a 32-byte key stored strictly in server
              environment variables.
            </li>
            <li>
              <strong className="font-semibold text-[#0B0D12]">Hashed static API keys:</strong>{" "}
              Keys prefixed{" "}
              <code className="rounded bg-[#F1F5F9] px-1.5 py-0.5 font-mono text-xs text-[#0B0D12]">
                ih_live_
              </code>{" "}
              are shown once at creation and stored solely as SHA-256 digests so plaintext
              keys cannot be recovered from the database.
            </li>
          </ul>
        </section>

        <section id="isolation" className="scroll-mt-24">
          <h2 className="font-editorial-serif text-2xl font-normal text-[#0B0D12]">
            2. Multi-Tenant Isolation &amp; Authentication
          </h2>
          <ul className="mt-2.5 list-disc space-y-1.5 pl-5">
            <li>
              <strong className="font-semibold text-[#0B0D12]">PostgreSQL Row Level Security (RLS):</strong>{" "}
              Every tenant table enforces strict RLS policies scoped by{" "}
              <code className="rounded bg-[#F1F5F9] px-1.5 py-0.5 font-mono text-xs text-[#0B0D12]">
                workspace_id
              </code>{" "}
              and membership checks, preventing cross-workspace reads or mutations.
            </li>
            <li>
              <strong className="font-semibold text-[#0B0D12]">Cross-tenant account protection:</strong>{" "}
              Each Instagram Professional account ID can only be linked to one workspace at
              a time, preventing takeover attempts.
            </li>
            <li>
              <strong className="font-semibold text-[#0B0D12]">CSRF, OAuth cookies &amp; signed invites:</strong>{" "}
              Cookie-authenticated mutations enforce strict same-origin verification.
              Meta OAuth verifies a signed HttpOnly CSRF state cookie (
              <code className="font-mono text-xs text-[#0B0D12]">inboxhog_meta_oauth_state</code>),
              Google OAuth PKCE state is encrypted with AES-256-GCM inside{" "}
              <code className="font-mono text-xs text-[#0B0D12]">ih_google_oauth</code>,
              OAuth 2.1 agent return paths are preserved safely across multi-hop sign-in
              via the HMAC-SHA256 signed{" "}
              <code className="font-mono text-xs text-[#0B0D12]">ih_oauth_pending</code>{" "}
              cookie (15-minute TTL),
              and workspace team invitations use HMAC-SHA256 signed tokens with 7-day
              expiry.
            </li>
          </ul>
        </section>

        <section id="webhooks-api" className="scroll-mt-24">
          <h2 className="font-editorial-serif text-2xl font-normal text-[#0B0D12]">
            3. Webhook Verification, CLI &amp; Remote MCP
          </h2>
          <ul className="mt-2.5 list-disc space-y-1.5 pl-5">
            <li>
              <strong className="font-semibold text-[#0B0D12]">Constant-time HMAC-SHA256:</strong>{" "}
              Incoming Meta webhooks (<code className="font-mono text-xs text-[#0B0D12]">X-Hub-Signature-256</code>),
              data deletion <code className="font-mono text-xs text-[#0B0D12]">signed_request</code>{" "}
              payloads, QStash job deliveries, and Dodo/Razorpay billing webhooks are
              verified on raw request bytes in constant time.
            </li>
            <li>
              <strong className="font-semibold text-[#0B0D12]">OAuth 2.1 + PKCE:</strong>{" "}
              The <code className="font-mono text-xs text-[#0B0D12]">npx inboxhog</code> CLI
              and Remote MCP server (<code className="font-mono text-xs text-[#0B0D12]">/api/mcp</code>)
              use browser OAuth 2.1 with PKCE and scoped permissions — users never have to
              paste long-lived API keys into chat prompts.
            </li>
            <li>
              <strong className="font-semibold text-[#0B0D12]">SSRF &amp; CSV safety:</strong>{" "}
              Outbound webhook URLs must be public HTTPS (localhost/private IP ranges are
              blocked), and CSV lead exports neutralize spreadsheet formula prefixes.
            </li>
          </ul>
        </section>

        <section id="ai-safety" className="scroll-mt-24">
          <h2 className="font-editorial-serif text-2xl font-normal text-[#0B0D12]">
            4. AI Closer Prompt-Injection &amp; Link Guardrails
          </h2>
          <p className="mt-2.5">
            Untrusted inbound DM text and knowledge-base snippets are wrapped inside
            delimited tags with strict system instructions. Before any AI-generated DM can
            send, our deterministic guardrail engine validates: (1) every URL matches the
            workspace&apos;s explicit <strong className="font-semibold text-[#0B0D12]">Approved URL Whitelist</strong>,
            (2) Meta&apos;s 24-hour messaging window is open, and (3) the workspace is in
            Auto-Send mode with AI unpaused. Unauthorized links are automatically blocked
            into <strong className="font-semibold text-[#0B0D12]">Draft &amp; Approve</strong>{" "}
            and logged for review.
          </p>
        </section>

        <section id="infra" className="scroll-mt-24">
          <h2 className="font-editorial-serif text-2xl font-normal text-[#0B0D12]">
            5. Infrastructure, Edge Protection &amp; Media Cleanup
          </h2>
          <p className="mt-2.5">
            Production runs on dedicated Hostinger VPS compute inside hardened
            containers behind a zero-open-port Cloudflare Tunnel, protected by Cloudflare
            WAF and Turnstile bot checks on auth forms. Reel MP4 uploads and optional
            profile avatars are stored in Cloudflare R2 via short-lived presigned URLs;
            Reel MP4s are deleted immediately upon publish or cancel (backed by a 35-day
            R2 lifecycle rule). Audit logs record account connections, disconnections,
            setting updates, STOP/START opt-outs, in-dashboard feedback submissions,
            cancellations, token revocations, and deletion confirmations.
          </p>
        </section>

        <section id="disclosure" className="scroll-mt-24">
          <h2 className="font-editorial-serif text-2xl font-normal text-[#0B0D12]">
            6. Responsible Vulnerability Disclosure
          </h2>
          <p className="mt-2.5">
            If you discover a security vulnerability in InboxHog Cloud or our open-source
            codebase, please report it privately to{" "}
            <a
              href={`mailto:${biz.supportEmail}`}
              className="font-medium text-[#1D4ED8] hover:underline"
            >
              {biz.supportEmail}
            </a>{" "}
            with the subject <strong>&ldquo;Security Report&rdquo;</strong>, reproduction
            steps, and potential impact. Do not access, modify, or exfiltrate other
            users&apos; data. We acknowledge valid security reports within{" "}
            <strong className="font-semibold text-[#0B0D12]">{biz.responseSla}</strong>{" "}
            and prioritize remediation before public disclosure. Review our{" "}
            <Link href="/dpa" className="font-medium text-[#1D4ED8] hover:underline">
              Data Processing Addendum
            </Link>{" "}
            and{" "}
            <Link href="/privacy" className="font-medium text-[#1D4ED8] hover:underline">
              Privacy Policy
            </Link>{" "}
            for compliance details.
          </p>
        </section>
      </LegalPageShell>
    </>
  );
}
