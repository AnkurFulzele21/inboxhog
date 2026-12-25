// Client-safe static data for /pricing, /compare, /help, /docs, and ⌘K search.
// Strictly mirrors InboxHog's real routes, OAuth scopes, MCP tools, webhook events, and Dodo plans.

export interface HelpArticle {
  id: string;
  category: string;
  title: string;
  summary: string;
  readTime: string;
  steps?: string[];
  body: string[];
  codeSnippet?: { label: string; code: string };
  relatedHref?: { label: string; href: string };
}

export interface HelpCategory {
  id: string;
  title: string;
  articles: HelpArticle[];
}

export const HELP_CATEGORIES: HelpCategory[] = [
  {
    id: "start",
    title: "Start",
    articles: [
      {
        id: "getting-started",
        category: "Start",
        title: "Getting started",
        summary:
          "Sign in, connect your Instagram Professional account, launch your first multi-step Automation, and watch leads land in your Inbox.",
        readTime: "3 min",
        steps: [
          "Sign in with Google or email at /login — InboxHog automatically creates your workspace.",
          "Open Settings and click Connect Instagram Account (free Creator or Business account required by Meta).",
          "Go to Automations & Reels, build your custom multi-step flow (trigger keywords, buttons, follow check, AI Goal & Approved Links, Safety Mode), and save.",
          "Keep new Playbooks in Draft & Approve while testing, then flip to Auto-Send whenever you're ready.",
        ],
        body: [
          "InboxHog turns Instagram Reels and comments into qualified DM leads without flowchart builders or per-contact pricing penalties.",
          "Every account starts safely with a hard Approved URL whitelist so AI can never send unapproved links.",
        ],
        relatedHref: { label: "Open Dashboard", href: "/dashboard" },
      },
      {
        id: "connect-instagram",
        category: "Start",
        title: "Connect Instagram in 1 click",
        summary:
          "Link any Instagram Creator or Business account using Meta OAuth — once linked, Web, CLI, MCP, and n8n all share it.",
        readTime: "2 min",
        steps: [
          "Switch your Instagram profile to a free Professional account (Creator or Business) inside the Instagram app.",
          "Click Connect Instagram Account in Settings — or right inside /oauth/authorize when pairing CLI or MCP.",
          "Approve Meta permissions. Your token is encrypted at rest with AES-256-GCM.",
        ],
        body: [
          "Cloud users connect with 1 click once Meta App Review is live. Self-hosters configure their own free Meta Dev App in .env once (~10 minutes), and after that connecting any account in their instance is also 1 click.",
          "If your app is in Development Mode, invited Instagram Tester accounts can connect immediately.",
        ],
        relatedHref: { label: "Self-Host Meta Setup", href: "/docs#self-hosting" },
      },
    ],
  },
  {
    id: "automation",
    title: "Automations & Reels",
    articles: [
      {
        id: "playbooks",
        category: "Automations & Reels",
        title: "Multi-step Automations",
        summary:
          "Replace complex node canvases with 3 clear inputs: Trigger keywords, AI closer goal + approved links, and Draft vs Auto-Send.",
        readTime: "3 min",
        body: [
          "Each Playbook watches for matching comment keywords (for example GUIDE, LINK, or TEMPLATE) on your Instagram posts/Reels, posts a rotated public comment reply, and opens a private DM with your template.",
          "Only when the viewer replies back does the AI Closer step in — answering questions strictly from your goal and Approved Links whitelist.",
        ],
        relatedHref: { label: "View Playbook API", href: "/docs#playbooks" },
      },
      {
        id: "reel-scheduler",
        category: "Automations & Reels",
        title: "Scheduling Reels with R2",
        summary:
          "Upload MP4 Reels directly to Cloudflare R2 (zero egress fees), attach a Playbook, and let Upstash QStash publish on schedule.",
        readTime: "3 min",
        body: [
          "Videos upload directly from your browser or CLI to Cloudflare R2 using a short-lived presigned URL, so large MP4s never stall your app server.",
          "Upstash QStash runs a resilient two-stage worker (create Meta container → poll status → publish Reel) and alerts you if Meta rejects the file.",
          "Recommended production setup: add a 7-day post-publish R2 lifecycle rule so old MP4 files delete automatically while metadata stays in Postgres.",
        ],
        relatedHref: { label: "View Reels API", href: "/docs#reels" },
      },
      {
        id: "ai-closer-guardrails",
        category: "Automations & Reels",
        title: "AI Closer & URL whitelist",
        summary:
          "How InboxHog prevents hallucinations, blocks prompt-injection links, and supports your own Gemini, OpenAI, or Anthropic key.",
        readTime: "4 min",
        body: [
          "Hard Guardrail 1 — Approved URL Whitelist: every AI reply is parsed before sending. If any URL outside your Playbook's approvedLinks appears, auto-send is blocked and the message drops into Draft & Approve.",
          "Hard Guardrail 2 — 24h Meta Window: AI never sends free-form DMs after Instagram's 24-hour customer service window expires.",
          "Hard Guardrail 3 — BYO AI Key: paste your own Gemini, OpenAI, or Anthropic key in Settings (encrypted AES-256-GCM) to avoid platform usage limits.",
        ],
      },
      {
        id: "draft-vs-auto",
        category: "Automations & Reels",
        title: "Draft & Approve vs Auto-Send",
        summary:
          "Every new Playbook defaults to Draft & Approve so you can review the first replies before turning on full autopilot.",
        readTime: "2 min",
        body: [
          "In Draft & Approve mode, InboxHog queues generated replies inside the Inbox with Approve & Send, Edit, and Dismiss controls.",
          "When you trust the offer wording, toggle the Playbook to Auto-Send with 1 click. Replying manually in any thread automatically pauses AI for that contact.",
        ],
      },
    ],
  },
  {
    id: "inbox-leads",
    title: "Inbox & Leads",
    articles: [
      {
        id: "realtime-inbox",
        category: "Inbox & Leads",
        title: "Realtime 3-pane Inbox",
        summary:
          "Live thread list, instant Supabase Realtime message feed, draft approvals, and lead CRM inspector in one fast view.",
        readTime: "2 min",
        body: [
          "InboxHog uses Supabase Realtime push updates with an in-memory thread cache so switching conversations feels instant.",
          "Sending a manual message automatically pauses AI on that thread so the bot never talks over you. Click Resume AI whenever you want automation to take back over.",
        ],
      },
      {
        id: "meta-windows",
        category: "Inbox & Leads",
        title: "24h DM & 7d comment windows",
        summary:
          "Instagram messaging rules: 1 private reply per comment within 7 days, and free-form DMs within 24 hours of the last message.",
        readTime: "3 min",
        body: [
          "Every thread shows a live countdown timer inside the Inbox header and right inspector panel.",
          "For viral Reels, official tools pace automated outbound DMs around 200/hour (with Meta's Private Reply ceiling at 750/hour) to avoid Instagram spam flags.",
        ],
      },
      {
        id: "leads-crm",
        category: "Inbox & Leads",
        title: "Leads CRM & CSV export",
        summary:
          "Automatically capture emails, handles, and hot/warm/cold intent scores — filter and export formula-safe CSV or JSON.",
        readTime: "2 min",
        body: [
          "Whenever a viewer shares an email or asks buying questions, the AI Closer upserts their profile into Leads and preserves the source Reel.",
          "All CSV exports neutralize spreadsheet formulas (=, +, -, @) so exported files open safely in Excel and Google Sheets.",
        ],
      },
    ],
  },
  {
    id: "developers",
    title: "API, Agents & Self-Hosting",
    articles: [
      {
        id: "cli-and-skill",
        category: "API, Agents & Self-Hosting",
        title: "CLI (npx inboxhog) & SKILL.md",
        summary:
          "Operate InboxHog from Claude Code, Cursor, Codex, or OpenClaw using browser OAuth 2.1 + PKCE — zero API keys pasted in chat.",
        readTime: "3 min",
        codeSnippet: {
          label: "Terminal",
          code: `npx inboxhog login\nnpx inboxhog stats:daily --json\nnpx inboxhog inbox:list --status pending_drafts --json`,
        },
        body: [
          "Credentials are saved locally at ~/.inboxhog/credentials.json (mode 0600) so the LLM never sees your raw secret.",
        ],
        relatedHref: { label: "Read CLI & SKILL.md Docs", href: "/docs#cli" },
      },
      {
        id: "mcp-server",
        category: "API, Agents & Self-Hosting",
        title: "Remote MCP & Cloud Proxy",
        summary:
          "Connect ChatGPT Web, Claude Web, and Perplexity to /api/mcp — including transparent relaying to your self-hosted Docker instance.",
        readTime: "3 min",
        body: [
          "InboxHog implements RFC 8414 & RFC 9728 discovery plus Dynamic Client Registration (/oauth/register) so OAuth-capable MCP clients pair in seconds.",
          "During OAuth consent, choose Connect InboxHog Cloud or Use my self-hosted instance to relay MCP tool calls through the encrypted Cloud MCP Proxy.",
        ],
        relatedHref: { label: "Read MCP Docs", href: "/docs#mcp" },
      },
      {
        id: "webhooks-n8n",
        category: "API, Agents & Self-Hosting",
        title: "n8n, Zapier & Make webhooks",
        summary:
          "Receive HMAC-signed lead.captured and lead.hot events, and drive InboxHog headlessly with revocable ih_live_ API keys.",
        readTime: "3 min",
        body: [
          "Paste your n8n, Zapier, or Make HTTPS URL in Settings and click Send Test Event to verify delivery live.",
          "For inbound workflows (n8n → InboxHog), create a Static API Key at /dashboard/agents#api-keys and pass X-API-Key: ih_live_....",
        ],
        relatedHref: { label: "Read Webhooks Docs", href: "/docs#webhooks" },
      },
      {
        id: "self-hosting-guide",
        category: "API, Agents & Self-Hosting",
        title: "Docker self-hosting (AGPL-3.0)",
        summary:
          "Run the full stack on your own server with one docker compose up command under GNU AGPL-3.0.",
        readTime: "4 min",
        codeSnippet: {
          label: "Terminal",
          code: `git clone https://github.com/AnkurFulzele21/inboxhog\ncp .env.example .env\ndocker compose up -d --build`,
        },
        body: [
          "Self-hosting gives you unlimited Instagram accounts and contacts on your own Supabase, R2, QStash, and Meta Dev App credentials.",
        ],
        relatedHref: { label: "Full Self-Host Guide", href: "/docs#self-hosting" },
      },
    ],
  },
  {
    id: "billing",
    title: "Account & Billing",
    articles: [
      {
        id: "plans-billing",
        category: "Account & Billing",
        title: "Plans, 7-day trial & billing",
        summary:
          "Flat monthly or yearly tiers (Starter $29, Pro $79, Agency $199 — save 20% billed yearly) with unlimited contacts and a 7-day free trial.",
        readTime: "2 min",
        body: [
          "Unlike contact-tax tools that raise your bill when a Reel goes viral, InboxHog charges flat tiers with unlimited contacts and keyword triggers.",
          "Global USD cards run through Dodo Payments (Merchant of Record) with automated VAT/sales tax invoices; India INR, UPI, and domestic cards run through Razorpay with GST-compliant Buildkar Media receipts.",
        ],
        relatedHref: { label: "Calculate My Plan", href: "/pricing" },
      },
      {
        id: "meta-compliance",
        category: "Account & Billing",
        title: "Data privacy & Meta compliance",
        summary:
          "AES-256-GCM encryption at rest, strict Postgres RLS, formula-safe exports, and automated Meta Data Deletion callbacks.",
        readTime: "2 min",
        body: [
          "Every tenant table enforces Postgres Row Level Security. Tokens, BYO AI keys, webhook secrets, and proxy keys are encrypted with AES-256-GCM.",
          "Disconnecting an account in Settings immediately deletes its encrypted token, linked Playbooks, scheduled posts, and synced messages.",
        ],
        relatedHref: { label: "Data Deletion Policy", href: "/data-deletion" },
      },
    ],
  },
];

