# InboxHog — 1-Click & Template Deployment Guide

Deploy your self-hosted **InboxHog** (`GNU AGPL-3.0-only`) instance in minutes on **Coolify**, **Railway**, **Elestio**, or **Vercel**.

> Before deploying, copy [`.env.example`](../.env.example) and paste [`supabase/schema_all.sql`](../supabase/schema_all.sql) in Supabase SQL Editor (bundles migrations `0001`–`0014` in exact order). See [`docs/SELF_HOSTING_META_SETUP.md`](./SELF_HOSTING_META_SETUP.md) for the Meta Developer App walkthrough.

---

## Required Environment Variables

| Variable | Purpose |
|---|---|
| `NEXT_PUBLIC_APP_URL` | Canonical HTTPS URL of your instance (no trailing slash) |
| `TOKEN_ENCRYPTION_KEY` | 32-byte hex key (`openssl rand -hex 32`) for AES-256-GCM vault |
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase project root URL |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Supabase public anon key (safe for browser) |
| `SUPABASE_SERVICE_ROLE_KEY` | Supabase server-only service role key (never expose) |
| `META_APP_ID` | Meta App ID |
| `META_APP_SECRET` | Meta App Secret (32-char hex string) |
| `META_LOGIN_CONFIG_ID` | Facebook Login for Business config ID (Unified Login) |
| `META_WEBHOOK_VERIFY_TOKEN` | Random string used for Meta webhook handshake |
| `QSTASH_URL`, `QSTASH_TOKEN`, `QSTASH_CURRENT_SIGNING_KEY`, `QSTASH_NEXT_SIGNING_KEY` | Upstash QStash keys for Reel scheduling & anti-ban DM queues |
| `CRON_SECRET` | Bearer secret protecting `/api/cron/refresh-tokens` |

**Optional (recommended for full functionality):**
- Cloudflare R2: `R2_ACCOUNT_ID`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, `R2_BUCKET_NAME`, `R2_PUBLIC_URL`
- AI Provider (pick one): `GEMINI_API_KEY` (default `gemini-3.5-flash-lite`), `OPENAI_API_KEY`, or `ANTHROPIC_API_KEY`
- Monitoring & Emails: `HEALTH_CHECK_TOKEN`, `ERROR_MONITOR_WEBHOOK_URL`, `RESEND_API_KEY`, `RESEND_FROM_EMAIL`
- Cloud Billing (optional, skip for self-hosting): `DODO_PAYMENTS_*` and `DODO_PRODUCT_*_ID`

---

## 1. Coolify (Recommended VPS)

1. In Coolify, select **+ New Resource → Public Repository** (or your fork).
2. Set **Build Pack** to **Docker Compose** (uses [`docker-compose.yml`](../docker-compose.yml)) or **Dockerfile** (uses [`Dockerfile`](../Dockerfile)).
3. Expose port **`3005`** and assign your HTTPS domain (e.g. `https://hog.yourdomain.com`).
4. Paste your environment variables in **Environment Variables** (mark `NEXT_PUBLIC_*` as **Build Variable** too so Next.js bakes them into the client bundle).
5. Deploy and verify `GET https://hog.yourdomain.com/api/health` returns `{"ok":true,...}`.

---

## 2. Railway

1. Create a new project on Railway and connect your InboxHog repository fork.
2. Railway automatically reads [`railway.json`](../railway.json) and builds [`Dockerfile`](../Dockerfile) with `/api/health` checks.
3. Add all required environment variables (Railway automatically passes `NEXT_PUBLIC_*` build args to Dockerfile builds when declared as `ARG`).
4. Generate a domain under **Settings → Networking** and update `NEXT_PUBLIC_APP_URL` to match it, then trigger a redeploy.

---

## 3. Elestio

1. Create a new **Custom CI/CD Pipeline** or **Docker Compose** service using your GitHub repository.
2. Point Elestio at [`docker-compose.yml`](../docker-compose.yml), reverse-proxy HTTPS port **`443` → `3005`**.
3. Configure `.env` in Elestio's secret editor (including `NEXT_PUBLIC_APP_URL=https://<your-elestio-domain>`).
4. Start the service and verify `/api/health` returns HTTP `200`.

---

## 4. Vercel

1. Import the repository into Vercel and set **Root Directory** to `apps/web`.
2. Add all required environment variables in **Project Settings → Environment Variables**.
3. Keep `output: "standalone"` (Vercel ignores standalone packaging cleanly and manages serverless bundling automatically).
4. Deploy and copy the production domain into `NEXT_PUBLIC_APP_URL`.

---

## Post-Deploy Checklist (All Hosts)

1. Update **Meta Developer Console → Webhooks (`instagram`)** callback URL to:
   `https://<your-domain>/api/webhooks/meta` (verify token = `META_WEBHOOK_VERIFY_TOKEN`).
2. Add `https://<your-domain>/api/auth/meta/callback` to **Meta Valid OAuth Redirect URIs**.
3. Add `https://<your-domain>/auth/callback` to **Supabase Auth → URL Configuration → Redirect URLs**.
4. Pair your CLI or AI assistant:
   - CLI: `npx inboxhog login --url https://<your-domain>`
   - Remote MCP: `https://<your-domain>/api/mcp`
