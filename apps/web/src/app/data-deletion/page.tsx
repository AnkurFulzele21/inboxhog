import type { Metadata } from "next";
import Link from "next/link";
import { LegalPageShell } from "@/components/legal/LegalPageShell";
import { getBusinessIdentity } from "@/lib/legal-entity";
import { buildLegalPageGraph, serializeJsonLd } from "@/lib/seo-schema";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";

export const metadata: Metadata = {
  title: "Data Deletion Instructions",
  description:
    "How to disconnect Instagram, unsubscribe Meta webhooks, and permanently delete your InboxHog workspace data with live confirmation-code status lookup.",
  alternates: { canonical: "/data-deletion" },
  openGraph: {
    type: "website",
    locale: "en_US",
    url: "https://inboxhog.com/data-deletion",
    siteName: "InboxHog",
    title: "Data Deletion Instructions — InboxHog",
    description:
      "Self-serve disconnect, Meta deletion callback status lookup, and email erasure requests for InboxHog Cloud.",
    images: [{ url: "/brand/inboxhog-og.png", width: 1200, height: 630, alt: "InboxHog Data Deletion Instructions" }],
  },
  twitter: {
    card: "summary_large_image",
    title: "Data Deletion Instructions — InboxHog",
    description: "Disconnect your Instagram account or permanently delete your InboxHog workspace data.",
    images: ["/brand/inboxhog-og.png"],
  },
};

const CODE_REGEX = /^ih_del_[0-9a-f]{16}$/;

const TOC = [
  { id: "self-serve", label: "1. Instant disconnect" },
  { id: "meta-revoke", label: "2. Revoke in Instagram / Meta" },
  { id: "email-erasure", label: "3. Full workspace erasure" },
  { id: "scope-timeline", label: "4. Deletion scope & timeline" },
] as const;

async function lookupDeletionStatus(code: string): Promise<{
  found: boolean;
  completedAt: string | null;
}> {
  try {
    const admin = createSupabaseAdminClient();
    const { data } = await admin
      .from("webhook_events")
      .select("processed_at, payload")
      .eq("channel", "instagram")
      .eq("external_event_id", `deletion:${code}`)
      .eq("event_type", "data_deletion")
      .maybeSingle();

    if (!data) return { found: false, completedAt: null };
    return { found: true, completedAt: data.processed_at ?? null };
  } catch {
    return { found: false, completedAt: null };
  }
}