export const HELP_ALL_ARTICLES: HelpArticle[] = HELP_CATEGORIES.flatMap(
  (c) => c.articles
);

export const HELP_POPULAR_QUESTIONS = [
  {
    id: "q-contact-tax",
    question: "Do you charge extra when a Reel goes viral with 10,000 comments?",
    answer:
      "No. InboxHog uses flat plans (Starter $29, Pro $79, Agency $199) with unlimited contacts and keyword triggers. Meta still paces outbound automated DMs safely (~200/hr) so your Instagram account stays protected.",
    articleId: "plans-billing",
  },
  {
    id: "q-stranger-connect",
    question: "Can my clients connect their Instagram account in 1 click?",
    answer:
      "Once an InboxHog Cloud app passes Meta Business Verification and App Review (Advanced Access), any Instagram Professional account connects in 1 click. In self-hosted Dev Mode, invited Instagram Tester accounts connect immediately.",
    articleId: "connect-instagram",
  },
  {
    id: "q-ai-safety",
    question: "Can the AI Closer invent fake discounts or send unknown links?",
    answer:
      "No. Every AI output passes a hard Approved URL whitelist check before delivery. Unauthorized URLs are blocked automatically and moved to Draft & Approve.",
    articleId: "ai-closer-guardrails",
  },
  {
    id: "q-n8n-keys",
    question: "How do I connect InboxHog to n8n, Zapier, or Make?",
    answer:
      "For outgoing events (InboxHog → n8n), paste your HTTPS webhook URL in Settings and click Send Test Event. For inbound calls (n8n → InboxHog), generate an ih_live_ API key in Agent Connect and send it via the X-API-Key header.",
    articleId: "webhooks-n8n",
  },
];

