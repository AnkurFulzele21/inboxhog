import { getActiveWorkspaceContext } from "@/lib/supabase/workspace";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import {
  AgentHubClient,
  type AgentHubApiKey,
  type AgentHubProxy,
  type AgentHubToken,
} from "@/components/dashboard/AgentHubClient";

function isMissingTable(msg: string | undefined): boolean {
  if (!msg) return false;
  const lower = msg.toLowerCase();
  return (
    lower.includes("does not exist") ||
    lower.includes("could not find the table")
  );
}

export default async function AgentsPage() {
  const { context } = await getActiveWorkspaceContext();
  const appUrl =
    process.env.NEXT_PUBLIC_APP_URL?.trim().replace(/\/+$/, "") ||
    "https://inboxhog.com";
  const canManage =
    context?.role === "owner" || context?.role === "admin";

  let proxyConnections: AgentHubProxy[] = [];
  let activeTokens: AgentHubToken[] = [];
  let apiKeys: AgentHubApiKey[] = [];
  let apiKeysMigrationMissing = false;
  let loadError: string | null = null;

  if (context) {
    const supabase = await createSupabaseServerClient();
    const [proxyRes, tokenRes, apiKeyRes] = await Promise.all([
      supabase
        .from("mcp_proxy_connections")
        .select("id, label, instance_url, is_active, last_ping_at")
        .eq("workspace_id", context.workspaceId)
        .order("created_at", { ascending: false }),
      supabase
        .from("oauth_tokens")
        .select(
          "id, client_id, user_id, scopes, expires_at, last_used_at, created_at, proxy_connection_id"
        )
        .eq("workspace_id", context.workspaceId)
        .is("revoked_at", null)
        .order("created_at", { ascending: false }),
      supabase
        .from("workspace_api_keys")
        .select(
          "id, name, key_prefix, scopes, expires_at, last_used_at, created_at"
        )
        .eq("workspace_id", context.workspaceId)
        .is("revoked_at", null)
        .order("created_at", { ascending: false }),
    ]);

    if (proxyRes.error || tokenRes.error) {
      loadError =
        "Some agent connection data could not be loaded. Confirm database migrations are up to date.";
    }
    if (apiKeyRes.error) {
      if (isMissingTable(apiKeyRes.error.message)) {
        apiKeysMigrationMissing = true;
      } else {
        loadError =
          loadError ||
          "Some API key records could not be loaded. Confirm database migrations are up to date.";
      }
    }

    proxyConnections = (proxyRes.data ?? []) as AgentHubProxy[];
    activeTokens = (tokenRes.data ?? []) as AgentHubToken[];
    apiKeys = (apiKeyRes.data ?? []) as AgentHubApiKey[];
  }

  return (
    <AgentHubClient
      appUrl={appUrl}
      initialKeys={apiKeys}
      initialTokens={activeTokens}
      initialProxies={proxyConnections}
      canManage={Boolean(canManage)}
      currentUserId={context?.userId ?? ""}
      apiKeysMigrationMissing={apiKeysMigrationMissing}
      loadError={loadError}
    />
  );
}
