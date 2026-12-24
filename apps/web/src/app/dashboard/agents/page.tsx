import { getActiveWorkspaceContext } from "@/lib/supabase/workspace";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { CopySnippetCard } from "@/components/dashboard/CopySnippetCard";
import {
  WorkspaceApiKeysPanel,
  type WorkspaceApiKeyItem,
} from "@/components/dashboard/WorkspaceApiKeysPanel";
import {
  AgentConnectionsPanel,
  type AgentProxyItem,
  type AgentTokenItem,
} from "@/components/dashboard/AgentConnectionsPanel";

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
  const canManageProxies =
    context?.role === "owner" || context?.role === "admin";

  let proxyConnections: AgentProxyItem[] = [];
  let activeTokens: AgentTokenItem[] = [];
  let apiKeys: WorkspaceApiKeyItem[] = [];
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

    proxyConnections = (proxyRes.data ?? []) as AgentProxyItem[];
    activeTokens = (tokenRes.data ?? []) as AgentTokenItem[];
    apiKeys = (apiKeyRes.data ?? []) as WorkspaceApiKeyItem[];
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-semibold tracking-[-0.025em] text-[#0B0D12]">
          Agent Connect
        </h1>
        <p className="mt-1 max-w-2xl text-sm text-[#525866]">
          Pair local coding agents via browser OAuth 2.1 + PKCE, remote assistants via Streamable HTTP MCP, or n8n/Zapier/Make via static API keys.
        </p>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <CopySnippetCard
          label="Local CLI Door"
          snippet={`npx inboxhog login --url ${appUrl}`}
          note="Opens browser OAuth 2.1 + PKCE consent (with inline 1-click Instagram connect) and stores credentials at ~/.inboxhog/credentials.json (0600)."
        />
        <CopySnippetCard
          label="Remote MCP URL"
          snippet={`${appUrl}/api/mcp`}
          note="Paste into Claude or ChatGPT custom MCP settings. Dynamic Client Registration and OAuth 2.1 discovery are built in."
        />
        <CopySnippetCard
          label="Install Agent Skill"
          snippet="npx skills add AnkurFulzele21/inboxhog --skill inboxhog"
          note="Teaches coding agents Reel scheduling, Playbook creation, Draft & Approve, and Lead export via SKILL.md."
        />
        <CopySnippetCard
          label="n8n / Zapier / Make Endpoint"
          snippet={`${appUrl}/api/v1/reels/schedule`}
          note="Send requests with header X-API-Key: ih_live_... generated below (no browser OAuth needed)."
        />
      </div>

      <WorkspaceApiKeysPanel
        initialKeys={apiKeys}
        canManageKeys={Boolean(canManageProxies)}
        migrationMissing={apiKeysMigrationMissing}
        appUrl={appUrl}
      />

      <AgentConnectionsPanel
        initialTokens={activeTokens}
        initialProxies={proxyConnections}
        canManageProxies={Boolean(canManageProxies)}
        currentUserId={context?.userId ?? ""}
        loadError={loadError}
      />
    </div>
  );
}