export interface ApiParam {
  name: string;
  location: "path" | "query" | "body";
  type: string;
  required: boolean;
  description: string;
}

export interface ApiEndpoint {
  id: string;
  method: "GET" | "POST";
  path: string;
  title: string;
  description: string;
  scope: string;
  mcpTool?: string;
  safetyTag?: string;
  rateLimit: string;
  params: ApiParam[];
  curl: string;
  response: string;
}

export interface ApiEndpointGroup {
  id: string;
  title: string;
  summary: string;
  endpoints: ApiEndpoint[];
}

export const API_ENDPOINT_GROUPS: ApiEndpointGroup[] = [
  {
    id: "stats",
    title: "Stats",
    summary: "Daily Reel-to-Lead outcomes across the authenticated workspace.",
    endpoints: [
      {
        id: "get-daily-stats",
        method: "GET",
        path: "/api/v1/stats/daily",
        title: "Get daily lead report",
        description:
          "Returns inbound messages caught, DMs sent, emails captured, hot leads, pending drafts, and failed Reel publishes.",
        scope: "stats:read",
        mcpTool: "get_daily_lead_report",
        safetyTag: "Read-only",
        rateLimit: "120 / min",
        params: [],
        curl: `curl "https://inboxhog.com/api/v1/stats/daily" \\\n  -H "X-API-Key: $INBOXHOG_API_KEY"`,
        response: `{\n  "inboundCaught": 42,\n  "dmsSent": 38,\n  "emailsCaptured": 11,\n  "hotLeads": 7,\n  "pendingDrafts": 2,\n  "failedPosts": 0\n}`,
      },
    ],
  },
  {
    id: "playbooks",
    title: "Playbooks",
    summary: "Multi-step Comment-to-DM + AI Closer automations.",
    endpoints: [
      {
        id: "list-playbooks",
        method: "GET",
        path: "/api/v1/playbooks",
        title: "List playbooks",
        description:
          "Lists all playbooks in the workspace along with trigger keywords, approved links, safety mode, and active status.",
        scope: "playbooks:write or inbox:read",
        mcpTool: "list_playbooks",
        safetyTag: "Read-only",
        rateLimit: "120 / min",
        params: [],
        curl: `curl "https://inboxhog.com/api/v1/playbooks" \\\n  -H "X-API-Key: $INBOXHOG_API_KEY"`,
        response: `{\n  "playbooks": [\n    {\n      "id": "b1f2...",\n      "name": "Guide Funnel",\n      "trigger_keywords": ["GUIDE"],\n      "safety_mode": "draft_approve",\n      "is_active": true\n    }\n  ]\n}`,
      },
      {
        id: "create-playbook",
        method: "POST",
        path: "/api/v1/playbooks",
        title: "Create or update playbook",
        description:
          "Creates a new multi-step Automation (or updates one if id is passed). Defaults to draft_approve for safe rollout.",
        scope: "playbooks:write",
        mcpTool: "create_or_update_playbook",
        safetyTag: "Mutates config",
        rateLimit: "60 / min",
        params: [
          { name: "name", location: "body", type: "string", required: true, description: "Playbook display name (2–100 chars)." },
          { name: "triggerKeywords", location: "body", type: "string[]", required: true, description: "Keywords or emojis that trigger the DM." },
          { name: "openingDmTemplate", location: "body", type: "string", required: true, description: "First DM text (supports {{handle}})." },
          { name: "aiCloserGoal", location: "body", type: "string", required: true, description: "Instructions for AI follow-up replies." },
          { name: "approvedLinks", location: "body", type: "object[]", required: false, description: "Whitelist of { label, url } AI is allowed to send." },
          { name: "safetyMode", location: "body", type: "enum", required: false, description: "draft_approve (default) or auto_send." },
        ],
        curl: `curl -X POST "https://inboxhog.com/api/v1/playbooks" \\\n  -H "X-API-Key: $INBOXHOG_API_KEY" \\\n  -H "Content-Type: application/json" \\\n  -d '{"name":"Free Guide","triggerKeywords":["GUIDE"],"openingDmTemplate":"Hey {{handle}}, here is the guide!","aiCloserGoal":"Share the guide link and ask for their email.","approvedLinks":[{"label":"Guide","url":"https://example.com/guide"}],"safetyMode":"draft_approve"}'`,
        response: `{\n  "ok": true,\n  "playbook": {\n    "id": "c4a8...",\n    "name": "Free Guide",\n    "safety_mode": "draft_approve"\n  }\n}`,
      },
    ],
  },
  {
    id: "reels",
    title: "Reels & Media",
    summary: "Direct-to-R2 video upload presigning and scheduled Reel publishing.",
    endpoints: [
      {
        id: "presign-media",
        method: "POST",
        path: "/api/v1/media/presign",
        title: "Presign R2 video upload",
        description:
          "Returns a short-lived signed Cloudflare R2 PUT URL for uploading an MP4 directly without passing video bytes through InboxHog.",
        scope: "reels:write",
        safetyTag: "Signed upload",
        rateLimit: "30 / min",
        params: [
          { name: "fileName", location: "body", type: "string", required: true, description: "Source filename (e.g. launch.mp4)." },
          { name: "contentType", location: "body", type: "string", required: true, description: "video/mp4 or video/quicktime." },
          { name: "fileSizeBytes", location: "body", type: "number", required: true, description: "Exact byte length signed into the PUT request." },
        ],
        curl: `curl -X POST "https://inboxhog.com/api/v1/media/presign" \\\n  -H "X-API-Key: $INBOXHOG_API_KEY" \\\n  -H "Content-Type: application/json" \\\n  -d '{"fileName":"reel.mp4","contentType":"video/mp4","fileSizeBytes":12480000}'`,
        response: `{\n  "uploadUrl": "https://<account>.r2.cloudflarestorage.com/...",\n  "mediaObjectKey": "reels/<workspace>/reel.mp4"\n}`,
      },
      {
        id: "schedule-reel",
        method: "POST",
        path: "/api/v1/reels/schedule",
        title: "Schedule Instagram Reel",
        description:
          "Schedules a previously uploaded R2 video for publishing via Upstash QStash and optionally attaches a Playbook.",
        scope: "reels:write",
        mcpTool: "schedule_instagram_reel",
        safetyTag: "Publishes externally",
        rateLimit: "30 / min",
        params: [
          { name: "mediaObjectKey", location: "body", type: "string", required: true, description: "Key returned by /api/v1/media/presign." },
          { name: "scheduledFor", location: "body", type: "ISO-8601", required: true, description: "Publish timestamp with timezone offset." },
          { name: "caption", location: "body", type: "string", required: false, description: "Instagram caption (up to 2,200 chars)." },
          { name: "playbookId", location: "body", type: "uuid", required: false, description: "Playbook attached to this Reel." },
        ],
        curl: `curl -X POST "https://inboxhog.com/api/v1/reels/schedule" \\\n  -H "X-API-Key: $INBOXHOG_API_KEY" \\\n  -H "Content-Type: application/json" \\\n  -d '{"mediaObjectKey":"reels/ws/reel.mp4","caption":"Comment GUIDE below","scheduledFor":"2026-12-25T14:00:00Z"}'`,
        response: `{\n  "ok": true,\n  "post": {\n    "id": "d9e1...",\n    "status": "scheduled",\n    "scheduled_for": "2026-12-25T14:00:00.000Z"\n  }\n}`,
      },
    ],
  },
  {
    id: "inbox",
    title: "Inbox",
    summary: "Read DM threads, review pending AI drafts, and approve or reply.",
    endpoints: [
      {
        id: "list-inbox",
        method: "GET",
        path: "/api/v1/inbox",
        title: "List inbox conversations",
        description:
          "Returns recent DM conversations and pending draft counts. Pass status=pending_drafts to filter threads awaiting review.",
        scope: "inbox:read",
        mcpTool: "list_inbox_conversations",
        safetyTag: "Read-only",
        rateLimit: "120 / min",
        params: [
          { name: "status", location: "query", type: "string", required: false, description: "Optional filter: pending_drafts, unread, or paused." },
        ],
        curl: `curl "https://inboxhog.com/api/v1/inbox?status=pending_drafts" \\\n  -H "X-API-Key: $INBOXHOG_API_KEY"`,
        response: `{\n  "conversations": [\n    {\n      "id": "8a1c...",\n      "participant_handle": "creator_demo",\n      "ai_paused": false,\n      "pending_drafts": 1\n    }\n  ]\n}`,
      },
      {
        id: "reply-inbox",
        method: "POST",
        path: "/api/v1/inbox/{id}/reply",
        title: "Approve draft or send DM",
        description:
          "Approves a pending AI draft or sends a manual DM within Meta's 24h DM / 7d comment window. Manual replies auto-pause AI on that thread.",
        scope: "inbox:write",
        mcpTool: "approve_or_send_dm",
        safetyTag: "Sends IG DM",
        rateLimit: "60 / min",
        params: [
          { name: "id", location: "path", type: "uuid", required: true, description: "Conversation UUID." },
          { name: "approve", location: "body", type: "boolean", required: false, description: "Set true to approve the latest pending draft." },
          { name: "text", location: "body", type: "string", required: false, description: "Manual reply text (max 1,000 chars)." },
        ],
        curl: `curl -X POST "https://inboxhog.com/api/v1/inbox/8a1c.../reply" \\\n  -H "X-API-Key: $INBOXHOG_API_KEY" \\\n  -H "Content-Type: application/json" \\\n  -d '{"text":"Sent you the guide — check it out!"}'`,
        response: `{\n  "ok": true,\n  "message": {\n    "id": "f02b...",\n    "delivery_state": "sent"\n  }\n}`,
      },
    ],
  },
  {
    id: "leads",
    title: "Leads",
    summary: "Query and export captured Instagram leads as JSON or formula-safe CSV.",
    endpoints: [
      {
        id: "list-leads",
        method: "GET",
        path: "/api/v1/leads",
        title: "List or export leads",
        description:
          "Returns captured leads filtered by intent (hot, warm, cold), email presence, or search query. Supports CSV export.",
        scope: "leads:read",
        safetyTag: "Read-only",
        rateLimit: "120 / min",
        params: [
          { name: "intent", location: "query", type: "enum", required: false, description: "hot, warm, or cold." },
          { name: "format", location: "query", type: "enum", required: false, description: "json (default) or csv." },
        ],
        curl: `curl "https://inboxhog.com/api/v1/leads?intent=hot&format=json" \\\n  -H "X-API-Key: $INBOXHOG_API_KEY"`,
        response: `{\n  "leads": [\n    {\n      "ig_handle": "creator_demo",\n      "email": "alex@example.com",\n      "intent": "hot"\n    }\n  ]\n}`,
      },
    ],
  },
  {
    id: "discovery",
    title: "Discovery & Health",
    summary: "Public health and OAuth 2.1 RFC 8414 / RFC 9728 discovery metadata.",
    endpoints: [
      {
        id: "health-check",
        method: "GET",
        path: "/api/health",
        title: "Service health probe",
        description:
          "Minimal public health endpoint used by Docker healthchecks, uptime monitors, and Railway/Coolify readiness probes.",
        scope: "Public",
        safetyTag: "Read-only",
        rateLimit: "Unrestricted",
        params: [],
        curl: `curl "https://inboxhog.com/api/health"`,
        response: `{ "ok": true, "status": "healthy" }`,
      },
      {
        id: "oauth-as-metadata",
        method: "GET",
        path: "/.well-known/oauth-authorization-server",
        title: "OAuth 2.1 server metadata",
        description:
          "RFC 8414 discovery metadata enabling zero-config pairing with Claude Web, ChatGPT, and MCP Inspector.",
        scope: "Public",
        safetyTag: "Read-only",
        rateLimit: "Unrestricted",
        params: [],
        curl: `curl "https://inboxhog.com/.well-known/oauth-authorization-server"`,
        response: `{\n  "issuer": "https://inboxhog.com",\n  "authorization_endpoint": "https://inboxhog.com/oauth/authorize",\n  "token_endpoint": "https://inboxhog.com/oauth/token",\n  "registration_endpoint": "https://inboxhog.com/oauth/register"\n}`,
      },
      {
        id: "oauth-pr-metadata",
        method: "GET",
        path: "/.well-known/oauth-protected-resource",
        title: "Protected resource metadata",
        description:
          "RFC 9728 metadata advertising /api/mcp and supported OAuth scopes to remote MCP clients.",
        scope: "Public",
        safetyTag: "Read-only",
        rateLimit: "Unrestricted",
        params: [],
        curl: `curl "https://inboxhog.com/.well-known/oauth-protected-resource"`,
        response: `{\n  "resource": "https://inboxhog.com/api/mcp",\n  "authorization_servers": ["https://inboxhog.com"]\n}`,
      },
    ],
  },
];

