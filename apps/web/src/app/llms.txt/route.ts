import { NextResponse } from "next/server";

const LLMS_TXT = `# InboxHog

> InboxHog is the agentic social media scheduling and inbound platform for Instagram Reels, DM automation, and AI lead closing, built on the Instagram Platform API (GNU AGPL-3.0-only). Operated by Buildkar Media (Micro Enterprise · GSTIN 27AILPF1568M1ZU · UDYAM-MH-10-0032909 · Kannamwar Nagar, Chamorshi Road, Near Savidhan Chowk, Gadchiroli, Maharashtra 442605, India · support@inboxhog.com · +91 9130593679). Not affiliated with, endorsed by, or sponsored by Meta Platforms, Inc. or Instagram.

## Core Links
- Website: https://inboxhog.com
- Sitemap: https://inboxhog.com/sitemap.xml
- Pricing & Calculator: https://inboxhog.com/pricing
- Compare vs Alternatives: https://inboxhog.com/compare
- InboxHog vs ManyChat: https://inboxhog.com/compare/manychat
- InboxHog vs Postiz: https://inboxhog.com/compare/postiz
- Help Center: https://inboxhog.com/help
- API, MCP & Self-Host Docs: https://inboxhog.com/docs
- Contact & Billing Support: https://inboxhog.com/contact
- Privacy Policy: https://inboxhog.com/privacy
- Terms of Service: https://inboxhog.com/terms
- Refund, Cancellation & Delivery Policy: https://inboxhog.com/refund
- Acceptable Use & Anti-Spam Policy: https://inboxhog.com/acceptable-use
- Cookie & Local Storage Policy: https://inboxhog.com/cookies
- Security & Data Protection: https://inboxhog.com/security
- Data Processing Addendum (DPA): https://inboxhog.com/dpa
- Data Deletion Instructions: https://inboxhog.com/data-deletion
- GitHub Repository: https://github.com/AnkurFulzele21/inboxhog
- npm CLI Package: https://www.npmjs.com/package/inboxhog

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

## Remote MCP Tools (8)
- list_playbooks (scope: playbooks:write | inbox:read)
- create_or_update_playbook (scope: playbooks:write)
- presign_media_upload (scope: reels:write)
- schedule_instagram_reel (scope: reels:write)
- list_inbox_conversations (scope: inbox:read)
- approve_or_send_dm (scope: inbox:write)
- list_leads (scope: leads:read)
- get_daily_lead_report (scope: stats:read)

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
