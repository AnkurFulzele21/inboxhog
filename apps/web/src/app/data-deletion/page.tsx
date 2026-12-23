import Link from "next/link";
import { InboxHogLogo } from "@/components/landing/InboxHogLogo";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";

export const metadata = {
  title: "Data Deletion Instructions — InboxHog",
  description: "How to delete your Instagram connection and InboxHog workspace data.",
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
        <p className="font-mono text-xs uppercase tracking-[0.12em] text-[#1E40AF]">
          Meta Data Deletion Compliance
        </p>
        <h1 className="font-display mt-2 text-4xl font-medium tracking-[-0.035em]">
          Data Deletion Instructions
        </h1>
        <p className="mt-4 text-base leading-relaxed text-[#475569]">
          InboxHog deletes your Instagram tokens, Playbooks, conversations, and captured
          leads upon request using any of the options below.
        </p>

        {rawCode ? (
          <div
            className={`mt-8 rounded-2xl border p-5 text-sm ${
              status?.found
                ? "border-emerald-200 bg-emerald-50 text-emerald-900"
                : "border-amber-200 bg-amber-50 text-amber-900"
            }`}
          >
            {status?.found ? (
              <>
                <p className="font-semibold">Deletion Request Completed</p>
                <p className="mt-1">
                  Confirmation code{" "}
                  <code className="font-mono text-xs">{rawCode}</code> was processed
                  {status.completedAt
                    ? ` on ${new Date(status.completedAt).toUTCString()}`
                    : ""}
                  . Any connected Instagram tokens, playbooks, scheduled posts, and
                  conversation messages have been removed. Lead records (if captured)
                  are unlinked and can be permanently removed on email request.
                </p>
              </>
            ) : (
              <>
                <p className="font-semibold">Confirmation Code Not Found</p>
                <p className="mt-1">
                  No completed deletion request matched that code. If you need help,
                  email{" "}
                  <a href="mailto:hello@inboxhog.com" className="underline">
                    hello@inboxhog.com
                  </a>
                  .
                </p>
              </>
            )}
          </div>
        ) : null}

        <div className="mt-10 space-y-6 text-[0.96875rem] leading-[1.7] text-[#334155]">
          <div className="rounded-2xl border border-[#E4E7EC] bg-[#F8FAFC] p-6">
            <h2 className="font-display text-lg font-semibold text-[#0B0D12]">
              Option 1: Revoke from Instagram / Meta
            </h2>
            <ol className="mt-2 list-decimal space-y-1.5 pl-5">
              <li>Open Instagram → <strong>Settings → Website permissions → Apps and websites</strong>.</li>
              <li>Find <strong>InboxHog</strong> and click <strong>Remove</strong>.</li>
              <li>Meta sends a signed deletion callback to <code className="font-mono text-xs">/api/meta/data-deletion</code>.</li>
            </ol>
          </div>

          <div className="rounded-2xl border border-[#E4E7EC] bg-[#F8FAFC] p-6">
            <h2 className="font-display text-lg font-semibold text-[#0B0D12]">
              Option 2: Email Deletion Request
            </h2>
            <p className="mt-2">
              Email{" "}
              <a href="mailto:hello@inboxhog.com" className="font-medium text-[#1D4ED8] underline">
                hello@inboxhog.com
              </a>{" "}
              with the subject <strong>&ldquo;Delete my InboxHog data&rdquo;</strong> and
              your connected Instagram handle. We permanently delete your encrypted tokens,
              messages, and workspace records within 7 business days.
            </p>
          </div>
        </div>
      </main>
    </div>
  );
}
