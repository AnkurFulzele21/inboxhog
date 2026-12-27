# InboxHog — 1-Click & Template Deployment Guide

Deploy your self-hosted **InboxHog** (`GNU AGPL-3.0-only`) instance in minutes on **Coolify**, **Railway**, **Elestio**, or **Vercel**.

[![Deploy on Railway](https://railway.com/button.svg)](https://railway.com/new/github/AnkurFulzele21/inboxhog)
[![Deploy on Elest.io](https://elest.io/deploy-on-elestio.svg)](https://dash.elest.io/ci-cd/import?repository=https://github.com/AnkurFulzele21/inboxhog)

> Before deploying, copy [`.env.example`](../.env.example) and paste [`supabase/schema_all.sql`](../supabase/schema_all.sql) in Supabase SQL Editor (bundles migrations `0001`–`0014` in exact order). See [`docs/SELF_HOSTING_META_SETUP.md`](./SELF_HOSTING_META_SETUP.md) for the Meta Developer App walkthrough.

---

## Pre-Built Multi-Arch Docker Image (GHCR)

Published automatically via [`.github/workflows/docker-publish.yml`](../.github/workflows/docker-publish.yml) for `linux/amd64` and `linux/arm64`:

```text
ghcr.io/ankurfulzele21/inboxhog:latest
```

Supabase public config (`NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`) is hydrated at **runtime** from Server Components (zero inline scripts, strict CSP compliant), so a single pre-built image works for every self-hoster.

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
- AI Provider (pick one): `GEMINI_API_KEY`, `OPENAI_API_KEY`, or `ANTHROPIC_API_KEY`
- Monitoring & Emails: `HEALTH_CHECK_TOKEN`, `ERROR_MONITOR_WEBHOOK_URL`, `RESEND_API_KEY`, `RESEND_FROM_EMAIL`
- Cloud Billing (optional, skip for self-hosting): `DODO_PAYMENTS_*` and `DODO_PRODUCT_*_ID`

---

## 1. Coolify (Recommended VPS)

- **Fastest (Docker Compose template):** Paste [`deploy/coolify/inboxhog.yaml`](../deploy/coolify/inboxhog.yaml) into **+ New Resource → Docker Compose Empty**, fill your environment variables, and deploy (uses `ghcr.io/ankurfulzele21/inboxhog:latest`).
- **From source:** Select **+ New Resource → Public Repository**, set **Build Pack** to **Docker Compose** (or **Dockerfile**), expose port **`3005`**, assign your HTTPS domain, and deploy.
- Verify `GET https://hog.yourdomain.com/api/health` returns `{"ok":true,...}`.

---

## 2. Railway

1. Click **Deploy on Railway** above (or connect your fork at https://railway.com/new).
2. Railway automatically reads [`railway.json`](../railway.json) and builds [`Dockerfile`](../Dockerfile) with `/api/health` checks.
3. Fill the required environment variables.
4. Generate a domain under **Settings → Networking**, set `NEXT_PUBLIC_APP_URL` to match it, and redeploy.

---

## 3. Elestio

1. Click **Deploy on Elest.io** above (imports [`elestio.yml`](../elestio.yml) directly).
2. Fill the environment variables in Elestio's secret editor (`NEXT_PUBLIC_APP_URL` defaults to `https://[CI_CD_DOMAIN]`).
3. Reverse-proxy HTTPS **`443` → `3005`** is pre-configured. Start the service and verify `/api/health` returns HTTP `200`.

---

## 4. Vercel

1. Import the repository into Vercel and set **Root Directory** to `apps/web`.
2. Add all required environment variables in **Project Settings → Environment Variables**.
3. Keep `output: "standalone"` (Vercel handles serverless bundling automatically).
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

---

## Maintainer Submission Checklist (Marketplace Listings)

1. **Publish GHCR image publicly:** After `.github/workflows/docker-publish.yml` finishes on `main`, open `https://github.com/users/AnkurFulzele21/packages/container/inboxhog/settings` and set visibility to **Public**.
2. **Coolify One-Click PR (`coollabsio/coolify`):**
   - Per Coolify's `CONTRIBUTING.md`, **open a Discussion first** in `https://github.com/coollabsio/coolify/discussions/categories/general` proposing InboxHog as a one-click service.
   - Then open a PR titled `feat(service): add inboxhog` referencing the Discussion, copying:
     - `deploy/coolify/inboxhog.yaml` → `templates/compose/inboxhog.yaml`
     - `deploy/coolify/inboxhog.svg` → `public/svgs/inboxhog.svg`
3. **Railway Template Marketplace:** In Railway Dashboard → **Workspace Settings → Templates → New Template**, link `AnkurFulzele21/inboxhog` (reads `railway.json` automatically), declare the env vars above, and publish to earn a permanent `railway.com/template/...` listing + backlink.
4. **Elestio Catalog:** Once `ghcr.io/ankurfulzele21/inboxhog:latest` is public, share `https://github.com/AnkurFulzele21/inboxhog` (with `elestio.yml` at root) via Elestio's open-source catalog suggestion form / support.
