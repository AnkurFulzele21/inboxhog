# InboxHog

**Turn every Instagram Reel into closed DM leads — open-source, self-hostable, and built for AI agents.**

![TypeScript](https://img.shields.io/badge/TypeScript-5.8-3178C6?style=flat-square&logo=typescript&logoColor=white)
![Next.js](https://img.shields.io/badge/Next.js-16-000000?style=flat-square&logo=next.js&logoColor=white)
![License](https://img.shields.io/badge/License-AGPL--3.0-blue?style=flat-square)
![MCP](https://img.shields.io/badge/MCP-OAuth_2.1_+_PKCE-1D4ED8?style=flat-square)

[Cloud (`inboxhog.com`)](https://inboxhog.com) · [Quick Start](#docker-compose-quickstart) · [CLI (`npx inboxhog`)](#agent-cli) · [Remote MCP](#remote-mcp-claude--chatgpt) · [Skill (`SKILL.md`)](./skills/inboxhog/SKILL.md) · [Self-Host Guide](./docs/SELF_HOSTING_META_SETUP.md) · [Good First Issues](./docs/GOOD_FIRST_ISSUES.md)

---

## Demo

> **Demo clip slot:** Record and commit the 45-second dogfooded Reel-to-Lead outcome walkthrough GIF/MP4 (`docs/assets/inboxhog-demo.gif`) here before tagging `v1.0.0`.

What happens in the loop:
1. Schedule an Instagram Reel (direct-to-R2 upload) with a 3-field Playbook attached.
2. A viewer comments your keyword → InboxHog posts a rotated public reply + Private Reply DM (3–15s anti-ban jitter).
3. Your AI Closer qualifies the lead (strictly link-allowlisted, prompt-injection guarded), captures their email in `/dashboard/leads`, and pauses itself immediately if you reply manually.

---

## Why Creators & Builders Use InboxHog

- **Replace flowchart spaghetti with 3-field Playbooks:** Trigger & keywords, AI closer goal + approved links, and `draft_approve` vs `auto_send` safety mode.
- **Official Meta Graph API (Unified Login ready):** Supports Meta's 2026 Unified Login (`META_LOGIN_CONFIG_ID` non-expiring System User tokens) and legacy Instagram Business Login.
- **Agent-First from day one:** Control everything from the web dashboard, a 1-line OAuth 2.1 CLI (`npx inboxhog`), or Claude/ChatGPT via Remote Streamable HTTP MCP (`/api/mcp`).
- **Self-Host Cloud MCP Proxy:** Keep your own Docker instance private on your VPS while pairing Claude/ChatGPT over InboxHog's encrypted, SSRF-hardened Cloud Proxy.

---

## Agent CLI

Zero raw API keys leaked into LLM context — browser OAuth 2.1 + PKCE stores credentials atomically at `~/.inboxhog/credentials.json` (`0600`).

```bash
# Authenticate against Cloud or your own self-hosted URL
npx inboxhog login --url https://your-instance.com

# Create a 3-field Comment-to-DM Playbook
npx inboxhog playbooks:create --keyword GUIDE --offer https://yourdomain.com/guide --mode draft_approve --json

# Upload & schedule an Instagram Reel
npx inboxhog reels:schedule --video ./demo.mp4 --caption "Comment GUIDE" --at 2026-12-25T15:00:00Z --json

# Inspect inbox, approve drafts, export hot leads, check daily stats
npx inboxhog inbox:list --status pending_drafts --json
npx inboxhog inbox:reply --conversation <uuid> --approve --json
npx inboxhog leads:export --intent hot --format csv
npx inboxhog stats:daily --json
```

---

## Remote MCP (Claude / ChatGPT)

Point any OAuth 2.1 MCP client at:

```text
https://<your-domain>/api/mcp
```

RFC 8414 & RFC 9728 discovery metadata (`/.well-known/oauth-authorization-server` and `/.well-known/oauth-protected-resource`) and Dynamic Client Registration (`/oauth/register`) are built in.

| MCP Tool | Scope | What It Does |
|---|---|---|
| `list_playbooks` | `playbooks:write` or `inbox:read` | List workspace Playbooks |
| `create_or_update_playbook` | `playbooks:write` | Create or update a 3-field Playbook |
| `schedule_instagram_reel` | `reels:write` | Schedule an uploaded MP4 Reel |
| `list_inbox_conversations` | `inbox:read` | Read live DM threads & pending drafts |
| `approve_or_send_dm` | `inbox:write` | Approve an AI draft or send a manual DM |
| `get_daily_lead_report` | `stats:read` | Return 24h outcome counts & token health |

---

## Docker Compose Quickstart

```bash
# 1. Clone and configure environment
cp .env.example .env
# Generate encryption key: openssl rand -hex 32
# Fill Supabase, Meta, Upstash QStash, and 1 AI provider key.

# 2. Run the 3 SQL migrations in Supabase SQL Editor:
#    supabase/migrations/0001_initial_schema.sql
#    supabase/migrations/0002_enable_realtime.sql
#    supabase/migrations/0003_oauth_agent_tables.sql

# 3. Build and start on port 3005
docker compose up -d --build

# 4. Verify health
curl -fsS http://localhost:3005/api/health
```

### 1-Click / Template Hosting
See [`docs/DEPLOY_TEMPLATES.md`](./docs/DEPLOY_TEMPLATES.md) for step-by-step deployment on **Coolify**, **Railway** ([`railway.json`](./railway.json)), **Elestio**, and **Vercel**.

---

## Integrations

| Layer | Provider |
|---|---|
| Database, Auth & Realtime | Supabase (Postgres + strict RLS) |
| Instagram API | Meta Graph API (`v27.0` Unified Login & legacy) |
| Anti-Ban Queue & Scheduler | Upstash QStash (3–15s jitter + retries) |
| Video Storage | Cloudflare R2 (AWS SigV4 presigned direct uploads) |
| AI Closer | Google Gemini (`gemini-3.5-flash-lite`), OpenAI, or Anthropic (+ BYO key) |
| Billing (Cloud optional) | Dodo Payments (Merchant of Record) |
| Alerts & Monitoring | Resend + structured JSON logs + `ERROR_MONITOR_WEBHOOK_URL` |

---

## Monorepo Map

| Path | Package | Purpose |
|---|---|---|
| `apps/web` | `@inboxhog/web` | Next.js 16 Dashboard, Meta/Dodo Webhooks, QStash Workers, OAuth 2.1 + `/api/mcp` |
| `packages/shared` | `@inboxhog/shared` | Zod schemas, AES-256-GCM vault, SSRF guards, R2 SigV4, rate limiter, CSV exporter |
| `packages/cli` | `inboxhog` | Zero-dependency OAuth 2.1 CLI (`v0.2.0`) |
| `skills/inboxhog` | `SKILL.md` | Installable workflow skill for OpenClaw, Claude Code, Cursor & Antigravity |
| `supabase/migrations` | SQL | `0001` schema/RLS, `0002` Realtime, `0003` OAuth 2.1 agent tables |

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

## License

GNU Affero General Public License v3.0 ([`AGPL-3.0-only`](./LICENSE)). Self-host freely for your own brand or clients; if you modify InboxHog and operate it as a hosted service, you must publish your modified source code under AGPL-3.0.
