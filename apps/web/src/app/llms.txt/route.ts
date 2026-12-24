import { NextResponse } from "next/server";

const LLMS_TXT = `# InboxHog

> Open-source, agent-first Instagram Reel publisher and AI DM closer (GNU AGPL-3.0).

## Core Links
- Website: https://inboxhog.com
- Pricing & Calculator: https://inboxhog.com/pricing
- Compare vs Alternatives: https://inboxhog.com/compare
- Help Center: https://inboxhog.com/help
- API, MCP & Self-Host Docs: https://inboxhog.com/docs
- GitHub Repository: https://github.com/AnkurFulzele21/inboxhog

## Agent & Automation Interfaces
- Local CLI: npx inboxhog login (OAuth 2.1 + PKCE, stores credentials at ~/.inboxhog/credentials.json mode 0600)
- Remote MCP Server (Streamable HTTP): https://inboxhog.com/api/mcp
- OAuth 2.1 Server Metadata (RFC 8414): https://inboxhog.com/.well-known/oauth-authorization-server
- Protected Resource Metadata (RFC 9728): https://inboxhog.com/.well-known/oauth-protected-resource
- Static API Key Header: X-API-Key: ih_live_... (or Authorization: Bearer ih_live_...)
- Health Endpoint: https://inboxhog.com/api/health

## REST API v1 Endpoints
- GET  /api/v1/stats/daily (scope: stats:read)
- GET  /api/v1/playbooks (scope: playbooks:write | inbox:read)
- POST /api/v1/playbooks (scope: playbooks:write)
- POST /api/v1/media/presign (scope: reels:write)
- POST /api/v1/reels/schedule (scope: reels:write)
- GET  /api/v1/inbox (scope: inbox:read)
- POST /api/v1/inbox/{id}/reply (scope: inbox:write)
- GET  /api/v1/leads (scope: leads:read; supports ?intent=hot&format=csv|json)

## Remote MCP Tools (6)
- list_playbooks
- create_or_update_playbook
- schedule_instagram_reel
- list_inbox_conversations
- approve_or_send_dm
- get_daily_lead_report

## Outgoing Signed Webhooks (HMAC-SHA256)
- lead.captured
- lead.hot
- webhook.test
`;

export async function GET() {
  return new NextResponse(LLMS_TXT, {
    status: 200,
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "public, max-age=3600",
    },
  });
}