export const MCP_TOOLS_REFERENCE = [
  { name: "list_playbooks", scope: "playbooks:write / inbox:read", desc: "Inspect all active Playbooks and approved links." },
  { name: "create_or_update_playbook", scope: "playbooks:write", desc: "Create or update a multi-step Automation (defaults to draft_approve)." },
  { name: "presign_media_upload", scope: "reels:write", desc: "Request a short-lived signed PUT URL to upload a vertical MP4 Reel (up to 100 MB)." },
  { name: "schedule_instagram_reel", scope: "reels:write", desc: "Schedule an uploaded R2 MP4 Reel with an optional Playbook." },
  { name: "list_inbox_conversations", scope: "inbox:read", desc: "List DM threads and highlight pending AI drafts." },
  { name: "approve_or_send_dm", scope: "inbox:write", desc: "Approve a draft or send a manual DM inside the Meta window." },
  { name: "list_leads", scope: "leads:read", desc: "List captured Instagram leads filtered by intent (hot, warm, cold) or search query." },
  { name: "get_daily_lead_report", scope: "stats:read", desc: "Summarize daily inbound caught, DMs sent, emails, and hot leads." },
];

export const WEBHOOK_EVENTS_REFERENCE = [
  {
    event: "lead.captured",
    desc: "Fires whenever the AI Closer extracts an email address or new contact profile from an Instagram DM.",
  },
  {
    event: "lead.hot",
    desc: "Fires when a lead is upgraded to hot buying intent so your team can alert Slack or CRM instantly.",
  },
  {
    event: "webhook.test",
    desc: "Fires when an admin clicks Send Test Event in Settings to verify HTTPS delivery and HMAC signing.",
  },
];

