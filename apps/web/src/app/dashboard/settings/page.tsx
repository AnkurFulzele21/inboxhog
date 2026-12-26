import { CheckCircle, WarningCircle } from "@phosphor-icons/react/dist/ssr";
import { getActiveWorkspaceContext } from "@/lib/supabase/workspace";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getWorkspaceCustomization } from "@/lib/workspace-settings";
import { getMaxDailyDms, getMaxHourlyDms } from "@/lib/dm-rate-limit";
import {
  CompanySettingsClient,
  type CompanyPrefsState,
  type SettingsAccountRow,
  type SettingsInvitation,
  type SettingsTeamMember,
} from "@/components/dashboard/CompanySettingsClient";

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

  let accounts: SettingsAccountRow[] = [];
  let members: SettingsTeamMember[] = [];
  let invitations: SettingsInvitation[] = [];
  let migrationRequired = false;
  let complianceMigrationRequired = false;
  let customization = {
    workspaceName: context?.workspaceName ?? "My Studio",
    byoLlmProvider: null as "gemini" | "openai" | "anthropic" | null,
    hasByoLlmKey: false,
    webhookUrl: "",
    hasWebhookSecret: false,
  };
  let initialPrefs: CompanyPrefsState = {
    timezone: "UTC",
    language: "en",
    disableUrlShortener: false,
    desktopNewMessage: true,
    desktopAssigned: true,
    emailDigest: false,
    failedReelAlerts: true,
    notificationEmail: "",
    notificationPhone: "",
    invoiceCompanyName: "",
    invoiceTaxId: "",
    invoiceAddress: "",
  };

  if (context) {
    const supabase = await createSupabaseServerClient();
    const [acctRes, wsCustom, memRes, invRes, wsPrefsRes] = await Promise.all([
      supabase
        .from("social_accounts")
        .select(
          "id, channel, handle, token_expires_at, daily_dm_count, hourly_dm_count, meta_usage_pct, circuit_breaker_until, circuit_breaker_reason, needs_reconnect, is_active"
        )
        .eq("workspace_id", context.workspaceId)
        .order("created_at", { ascending: false }),
      getWorkspaceCustomization(context.workspaceId, context.workspaceName),
      supabase
        .from("workspace_members")
        .select("user_id, role, created_at")
        .eq("workspace_id", context.workspaceId)
        .order("created_at", { ascending: true }),
      supabase
        .from("workspace_invitations")
        .select("id, email, role, group_name, status, created_at")
        .eq("workspace_id", context.workspaceId)
        .order("created_at", { ascending: false }),
      supabase
        .from("workspaces")
        .select(
          "timezone, language, disable_url_shortener, notification_prefs, notification_email, notification_phone, invoice_details"
        )
        .eq("id", context.workspaceId)
        .maybeSingle(),
    ]);

    if (
      acctRes.error &&
      (acctRes.error.code === "42703" || acctRes.error.code === "PGRST204")
    ) {
      complianceMigrationRequired = true;
      const baseAcctRes = await supabase
        .from("social_accounts")
        .select("id, channel, handle, token_expires_at, daily_dm_count, is_active")
        .eq("workspace_id", context.workspaceId)
        .order("created_at", { ascending: false });
      accounts = (baseAcctRes.data ?? []).map((row) => ({
        ...row,
        hourly_dm_count: 0,
        meta_usage_pct: 0,
        circuit_breaker_until: null,
        circuit_breaker_reason: null,
        needs_reconnect: false,
      }));
    } else {
      accounts = (acctRes.data ?? []) as SettingsAccountRow[];
    }
    customization = wsCustom;
    members = (memRes.data ?? []) as SettingsTeamMember[];

    if (invRes.error) {
      if (
        invRes.error.code === "42P01" ||
        invRes.error.code === "PGRST205"
      ) {
        migrationRequired = true;
      }
    } else if (isAdmin) {
      invitations = (invRes.data ?? []) as SettingsInvitation[];
    }

    if (wsPrefsRes.error) {
      if (
        wsPrefsRes.error.code === "42703" ||
        wsPrefsRes.error.code === "PGRST204"
      ) {
        migrationRequired = true;
      }
    } else if (wsPrefsRes.data) {
      const row = wsPrefsRes.data;
      const np =
        row.notification_prefs &&
        typeof row.notification_prefs === "object" &&
        !Array.isArray(row.notification_prefs)
          ? (row.notification_prefs as Record<string, unknown>)
          : {};
      const inv =
        row.invoice_details &&
        typeof row.invoice_details === "object" &&
        !Array.isArray(row.invoice_details)
          ? (row.invoice_details as Record<string, unknown>)
          : {};
      const lang =
        typeof row.language === "string" &&
        ["en", "es", "fr", "de", "pt", "hi"].includes(row.language)
          ? (row.language as CompanyPrefsState["language"])
          : "en";
      initialPrefs = {
        timezone: typeof row.timezone === "string" && row.timezone ? row.timezone : "UTC",
        language: lang,
        disableUrlShortener: Boolean(row.disable_url_shortener),
        desktopNewMessage:
          typeof np.desktopNewMessage === "boolean" ? np.desktopNewMessage : true,
        desktopAssigned:
          typeof np.desktopAssigned === "boolean" ? np.desktopAssigned : true,
        emailDigest: typeof np.emailDigest === "boolean" ? np.emailDigest : false,
        failedReelAlerts:
          typeof np.failedReelAlerts === "boolean" ? np.failedReelAlerts : true,
        notificationEmail:
          typeof row.notification_email === "string" ? row.notification_email : "",
        notificationPhone:
          typeof row.notification_phone === "string" ? row.notification_phone : "",
        invoiceCompanyName:
          typeof inv.companyName === "string" ? inv.companyName : "",
        invoiceTaxId: typeof inv.taxId === "string" ? inv.taxId : "",
        invoiceAddress: typeof inv.address === "string" ? inv.address : "",
      };
    }
  }

  const connectedBanner = searchParams.meta_connected === "1";
  const disconnectedBanner = searchParams.meta_disconnected === "1";
  const mappedError =
    typeof searchParams.meta_error === "string"
      ? META_ERROR_MESSAGES[searchParams.meta_error] ?? null
      : null;
  const maxHourlyDms = getMaxHourlyDms();
  const maxDailyDms = getMaxDailyDms();

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-[clamp(1.7rem,2.8vw,2.15rem)] font-semibold tracking-[-0.03em] text-[#0B0D12]">
          Company{" "}
          <span className="font-editorial-serif font-normal italic text-[#1D4ED8]">
            settings
          </span>
        </h1>
        <p className="mt-1 max-w-2xl text-sm text-[#525866]">
          Manage channels, workspace timezone, notifications, team members, billing invoices, AI keys, and webhooks.
        </p>
      </div>

      {connectedBanner && (
        <div className="flex items-center gap-2.5 rounded-xl border border-[#DBEAFE] bg-[#EFF6FF] px-4 py-3 text-sm text-[#1E40AF]">
          <CheckCircle className="h-4.5 w-4.5 shrink-0 text-[#1D4ED8]" weight="fill" />
          Instagram account connected and ready.
        </div>
      )}
      {disconnectedBanner && (
        <div className="flex items-center gap-2.5 rounded-xl border border-[#E4E7EC] bg-white px-4 py-3 text-sm text-[#344054]">
          <CheckCircle className="h-4.5 w-4.5 shrink-0 text-[#525866]" weight="fill" />
          Instagram account disconnected. Encrypted token, linked automations, scheduled posts, and messages were removed.
        </div>
      )}
      {mappedError && (
        <div className="flex items-center gap-2.5 rounded-xl border border-[#EAECEF] bg-white px-4 py-3 text-sm text-[#B42318]">
          <WarningCircle className="h-4.5 w-4.5 shrink-0 text-[#B42318]" weight="fill" />
          {mappedError}
        </div>
      )}

      <CompanySettingsClient
        currentUserId={context?.userId ?? ""}
        isAdmin={Boolean(isAdmin)}
        role={context?.role ?? "member"}
        plan={context?.plan ?? "free"}
        maxHourlyDms={maxHourlyDms}
        maxDailyDms={maxDailyDms}
        accounts={accounts}
        customization={customization}
        initialPrefs={initialPrefs}
        initialProfile={{
          email: context?.email ?? "",
          fullName: context?.userFullName ?? "",
          jobTitle: context?.userJobTitle ?? "",
          bio: context?.userBio ?? "",
          avatarUrl: context?.userAvatarUrl ?? null,
        }}
        initialMembers={members}
        initialInvitations={invitations}
        migrationRequired={migrationRequired}
        complianceMigrationRequired={complianceMigrationRequired}
      />
    </div>
  );
}
