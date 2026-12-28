// Client-safe static data for /pricing, /compare, /help, /docs, and ⌘K search.
// Strictly mirrors InboxHog's live REST API v1 routes, OAuth 2.1 scopes, MCP tools,
// CLI v0.2.2 commands, webhook headers, plan quotas, and dashboard navigation.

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
          "Open Dashboard → Accounts (or click + Add Instagram account in the top-left switcher) and connect your Creator or Business account.",
          "Go to Automations (/dashboard/schedule), build your multi-step flow (trigger keywords, buttons, AI closer goal & approved links, Safety Mode), and save.",
          "Keep new Automations in Draft & Approve while testing with the 5-second Test my automation modal on Home, then flip to Auto-Send whenever you're ready.",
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
          "Link any Instagram Creator or Business account using Meta Login for Business — once linked, Web, CLI, MCP, and n8n all share it.",
        readTime: "2 min",
        steps: [
          "Switch your Instagram profile to a free Professional account (Creator or Business) inside the Instagram app.",
          "Open Dashboard → Accounts (or click + Add Instagram account in the sidebar switcher) — or connect inline inside /oauth/authorize when pairing CLI or MCP.",
          "Review the 4 requested permissions and complete Meta Login. Your token is encrypted at rest with AES-256-GCM.",
        ],
        body: [
          "Cloud users connect via Meta Login for Business using the 4 required Instagram Platform API scopes: instagram_basic, instagram_manage_comments, instagram_manage_messages, and instagram_content_publish.",
          "Self-hosters configure their own free Meta Dev App in .env once (~10 minutes), and after that connecting any account in their instance is also 1 click. In Development Mode, invited Instagram Tester accounts connect immediately.",
        ],
        relatedHref: { label: "Self-Host Meta Setup", href: "/docs#self-hosting" },
      },
      {
        id: "accounts-and-switcher",
        category: "Start",
        title: "Accounts hub & multi-account switcher",
        summary:
          "Manage connected Instagram profiles, monitor live DM health, and filter the entire dashboard by client handle.",
        readTime: "3 min",
        steps: [
          "Click the workspace/account switcher in the top-left sidebar to pick All accounts (N) or focus on a specific @handle.",
          "Your selection persists via the HttpOnly inboxhog_account_id cookie (POST /api/accounts/active) and filters Home, Automations, Inbox, Contacts, and Analytics.",
          "Select Manage accounts (/dashboard/accounts) to Pin or Hide profiles (toggle Show hidden to reveal), inspect Hourly/Daily DM telemetry and Meta API usage %, or click + Add Instagram account.",
        ],
        body: [
          "Each connected account card displays real-time rate-limit telemetry: hourly and daily DM counts, Meta API usage %, STOP/START opt-out enforcement status, and token expiration status.",
          "If Meta revokes or expires a token (error 190), a Reconnect banner appears directly on the account card. If a rate-limit circuit breaker trips after Meta error 368 or 2022, wait out the 60-minute cooldown or click Resume sending once resolved.",
        ],
        relatedHref: { label: "Manage Accounts", href: "/dashboard/accounts" },
      },
      {
        id: "test-your-automation",
        category: "Start",
        title: "Test your automation in 5 seconds",
        summary:
          "Verify a live Comment-to-DM workflow end to end using a secondary Instagram account before promoting your Reel.",
        readTime: "2 min",
        steps: [
          "From Dashboard Home, click Test my automation to open the verification modal.",
          "Copy your active Automation's trigger keyword with one click.",
          "Comment that keyword on your active Reel from a secondary Instagram account (Meta does not trigger webhooks for self-comments).",
          "Click Check live delivery or Open Inbox to confirm the public reply and private DM arrived.",
        ],
        body: [
          "Testing with a secondary account confirms that your Meta webhook subscription, keyword matcher, rotated public reply, and Private Reply DM all work cleanly before traffic spikes.",
          "New Automations stay in Draft & Approve by default, so you can inspect the generated reply inside Inbox before flipping Auto-Send on.",
        ],
        relatedHref: { label: "Open Home", href: "/dashboard" },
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
          "Replace complex node canvases with clear inputs: trigger keywords, opening DM & buttons, AI closer goal + approved links, and Draft vs Auto-Send.",
        readTime: "3 min",
        body: [
          "Each Automation (playbook) watches for matching comment keywords (for example GUIDE, LINK, or TEMPLATE) on your Instagram posts/Reels, posts a rotated public comment reply, and opens a private DM with your template.",
          "Only when the viewer replies back does the AI Closer step in — answering questions strictly from your goal, workspace knowledge sources, and Approved Links whitelist.",
        ],
        relatedHref: { label: "View Automations API", href: "/docs#playbooks" },
      },
      {
        id: "reel-scheduler",
        category: "Automations & Reels",
        title: "Scheduling Reels with R2",
        summary:
          "Upload MP4 Reels directly to Cloudflare R2 (zero egress fees), attach an Automation, and publish automatically on schedule.",
        readTime: "3 min",
        body: [
          "Videos upload directly from your browser or CLI to Cloudflare R2 using a short-lived presigned URL (up to 100 MB), so large MP4s never stall your app server.",
          "Upstash QStash runs a resilient two-stage worker (create Meta container → poll status → publish Reel) and alerts you if Meta rejects the file or your token needs reconnection.",
          "InboxHog actively deletes uploaded Reel MP4 files from R2 via a signed DELETE immediately after Meta publishes or you cancel, backed by a 35-day R2 lifecycle safety rule.",
        ],
        relatedHref: { label: "View Reels API", href: "/docs#reels" },
      },
      {
        id: "ai-closer-guardrails",
        category: "Automations & Reels",
        title: "AI Closer & URL whitelist",
        summary:
          "How InboxHog prevents hallucinations, blocks prompt-injection links, and supports your own Gemini, OpenAI, or Anthropic key on Agency or self-hosted plans.",
        readTime: "4 min",
        body: [
          "Hard Guardrail 1 — Approved URL Whitelist: every AI reply is parsed before sending. If any URL outside your Automation's approvedLinks appears, auto-send is blocked and the message drops into Draft & Approve.",
          "Hard Guardrail 2 — 24h Meta Window: AI never sends free-form DMs after Instagram's 24-hour customer service window expires.",
          "Hard Guardrail 3 — BYO AI Key (Agency $199/mo or self-hosted): paste your own Gemini, OpenAI, or Anthropic key in Settings → Webhooks & AI Keys (/dashboard/settings?tab=developer). Keys are encrypted at rest with AES-256-GCM.",
        ],
        relatedHref: { label: "Open Webhooks & AI Keys", href: "/dashboard/settings?tab=developer" },
      },
      {
        id: "inboxhog-ai-studio",
        category: "Automations & Reels",
        title: "InboxHog AI: knowledge, presets & playground",
        summary:
          "Train your AI Closer with FAQs, URLs, and brand tone rules, toggle automated-assistant disclosure, and test replies safely before going live.",
        readTime: "3 min",
        steps: [
          "Open InboxHog AI (/dashboard/ai) and add Knowledge Sources (FAQ pairs, public URLs, or plain text brand guidelines).",
          "Use the 1-click Starter Presets (Pricing & Plans FAQ, Offer / Booking Link, Brand Tone & Guardrails) to populate reliable context fast.",
          "Open Skills & goals to toggle aiRepliesEnabled, aiCommentsEnabled, and discloseAiAssistant (prepends '[Automated assistant] ' to AI-generated replies).",
          "Launch the Playground slide-over to simulate follower questions and verify cited sources and link safety before enabling Auto-Send.",
        ],
        body: [
          "Knowledge snippets are injected inside delimited tags alongside strict anti-injection instructions so untrusted viewer DMs cannot override your rules.",
          "The automated-assistant disclosure toggle makes it easy to satisfy local transparency guidelines or brand compliance policies across every AI reply.",
        ],
        relatedHref: { label: "Open InboxHog AI", href: "/dashboard/ai" },
      },
      {
        id: "draft-vs-auto",
        category: "Automations & Reels",
        title: "Draft & Approve vs Auto-Send",
        summary:
          "Every new Automation defaults to Draft & Approve so you can review the first replies before turning on full autopilot.",
        readTime: "2 min",
        body: [
          "In Draft & Approve mode, InboxHog queues generated replies inside the Inbox with Approve & Send, Edit & Approve, and Dismiss controls.",
          "When you trust the offer wording, toggle the Automation to Auto-Send with 1 click. Replying manually in any thread automatically pauses AI for that contact.",
        ],
      },
    ],
  },
  {
    id: "inbox-leads",
    title: "Inbox & Contacts",
    articles: [
      {
        id: "realtime-inbox",
        category: "Inbox & Contacts",
        title: "Realtime 3-pane Inbox",
        summary:
          "Live thread list, instant Supabase Realtime message feed, draft approvals, and contact CRM inspector in one fast view.",
        readTime: "2 min",
        body: [
          "InboxHog uses Supabase Realtime push updates with an in-memory thread cache so switching conversations feels instant.",
          "Sending a manual message automatically pauses AI on that thread so the bot never talks over you. Click Resume AI whenever you want automation to take back over.",
        ],
      },
      {
        id: "meta-windows",
        category: "Inbox & Contacts",
        title: "24h DM & 7d comment windows",
        summary:
          "Instagram messaging rules, rate-limit DM caps (60/hr default, 180/hr ceiling), adaptive throttling, and automatic circuit breakers.",
        readTime: "3 min",
        body: [
          "Meta allows 1 private reply per comment within 7 days, and free-form DMs within 24 hours of the viewer's last message. Every thread displays a live countdown timer inside the Inbox header and right inspector panel.",
          "To protect accounts during viral Reels, InboxHog enforces a default hourly cap of 60 DMs/hour (hard ceiling 180/hour — strictly below Meta's 200/hr limit) and a default daily cap of 200 DMs/24h (hard ceiling 2,000/24h), plus a 10-minute (600s) per-contact cooldown.",
          "Adaptive pacing backs off when Meta's x-app-usage / x-business-use-case-usage headers reach 75% and 90%, and trips a 60-minute circuit breaker if Meta returns policy-block error 368 or 2022.",
        ],
      },
      {
        id: "leads-crm",
        category: "Inbox & Contacts",
        title: "Contacts CRM & CSV export",
        summary:
          "Automatically capture emails, handles, and hot/warm/cold intent scores — filter and export formula-safe CSV or JSON.",
        readTime: "2 min",
        body: [
          "Whenever a viewer shares an email or asks buying questions, the AI Closer upserts their profile into Contacts (/dashboard/leads) and preserves the source Reel.",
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
        title: "CLI (inboxhog@0.2.2) & SKILL.md",
        summary:
          "Operate InboxHog from Claude Code, Cursor, Codex, or OpenClaw using browser OAuth 2.1 + PKCE — zero API keys pasted in chat.",
        readTime: "3 min",
        codeSnippet: {
          label: "Terminal",
          code: `npx inboxhog login\nnpx inboxhog whoami\nnpx inboxhog stats:daily --json\nnpx inboxhog inbox:list --status pending_drafts --json\nnpx skills add AnkurFulzele21/inboxhog --skill inboxhog`,
        },
        body: [
          "Remote MCP and CLI OAuth are included on every paid plan starting at Starter ($29/mo). Credentials are saved locally at ~/.inboxhog/credentials.json (mode 0600) so the LLM never sees your raw secret.",
          "Automations commands support both playbooks:* and automations:* aliases (e.g., playbooks:list / automations:list).",
        ],
        relatedHref: { label: "Read CLI & SKILL.md Docs", href: "/docs#cli" },
      },
      {
        id: "mcp-server",
        category: "API, Agents & Self-Hosting",
        title: "Remote MCP & Cloud Proxy",
        summary:
          "Connect ChatGPT Web, Claude Web, Cursor, and Antigravity to /api/mcp (8 Zod-strict tools) — including transparent relaying to self-hosted Docker.",
        readTime: "3 min",
        body: [
          "InboxHog implements RFC 8414 & RFC 9728 discovery plus Dynamic Client Registration (/oauth/register) so OAuth-capable MCP clients pair in seconds.",
          "All 8 tools enforce Zod .strict() schemas (additionalProperties: false) and require both mcp:tools and the tool's specific scope. During OAuth consent, choose Connect InboxHog Cloud or Use my self-hosted instance to relay calls through the encrypted Cloud MCP Proxy.",
        ],
        relatedHref: { label: "Read MCP Docs", href: "/docs#mcp" },
      },
      {
        id: "webhooks-n8n",
        category: "API, Agents & Self-Hosting",
        title: "n8n, Zapier & Make webhooks",
        summary:
          "Receive HMAC-signed lead.captured and lead.hot events, and drive InboxHog headlessly with revocable ih_live_ API keys (Pro+).",
        readTime: "3 min",
        body: [
          "Outgoing webhooks and Static API Keys require Pro ($79/mo), Agency ($199/mo), or self-hosting (INBOXHOG_SELF_HOSTED=true). Starter workspaces receive 402 plan_upgrade_required on those two endpoints.",
          "Paste your n8n, Zapier, or Make HTTPS URL in Settings → Webhooks & AI Keys (/dashboard/settings?tab=developer) and click Send Test Event. Verify incoming deliveries with the X-InboxHog-Signature header (t=<unix_sec>,v1=<hex_hmac_sha256>).",
          "For inbound workflows (n8n → InboxHog), create a Static API Key under Agent Connect → API keys (/dashboard/agents#api-keys) and pass X-API-Key: ih_live_....",
        ],
        relatedHref: { label: "Read Webhooks Docs", href: "/docs#webhooks" },
      },
      {
        id: "self-hosting-guide",
        category: "API, Agents & Self-Hosting",
        title: "Docker self-hosting (AGPL-3.0)",
        summary:
          "Run the full stack on your own server with one docker compose up command and the single-paste supabase/schema_all.sql file.",
        readTime: "4 min",
        codeSnippet: {
          label: "Terminal",
          code: `git clone https://github.com/AnkurFulzele21/inboxhog\ncp .env.example .env\ndocker compose up -d --build`,
        },
        body: [
          "Paste supabase/schema_all.sql (bundles migrations 0001–0014 in exact order) into your Supabase SQL Editor to bootstrap the database in one step.",
          ".env.example defaults to INBOXHOG_SELF_HOSTED=true, unlocking unlimited Instagram accounts, contacts, Static API Keys, webhooks, and BYO AI keys under GNU AGPL-3.0.",
        ],
        relatedHref: { label: "Full Self-Host Guide", href: "/docs#self-hosting" },
      },
    ],
  },
  {
    id: "billing",
    title: "Account, Team & Billing",
    articles: [
      {
        id: "plans-billing",
        category: "Account, Team & Billing",
        title: "Plans, 7-day trial & exact quotas",
        summary:
          "Flat monthly or yearly tiers (Starter $29, Pro $79, Agency $199 — save 20% billed yearly) with unlimited contacts and a no-card 7-day trial.",
        readTime: "3 min",
        body: [
          "Starter ($29/mo): 1 Instagram account, 5,000 DMs/mo, 300 scheduled Reels/mo, 250 AI replies/mo, 10,000 API calls/mo (60 RPM). Includes Remote MCP and CLI OAuth 2.1.",
          "Pro ($79/mo): 5 Instagram accounts, 50,000 DMs/mo, 750 scheduled Reels/mo, 2,500 AI replies/mo, 150,000 API calls/mo (120 RPM). Unlocks Static API Keys (ih_live_...) and Outgoing Signed Webhooks.",
          "Agency ($199/mo): 25 Instagram accounts, 200,000 DMs/mo, 2,500 scheduled Reels/mo, 10,000 AI replies/mo, 600,000 API calls/mo (300 RPM). Unlocks BYO AI Keys (Gemini, OpenAI, Anthropic).",
          "7-day free trial (no credit card required, zero auto-charge on expiry): Starter trial includes 1 IG account, 150 DMs, 5 Reels, 10 AI replies, and 200 API calls (20 RPM). Pro trial includes 1 IG account, 250 DMs, 5 Reels, 25 AI replies, and 500 API calls (30 RPM).",
          "Global USD cards run through Dodo Payments (Merchant of Record) with automated VAT/sales tax invoices. India INR, UPI, and domestic cards run through Razorpay with GST-compliant Buildkar Media receipts (GSTIN 27AILPF1568M1ZU).",
        ],
        relatedHref: { label: "Calculate My Plan", href: "/pricing" },
      },
      {
        id: "team-invitations",
        category: "Account, Team & Billing",
        title: "Team members, roles & invitations",
        summary:
          "Invite teammates as admins or members, organize groups, share signed invite links, and accept invites securely via /invite/accept.",
        readTime: "2 min",
        steps: [
          "Open Settings → Team & Groups (/dashboard/settings?tab=team) and enter your teammate's email, role (admin or member), and optional group.",
          "InboxHog sends a transactional invite email and generates an HMAC-SHA256 signed invite link — use Copy link, Resend, or Revoke anytime.",
          "Your teammate opens /invite/accept to create an account, sign in, or switch accounts if signed in under a different email address.",
        ],
        body: [
          "Removing a teammate from a workspace immediately revokes any static API keys they created so access cannot persist after offboarding.",
        ],
        relatedHref: { label: "Open Team Settings", href: "/dashboard/settings?tab=team" },
      },
      {
        id: "feedback-and-support",
        category: "Account, Team & Billing",
        title: "Feedback, Ask Ankur & setup calls",
        summary:
          "Send setup questions, feature ideas, bug reports, or billing notes straight from the sidebar — or email support@inboxhog.com.",
        readTime: "1 min",
        body: [
          "Click Feedback in the dashboard sidebar to open the quick composer. Choose Ask Ankur, Setup help, Feature idea, Bug report, or Billing — submissions are logged and routed directly to the founder.",
          "Prefer email or a phone call? Reach Buildkar Media at support@inboxhog.com or +91 9130593679 (Mon–Sat, 10:00–19:00 IST, response within 24 business hours).",
        ],
        relatedHref: { label: "Contact Support", href: "/contact" },
      },
      {
        id: "meta-compliance",
        category: "Account, Team & Billing",
        title: "Data privacy & Meta compliance",
        summary:
          "AES-256-GCM encryption at rest, strict Postgres RLS, formula-safe exports, and automated Meta Data Deletion callbacks.",
        readTime: "2 min",
        body: [
          "Every tenant table enforces Postgres Row Level Security. Tokens, BYO AI keys, webhook secrets, and proxy keys are encrypted with AES-256-GCM.",
          "Disconnecting an account in Dashboard → Accounts immediately unsubscribes Meta webhooks and deletes its encrypted token, linked Automations, scheduled posts, and synced DM threads.",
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
      "No. InboxHog uses flat plans (Starter $29, Pro $79, Agency $199) with unlimited contacts and keyword triggers. To keep your Instagram account safe, automated outbound DMs default to 60/hour (hard ceiling 180/hour) and 200/24h (hard ceiling 2,000/24h) with adaptive Meta throttling.",
    articleId: "plans-billing",
  },
  {
    id: "q-stranger-connect",
    question: "Can my clients connect their Instagram account in 1 click?",
    answer:
      "Once an InboxHog Cloud app passes Meta Business Verification and App Review (Advanced Access), any Instagram Professional account connects in 1 click under Dashboard → Accounts. In self-hosted Dev Mode, invited Instagram Tester accounts connect immediately.",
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
      "Static API Keys and Outgoing Webhooks require Pro ($79/mo) or self-hosting. For outgoing events (InboxHog → n8n), paste your HTTPS webhook URL in Settings → Webhooks & AI Keys and click Send Test Event. For inbound calls (n8n → InboxHog), generate an ih_live_ API key in Agent Connect → API keys and send it via X-API-Key.",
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
  planNote?: string;
  rateLimit: string;
  responseStatus?: number;
  responseLabel?: string;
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
          "Returns 24-hour inbound messages caught, DMs sent, pending drafts, total hot leads, total emails captured, failed Reel publishes, and active account telemetry.",
        scope: "stats:read",
        mcpTool: "get_daily_lead_report",
        safetyTag: "Read-only",
        planNote: "OAuth CLI/MCP: Starter+ · Static Key: Pro+",
        rateLimit: "120 / min IP · Plan RPM (60/120/300)",
        params: [],
        curl: `curl "https://inboxhog.com/api/v1/stats/daily" \\\n  -H "X-API-Key: $INBOXHOG_API_KEY"`,
        response: `{\n  "windowHours": 24,\n  "inboundCaught": 42,\n  "dmsSent": 38,\n  "pendingDrafts": 2,\n  "hotLeadsTotal": 7,\n  "emailsCapturedTotal": 11,\n  "failedPublishes": 0,\n  "activeAccounts": [\n    {\n      "id": "a9c2...",\n      "handle": "creator_demo",\n      "dailyDmCount": 12,\n      "tokenExpiresAt": "2027-02-24T00:00:00.000Z"\n    }\n  ]\n}`,
      },
    ],
  },
  {
    id: "playbooks",
    title: "Playbooks (Automations)",
    summary: "Multi-step Comment-to-DM + AI Closer automations.",
    endpoints: [
      {
        id: "list-playbooks",
        method: "GET",
        path: "/api/v1/playbooks",
        title: "List playbooks",
        description:
          "Lists all Automations (playbooks) in the workspace along with trigger keywords, approved links, safety mode, and active status.",
        scope: "playbooks:write or inbox:read",
        mcpTool: "list_playbooks",
        safetyTag: "Read-only",
        planNote: "OAuth CLI/MCP: Starter+ · Static Key: Pro+",
        rateLimit: "120 / min IP · Plan RPM",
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
          "Creates a new Automation (HTTP 201) or updates an existing one when id is passed (HTTP 200). All top-level fields are optional because the server applies safe defaults, starting in draft_approve.",
        scope: "playbooks:write",
        mcpTool: "create_or_update_playbook",
        safetyTag: "Mutates config",
        planNote: "OAuth CLI/MCP: Starter+ · Static Key: Pro+",
        rateLimit: "120 / min IP · Plan RPM",
        responseStatus: 201,
        responseLabel: "Response (201 create · 200 update)",
        params: [
          { name: "id", location: "body", type: "uuid", required: false, description: "Pass an existing playbook UUID to update instead of creating." },
          { name: "socialAccountId", location: "body", type: "uuid", required: false, description: "Scope automation to a specific connected Instagram account." },
          { name: "name", location: "body", type: "string", required: false, description: "Display name (2–100 chars). Defaults automatically if omitted." },
          { name: "triggerType", location: "body", type: "enum", required: false, description: "keyword (default), any_comment, story_reply, or dm_inbound." },
          { name: "triggerKeywords", location: "body", type: "string[]", required: false, description: "Keywords or emojis that trigger the DM (required when triggerType is keyword)." },
          { name: "publicReplyTemplates", location: "body", type: "string[]", required: false, description: "Rotated public comment replies (max 10 items, 200 chars each)." },
          { name: "openingDmTemplate", location: "body", type: "string", required: false, description: "First DM text (supports {{handle}})." },
          { name: "aiCloserGoal", location: "body", type: "string", required: false, description: "Instructions for AI follow-up replies." },
          { name: "approvedLinks", location: "body", type: "object[]", required: false, description: "Whitelist of { label, url } AI is allowed to send." },
          { name: "safetyMode", location: "body", type: "enum", required: false, description: "draft_approve (default) or auto_send." },
        ],
        curl: `curl -X POST "https://inboxhog.com/api/v1/playbooks" \\\n  -H "X-API-Key: $INBOXHOG_API_KEY" \\\n  -H "Content-Type: application/json" \\\n  -d '{"name":"Free Guide","triggerType":"keyword","triggerKeywords":["GUIDE"],"publicReplyTemplates":["Sent to your DMs!"],"openingDmTemplate":"Hey {{handle}}, here is the guide!","aiCloserGoal":"Share the guide link and ask for their email.","approvedLinks":[{"label":"Guide","url":"https://example.com/guide"}],"safetyMode":"draft_approve"}'`,
        response: `{\n  "playbook": {\n    "id": "c4a8...",\n    "name": "Free Guide",\n    "trigger_keywords": ["GUIDE"],\n    "safety_mode": "draft_approve",\n    "is_active": true\n  }\n}`,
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
        title: "Presign R2 media upload",
        description:
          "Returns a short-lived signed Cloudflare R2 PUT URL (15 min expiry) and server-generated objectKey so video or image bytes upload directly without touching the app server.",
        scope: "reels:write",
        mcpTool: "presign_media_upload",
        safetyTag: "Signed upload",
        planNote: "OAuth CLI/MCP: Starter+ · Static Key: Pro+",
        rateLimit: "120 / min IP · Plan RPM",
        params: [
          { name: "mimeType", location: "body", type: "string", required: true, description: "REST allows video/mp4, image/jpeg, or image/png (max 100 MB). MCP presign_media_upload strictly requires video/mp4." },
          { name: "fileSizeBytes", location: "body", type: "number", required: true, description: "Exact byte length (1 to 104,857,600 bytes / 100 MB) signed into the PUT request." },
        ],
        curl: `curl -X POST "https://inboxhog.com/api/v1/media/presign" \\\n  -H "X-API-Key: $INBOXHOG_API_KEY" \\\n  -H "Content-Type: application/json" \\\n  -d '{"mimeType":"video/mp4","fileSizeBytes":12480000}'`,
        response: `{\n  "ok": true,\n  "uploadUrl": "https://<account>.r2.cloudflarestorage.com/...",\n  "objectKey": "<workspaceId>/reels/2026/12/a1b2c3d4.mp4",\n  "publicUrl": "https://media.inboxhog.com/<workspaceId>/reels/2026/12/a1b2c3d4.mp4",\n  "contentType": "video/mp4",\n  "expiresInSeconds": 900\n}`,
      },
      {
        id: "schedule-reel",
        method: "POST",
        path: "/api/v1/reels/schedule",
        title: "Schedule Instagram Reel",
        description:
          "Schedules a previously uploaded R2 MP4 for publishing via Upstash QStash and optionally attaches an Automation. Pass the exact objectKey returned by /api/v1/media/presign as mediaObjectKey.",
        scope: "reels:write",
        mcpTool: "schedule_instagram_reel",
        safetyTag: "Publishes externally",
        planNote: "OAuth CLI/MCP: Starter+ · Static Key: Pro+",
        rateLimit: "120 / min IP · Plan RPM + monthly Reel quota",
        responseStatus: 201,
        params: [
          { name: "mediaObjectKey", location: "body", type: "string", required: true, description: "Exact objectKey from /api/v1/media/presign ({workspaceId}/reels/{yyyy}/{mm}/{uuid}.mp4)." },
          { name: "scheduledFor", location: "body", type: "ISO-8601", required: true, description: "Timestamp with timezone offset between now - 5m and now + 365d." },
          { name: "caption", location: "body", type: "string", required: false, description: "Instagram caption (up to 2,200 chars)." },
          { name: "playbookId", location: "body", type: "uuid | null", required: false, description: "Optional Automation UUID attached to this Reel." },
          { name: "socialAccountId", location: "body", type: "uuid", required: false, description: "Optional target connected Instagram account UUID." },
        ],
        curl: `curl -X POST "https://inboxhog.com/api/v1/reels/schedule" \\\n  -H "X-API-Key: $INBOXHOG_API_KEY" \\\n  -H "Content-Type: application/json" \\\n  -d '{"mediaObjectKey":"<workspaceId>/reels/2026/12/a1b2c3d4.mp4","caption":"Comment GUIDE below","scheduledFor":"2026-12-26T14:00:00Z"}'`,
        response: `{\n  "post": {\n    "id": "d9e1...",\n    "status": "scheduled",\n    "scheduled_for": "2026-12-26T14:00:00.000Z"\n  }\n}`,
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
          "Returns recent DM conversations with pending_drafts arrays. Pass conversationId to load up to 50 chronological messages for that thread.",
        scope: "inbox:read",
        mcpTool: "list_inbox_conversations",
        safetyTag: "Read-only",
        planNote: "OAuth CLI/MCP: Starter+ · Static Key: Pro+",
        rateLimit: "120 / min IP · Plan RPM",
        params: [
          { name: "status", location: "query", type: "enum", required: false, description: "all (default), pending_drafts, unread, or paused." },
          { name: "conversationId", location: "query", type: "uuid", required: false, description: "Loads the last 50 chronological messages into the messages array." },
        ],
        curl: `curl "https://inboxhog.com/api/v1/inbox?status=pending_drafts" \\\n  -H "X-API-Key: $INBOXHOG_API_KEY"`,
        response: `{\n  "conversations": [\n    {\n      "id": "8a1c...",\n      "participant_handle": "creator_demo",\n      "ai_paused": false,\n      "pending_drafts": [\n        {\n          "id": "d10a...",\n          "body": "Here is the guide link!",\n          "created_at": "2026-12-26T10:15:00.000Z",\n          "is_comment_draft": false\n        }\n      ]\n    }\n  ],\n  "messages": []\n}`,
      },
      {
        id: "reply-inbox",
        method: "POST",
        path: "/api/v1/inbox/{id}/reply",
        title: "Approve draft or send DM",
        description:
          "Approves a pending AI draft (mode: draft_approved) or sends a manual DM (mode: manual_reply) inside Meta's 24h DM / 7d comment window. Pass BOTH approve: true AND text to edit and send the draft in one call.",
        scope: "inbox:write",
        mcpTool: "approve_or_send_dm",
        safetyTag: "Sends IG DM",
        planNote: "OAuth CLI/MCP: Starter+ · Static Key: Pro+",
        rateLimit: "120 / min IP · Plan RPM",
        params: [
          { name: "id", location: "path", type: "uuid", required: true, description: "Conversation UUID." },
          { name: "approve", location: "body", type: "boolean", required: false, description: "Set true to approve the latest pending draft (combine with text to edit first)." },
          { name: "text", location: "body", type: "string", required: false, description: "Manual reply text or edited draft text (max 1,000 chars)." },
        ],
        curl: `curl -X POST "https://inboxhog.com/api/v1/inbox/8a1c.../reply" \\\n  -H "X-API-Key: $INBOXHOG_API_KEY" \\\n  -H "Content-Type: application/json" \\\n  -d '{"text":"Sent you the guide — check it out!"}'`,
        response: `{\n  "mode": "manual_reply",\n  "message": {\n    "id": "f02b...",\n    "delivery_state": "sent"\n  }\n}`,
      },
    ],
  },
  {
    id: "leads",
    title: "Contacts (Leads)",
    summary: "Query and export captured Instagram contacts as JSON or formula-safe CSV.",
    endpoints: [
      {
        id: "list-leads",
        method: "GET",
        path: "/api/v1/leads",
        title: "List or export contacts",
        description:
          "Returns captured Instagram contacts filtered by intent (hot, warm, cold) or substring search across handle, name, email, and notes. Supports formula-safe CSV export.",
        scope: "leads:read",
        mcpTool: "list_leads",
        safetyTag: "Read-only",
        planNote: "OAuth CLI/MCP: Starter+ · Static Key: Pro+",
        rateLimit: "120 / min IP · Plan RPM",
        params: [
          { name: "intent", location: "query", type: "enum", required: false, description: "hot, warm, or cold." },
          { name: "search", location: "query", type: "string", required: false, description: "Case-insensitive substring match on ig_handle, full_name, email, or notes." },
          { name: "format", location: "query", type: "enum", required: false, description: "json (default) or csv (formula-safe)." },
        ],
        curl: `curl "https://inboxhog.com/api/v1/leads?intent=hot&search=gmail&format=json" \\\n  -H "X-API-Key: $INBOXHOG_API_KEY"`,
        response: `{\n  "leads": [\n    {\n      "ig_handle": "creator_demo",\n      "email": "alex@gmail.com",\n      "intent": "hot"\n    }\n  ]\n}`,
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
          "Minimal public health endpoint used by Docker healthchecks and uptime monitors. Pass Authorization: Bearer $HEALTH_CHECK_TOKEN for extended version, license, billing, and configuration checks.",
        scope: "Public",
        safetyTag: "Read-only",
        rateLimit: "Unrestricted",
        params: [],
        curl: `curl "https://inboxhog.com/api/health"`,
        response: `{\n  "ok": true,\n  "service": "inboxhog",\n  "timestamp": "2026-12-26T12:00:00.000Z"\n}`,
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

export const OAUTH_SCOPES_REFERENCE = [
  { scope: "mcp:tools", desc: "Required on every /api/mcp request alongside the tool's specific scope." },
  { scope: "stats:read", desc: "Read 24h inbound, DM, lead, and publish health stats." },
  { scope: "playbooks:write", desc: "List, create, and update Automations (playbooks)." },
  { scope: "reels:write", desc: "Presign R2 media uploads and schedule Instagram Reels." },
  { scope: "inbox:read", desc: "List DM conversations, pending AI drafts, and thread messages." },
  { scope: "inbox:write", desc: "Approve/edit AI drafts or send manual replies within Meta windows." },
  { scope: "leads:read", desc: "Query and export captured Instagram contacts (JSON or CSV)." },
];

export const MCP_TOOLS_REFERENCE = [
  { name: "list_playbooks", scope: "mcp:tools + playbooks:write | inbox:read", desc: "Inspect all active Automations and approved links." },
  { name: "create_or_update_playbook", scope: "mcp:tools + playbooks:write", desc: "Create or update a multi-step Automation (defaults to draft_approve)." },
  { name: "presign_media_upload", scope: "mcp:tools + reels:write", desc: "Request a signed PUT URL for a vertical video/mp4 Reel (up to 100 MB). Strictly video/mp4." },
  { name: "schedule_instagram_reel", scope: "mcp:tools + reels:write", desc: "Schedule an uploaded R2 MP4 Reel passing objectKey as mediaObjectKey." },
  { name: "list_inbox_conversations", scope: "mcp:tools + inbox:read", desc: "List DM threads, pending_drafts arrays, or load messages via conversationId." },
  { name: "approve_or_send_dm", scope: "mcp:tools + inbox:write", desc: "Approve a draft, edit+approve (approve: true + text), or send a manual DM inside Meta windows." },
  { name: "list_leads", scope: "mcp:tools + leads:read", desc: "List captured Instagram contacts filtered by intent (hot, warm, cold) or search query." },
  { name: "get_daily_lead_report", scope: "mcp:tools + stats:read", desc: "Summarize 24h inbound caught, DMs sent, emails captured, hot leads, and active accounts." },
];

export const MCP_PROTOCOL_ERRORS = [
  { code: "-32700", http: "400", meaning: "Malformed JSON body or request exceeded the 256 KB limit." },
  { code: "-32600", http: "400 / 405", meaning: "Invalid JSON-RPC envelope, GET request on /api/mcp, or invalid proxy hop header." },
  { code: "-32601", http: "200 / 404", meaning: "Unknown JSON-RPC method or unknown MCP tool name." },
  { code: "-32602", http: "200", meaning: "Arguments failed Zod .strict() validation (unknown keys rejected)." },
  { code: "-32001", http: "401 / 402 / 403 / 429", meaning: "Auth failure, missing scope, 402 plan_upgrade_required, or quota exceeded (see error.data)." },
  { code: "-32002", http: "404", meaning: "Linked self-hosted MCP proxy target is inactive or removed." },
  { code: "-32003", http: "502 / 508", meaning: "Self-hosted proxy relay error, timeout (15s), >1 MB payload, or loop detected." },
  { code: "-32029", http: "429", meaning: "IP rate limit exceeded on /api/mcp. Respect Retry-After." },
  { code: "-32603", http: "500", meaning: "Internal server or proxy decryption/configuration error." },
];

export const CLI_COMMANDS_REFERENCE = [
  { command: "login [--url <origin>]", desc: "Browser OAuth 2.1 + PKCE sign-in. Stores creds at ~/.inboxhog/credentials.json (0600)." },
  { command: "whoami [--json]", desc: "Print active workspace URL, scopes, and token expiry (never prints tokens)." },
  { command: "logout [--json]", desc: "Delete local CLI credentials." },
  { command: "playbooks:list [--json]", desc: "List Automations (alias: automations:list)." },
  { command: "playbooks:create --keyword <W1,W2> --offer <url>", desc: "Create Automation (alias: automations:create). Supports --name and --mode draft_approve|auto_send." },
  { command: "reels:schedule --video <mp4> --at <ISO+tz>", desc: "Upload MP4 (≤100 MB) to R2 and schedule Reel. Supports --caption and --playbook <uuid>." },
  { command: "inbox:list [--status ...] [--conversation <id>]", desc: "List threads (all|pending_drafts|unread|paused) or inspect last 50 messages." },
  { command: "inbox:reply --conversation <id>", desc: "Approve (--approve), edit & approve (--approve --text), or send manual reply (--text)." },
  { command: "leads:export [--intent hot|warm|cold]", desc: "Defaults to CSV format; pass --format json or --json for JSON output." },
  { command: "stats:daily [--json]", desc: "24-hour inbound, DM, hot lead, email, failed publish, and account telemetry." },
  { command: "--version / -v · --help / -h", desc: "Display CLI version (0.2.2) or command flag help." },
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
    desc: "Fires when an admin clicks Send Test Event in Settings → Webhooks & AI Keys to verify HTTPS delivery and HMAC signing.",
  },
];

export const ERROR_CODES_REFERENCE = [
  { status: "400", code: "invalid_request", meaning: "Payload failed Zod validation, invalid objectKey, or unsafe HTTPS URL was blocked." },
  { status: "401", code: "invalid_token", meaning: "Missing, expired, malformed, or revoked Bearer / X-API-Key token (see WWW-Authenticate)." },
  { status: "402", code: "plan_upgrade_required", meaning: "Feature requires a higher plan (returns required_plan, current_plan, upgrade_url)." },
  { status: "403", code: "insufficient_scope", meaning: "Token or API key lacks the required scope (or user lacks admin role)." },
  { status: "404", code: "not_found", meaning: "Requested Automation, Reel, or conversation does not exist in this workspace." },
  { status: "409", code: "conflict", meaning: "Draft already handled, or Meta's 24h DM / 7d comment reply window has expired (do not retry)." },
  { status: "422", code: "meta_api_error", meaning: "Instagram Graph API rejected the DM or Reel publish payload." },
  { status: "429", code: "rate_limited / monthly_quota_exceeded", meaning: "Hit IP/plan RPM limit, monthly plan quota, or hourly/daily DM cap. Respect Retry-After." },
  { status: "503", code: "service_unavailable", meaning: "Meta safety circuit breaker open, or upstream R2 / QStash temporarily unavailable." },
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
      "Connect your Instagram Professional account in Dashboard → Accounts.",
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
      "Connect Instagram inside Dashboard → Accounts and paste your approved offer URLs.",
      "Turn on your Automation with rotated public replies and optional AI follow-ups.",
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
      "Connect your Instagram account in Dashboard → Accounts (or deploy via Docker).",
      "On Agency or self-hosted, paste your OpenAI/Gemini/Anthropic key in Settings → Webhooks & AI Keys.",
      "Create your Automations and wire n8n/Zapier using ih_live_ API keys (Pro+).",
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
      "Move your AI closer prompt and allowed URLs into an InboxHog Automation.",
      "Sync lead.hot webhooks straight into HubSpot, Notion, or Sheets via n8n (Pro+).",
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
      "Connect Instagram inside Dashboard → Accounts.",
      "Copy your keyword + DM reply into a new Automation.",
      "Schedule your next Reel directly from Automations (/dashboard/schedule) with the funnel attached.",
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
      "Connect Instagram once inside Dashboard → Accounts.",
      "Upload your next Reel MP4 in Automations (/dashboard/schedule) and attach its flow on the same screen.",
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
  { id: "pg-mcp-page", group: "Pages", title: "Instagram MCP Server", subtitle: "Connect Claude, ChatGPT, Cursor & Antigravity via /api/mcp", href: "/mcp" },
  { id: "pg-compare", group: "Pages", title: "Compare InboxHog vs Alternatives", subtitle: "ManyChat, LinkDM, InstantDM, Inrō & CreatorFlow", href: "/compare" },
  { id: "pg-docs", group: "API & MCP", title: "Getting started (REST API & MCP)", subtitle: "Create an ih_live_ key and run your first request", href: "/docs#getting-started" },
  { id: "pg-auth", group: "API & MCP", title: "Authentication & OAuth 2.1", subtitle: "Static X-API-Key, Bearer tokens, PKCE & 7 scopes", href: "/docs#authentication" },
  { id: "pg-errors", group: "API & MCP", title: "Errors & Rate Limits", subtitle: "HTTP status codes (incl. 402/409/422/503) & DM caps", href: "/docs#errors" },
  { id: "pg-mcp", group: "API & MCP", title: "Remote MCP Server (/api/mcp)", subtitle: "8 Zod-strict Streamable HTTP tools + Cloud Proxy", href: "/docs#mcp" },
  { id: "pg-cli", group: "API & MCP", title: "CLI (inboxhog@0.2.2) & SKILL.md", subtitle: "Operate InboxHog from coding agents", href: "/docs#cli" },
  { id: "pg-webhooks", group: "API & MCP", title: "Outgoing Signed Webhooks", subtitle: "lead.captured, lead.hot, X-InboxHog-Signature HMAC", href: "/docs#webhooks" },
  { id: "pg-selfhost", group: "API & MCP", title: "Docker Self-Hosting (AGPL-3.0)", subtitle: "One-command docker compose up + schema_all.sql", href: "/docs#self-hosting" },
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