export const ERROR_CODES_REFERENCE = [
  { status: "400", code: "invalid_request", meaning: "Payload failed Zod validation or unsafe HTTPS URL was blocked." },
  { status: "401", code: "invalid_token", meaning: "Missing, expired, malformed, or revoked Bearer / X-API-Key token." },
  { status: "403", code: "insufficient_scope", meaning: "Token or API key lacks the required scope (or user lacks admin role)." },
  { status: "404", code: "not_found", meaning: "Requested Playbook, Reel, or conversation does not exist in this workspace." },
  { status: "409", code: "conflict", meaning: "Draft was already approved/dismissed by another operator or process." },
  { status: "429", code: "rate_limited", meaning: "Exceeded route rate limit or daily Meta anti-ban DM cap. Respect Retry-After." },
];

export interface CompetitorComparison {
  id: string;
  name: string;
  shortBadge: string;
  accentHex: string;
  summary: string;
  pricing: { c500: number | null; c5000: number | null; c25000: number | null };
  planLabel: { c500: string; c5000: string; c25000: string };
  hasOpenSource: boolean;
  hasMcpCli: boolean;
  hasReelScheduler: boolean;
  hasAiCloser: string;
  hasFollowGate: boolean;
  hasButtonCards: boolean;
  switchSteps: string[];
}

