import { getActiveWorkspaceContext } from "@/lib/supabase/workspace";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getMaxDailyDms, getMaxHourlyDms } from "@/lib/dm-rate-limit";
import {
  AccountsManagerClient,
  type ManagedAccountRow,
} from "@/components/dashboard/AccountsManagerClient";

const META_ERROR_MESSAGES: Record<string, string> = {
  account_linked_elsewhere:
    "This Instagram account is currently connected to another InboxHog workspace. Remove it there first, then try connecting here again.",
  oauth_denied:
    "Instagram connection was cancelled before completion. Click Add Instagram account whenever you're ready.",
  account_limit_reached:
    "Your current plan has reached its Instagram account limit. Upgrade in Billing or remove an existing account.",
  forbidden:
    "Only workspace owners and admins can connect or disconnect Instagram accounts.",
};

export default async function AccountsPage(props: {
  searchParams: Promise<{ meta_connected?: string; meta_error?: string }>;
}) {
  const searchParams = await props.searchParams;
  const { context } = await getActiveWorkspaceContext();
  const initialNotice =
    searchParams.meta_connected === "1"
      ? "Instagram account connected and ready."
      : null;
  const initialError =
    typeof searchParams.meta_error === "string"
      ? META_ERROR_MESSAGES[searchParams.meta_error] ??
        "We couldn't finish connecting Instagram. Please click Add Instagram account to try again."
      : null;

  let accounts: ManagedAccountRow[] = [];
  let totalLeads = 0;
  let migrationRequired = false;
  const maxHourlyDms = getMaxHourlyDms();
  const maxDailyDms = getMaxDailyDms();

  if (context) {
    const supabase = await createSupabaseServerClient();

    const fullAcct = await supabase
      .from("social_accounts")
      .select(
        "id, channel, handle, is_active, is_pinned, is_hidden, daily_dm_count, hourly_dm_count, meta_usage_pct, circuit_breaker_until, circuit_breaker_reason, needs_reconnect, token_expires_at"
      )
      .eq("workspace_id", context.workspaceId)
      .order("is_pinned", { ascending: false })
      .order("created_at", { ascending: false });

    let rawAccts: Array<{
      id: string;
      channel: string;
      handle: string;
      is_active: boolean;
      is_pinned?: boolean;
      is_hidden?: boolean;
      daily_dm_count: number;
      hourly_dm_count?: number;
      meta_usage_pct?: number;
      circuit_breaker_until?: string | null;
      circuit_breaker_reason?: string | null;
      needs_reconnect?: boolean;
      token_expires_at: string | null;
    }> = [];

    if (fullAcct.error) {
      if (
        fullAcct.error.code === "42703" ||
        fullAcct.error.code === "PGRST204"
      ) {
        migrationRequired = true;
      }
      const baseAcct = await supabase
        .from("social_accounts")
        .select("id, channel, handle, is_active, daily_dm_count, token_expires_at")
        .eq("workspace_id", context.workspaceId)
        .order("created_at", { ascending: false });
      rawAccts = baseAcct.data ?? [];
    } else {
      rawAccts = fullAcct.data ?? [];
    }

    const [countEntries, leadRes] = await Promise.all([
      Promise.all(
        rawAccts.map(async (a) => {
          const res = await supabase
            .from("conversations")
            .select("id", { count: "exact", head: true })
            .eq("workspace_id", context.workspaceId)
            .eq("social_account_id", a.id);
          return [a.id, res.count ?? 0] as const;
        })
      ),
      supabase
        .from("leads")
        .select("id", { count: "exact", head: true })
        .eq("workspace_id", context.workspaceId),
    ]);

    const chatCounts: Record<string, number> = Object.fromEntries(countEntries);

    accounts = rawAccts.map((a) => ({
      id: a.id,
      channel: a.channel,
      handle: a.handle,
      is_active: a.is_active,
      is_pinned: Boolean(a.is_pinned),
      is_hidden: Boolean(a.is_hidden),
      daily_dm_count: a.daily_dm_count ?? 0,
      hourly_dm_count: a.hourly_dm_count ?? 0,
      meta_usage_pct: a.meta_usage_pct ?? 0,
      circuit_breaker_until: a.circuit_breaker_until ?? null,
      circuit_breaker_reason: a.circuit_breaker_reason ?? null,
      needs_reconnect: Boolean(a.needs_reconnect),
      chat_count: chatCounts[a.id] ?? 0,
      token_expires_at: a.token_expires_at,
    }));
    totalLeads = leadRes.count ?? 0;
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-[clamp(1.7rem,2.8vw,2.15rem)] font-semibold tracking-[-0.03em] text-[#0B0D12]">
          Connected{" "}
          <span className="font-editorial-serif font-normal italic text-[#1D4ED8]">
            accounts
          </span>
        </h1>
        <p className="mt-1 max-w-2xl text-sm text-[#525866]">
          Manage your Instagram Creator &amp; Business connections, rate-limit health, and token safety from one place.
        </p>
      </div>

      <AccountsManagerClient
        initialAccounts={accounts}
        plan={context?.plan ?? "free"}
        role={context?.role ?? "member"}
        totalLeads={totalLeads}
        maxHourlyDms={maxHourlyDms}
        maxDailyDms={maxDailyDms}
        migrationRequired={migrationRequired}
        initialNotice={initialNotice}
        initialError={initialError}
      />
    </div>
  );
}
