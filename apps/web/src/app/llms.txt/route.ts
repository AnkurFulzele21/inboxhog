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
- InboxHog vs LinkDM: https://inboxhog.com/compare/linkdm
- InboxHog vs InstantDM: https://inboxhog.com/compare/instantdm
- Open-Source ManyChat Alternative: https://inboxhog.com/compare/open-source-manychat-alternative
- Help Center: https://inboxhog.com/help
- Instagram MCP Server: https://inboxhog.com/mcp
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
- Agent Skill (SKILL.md): https://github.com/AnkurFulzele21/inboxhog/blob/main/skills/inboxhog/SKILL.md
- Skill Install: npx skills add AnkurFulzele21/inboxhog --skill inboxhog
- npm CLI Package: https://www.npmjs.com/package/inboxhog (inboxhog@0.2.2)

## Plans & Feature Gates
- Starter ($29/mo): 1 IG account, 5k DMs/mo, 300 Reels/mo, 250 AI replies/mo, 10k API calls/mo (60 RPM). Includes Remote MCP + CLI OAuth 2.1.
- Pro ($79/mo): 5 IG accounts, 50k DMs/mo, 750 Reels/mo, 2.5k AI replies/mo, 150k API calls/mo (120 RPM). Adds Static API Keys (ih_live_...) and Outgoing Signed Webhooks.
- Agency ($199/mo): 25 IG accounts, 200k DMs/mo, 2.5k Reels/mo, 10k AI replies/mo, 600k API calls/mo (300 RPM). Adds BYO AI Keys (Gemini, OpenAI, Anthropic).
- Self-Hosted (GNU AGPL-3.0): INBOXHOG_SELF_HOSTED=true unlocks all features free on your own Docker/Supabase/R2/QStash infrastructure.

## Agent & Automation Interfaces
- Local CLI (inboxhog@0.2.2): OAuth 2.1 + PKCE, stores credentials at ~/.inboxhog/credentials.json mode 0600
  - login [--url <origin>]
  - whoami [--json]
  - logout [--json]
  - playbooks:list [--json] (alias: automations:list)
  - playbooks:create --keyword <W1,W2> --offer <url> [--name "..."] [--mode draft_approve|auto_send] (alias: automations:create)
  - reels:schedule --video <path.mp4> --at <ISO8601-with-tz> [--caption "..."] [--playbook <uuid>]
  - inbox:list [--status all|pending_drafts|unread|paused] [--conversation <uuid>]
  - inbox:reply --conversation <uuid> (--approve | --text "..." | --approve --text "...")
  - leads:export [--intent hot|warm|cold] [--format csv|json] (defaults to csv; --json returns JSON)
  - stats:daily [--json]
- Remote MCP Server (Streamable HTTP): https://inboxhog.com/api/mcp (256 KB max JSON, Zod .strict() schemas, protocol versions 2025-06-18 / 2025-03-26 / 2024-11-05)
- OAuth 2.1 Server Metadata (RFC 8414): https://inboxhog.com/.well-known/oauth-authorization-server
- Protected Resource Metadata (RFC 9728): https://inboxhog.com/.well-known/oauth-protected-resource
- Static API Key Header (Pro+): X-API-Key: ih_live_... (or Authorization: Bearer ih_live_...)
- Health Endpoint: https://inboxhog.com/api/health

## REST API v1 Endpoints
- GET  /api/v1/stats/daily (scope: stats:read; returns windowHours, inboundCaught, dmsSent, pendingDrafts, hotLeadsTotal, emailsCapturedTotal, failedPublishes, activeAccounts)
- GET  /api/v1/playbooks (scope: playbooks:write | inbox:read)
- POST /api/v1/playbooks (scope: playbooks:write; returns 201 create / 200 update with { playbook })
- POST /api/v1/media/presign (scope: reels:write; body: { mimeType, fileSizeBytes }; returns { ok, uploadUrl, objectKey, publicUrl, contentType, expiresInSeconds })
- POST /api/v1/reels/schedule (scope: reels:write; pass objectKey as mediaObjectKey; returns 201 with { post })
- GET  /api/v1/inbox?status=all|pending_drafts|unread|paused&conversationId=<uuid> (scope: inbox:read; returns { conversations, messages })
- POST /api/v1/inbox/{id}/reply (scope: inbox:write; { approve?, text? }; returns { mode, message })
- GET  /api/v1/leads?intent=hot|warm|cold&search=<query>&format=json|csv (scope: leads:read)

## Remote MCP Tools (8 — all require mcp:tools + tool scope)
- list_playbooks (playbooks:write | inbox:read)
- create_or_update_playbook (playbooks:write)
- presign_media_upload (reels:write; strictly mimeType: "video/mp4", max 100 MB)
- schedule_instagram_reel (reels:write; pass objectKey as mediaObjectKey)
- list_inbox_conversations (inbox:read; supports status, conversationId)
- approve_or_send_dm (inbox:write; approve: true + text edits & approves in one call)
- list_leads (leads:read; supports intent, search)
- get_daily_lead_report (stats:read)

## Outgoing Signed Webhooks (Pro+ · HMAC-SHA256)
- Events: lead.captured, lead.hot, webhook.test
- Headers: X-InboxHog-Event, X-InboxHog-Signature: t=<unix_sec>,v1=<hex_hmac_sha256> (computed over "<timestamp>.<rawBody>")
- Envelope: { event, workspace_id, timestamp, data }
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