export const COMPETITOR_COMPARISONS: CompetitorComparison[] = [
  {
    id: "manychat",
    name: "ManyChat",
    shortBadge: "MC",
    accentHex: "#0084FF",
    summary:
      "The market leader for multi-channel visual flowcharts (IG, TikTok, WhatsApp, SMS). Bills by active contacts, so viral Reels push monthly bills up quickly.",
    pricing: { c500: 29, c5000: 45, c25000: 145 },
    planLabel: { c500: "Pro · 500", c5000: "Pro · 5k", c25000: "Pro · 25k" },
    hasOpenSource: false,
    hasMcpCli: false,
    hasReelScheduler: false,
    hasAiCloser: "Add-on",
    hasFollowGate: true,
    hasButtonCards: true,
    switchSteps: [
      "Export your contact list from ManyChat as CSV.",
      "Connect your Instagram Professional account in InboxHog Settings.",
      "Recreate your top 1–3 keyword triggers as multi-step Automations (start in Draft & Approve).",
    ],
  },
  {
    id: "linkdm",
    name: "LinkDM",
    shortBadge: "LD",
    accentHex: "#7C3AED",
    summary:
      "Clean, reliable comment-to-DM link delivery metered by monthly DM caps. Great for simple link drops, but lacks an AI Closer, Reel scheduler, CLI, or MCP.",
    pricing: { c500: 19, c5000: 19, c25000: 99 },
    planLabel: { c500: "Pro · 25k DMs", c5000: "Pro · 25k DMs", c25000: "Platinum+" },
    hasOpenSource: false,
    hasMcpCli: false,
    hasReelScheduler: false,
    hasAiCloser: "No",
    hasFollowGate: true,
    hasButtonCards: true,
    switchSteps: [
      "Note your active Post/Reel trigger keywords from LinkDM.",
      "Connect Instagram inside InboxHog and paste your approved offer URLs.",
      "Turn on your Playbook with rotated public replies and optional AI follow-ups.",
    ],
  },
  {
    id: "instantdm",
    name: "InstantDM",
    shortBadge: "ID",
    accentHex: "#0EA5E9",
    summary:
      "Flat-rate IG + FB automation with a visual editor and AI key option. Closed-source with no Docker self-hosting, no CLI, and no Remote MCP server.",
    pricing: { c500: 12, c5000: 30, c25000: 30 },
    planLabel: { c500: "Legend Pro", c5000: "Trendsetter", c25000: "Trendsetter" },
    hasOpenSource: false,
    hasMcpCli: false,
    hasReelScheduler: false,
    hasAiCloser: "Trendsetter",
    hasFollowGate: true,
    hasButtonCards: true,
    switchSteps: [
      "Connect your Instagram account in InboxHog (or deploy via Docker).",
      "Paste your existing OpenAI/Gemini/Anthropic key in Settings if desired.",
      "Create your Playbooks and wire n8n/Zapier using ih_live_ API keys.",
    ],
  },
  {
    id: "inro",
    name: "Inrō",
    shortBadge: "IN",
    accentHex: "#10B981",
    summary:
      "Built for IG CRM & AI sales agents with multi-step visual chat flows. Scales pricing with active monthly contacts and stays closed-source.",
    pricing: { c500: 14, c5000: 59, c25000: 149 },
    planLabel: { c500: "Pro · 500", c5000: "Pro · 5k", c25000: "Pro · 25k" },
    hasOpenSource: false,
    hasMcpCli: false,
    hasReelScheduler: false,
    hasAiCloser: "Yes",
    hasFollowGate: true,
    hasButtonCards: true,
    switchSteps: [
      "Export contacts from Inrō CRM as CSV.",
      "Move your AI closer prompt and allowed URLs into an InboxHog Playbook.",
      "Sync lead.hot webhooks straight into HubSpot, Notion, or Sheets via n8n.",
    ],
  },
  {
    id: "creatorflow",
    name: "CreatorFlow",
    shortBadge: "CF",
    accentHex: "#F59E0B",
    summary:
      "Lightweight budget comment-to-DM tool capped at 5k–10k DMs/month on lower tiers. Ideal for basic drops without scheduling, CRM, or agent APIs.",
    pricing: { c500: 15, c5000: 15, c25000: 30 },
    planLabel: { c500: "Pro · 5k DMs", c5000: "Pro · 5k DMs", c25000: "Growth · 10k+" },
    hasOpenSource: false,
    hasMcpCli: false,
    hasReelScheduler: false,
    hasAiCloser: "Limited",
    hasFollowGate: false,
    hasButtonCards: true,
    switchSteps: [
      "Connect Instagram inside InboxHog Settings.",
      "Copy your keyword + DM reply into a new Playbook.",
      "Schedule your next Reel directly from Automations & Reels with the funnel attached.",
    ],
  },
  {
    id: "stack",
    name: "Scheduler + ManyChat Stack",
    shortBadge: "2X",
    accentHex: "#64748B",
    summary:
      "Paying separately for a Reel scheduler (Later/Buffer/Metricool) plus ManyChat means two logins, two bills, and zero link between your scheduled Reel and its DM flow.",
    pricing: { c500: 54, c5000: 70, c25000: 170 },
    planLabel: { c500: "2 tools · 500", c5000: "2 tools · 5k", c25000: "2 tools · 25k" },
    hasOpenSource: false,
    hasMcpCli: false,
    hasReelScheduler: true,
    hasAiCloser: "Add-on",
    hasFollowGate: true,
    hasButtonCards: true,
    switchSteps: [
      "Connect Instagram once inside InboxHog.",
      "Upload your next Reel MP4 in Automations & Reels and attach its automation on the same screen.",
      "Cancel duplicate tools once your first scheduled Reel captures leads end-to-end.",
    ],
  },
];

