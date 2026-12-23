import { getActiveWorkspaceContext } from "@/lib/supabase/workspace";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { CopySnippetCard } from "@/components/dashboard/CopySnippetCard";
import {
  AgentConnectionsPanel,
  type AgentProxyItem,
  type AgentTokenItem,
} from "@/components/dashboard/AgentConnectionsPanel";

export default async function AgentsPage() {
  const { context } = await getActiveWorkspaceContext();
  const appUrl =
    process.env.NEXT_PUBLIC_APP_URL?.trim().replace(/\/+$/, "") ||
    "https://inboxhog.com";
  const canManageProxies =
    context?.role === "owner" || context?.role === "admin";

  let proxyConnections: AgentProxyItem[] = [];
  let activeTokens: AgentTokenItem[] = [];
  let loadError: string | null = null;

  if (context) {
    const supabase = await createSupabaseServerClient();
    const [proxyRes, tokenRes] = await Promise.all([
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
    ]);

    if (proxyRes.error || tokenRes.error) {
      loadError =
        "Some agent connection data could not be loaded. Confirm database migrations are up to date.";
    }
    proxyConnections = (proxyRes.data ?? []) as AgentProxyItem[];
    activeTokens = (tokenRes.data ?? []) as AgentTokenItem[];
  }

  return (
    <div>
      <p className="font-mono text-xs uppercase tracking-[0.12em] text-[#60A5FA]">
        Phase 5 Live · OAuth 2.1 + PKCE + Remote MCP
      </p>
      <h1 className="font-display mt-2 text-3xl font-medium tracking-[-0.03em] text-white">
        Agent Connect
      </h1>
      <p className="mt-1.5 max-w-2xl text-sm leading-relaxed text-[#94A3B8]">
        Connect local coding agents via browser OAuth 2.1 + PKCE (<span className="font-mono text-white">npx inboxhog login</span>) or remote assistants (Claude, ChatGPT, Perplexity) via Remote Streamable HTTP MCP with optional encrypted Self-Host Cloud Proxy.
      </p>

      <div className="mt-8 grid gap-4 md:grid-cols-2">
        <CopySnippetCard
          label="Local CLI Door"
          snippet={`npx inboxhog login --url ${appUrl}`}
          note="Opens browser OAuth 2.1 + PKCE consent and stores hashed-backed credentials in ~/.inboxhog/credentials.json (0600)."
        />
        <CopySnippetCard
          label="Remote MCP URL"
          snippet={`${appUrl}/api/mcp`}
          note="Paste into Claude or ChatGPT custom MCP settings. Dynamic Client Registration and OAuth 2.1 discovery are live."
        />
        <CopySnippetCard
          label="Install Agent Skill"
          snippet="npx skills add ankur/inboxhog --skill inboxhog"
          note="Teaches coding agents Reel scheduling, Playbook creation, Draft & Approve, and Lead export via SKILL.md."
        />
        <CopySnippetCard
          label="OAuth 2.1 Discovery Metadata"
          snippet={`${appUrl}/.well-known/oauth-authorization-server`}
          note="RFC 8414 & RFC 9728 metadata endpoints powering zero-config Claude/ChatGPT MCP pairing."
        />
      </div>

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
