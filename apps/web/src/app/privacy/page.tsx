import Link from "next/link";
import { InboxHogLogo } from "@/components/landing/InboxHogLogo";

export const metadata = {
  title: "Privacy Policy — InboxHog",
  description: "How InboxHog collects, encrypts, uses, and deletes Instagram and workspace data.",
};

export default function PrivacyPage() {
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
          Effective: December 2026
        </p>
        <h1 className="font-display mt-2 text-4xl font-medium tracking-[-0.035em]">
          Privacy Policy
        </h1>
        <p className="mt-4 text-base leading-relaxed text-[#475569]">
          InboxHog is an open-source (GNU AGPL-3.0) Instagram Reel publishing and DM
          automation platform built on the official Meta Instagram Graph API.
        </p>

        <div className="mt-10 space-y-8 text-[0.96875rem] leading-[1.7] text-[#334155]">
          <section>
            <h2 className="font-display text-xl font-semibold text-[#0B0D12]">
              1. Data We Collect
            </h2>
            <p className="mt-2">
              When you sign in or connect a Professional Instagram account, we store your
              account email, workspace metadata, Instagram account ID/handle, OAuth access
              tokens, Playbooks, scheduled Reel metadata, incoming comment/DM webhooks, and
              leads captured inside your workspace.
            </p>
          </section>

          <section>
            <h2 className="font-display text-xl font-semibold text-[#0B0D12]">
              2. How We Protect Tokens &amp; Tenant Data
            </h2>
            <p className="mt-2">
              All Meta OAuth tokens and optional bring-your-own LLM API keys are encrypted
              at rest with AES-256-GCM before storage. Every tenant table in Postgres is
              isolated by strict Row Level Security (RLS) scoped to your workspace ID.
              Incoming webhooks are verified using constant-time HMAC-SHA256 signatures.
            </p>
          </section>

          <section>
            <h2 className="font-display text-xl font-semibold text-[#0B0D12]">
              3. How We Use Your Data
            </h2>
            <p className="mt-2">
              We use Instagram data strictly to execute automations you explicitly configure:
              publishing scheduled Reels, replying to comments, drafting or sending DMs
              inside Meta&apos;s 24-hour messaging window, and saving leads inside your own
              CRM. We never sell your data or train shared models on your private DMs.
            </p>
          </section>

          <section>
            <h2 className="font-display text-xl font-semibold text-[#0B0D12]">
              4. Retention &amp; Deletion
            </h2>
            <p className="mt-2">
              You may disconnect your Instagram account or delete your workspace data at
              any time. For step-by-step instructions and automated Meta callback deletion,
              visit our{" "}
              <Link href="/data-deletion" className="font-medium text-[#1D4ED8] underline">
                Data Deletion Instructions
              </Link>
              .
            </p>
          </section>

          <section>
            <h2 className="font-display text-xl font-semibold text-[#0B0D12]">
              5. Contact
            </h2>
            <p className="mt-2">
              For privacy requests, email{" "}
              <a href="mailto:hello@inboxhog.com" className="font-medium text-[#1D4ED8] underline">
                hello@inboxhog.com
              </a>
              .
            </p>
          </section>
        </div>
      </main>
    </div>
  );
}