export interface SearchEntry {
  id: string;
  group: "Help" | "API & MCP" | "Pages";
  title: string;
  subtitle: string;
  href: string;
}

export const SEARCH_INDEX: SearchEntry[] = [
  { id: "pg-pricing", group: "Pages", title: "Pricing & Plan Calculator", subtitle: "Compare Starter, Pro, Agency & free self-hosting", href: "/pricing" },
  { id: "pg-compare", group: "Pages", title: "Compare InboxHog vs Alternatives", subtitle: "ManyChat, LinkDM, InstantDM, Inrō & CreatorFlow", href: "/compare" },
  { id: "pg-docs", group: "API & MCP", title: "Getting started (REST API & MCP)", subtitle: "Create an ih_live_ key and run your first request", href: "/docs#getting-started" },
  { id: "pg-auth", group: "API & MCP", title: "Authentication & OAuth 2.1", subtitle: "Static X-API-Key, Bearer tokens & PKCE", href: "/docs#authentication" },
  { id: "pg-errors", group: "API & MCP", title: "Errors & Rate Limits", subtitle: "HTTP status codes and anti-ban DM caps", href: "/docs#errors" },
  { id: "pg-mcp", group: "API & MCP", title: "Remote MCP Server (/api/mcp)", subtitle: "8 Streamable HTTP tools + Cloud Proxy", href: "/docs#mcp" },
  { id: "pg-cli", group: "API & MCP", title: "CLI (npx inboxhog) & SKILL.md", subtitle: "Operate InboxHog from coding agents", href: "/docs#cli" },
  { id: "pg-webhooks", group: "API & MCP", title: "Outgoing Signed Webhooks", subtitle: "lead.captured, lead.hot, HMAC verification", href: "/docs#webhooks" },
  { id: "pg-selfhost", group: "API & MCP", title: "Docker Self-Hosting (AGPL-3.0)", subtitle: "One-command docker compose up + Meta setup", href: "/docs#self-hosting" },
  ...HELP_ALL_ARTICLES.map((a) => ({
    id: `help-${a.id}`,
    group: "Help" as const,
    title: a.title,
    subtitle: `${a.category} · ${a.summary}`,
    href: `/help#${a.id}`,
  })),
  ...API_ENDPOINT_GROUPS.flatMap((g) =>
    g.endpoints.map((ep) => ({
      id: `api-${ep.id}`,
      group: "API & MCP" as const,
      title: `${ep.method} ${ep.path}`,
      subtitle: `${ep.title} · ${ep.scope}`,
      href: `/docs#${g.id}`,
    }))
  ),
];
