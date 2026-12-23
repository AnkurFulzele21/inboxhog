# Self-Hosting Meta Developer App Setup (10 Minutes)

This guide walks any developer through connecting their own free Meta Developer App to a self-hosted **InboxHog** instance.

---

## Step 1 — Run the 3 Supabase Migrations

In your Supabase project → **SQL Editor**, run these files in order:
1. [`supabase/migrations/0001_initial_schema.sql`](../supabase/migrations/0001_initial_schema.sql) (schema, RLS, composite tenant FKs)
2. [`supabase/migrations/0002_enable_realtime.sql`](../supabase/migrations/0002_enable_realtime.sql) (Realtime push for `/dashboard/inbox`)
3. [`supabase/migrations/0003_oauth_agent_tables.sql`](../supabase/migrations/0003_oauth_agent_tables.sql) (OAuth 2.1 + PKCE + DCR + agent tokens)

In **Authentication → URL Configuration**, add your redirect URL:
```text
https://<your-domain>/auth/callback
```

---

## Step 2 — Create a Meta Developer App

1. Go to [developers.facebook.com/apps](https://developers.facebook.com/apps) → **Create App**.
2. Choose **Business** / **Manage everything on your Page or Instagram** use case.
3. Attach your Meta Business Portfolio (required by Meta for Unified Login & webhooks).
4. Copy **App Settings → Basic → App ID** → `META_APP_ID`.
5. Copy **App Settings → Basic → App Secret** (32-char hex string) → `META_APP_SECRET`.

> **Important:** Make sure your Instagram account is a **Professional (Business or Creator)** account linked to your Meta Business Portfolio.

---

## Step 3 — Configure Login (Unified Login vs Legacy)

### Option A — Instagram API with Unified Login (Meta 2026 Default)
1. In your Meta App, open **Facebook Login for Business → Configurations** (or **API setup with Unified login**).
2. Create a configuration granting:
   - `instagram_basic`
   - `instagram_manage_comments`
   - `instagram_manage_messages`
   - `instagram_content_publish`
   - `pages_show_list` / `business_management`
3. Copy the **Configuration ID** → `META_LOGIN_CONFIG_ID`.
4. Add your callback URL to **Valid OAuth Redirect URIs**:
   ```text
   https://<your-domain>/api/auth/meta/callback
   ```
   Unified Login issues non-expiring System User Access Tokens (`tokenExpiresAt: null`).

### Option B — Legacy Instagram Business Login (Older Apps)
Leave `META_LOGIN_CONFIG_ID` blank. InboxHog automatically switches to the legacy `instagram.com/oauth/authorize` flow and refreshes 60-day tokens via `/api/cron/refresh-tokens`.

---

## Step 4 — Subscribe App Webhooks

1. Generate a random verify token (`openssl rand -hex 24`) and set `META_WEBHOOK_VERIFY_TOKEN`.
2. In Meta App → **Webhooks → Instagram**:
   - Callback URL: `https://<your-domain>/api/webhooks/meta`
   - Verify Token: `<your META_WEBHOOK_VERIFY_TOKEN>`
   - Subscribe fields: `comments`, `messages`, `messaging_postbacks`.
3. Once your account is connected inside `/dashboard/settings`, subscribe the account-level webhooks (`messages,comments`):
   ```bash
   node scripts/subscribe-ig-webhooks.mjs --subscribe
   ```
   *(Reads `apps/web/.env.local` if present, otherwise falls back to root `.env`; pass `--env-file <path>` to override.)*

---

## Step 5 — Queue, Storage & AI Provider

1. **Upstash QStash** (anti-ban 3–15s jitter + Reel scheduler): copy `QSTASH_URL`, `QSTASH_TOKEN`, `QSTASH_CURRENT_SIGNING_KEY`, `QSTASH_NEXT_SIGNING_KEY`.
2. **Cloudflare R2** (zero-egress MP4 Reel hosting): create a bucket (`inboxhog-media`), enable public read domain (`R2_PUBLIC_URL`), and copy `R2_ACCOUNT_ID`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`.
3. **AI Closer** (pick one):
   - `GEMINI_API_KEY` (defaults to `gemini-3.5-flash-lite`)
   - `OPENAI_API_KEY`
   - `ANTHROPIC_API_KEY`
4. Set `TOKEN_ENCRYPTION_KEY=$(openssl rand -hex 32)` and `CRON_SECRET=$(openssl rand -hex 24)`.

---

## Step 6 — Verify Everything

```bash
npm run doctor
curl -fsS https://<your-domain>/api/health
```

Then connect your Instagram account in `/dashboard/settings`, create a 3-field Playbook in `/dashboard/schedule`, and leave a test keyword comment from a separate IG account.
