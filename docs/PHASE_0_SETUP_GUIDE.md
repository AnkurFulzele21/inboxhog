# InboxHog — Phase 0 Setup Guide

Your local environment file (`apps/web/.env.local`) is already scaffolded and gitignored, with `TOKEN_ENCRYPTION_KEY` (32-byte hex) and `META_WEBHOOK_VERIFY_TOKEN` generated automatically. **Never commit `.env.local`.**

Run `npm run doctor` inside `inboxhog/` anytime to verify readiness without printing secret values.

---

## 1. Minimum to Unlock Phase 1 Today (5 Minutes)

Create a free project on **Supabase** and copy these 3 values from **Project Settings → API** into `apps/web/.env.local`:

- `NEXT_PUBLIC_SUPABASE_URL` — must start with `https://`
- `NEXT_PUBLIC_SUPABASE_ANON_KEY`
- `SUPABASE_SERVICE_ROLE_KEY` — server-only, never expose in client components

Once filled, `Phase 1 Ready` in `npm run doctor` turns `YES`.

---

## 2. Meta Developer App (Development Mode)

1. Go to `https://developers.facebook.com/apps` → create a **Business** app and add **Instagram** (**API setup with Instagram Business Login**).
2. Copy **App ID** and **App Secret** into `apps/web/.env.local`:
   - `META_APP_ID`
   - `META_APP_SECRET`
3. Request / enable these exact 4 scopes:
   - `instagram_business_basic`
   - `instagram_business_manage_comments`
   - `instagram_business_manage_messages`
   - `instagram_business_content_publish`
4. Convert your Instagram account to **Professional (Creator or Business)**, link a Facebook Page, and add it under **App Roles → Roles → Instagram Testers** (accept the invite in Instagram → Settings → Website permissions).
5. Start your local server (`npm run dev` on port `3005`) and expose it over HTTPS:
   ```bash
   cloudflared tunnel --url http://localhost:3005
   ```
6. In the Meta Console webhook settings:
   - **Callback URL:** `https://<your-tunnel-domain>/api/webhooks/meta`
   - **Verify Token:** copy the value of `META_WEBHOOK_VERIFY_TOKEN` from `apps/web/.env.local`
   - Click **Verify and save** (InboxHog's `GET /api/webhooks/meta` responds immediately using constant-time verification).
   - Subscribe to: `comments`, `messages`, and `messaging_postbacks`.

---

## 3. Queue, Storage, AI, Billing & Email Keys (Needed by Phases 2–5)

### Upstash QStash
Copy from Upstash Console → QStash into `apps/web/.env.local`:
- `QSTASH_TOKEN`
- `QSTASH_CURRENT_SIGNING_KEY`
- `QSTASH_NEXT_SIGNING_KEY`

### Cloudflare R2 (`inboxhog-media`)
Create bucket `inboxhog-media` and add this CORS policy so browser presigned `PUT` uploads work:
```json
[
  {
    "AllowedOrigins": ["http://localhost:3005", "https://inboxhog.com"],
    "AllowedMethods": ["GET", "PUT", "HEAD"],
    "AllowedHeaders": ["*"],
    "MaxAgeSeconds": 3600
  }
]
```
Set:
- `R2_ACCOUNT_ID`
- `R2_ACCESS_KEY_ID`
- `R2_SECRET_ACCESS_KEY`
- `R2_BUCKET_NAME=inboxhog-media`
- `R2_PUBLIC_URL=https://...`

### AI Provider (At Least 1)
Set one or more of:
- `OPENAI_API_KEY`
- `ANTHROPIC_API_KEY`
- `GEMINI_API_KEY`

### Dodo Payments (`test_mode`)
- `DODO_PAYMENTS_API_KEY`
- `DODO_PAYMENTS_WEBHOOK_KEY`
- `DODO_PAYMENTS_ENVIRONMENT=test_mode`

### Resend
- `RESEND_API_KEY`
- `RESEND_FROM_EMAIL=hello@inboxhog.com`

---

## 4. Verify Phase 0

```bash
npm run doctor
```

And with `npm run dev` running, visit `http://localhost:3005/api/health` to confirm live boolean readiness across every service (`gates.readyForPhase1`, `gates.readyForMetaWebhook`, `gates.readyForFullMvp`).
