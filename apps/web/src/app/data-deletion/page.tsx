import type { Metadata } from "next";
import Link from "next/link";
import { InboxHogLogo } from "@/components/landing/InboxHogLogo";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";

export const metadata: Metadata = {
  title: "Data Deletion Instructions",
  description:
    "How to disconnect Instagram and delete your InboxHog workspace data immediately via Dashboard, Meta revocation callback, or email support.",
  alternates: {
    canonical: "/data-deletion",
  },
  openGraph: {
    type: "website",
    locale: "en_US",
    url: "https://inboxhog.com/data-deletion",
    siteName: "InboxHog",
    title: "Data Deletion Instructions — InboxHog",
    description:
      "Self-serve disconnect, Meta deletion callback status lookup, and email deletion requests for InboxHog Cloud.",
    images: [
      {
        url: "/brand/inboxhog-og.png",
        width: 1200,
        height: 630,
        alt: "InboxHog Data Deletion Instructions",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "Data Deletion Instructions — InboxHog",
    description:
      "Disconnect your Instagram account or permanently delete your InboxHog workspace data.",
    images: ["/brand/inboxhog-og.png"],
  },
};

const CODE_REGEX = /^ih_del_[0-9a-f]{16}$/;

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
  const params = await props.searchParams;
  const rawCode = typeof params.code === "string" ? params.code.trim() : "";
  const isValidCode = CODE_REGEX.test(rawCode);
  const status = isValidCode ? await lookupDeletionStatus(rawCode) : null;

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
        <p className="text-sm font-medium text-[#1D4ED8]">Meta Data Deletion Compliance</p>
        <h1 className="font-editorial-serif mt-2 text-[clamp(2.5rem,5vw,3.5rem)] font-normal leading-[1.06] tracking-[-0.025em] text-[#0B0D12]">
          Data Deletion <span className="italic text-[#1D4ED8]">Instructions</span>
        </h1>
        <p className="mt-4 text-base leading-relaxed text-[#475569]">
          InboxHog deletes your encrypted Instagram tokens, Playbooks, scheduled Reels,
          conversation messages, and captured leads using any of the three options below.
        </p>

        {rawCode ? (
          <div
            className={`mt-8 rounded-2xl border p-6 text-sm leading-relaxed ${
              status?.found
                ? "border-[#1D4ED8] bg-[#EFF6FF] text-[#0B0D12]"
                : "border-[#E4E7EC] bg-[#F7F8FA] text-[#0B0D12]"
            }`}
          >
            {status?.found ? (
              <>
                <p className="font-semibold text-[#1D4ED8]">Deletion Request Completed</p>
                <p className="mt-1.5 text-[#334155]">
                  Confirmation code{" "}
                  <code className="font-mono text-xs font-medium text-[#0B0D12]">
                    {rawCode}
                  </code>{" "}
                  was processed
                  {status.completedAt
                    ? ` on ${new Date(status.completedAt).toUTCString()}`
                    : ""}
                  . Any connected Instagram tokens, playbooks, scheduled posts, and
                  conversation messages have been removed. Lead records (if captured) are
                  unlinked and can be permanently removed on email request.
                </p>
              </>
            ) : (
              <>
                <p className="font-semibold text-[#0B0D12]">Confirmation Code Not Found</p>
                <p className="mt-1.5 text-[#475569]">
                  No completed deletion request matched that code. If you need assistance,
                  email{" "}
                  <a
                    href="mailto:support@inboxhog.com"
                    className="font-medium text-[#1D4ED8] hover:underline"
                  >
                    support@inboxhog.com
                  </a>
                  .
                </p>
              </>
            )}
          </div>
        ) : null}

        <div className="mt-10 space-y-5 text-[0.96875rem] leading-[1.7] text-[#475569]">
          <section className="rounded-2xl border border-[#E4E7EC] bg-white p-6">
            <h2 className="font-editorial-serif text-2xl font-normal text-[#0B0D12]">
              Option 1: Instant Self-Serve Disconnect
            </h2>
            <ol className="mt-3 list-decimal space-y-1.5 pl-5">
              <li>
                Sign in to InboxHog and open{" "}
                <strong className="font-semibold text-[#0B0D12]">
                  Dashboard → Accounts
                </strong>{" "}
                (or{" "}
                <strong className="font-semibold text-[#0B0D12]">
                  Settings
                </strong>
                ).
              </li>
              <li>
                Click <strong className="font-semibold text-[#0B0D12]">Disconnect</strong>{" "}
                next to the Instagram account you want to remove.
              </li>
              <li>
                Your encrypted Meta OAuth access token is purged immediately from our
                database and automations stop right away.
              </li>
            </ol>
          </section>

          <section className="rounded-2xl border border-[#E4E7EC] bg-white p-6">
            <h2 className="font-editorial-serif text-2xl font-normal text-[#0B0D12]">
              Option 2: Revoke from Instagram / Meta
            </h2>
            <ol className="mt-3 list-decimal space-y-1.5 pl-5">
              <li>
                Open Instagram →{" "}
                <strong className="font-semibold text-[#0B0D12]">
                  Settings → Website permissions → Apps and websites
                </strong>
                .
              </li>
              <li>
                Find <strong className="font-semibold text-[#0B0D12]">InboxHog</strong> and
                click <strong className="font-semibold text-[#0B0D12]">Remove</strong>.
              </li>
              <li>
                Meta sends a signed deletion callback to{" "}
                <code className="font-mono text-xs text-[#0B0D12]">
                  /api/meta/data-deletion
                </code>{" "}
                and provides a confirmation link to track completion on this page.
              </li>
            </ol>
          </section>

          <section className="rounded-2xl border border-[#E4E7EC] bg-[#F7F8FA] p-6">
            <h2 className="font-editorial-serif text-2xl font-normal text-[#0B0D12]">
              Option 3: Email Deletion Request
            </h2>
            <p className="mt-3">
              Email{" "}
              <a
                href="mailto:support@inboxhog.com"
                className="font-medium text-[#1D4ED8] hover:underline"
              >
                support@inboxhog.com
              </a>{" "}
              with the subject{" "}
              <strong className="font-semibold text-[#0B0D12]">
                &ldquo;Delete my InboxHog data&rdquo;
              </strong>{" "}
              and your connected Instagram handle (and workspace email). We permanently
              delete your encrypted tokens, messages, leads, and workspace records within
              7 business days.
            </p>
          </section>
        </div>

        <nav
          aria-label="Legal navigation"
          className="mt-10 flex flex-wrap gap-x-5 gap-y-2 border-t border-[#E4E7EC] pt-6 text-sm text-[#475569]"
        >
          <Link href="/privacy" className="hover:text-[#0B0D12]">
            Privacy Policy
          </Link>
          <Link href="/terms" className="hover:text-[#0B0D12]">
            Terms of Service
          </Link>
          <Link href="/refund" className="hover:text-[#0B0D12]">
            Refund Policy
          </Link>
          <Link href="/contact" className="font-medium text-[#1D4ED8] hover:underline">
            Contact Support
          </Link>
        </nav>
      </main>
    </div>
  );
}
