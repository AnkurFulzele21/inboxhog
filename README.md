# InboxHog

![InboxHog Banner](./docs/assets/inboxhog-banner.png)

**The agentic Instagram scheduling & inbound DM platform — open-source, self-hostable, and built for AI agents.**

![TypeScript](https://img.shields.io/badge/TypeScript-5.8-3178C6?style=flat-square&logo=typescript&logoColor=white)
![Next.js](https://img.shields.io/badge/Next.js-16-000000?style=flat-square&logo=next.js&logoColor=white)
![License](https://img.shields.io/badge/License-AGPL--3.0-blue?style=flat-square)
![npm](https://img.shields.io/badge/npm-inboxhog@0.2.2-CB3837?style=flat-square&logo=npm&logoColor=white)
![MCP](https://img.shields.io/badge/MCP-OAuth_2.1_+_PKCE-1D4ED8?style=flat-square)
[![Glama MCP Server](https://glama.ai/mcp/servers/AnkurFulzele21/inboxhog/badges/score.svg)](https://glama.ai/mcp/servers/AnkurFulzele21/inboxhog)
[![Listed on mcpservers.org](https://mcpservers.org/badge.svg)](https://mcpservers.org/servers/ankurfulzele21/inboxhog)
[![Discord Support](https://img.shields.io/badge/Discord-Support-5865F2?style=flat-square&logo=discord&logoColor=white)](https://discord.gg/NgKGDU7yxb)
[![Add to Claude](https://img.shields.io/badge/Add_to-Claude-D97757?style=flat-square&logo=claude&logoColor=white)](https://claude.ai/customize/connectors?modal=add-custom-connector&connectorName=InboxHog&connectorUrl=https%3A%2F%2Finboxhog.com%2Fapi%2Fmcp)
[![Indexed on TensorBlock MCP Index](https://mcp-index.tensorblock.co/v1/servers/github-ankurfulzele21-inboxhog-7f0fef33/badge.svg)](https://www.tensorblock.co/mcp/servers/github-ankurfulzele21-inboxhog-7f0fef33)


[Cloud (`inboxhog.com`)](https://inboxhog.com) · [Discord Support](https://discord.gg/NgKGDU7yxb) · [npm (`inboxhog`)](https://www.npmjs.com/package/inboxhog) · [Quick Start](#docker-compose-quickstart) · [CLI (`npx inboxhog`)](#agent-cli) · [Remote MCP](#remote-mcp-claude--chatgpt) · [Skill (`SKILL.md`)](./skills/inboxhog/SKILL.md) · [Self-Host Guide](./docs/SELF_HOSTING_META_SETUP.md) · [Good First Issues](./docs/GOOD_FIRST_ISSUES.md)

---

## Demo

[![Watch 30s InboxHog Demo — Reel Scheduler & AI DM Closer](./docs/assets/inboxhog-demo-poster.jpg)](https://inboxhog.com/videos/inboxhog-demo.mp4)

> Click the preview above to watch the 30-second live product walkthrough at [inboxhog.com/videos/inboxhog-demo.mp4](https://inboxhog.com/videos/inboxhog-demo.mp4).

What happens in the loop:
1. Schedule an Instagram Reel (direct-to-R2 upload) with a multi-step Automation attached.
2. A viewer comments your keyword → InboxHog posts a rotated public reply + Private Reply DM (3–15s anti-ban jitter).
3. Your AI Closer qualifies the lead (strictly link-allowlisted, prompt-injection guarded), captures their email in Contacts (`/dashboard/leads`), and pauses itself immediately if you reply manually.

---

## Why Creators & Builders Use InboxHog

- **Replace flowchart spaghetti with multi-step Automations:** Keyword triggers, stacked button & Follow-Gate steps, AI closer goal + approved links, and `draft_approve` vs `auto_send` safety mode.
- **Instagram Platform API (Unified Login ready):** Supports Meta's Unified Login (`META_LOGIN_CONFIG_ID`) and legacy Instagram Business Login.
- **Agent-First from day one:** Control everything from the web dashboard, a zero-dependency OAuth 2.1 CLI (`inboxhog@0.2.2`), or Claude/ChatGPT via Remote Streamable HTTP MCP (`/api/mcp`).
- **Self-Host Cloud MCP Proxy:** Keep your own Docker instance private on your VPS while pairing Claude/ChatGPT over InboxHog's encrypted, SSRF-hardened Cloud Proxy.

---

## Agent CLI (`inboxhog@0.2.2`)

Zero raw API keys leaked into LLM context — browser OAuth 2.1 + PKCE stores credentials atomically at `~/.inboxhog/credentials.json` (`0600`).

```bash
# Authenticate against InboxHog Cloud (or pass --url for self-hosted)
npx inboxhog login --url https://inboxhog.com

# Check active session & workspace or sign out
npx inboxhog whoami
npx inboxhog logout

# List existing Automations or create a multi-step Comment-to-DM Automation
npx inboxhog playbooks:list --json          # alias: automations:list
npx inboxhog playbooks:create --keyword GUIDE --offer https://yourbrand.com/guide --mode draft_approve --json  # alias: automations:create

# Upload & schedule an Instagram Reel
npx inboxhog reels:schedule --video ./demo.mp4 --caption "Comment GUIDE" --at 2026-12-25T15:00:00Z --json

# Inspect inbox (or single thread), approve drafts, export hot leads, check daily stats
npx inboxhog inbox:list --status pending_drafts --json
npx inboxhog inbox:list --conversation <uuid> --json
npx inboxhog inbox:reply --conversation <uuid> --approve --json
npx inboxhog leads:export --intent hot --format csv
npx inboxhog stats:daily --json
```

---

## Remote MCP (Claude / ChatGPT)

Point any OAuth 2.1 MCP client at:

```text
https://inboxhog.com/api/mcp
```

RFC 8414 & RFC 9728 discovery metadata (`/.well-known/oauth-authorization-server` and `/.well-known/oauth-protected-resource`) and Dynamic Client Registration (`/oauth/register`) are built in.

| MCP Tool | Scope | What It Does |
|---|---|---|
| `list_playbooks` | `playbooks:write` or `inbox:read` | List workspace Automations |
| `create_or_update_playbook` | `playbooks:write` | Create or update a multi-step Automation |
| `presign_media_upload` | `reels:write` | Request a short-lived signed PUT URL to upload an MP4 Reel |
| `schedule_instagram_reel` | `reels:write` | Schedule an uploaded MP4 Reel with an optional Automation |
| `list_inbox_conversations` | `inbox:read` | Read live DM threads & pending drafts |
| `approve_or_send_dm` | `inbox:write` | Approve an AI draft or send a manual DM |
| `list_leads` | `leads:read` | List captured Instagram leads (filter by intent or search) |
| `get_daily_lead_report` | `stats:read` | Return 24h outcome counts & token health |

### Try InboxHog MCP on Glama

[![AnkurFulzele21/inboxhog MCP server](https://glama.ai/mcp/servers/AnkurFulzele21/inboxhog/badges/score.svg)](https://glama.ai/mcp/servers/AnkurFulzele21/inboxhog)

Explore the [InboxHog MCP server listing on Glama](https://glama.ai/mcp/servers/AnkurFulzele21/inboxhog) and [hosted Glama connector](https://glama.ai/mcp/connectors/com.inboxhog/inbox-hog) to:
- browse all 8 tools and check the live quality & security score
- test the server online using [Glama MCP Inspector](https://glama.ai/mcp/inspector)

### Google Antigravity Plugin

Install the bundled MCP server + `inboxhog` workflow skill directly in Antigravity:

```bash
git clone https://github.com/AnkurFulzele21/inboxhog.git
agy plugin install ./inboxhog/plugins/antigravity
```

See [`plugins/antigravity/README.md`](./plugins/antigravity/README.md) for details.

### Hermes Agent Plugin (Nous Research)

Install the config-only Portable Agent Plugins v1 bundle (`plugins/hermes/`) or add the skill directly in **Hermes Agent**:

```bash
hermes skills install AnkurFulzele21/inboxhog/skills/inboxhog
```

See [`plugins/hermes/README.md`](./plugins/hermes/README.md) for the `~/.hermes/config.yaml` OAuth 2.1 + PKCE snippet (`hermes mcp login inboxhog`, keeping `trust: untrusted`).

---

## Docker Compose Quickstart

```bash
# 1. Clone and configure environment
cp .env.example .env
# `.env.example` defaults to `INBOXHOG_SELF_HOSTED=true` so every feature is unlocked free under GNU AGPL-3.0.
# Generate encryption key: openssl rand -hex 32
# Fill Supabase, Meta, Upstash QStash, Cloudflare R2, and 1 AI provider key.

# 2. Paste ONE file in Supabase SQL Editor to bootstrap the full schema:
#    supabase/schema_all.sql   (bundles migrations 0001–0014 in exact order)
#
#    Upgrading an existing instance? Run only the new files from supabase/migrations/0001–0014.

# 3. Build and start on port 3005
docker compose up -d --build

# 4. Verify health
curl -fsS http://localhost:3005/api/health
```

### 1-Click / Template Hosting

[![Deploy on Railway](https://railway.com/button.svg)](https://railway.com/deploy/inboxhog)
[![Deploy on Elest.io](https://elest.io/deploy-on-elestio.svg)](https://dash.elest.io/ci-cd/import?repository=https://github.com/AnkurFulzele21/inboxhog)

Pre-built multi-arch image: `ghcr.io/ankurfulzele21/inboxhog:latest` · Coolify template: [`deploy/coolify/inboxhog.yaml`](./deploy/coolify/inboxhog.yaml) · Elestio manifest: [`elestio.yml`](./elestio.yml).

See [`docs/DEPLOY_TEMPLATES.md`](./docs/DEPLOY_TEMPLATES.md) for step-by-step deployment on **Coolify**, **Railway**, **Elestio**, and **Vercel**.

---

## Integrations

| Layer | Provider |
|---|---|
| Database, Auth & Realtime | Supabase (Postgres + strict RLS) |
| Instagram API | Meta Graph API (`v27.0` Unified Login & legacy) |
| Anti-Ban Queue & Scheduler | Upstash QStash (3–15s jitter + retries) |
| Video Storage | Cloudflare R2 (AWS SigV4 presigned direct uploads) |
| AI Closer | Google Gemini (`gemini-flash-lite-latest`, fallbacks: `gemini-3.5-flash-lite`, `gemini-flash-latest`), OpenAI (`gpt-4o-mini`), or Anthropic (`claude-haiku-4-5-20251001`) (+ BYO key) |
| Billing (Cloud optional) | Dodo Payments (Merchant of Record) & Razorpay (India INR/UPI/cards) |
| Alerts & Monitoring | Resend + structured JSON logs + `ERROR_MONITOR_WEBHOOK_URL` |

---

## Monorepo Map

| Path | Package | Purpose |
|---|---|---|
| `apps/web` | `@inboxhog/web` | Next.js 16 Dashboard, Meta/Billing Webhooks, QStash Workers, OAuth 2.1 + `/api/mcp` |
| `packages/shared` | `@inboxhog/shared` | Zod schemas, AES-256-GCM vault, SSRF guards, R2 SigV4, rate limiter, CSV exporter |
| `packages/cli` | `inboxhog` | Zero-dependency OAuth 2.1 CLI (`v0.2.2`) |
| `skills/inboxhog` | `SKILL.md` | Installable workflow skill for Hermes Agent, OpenClaw, Claude Code, Cursor & Antigravity |
| `plugins/hermes` | Portable Plugin | Config-only Hermes Agent plugin bundle (`plugin.json`, `mcp.json`, `SKILL.md`) |
| `supabase/migrations` | SQL | `0001`–`0014` schema/RLS, column grants, Realtime, OAuth 2.1, quotas, Meta compliance & webhook event ordering |

---

## Verification & Security

```bash
npm run security:scan   # SAST ruleset check
npm run typecheck       # TypeScript across all 3 workspaces
npm run test            # Vitest unit & guardrail tests
npm run build           # Production + standalone build
npm run doctor          # Environment readiness check
```

See [`docs/SECURITY_AUDIT_LOG.md`](./docs/SECURITY_AUDIT_LOG.md) and [`docs/MONITORING_AND_UPTIME.md`](./docs/MONITORING_AND_UPTIME.md) for defensive security audits and uptime monitoring.

---

## Support & Legal

- Operated by **Buildkar Media** (Proprietor: Ankur Fulzele, India)
- Support & Privacy / Grievance Officer: [`support@inboxhog.com`](mailto:support@inboxhog.com)
- Policies: [Privacy](https://inboxhog.com/privacy) · [Terms](https://inboxhog.com/terms) · [Refunds](https://inboxhog.com/refund) · [Data Deletion](https://inboxhog.com/data-deletion)

## License

GNU Affero General Public License v3.0 ([`AGPL-3.0-only`](./LICENSE)). Self-host freely for your own brand or clients; if you modify InboxHog and operate it as a hosted service, you must publish your modified source code under AGPL-3.0.