export default async function DataDeletionPage(props: {
  searchParams: Promise<{ code?: string }>;
}) {
  const biz = getBusinessIdentity();
  const params = await props.searchParams;
  const rawCode = typeof params.code === "string" ? params.code.trim() : "";
  const isValidCode = CODE_REGEX.test(rawCode);
  const status = isValidCode ? await lookupDeletionStatus(rawCode) : null;

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: serializeJsonLd(
            buildLegalPageGraph({
              name: "Data Deletion Instructions",
              description:
                "Meta Data Deletion callback instructions and live status lookup for InboxHog Cloud.",
              path: "/data-deletion",
            })
          ),
        }}
      />
      <LegalPageShell
        eyebrow="Meta Data Deletion Compliance"
        title="Data Deletion"
        italicTitle="Instructions"
        effectiveDate={biz.effectiveDate}
        summary="InboxHog deletes your encrypted Instagram OAuth tokens, webhook subscriptions, Automations, scheduled Reels, conversation threads, and captured leads using any of the three methods below."
        toc={TOC}
        activePath="/data-deletion"
      >
        {rawCode ? (
          <div
            className={`rounded-2xl border p-6 text-sm leading-relaxed ${
              status?.found
                ? "border-[#1D4ED8] bg-[#EFF6FF] text-[#0B0D12]"
                : "border-[#E4E7EC] bg-[#F7F8FA] text-[#0B0D12]"
            }`}
          >
            {status?.found ? (
              <>
                <p className="font-semibold text-[#1D4ED8]">
                  Deletion Request Completed
                </p>
                <p className="mt-1.5 text-[#334155]">
                  Confirmation code{" "}
                  <code className="font-mono text-xs font-medium text-[#0B0D12]">
                    {rawCode}
                  </code>{" "}
                  was processed
                  {status.completedAt
                    ? ` on ${new Date(status.completedAt).toUTCString()}`
                    : ""}
                  . Any connected Instagram tokens, app webhook subscriptions,
                  Automations, scheduled posts, and conversation messages matching your
                  Meta ID have been removed.
                </p>
              </>
            ) : (
              <>
                <p className="font-semibold text-[#0B0D12]">
                  Confirmation Code Not Found
                </p>
                <p className="mt-1.5 text-[#475569]">
                  No completed deletion request matched that code. If you need assistance,
                  email{" "}
                  <a
                    href={`mailto:${biz.supportEmail}`}
                    className="font-medium text-[#1D4ED8] hover:underline"
                  >
                    {biz.supportEmail}
                  </a>
                  .
                </p>
              </>
            )}
          </div>
        ) : null}

        <section
          id="self-serve"
          className="scroll-mt-24 rounded-2xl border border-[#E4E7EC] bg-white p-6"
        >
          <h2 className="font-editorial-serif text-2xl font-normal text-[#0B0D12]">
            1. Instant Self-Serve Disconnect
          </h2>
          <ol className="mt-3 list-decimal space-y-1.5 pl-5">
            <li>
              Sign in to InboxHog and open{" "}
              <strong className="font-semibold text-[#0B0D12]">
                Dashboard → Accounts
              </strong>.
            </li>
            <li>
              Click <strong className="font-semibold text-[#0B0D12]">Disconnect</strong>{" "}
              next to the Instagram account you want to remove and confirm.
            </li>
            <li>
              InboxHog calls{" "}
              <code className="rounded bg-[#F1F5F9] px-1.5 py-0.5 font-mono text-xs text-[#0B0D12]">
                DELETE /&#123;ig_account_id&#125;/subscribed_apps
              </code>{" "}
              to unsubscribe webhooks, purges your encrypted token immediately, and stops
              all automations.
            </li>
          </ol>
        </section>

        <section
          id="meta-revoke"
          className="scroll-mt-24 rounded-2xl border border-[#E4E7EC] bg-white p-6"
        >
          <h2 className="font-editorial-serif text-2xl font-normal text-[#0B0D12]">
            2. Revoke from Instagram / Meta
          </h2>
          <ol className="mt-3 list-decimal space-y-1.5 pl-5">
            <li>
              Open Instagram →{" "}
              <strong className="font-semibold text-[#0B0D12]">
                Settings → Website permissions → Apps and websites
              </strong>{" "}
              (or Facebook → Business Integrations for Unified Login).
            </li>
            <li>
              Find <strong className="font-semibold text-[#0B0D12]">InboxHog</strong> and
              click <strong className="font-semibold text-[#0B0D12]">Remove</strong>.
            </li>
            <li>
              Meta sends a signed HMAC-SHA256{" "}
              <code className="rounded bg-[#F1F5F9] px-1.5 py-0.5 font-mono text-xs text-[#0B0D12]">
                signed_request
              </code>{" "}
              to{" "}
              <code className="rounded bg-[#F1F5F9] px-1.5 py-0.5 font-mono text-xs text-[#0B0D12]">
                /api/meta/data-deletion
              </code>
              . Our endpoint matches both your Instagram account ID and Unified Login
              app-scoped Meta user ID, deletes linked account data immediately, and
              returns a live confirmation link on this page.
            </li>
          </ol>
        </section>

        <section
          id="email-erasure"
          className="scroll-mt-24 rounded-2xl border border-[#E4E7EC] bg-[#F7F8FA] p-6"
        >
          <h2 className="font-editorial-serif text-2xl font-normal text-[#0B0D12]">
            3. Full Workspace &amp; Lead Erasure by Email
          </h2>
          <p className="mt-3">
            Email{" "}
            <a
              href={`mailto:${biz.supportEmail}`}
              className="font-medium text-[#1D4ED8] hover:underline"
            >
              {biz.supportEmail}
            </a>{" "}
            with the subject{" "}
            <strong className="font-semibold text-[#0B0D12]">
              &ldquo;Delete my InboxHog data&rdquo;
            </strong>{" "}
            including your workspace email and connected Instagram handle. After verifying
            ownership, we permanently delete your workspace record, captured CRM leads,
            knowledge sources, API keys, and logs within{" "}
            <strong className="font-semibold text-[#0B0D12]">7 business days</strong>.
          </p>
        </section>

        <section id="scope-timeline" className="scroll-mt-24">
          <h2 className="font-editorial-serif text-2xl font-normal text-[#0B0D12]">
            4. Deletion Scope &amp; Timeline
          </h2>
          <div className="mt-4 overflow-x-auto rounded-2xl border border-[#E4E7EC]">
            <table className="w-full min-w-[540px] border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-[#E4E7EC] bg-[#F7F8FA] text-[#0B0D12]">
                  <th className="px-4 py-3 font-semibold">Record Type</th>
                  <th className="px-4 py-3 font-semibold">Removal Time</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E4E7EC] bg-white">
                <tr>
                  <td className="px-4 py-3 font-medium text-[#0B0D12]">Encrypted Meta OAuth tokens</td>
                  <td className="px-4 py-3">Immediate (Disconnect or Meta callback)</td>
                </tr>
                <tr>
                  <td className="px-4 py-3 font-medium text-[#0B0D12]">Meta webhook subscription</td>
                  <td className="px-4 py-3">Immediate best-effort unsubscribe via DELETE /subscribed_apps</td>
                </tr>
                <tr>
                  <td className="px-4 py-3 font-medium text-[#0B0D12]">Automations, scheduled posts &amp; DM threads</td>
                  <td className="px-4 py-3">Immediate cascade delete on account removal</td>
                </tr>
                <tr>
                  <td className="px-4 py-3 font-medium text-[#0B0D12]">Pending/published Reel MP4s (R2)</td>
                  <td className="px-4 py-3">Deleted immediately on publish or cancel (35-day R2 lifecycle safety rule)</td>
                </tr>
                <tr>
                  <td className="px-4 py-3 font-medium text-[#0B0D12]">Optional profile avatars (R2)</td>
                  <td className="px-4 py-3">Deleted on replacement or within 7 business days of workspace erasure</td>
                </tr>
                <tr>
                  <td className="px-4 py-3 font-medium text-[#0B0D12]">Team invitations, feedback logs &amp; OAuth/MCP grants</td>
                  <td className="px-4 py-3">OAuth/API keys revocable immediately; invites &amp; logs purged with workspace erasure</td>
                </tr>
                <tr>
                  <td className="px-4 py-3 font-medium text-[#0B0D12]">Workspace profile &amp; CRM leads</td>
                  <td className="px-4 py-3">Within 7 business days of verified email request</td>
                </tr>
                <tr>
                  <td className="px-4 py-3 font-medium text-[#0B0D12]">Tax invoices (if paid)</td>
                  <td className="px-4 py-3">Retained solely as required by applicable tax law</td>
                </tr>
              </tbody>
            </table>
          </div>
          <p className="mt-3 text-sm">
            Review our full{" "}
            <Link href="/privacy" className="font-medium text-[#1D4ED8] hover:underline">
              Privacy Policy
            </Link>{" "}
            for regional rights under GDPR, CCPA/CPRA, and India&apos;s DPDP Act 2023.
          </p>
        </section>
      </LegalPageShell>
    </>
  );
}
