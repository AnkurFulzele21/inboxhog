import Link from "next/link";
import { CheckCircle, WarningCircle, Plug } from "@phosphor-icons/react/dist/ssr";
import { getActiveWorkspaceContext } from "@/lib/supabase/workspace";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { DisconnectAccountButton } from "@/components/dashboard/DisconnectAccountButton";

const META_ERROR_MESSAGES: Record<string, string> = {
  forbidden: "Only workspace owners and admins can connect or disconnect Instagram accounts.",
  not_configured: "Meta Instagram app credentials or encryption key are not configured yet.",
  oauth_denied: "Instagram login was cancelled or denied before completion.",
  invalid_state: "Your Instagram login session expired or failed CSRF verification. Please try again.",
  account_linked_elsewhere: "That Instagram account is already connected to another InboxHog workspace.",
  save_failed: "Instagram login succeeded, but saving the encrypted token failed. Please retry.",
  exchange_failed: "Could not complete the Meta token exchange. Verify Redirect URI and Instagram Tester status.",
  invalid_account: "The requested Instagram account could not be found in this workspace.",
};

interface SocialAccountRow {
  id: string;
  channel: string;
  handle: string;
  avatar_url: string | null;
  token_expires_at: string | null;
  daily_dm_count: number;
  is_active: boolean;
  created_at: string;
}

export default async function SettingsPage(props: {
  searchParams: Promise<{
    meta_connected?: string;
    meta_disconnected?: string;
    meta_error?: string;
  }>;
}) {
  const searchParams = await props.searchParams;
  const { context } = await getActiveWorkspaceContext();
  const isAdmin = context?.role === "owner" || context?.role === "admin";

  let accounts: SocialAccountRow[] = [];
  if (context) {
    const supabase = await createSupabaseServerClient();
    const { data } = await supabase
      .from("social_accounts")
      .select(
        "id, channel, handle, avatar_url, token_expires_at, daily_dm_count, is_active, created_at"
      )
      .eq("workspace_id", context.workspaceId)
      .order("created_at", { ascending: false });
    accounts = (data ?? []) as SocialAccountRow[];
  }

  const connectedBanner = searchParams.meta_connected === "1";
  const disconnectedBanner = searchParams.meta_disconnected === "1";
  const mappedError =
    typeof searchParams.meta_error === "string"
      ? META_ERROR_MESSAGES[searchParams.meta_error] ?? null
      : null;
  const rawCap = Number(process.env.MAX_DAILY_DMS_PER_ACCOUNT || 200);
  const maxDailyDms =
    Number.isFinite(rawCap) && rawCap > 0 ? Math.floor(rawCap) : 200;

  return (
    <div>
      <p className="font-mono text-xs uppercase tracking-[0.12em] text-[#60A5FA]">
        Workspace &amp; Compliance
      </p>
      <h1 className="font-display mt-2 text-3xl font-medium tracking-[-0.03em] text-white">
        Settings
      </h1>
      <p className="mt-2 max-w-2xl text-sm leading-relaxed text-[#94A3B8]">
        Manage your workspace profile, Meta Instagram connection, and legal links.
      </p>

      {connectedBanner ? (
        <div className="mt-6 flex items-center gap-2.5 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-3 text-sm text-emerald-200">
          <CheckCircle className="h-4.5 w-4.5 shrink-0 text-emerald-400" weight="fill" />
          Instagram Professional account connected and encrypted with AES-256-GCM.
        </div>
      ) : null}

      {disconnectedBanner ? (
        <div className="mt-6 flex items-center gap-2.5 rounded-xl border border-white/15 bg-white/5 px-4 py-3 text-sm text-[#CBD5E1]">
          <CheckCircle className="h-4.5 w-4.5 shrink-0 text-[#94A3B8]" weight="fill" />
          Instagram account disconnected. Its encrypted token, linked Playbooks, scheduled posts, and conversation messages were removed.
        </div>
      ) : null}

      {mappedError ? (
        <div className="mt-6 flex items-center gap-2.5 rounded-xl border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-sm text-amber-200">
          <WarningCircle className="h-4.5 w-4.5 shrink-0 text-amber-400" weight="fill" />
          {mappedError}
        </div>
      ) : null}

      {/* Instagram Connection Card */}
      <div className="mt-8 rounded-2xl border border-white/10 bg-[#121620] p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h2 className="font-display text-lg font-medium text-white">
              Instagram Connection
            </h2>
            <p className="mt-1 text-xs text-[#94A3B8]">
              Uses official Meta Instagram API (Unified Login System User tokens never expire, or legacy 60-day Business Login tokens refreshed 14 days before expiry), encrypted at rest with AES-256-GCM.
            </p>
          </div>
          {isAdmin ? (
            <a
              href="/api/auth/meta/connect"
              className="inline-flex items-center gap-2 rounded-xl bg-[#1D4ED8] px-4 py-2.5 text-sm font-medium text-white hover:bg-[#1E40AF]"
            >
              <Plug className="h-4 w-4" weight="bold" />
              Connect Instagram Account
            </a>
          ) : null}
        </div>

        {accounts.length === 0 ? (
          <div className="mt-5 rounded-xl border border-dashed border-white/15 bg-[#0B0D12] px-5 py-6 text-center text-sm text-[#94A3B8]">
            No Instagram accounts connected yet. Connect a Creator or Business account added as an Instagram Tester in your Meta App.
          </div>
        ) : (
          <ul className="mt-5 space-y-3">
            {accounts.map((acct) => (
              <li
                key={acct.id}
                className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-white/10 bg-[#0B0D12] px-4 py-3.5"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="font-medium text-white">@{acct.handle}</span>
                    <span
                      className={`rounded-full px-2 py-0.5 font-mono text-[0.65rem] uppercase ${
                        acct.is_active
                          ? "bg-emerald-500/15 text-emerald-300"
                          : "bg-slate-500/20 text-slate-300"
                      }`}
                    >
                      {acct.is_active ? "Active" : "Paused"}
                    </span>
                  </div>
                  <p className="mt-1 font-mono text-xs text-[#64748B]">
                    DMs today: {acct.daily_dm_count} / {maxDailyDms}
                    {acct.token_expires_at
                      ? ` · Token expires ${new Date(acct.token_expires_at).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })}`
                      : " · Never expires (System User token)"}
                  </p>
                </div>

                {isAdmin ? (
                  <DisconnectAccountButton accountId={acct.id} handle={acct.handle} />
                ) : null}
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className="mt-6 grid gap-4 md:grid-cols-2">
        <div className="rounded-2xl border border-white/10 bg-[#121620] p-6">
          <p className="text-xs font-medium text-[#94A3B8]">Workspace</p>
          <p className="mt-1 text-base font-semibold text-white">
            {context?.workspaceName ?? "Pending migration"}
          </p>
          <p className="mt-1 font-mono text-xs text-[#64748B]">
            Role: {context?.role ?? "—"} · ID: {context?.workspaceId ?? "—"}
          </p>
        </div>

        <div className="rounded-2xl border border-white/10 bg-[#121620] p-6">
          <p className="text-xs font-medium text-[#94A3B8]">Mandatory Meta Legal URLs</p>
          <ul className="mt-2 space-y-1.5 text-sm text-[#60A5FA]">
            <li><Link href="/privacy" className="hover:underline">/privacy</Link></li>
            <li><Link href="/terms" className="hover:underline">/terms</Link></li>
            <li><Link href="/data-deletion" className="hover:underline">/data-deletion</Link></li>
          </ul>
        </div>
      </div>
    </div>
  );
}
