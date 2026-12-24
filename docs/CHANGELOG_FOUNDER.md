# InboxHog — Plain-English Founder Changelog

A simple log of every change made to InboxHog so you can track what was built, what is real vs. demo, and what comes next — without reading raw code.

---

## 2026-12-24 · Reel Scheduler v2 — Local Timezone, Edit/Reschedule/Delete & Instagram-Native Options (`PASS`)
- **What changed:**
  - **100% Local Timezone:** Replaced every UTC calendar day, label, and input with the user's real browser timezone (e.g., `Asia/Kolkata · GMT+5:30`), added quick presets (`+15m`, `+1h`, `Today 8 PM`, `Tomorrow 10 AM`), blocked scheduling past timestamps, and disabled `+` on past calendar days.
  - **Full Edit / Reschedule / Post Now / Delete:** Added `PATCH /api/reels/schedule/[id]` (safe publish-new-before-cancel-old QStash rescheduling + status-guarded anti-double-publish + `Post now` / `Retry now`), upgraded `DELETE /api/reels/schedule` (cancels QStash job, cleans up R2 video + cover, allows deleting failed/published/stuck rows), and added `containerId` + `upstash-message-id` stale-job guards in `publish-reel`.
  - **Instagram-Native Reel Composer (`ReelComposerDrawer.tsx`):** Upgraded to a 2-column studio with live 9:16 video preview, cover frame scrubber (`thumb_offset`), custom JPG/PNG cover upload (`cover_url`), `Share to Feed` toggle, up to 3 `@collaborators` chips, custom `audio_name`, caption `/2200` + hashtag `/30` counters, and live R2 cleanup for both video and cover after publish.
  - **Migration `0009_reel_scheduler_options.sql`:** Adds `scheduled_posts.publish_options`, `scheduled_posts.cover_object_key`, and unique subscription binding index `idx_subscriptions_provider_ext_sub` (safe pre-`0009` fallback warns via `migrationRequired: true` until run in Supabase SQL Editor).
  - **Security & QA Audit #22 (`PASS`):** All `2` HIGH, `7` MEDIUM, and `5` LOW findings fixed and verified (`16/16` test files, `97/97` tests, `202` files SAST `0` violations, `72/72` routes built).

---

## 2026-12-24 · Sprint A Complete — Razorpay Subscriptions, KYC Legal Pages, AI Failover & QStash Token-Refresh Cron (`PASS`)
- **What changed:**
  - **KYC Legal Pages:** Added `/refund` (Refund, Cancellation & Instant Digital Delivery Policy) and `/contact` (Buildkar Media / Ankur Fulzele, Grievance Officer, support SLA & email); updated `/terms` (both Dodo & Razorpay + `/privacy` + India governing law) and linked all legal pages in `EditorialFooter`.
  - **Razorpay Subscriptions Alongside Dodo Payments:** Added `packages/shared/src/razorpay.ts` (+ unit tests), `POST /api/billing/razorpay/checkout` (CSRF, RBAC, 24h `expire_by`, active-sub guard), `POST /api/billing/razorpay/cancel` (cancel at cycle end), `POST /api/webhooks/razorpay` (raw-byte HMAC-SHA256, idempotency, anti-hijack cross-provider protection, stale-event guard), and dual-provider toggle in `Dashboard → Billing`.
  - **AI Multi-Provider Runtime Failover:** Fixed the `gemini-3.5-flash-lite` 404 wasted hop (now `gemini-2.5-flash-lite` → `gemini-2.5-flash`), updated Anthropic default to `claude-haiku-4-5-20251001`, added automatic runtime failover across configured platform providers (`AI_PROVIDER_ORDER`, default `gemini,openai,anthropic`) with `9s` per-attempt timeout / `24s` chain deadline, while preserving strict BYO fail-closed isolation and tracking token spend on every HTTP-200 attempt.
  - **60-Day Meta Token Refresh Cron:** Scheduled Upstash QStash daily job `scd_5HDDQbx5XsxxwrBKAt3k1S28zjdX` (`0 3 * * *` UTC → `https://inboxhog.com/api/cron/refresh-tokens`, 3 retries).
  - **Security & QA Audit #21 (`PASS`):** `1` CRITICAL (`workspaces.plan`), `3` HIGH, `5` MEDIUM, and `4` LOW findings fixed and verified (`16/16` test files, `96/96` tests, `200` files SAST `0` violations, `72/72` routes built).

---

## 2026-12-24 · Step 1 Complete — 8-Tool Remote MCP, Consent Redesign, StatusNotice & Branded Google OIDC (`PASS`)
- **What changed:**
  - **Remote MCP Complete ([`api/mcp/route.ts`](file:///Users/ankur/Ankur%20builds/inboxhog/apps/web/src/app/api/mcp/route.ts)):** Added `list_leads` (`leads:read`) and `presign_media_upload` (`reels:write`) so AI agents can run all 8 InboxHog tools purely via prompting; added Streamable HTTP `GET /api/mcp` (`405` with `Allow: POST, OPTIONS` and `60 req/min` rate limit); bumped `serverInfo.version` to `0.2.0`.
  - **Editorial OAuth Consent Redesign ([`authorize/page.tsx`](file:///Users/ankur/Ankur%20builds/inboxhog/apps/web/src/app/oauth/authorize/page.tsx), [`OAuthConsentForm.tsx`](file:///Users/ankur/Ankur%20builds/inboxhog/apps/web/src/components/oauth/OAuthConsentForm.tsx), [`ConsentConciergeArt.tsx`](file:///Users/ankur/Ankur%20builds/inboxhog/apps/web/src/components/oauth/ConsentConciergeArt.tsx)):** Pure-white 2-column consent experience matching the reference layout in InboxHog's `Instrument Serif` + Cobalt (`#1D4ED8`) palette, with bespoke fine-ink hog concierge SVG illustration, dynamic scope-based copy, stacked **`Allow` / `Cancel`** pill buttons, inline Connect Instagram card, and collapsible **`Details & permissions`** panel (with visible Self-Hosted target indicator).
  - **Premium `<StatusNotice />` Card ([`status-notice.tsx`](file:///Users/ankur/Ankur%20builds/inboxhog/apps/web/src/components/ui/status-notice.tsx)):** Replaced washed-out pink/red/amber/emerald alert rectangles across `/login`, `/auth/reset-password`, `/oauth/authorize`, and all 13 dashboard components with crisp monochrome + cobalt elevated notice cards, and cleaned ugly `#error=...` fragments from `/login` URLs on mount.
  - **Branded Google Sign-In on `inboxhog.com` ([`google/start/route.ts`](file:///Users/ankur/Ankur%20builds/inboxhog/apps/web/src/app/api/auth/google/start/route.ts), [`google/callback/route.ts`](file:///Users/ankur/Ankur%20builds/inboxhog/apps/web/src/app/api/auth/google/callback/route.ts)):** Direct PKCE `S256` + SHA-256 bound nonce OIDC flow exchanging via Supabase `signInWithIdToken` so Google's account chooser displays **`inboxhog.com`** instead of `labpcqioaisxrlwyyyab.supabase.co` once `GOOGLE_OAUTH_CLIENT_ID` & `GOOGLE_OAUTH_CLIENT_SECRET` are added to root `.env` (falls back seamlessly until then).
  - **Security & QA Audit #20 (`PASS`):** `0` CRITICAL, `0` HIGH, all `6` MEDIUM and `10` LOW findings fixed immediately (`Object.hasOwn` guards, rate limits on `GET /api/mcp` & Google callback, dynamic consent copy, collapsed proxy state chip, schema tightening).
- **Important action (to switch Google chooser from `supabase.co` to `inboxhog.com`):**
  1. In Google Cloud Console → Credentials → your `InboxHog` Web OAuth Client, add **`https://inboxhog.com/api/auth/google/callback`** under **Authorized redirect URIs**.
  2. Add `GOOGLE_OAUTH_CLIENT_ID=...` and `GOOGLE_OAUTH_CLIENT_SECRET=...` to root `.env` and run `docker compose --profile tunnel up -d --build`.

---

## 2026-12-24 · Stage 4 — QStash + Realtime Latency Optimization (`PASS`)
- **What changed:**
  - **Committed & Pushed Stage 3 to GitHub (`8c4e031`):** Backed up all 20 Stage 3 files cleanly to `origin/main` (zero secret files staged).
  - **Faster Compliant Human Pacing ([`meta-compliance.ts`](file:///Users/ankur/Ankur%20builds/inboxhog/packages/shared/src/meta-compliance.ts), [`meta-compliance.test.ts`](file:///Users/ankur/Ankur%20builds/inboxhog/packages/shared/src/meta-compliance.test.ts)):** Tuned randomized jitter to feel live (`dm_echo`: `1s`, `dm_inbound`: `1–3s`, `story_reply`: `2–5s`, `comment`: `3–9s`), while preserving adaptive `+12s`/`+30s` Meta usage backoff.
  - **Realtime Replica Identity, Atomic Unread & Hot-Path Indexes ([`0008_realtime_and_indexes.sql`](file:///Users/ankur/Ankur%20builds/inboxhog/supabase/migrations/0008_realtime_and_indexes.sql)):** Enabled `replica identity full` on `messages`, added `webhook_events.processing_started_at` lease column, added `service_role`-only `increment_conversation_unread` atomic RPC, and added 6 composite indexes for Inbox & worker lookups.
  - **Instant Inbound Pre-Ingestion & Batched Webhook Gate ([`meta-ingest.ts`](file:///Users/ankur/Ankur%20builds/inboxhog/apps/web/src/lib/meta-ingest.ts), [`webhooks/meta/route.ts`](file:///Users/ankur/Ankur%20builds/inboxhog/apps/web/src/app/api/webhooks/meta/route.ts)):** Shared idempotent ingestion inserts new comments/DMs **before** QStash enqueue so the creator's Realtime Inbox updates in `<400ms`, processes viral bursts in bounded chunks of `8`, and adds `Server-Timing` headers.
  - **Zero-Waterfall Worker & Echo Race Fix ([`workers/process-event/route.ts`](file:///Users/ankur/Ankur%20builds/inboxhog/apps/web/src/app/api/workers/process-event/route.ts)):** Parallelized 4 DB round-trip waterfalls via `Promise.all`, inserted outbound `"queued"` placeholders **before** calling Meta (stopping 1s `dm_echo` races from falsely pausing AI), and enforced soft 60s lease claims.
  - **Singleton WebSocket & 1-RTT Inbox Switching ([`browser.ts`](file:///Users/ankur/Ankur%20builds/inboxhog/apps/web/src/lib/supabase/browser.ts), [`api/inbox/route.ts`](file:///Users/ankur/Ankur%20builds/inboxhog/apps/web/src/app/api/inbox/route.ts), [`RealtimeInbox.tsx`](file:///Users/ankur/Ankur%20builds/inboxhog/apps/web/src/components/dashboard/RealtimeInbox.tsx)):** Single shared WebSocket client with `resetSupabaseBrowserClient()`, 1-RTT `messagesOnly=1` thread endpoint, zero-refetch draft-count patching (`pendingDraftTransitionsRef`), strict `temp-*` reconciliation, Realtime `DELETE` support, 25-thread LRU cache, exponential auto-reconnect (paused while hidden), and 30s/4s adaptive polling.
  - **Security & QA Audit #19 (`PASS`):** Fixed all `5` HIGH, `5` MEDIUM, and key LOW findings; verified `0` uppercase/rainbow classes, `security:scan` (`189` files, `0` violations), `next build` (`65/65` pages), Vitest (`15/15` files, `91/91` tests), Docker Tunnel rebuild, and live `https://inboxhog.com` latency checks.
- **Important action:** Run [`0006_usage_quotas.sql`](file:///Users/ankur/Ankur%20builds/inboxhog/supabase/migrations/0006_usage_quotas.sql), [`0007_meta_compliance.sql`](file:///Users/ankur/Ankur%20builds/inboxhog/supabase/migrations/0007_meta_compliance.sql), and [`0008_realtime_and_indexes.sql`](file:///Users/ankur/Ankur%20builds/inboxhog/supabase/migrations/0008_realtime_and_indexes.sql) in the Supabase SQL Editor (`labpcqioaisxrlwyyyab`).
- **Status:** All **4 Production Hardening Stages** are complete! Ready to commit Stage 4 when you confirm.

---

## 2026-12-24 · Stage 3 — Meta Anti-Ban & Compliance Engine (`PASS`)
- **What changed:**
  - **Committed & Pushed Stage 2 to GitHub (`6426c41`):** Backed up all 25 Stage 2 files cleanly to `origin/main` (zero secret files staged).
  - **Shared Meta Compliance Engine ([`meta-compliance.ts`](file:///Users/ankur/Ankur%20builds/inboxhog/packages/shared/src/meta-compliance.ts), [`meta-compliance.test.ts`](file:///Users/ankur/Ankur%20builds/inboxhog/packages/shared/src/meta-compliance.test.ts)):** Pure helpers for whole-message `STOP`/`START` opt-out detection (strips smart quotes & zero-width chars, ignores long sentences), bounded `x-app-usage` / `x-business-use-case-usage` header parsing (16 KB cap), Meta error classification (`368`/`2022` policy block, `190` expired token, `4`/`17`/`32`/`613` rate limit, `10`/`551` closed window, `2534014` already replied), surrogate-safe 1,000-char DM compliance normalization, and adaptive human-like webhook pacing.
  - **Database Migration ([`0007_meta_compliance.sql`](file:///Users/ankur/Ankur%20builds/inboxhog/supabase/migrations/0007_meta_compliance.sql)):** Added `hourly_dm_count`, `hourly_dm_reset_at`, `meta_usage_pct`, `meta_usage_updated_at`, `circuit_breaker_until`, `circuit_breaker_reason`, `last_meta_error_code`, and `needs_reconnect` to `social_accounts`; added `contact_automation_cooldowns` (composite FK + RLS + pruning index); and added `service_role`-only atomic RPCs (`claim_account_dm_budget`, rollover-safe `release_account_dm_budget`, and `claim_contact_cooldown`).
  - **Meta Client, Rate Limiter & Runtime Shield ([`meta.ts`](file:///Users/ankur/Ankur%20builds/inboxhog/apps/web/src/lib/meta.ts), [`dm-rate-limit.ts`](file:///Users/ankur/Ankur%20builds/inboxhog/apps/web/src/lib/dm-rate-limit.ts), [`meta-compliance-runtime.ts`](file:///Users/ankur/Ankur%20builds/inboxhog/apps/web/src/lib/meta-compliance-runtime.ts)):** Enforces hourly (`60`/hr default, hard ceiling `180`/hr) + daily (`200`/24h default) caps, live Meta usage telemetry, 60-min `368`/`2022` circuit breaker with deduplicated owner Resend alerts, and `needs_reconnect` token invalidation prompts (cleared strictly on fresh OAuth login).
  - **Wired Across All Webhook, Worker & Inbox Paths:** Integrated into [`webhooks/meta/route.ts`](file:///Users/ankur/Ankur%20builds/inboxhog/apps/web/src/app/api/webhooks/meta/route.ts), [`workers/process-event/route.ts`](file:///Users/ankur/Ankur%20builds/inboxhog/apps/web/src/app/api/workers/process-event/route.ts), [`workers/publish-reel/route.ts`](file:///Users/ankur/Ankur%20builds/inboxhog/apps/web/src/app/api/workers/publish-reel/route.ts), [`inbox-actions.ts`](file:///Users/ankur/Ankur%20builds/inboxhog/apps/web/src/lib/inbox-actions.ts), [`inbox/[id]/drafts/[messageId]/route.ts`](file:///Users/ankur/Ankur%20builds/inboxhog/apps/web/src/app/api/inbox/%5Bid%5D/drafts/%5BmessageId%5D/route.ts), [`inbox/[id]/reply/route.ts`](file:///Users/ankur/Ankur%20builds/inboxhog/apps/web/src/app/api/inbox/%5Bid%5D/reply/route.ts), and [`accounts/route.ts`](file:///Users/ankur/Ankur%20builds/inboxhog/apps/web/src/app/api/accounts/route.ts) — plus Stage 2 monthly DM quota checks wired into the dashboard draft-approval and manual-reply API routes.
  - **Account Health Shield UI & App Review Checklist ([`settings/page.tsx`](file:///Users/ankur/Ankur%20builds/inboxhog/apps/web/src/app/dashboard/settings/page.tsx), [`CompanySettingsClient.tsx`](file:///Users/ankur/Ankur%20builds/inboxhog/apps/web/src/components/dashboard/CompanySettingsClient.tsx), [`META_APP_REVIEW_CHECKLIST.md`](file:///Users/ankur/Ankur%20builds/inboxhog/docs/META_APP_REVIEW_CHECKLIST.md)):** Live monochrome + cobalt readout inside Settings → Channels showing hourly/daily DM budgets, Meta API usage %, `Stop opt-out active`, Reconnect banner on `190`, and admin **Resume sending** button for tripped circuit breakers.
  - **Security & QA Audit #18 (`PASS`):** Fixed all `6` HIGH, `5` MEDIUM, and key LOW findings; verified `0` uppercase/rainbow classes, `security:scan` (`188` files, `0` violations), `next build` (`65/65` pages), Vitest (`15/15` files, `91/91` tests), Docker Tunnel rebuild, and live `https://inboxhog.com` checks.
- **Important action:** Run [`supabase/migrations/0006_usage_quotas.sql`](file:///Users/ankur/Ankur%20builds/inboxhog/supabase/migrations/0006_usage_quotas.sql) and [`supabase/migrations/0007_meta_compliance.sql`](file:///Users/ankur/Ankur%20builds/inboxhog/supabase/migrations/0007_meta_compliance.sql) in Supabase SQL Editor (`labpcqioaisxrlwyyyab`) to persist usage quotas, hourly DM caps, Meta usage %, circuit breakers, and cooldowns across container restarts.
- **Next action:** Ready to commit Stage 3 and start **Stage 4 — QStash + Realtime Latency Audit**.

---

## 2026-12-24 · Stage 2 — API Metering, Usage Quotas & Hard AI Spend Caps (`PASS`)
- **What changed:**
  - **Committed & Pushed Stage 1 + Dashboard Redesign to GitHub (`36d9030`):** Backed up all 132 verified files cleanly to `origin/main` (zero secret files staged).
  - **Shared Quota Policy ([`quotas.ts`](file:///Users/ankur/Ankur%20builds/inboxhog/packages/shared/src/quotas.ts), [`quotas.test.ts`](file:///Users/ankur/Ankur%20builds/inboxhog/packages/shared/src/quotas.test.ts)):** Defined per-plan caps across `free` / `starter` / `pro` / `agency` (AI calls, DMs/mo, Reels/mo, API RPM & monthly API calls, global daily platform AI cap `GLOBAL_DAILY_AI_CALL_CAP`, and micro-USD token cost estimates).
  - **Database Migration ([`0006_usage_quotas.sql`](file:///Users/ankur/Ankur%20builds/inboxhog/supabase/migrations/0006_usage_quotas.sql)):** Added `workspace_usage_monthly` (RLS SELECT-only for members) and `platform_usage_daily` (service-role only), plus atomic `FOR UPDATE` RPCs (`consume_workspace_quota`, `consume_platform_ai_slot`, `record_workspace_ai_cost`) with metric-specific 80%/100% alert columns.
  - **AI Token Metering & Fail-Closed Quotas ([`ai-closer.ts`](file:///Users/ankur/Ankur%20builds/inboxhog/apps/web/src/lib/ai-closer.ts), [`usage-quotas.ts`](file:///Users/ankur/Ankur%20builds/inboxhog/apps/web/src/lib/usage-quotas.ts), [`rate-limit.ts`](file:///Users/ankur/Ankur%20builds/inboxhog/apps/web/src/lib/rate-limit.ts)):** Captures real token counts from OpenAI/Anthropic/Gemini, enforces workspace quota BEFORE the global platform cap, tracks BYO calls separately without draining platform pools, emails owners at 80%/100% via Resend, and keeps bounded in-memory safety brakes active until `0006` runs.
  - **Enforced Everywhere:** Wired into `process-event` (saves `draft_pending` instead of dropping leads when DM quota hits), `ai/playground`, `reels/schedule`, `inbox-actions` (approved drafts + manual replies + Reel validation-before-reserve), all 7 `/api/v1/*` routes, and `/api/mcp` (including proxy branch) with standard `X-RateLimit-Limit`, `X-RateLimit-Remaining`, `X-RateLimit-Reset`, and `Retry-After` headers.
  - **Live Billing Usage Card ([`/api/billing/usage`](file:///Users/ankur/Ankur%20builds/inboxhog/apps/web/src/app/api/billing/usage/route.ts), [`billing/page.tsx`](file:///Users/ankur/Ankur%20builds/inboxhog/apps/web/src/app/dashboard/billing/page.tsx), [`BillingClient.tsx`](file:///Users/ankur/Ankur%20builds/inboxhog/apps/web/src/components/dashboard/BillingClient.tsx)):** Minimalist monochrome + cobalt meters for AI Closer calls, Monthly DMs, Scheduled Reels, and API & MCP requests (with accessible `role="progressbar"` and `BYO AI key active` badge).
  - **Security & QA Audit #17 (`PASS`):** Resolved `1` HIGH, `6` MEDIUM, and `5` LOW findings; verified `0` uppercase/rainbow classes, `security:scan` (`186` files, `0` violations), `next build` (`65/65` pages), Vitest (`14/14` files, `76/76` tests), Docker Tunnel rebuild, and live `https://inboxhog.com` checks.
- **Important action:** Run [`supabase/migrations/0006_usage_quotas.sql`](file:///Users/ankur/Ankur%20builds/inboxhog/supabase/migrations/0006_usage_quotas.sql) in the Supabase SQL Editor (`labpcqioaisxrlwyyyab`) to persist monthly usage counters across container restarts (in-memory safety brakes are already active).
- **Next action:** Start **Stage 3 — Meta Anti-Ban & Compliance Engine**.

---

## 2026-12-24 · Foolproof Auth, Root `.env` Sync, Cloudflare Tunnel & Meta OAuth Update (`PASS`)
- **What changed:**
  - **Silent `.env` Sync & Live Turnstile Proof:** Synced all 7 R2 + Turnstile keys from `apps/web/.env.local` → root `.env` (`chmod 600`, zero values printed), rebuilt Docker, and verified `POST /api/auth/email` rejects both missing and invalid Turnstile tokens with **`HTTP 403`**.
  - **Foolproof Auth System ([`login/page.tsx`](file:///Users/ankur/Ankur%20builds/inboxhog/apps/web/src/app/login/page.tsx), [`api/auth/email/route.ts`](file:///Users/ankur/Ankur%20builds/inboxhog/apps/web/src/app/api/auth/email/route.ts), [`auth/callback/route.ts`](file:///Users/ankur/Ankur%20builds/inboxhog/apps/web/src/app/auth/callback/route.ts), [`auth/reset-password/page.tsx`](file:///Users/ankur/Ankur%20builds/inboxhog/apps/web/src/app/auth/reset-password/page.tsx), [`api/auth/reset-password/route.ts`](file:///Users/ankur/Ankur%20builds/inboxhog/apps/web/src/app/api/auth/reset-password/route.ts)):**
    - Clean **`Sign in` | `Create account`** toggle (`Get started` now links to `/login?mode=signup`).
    - Sign in supports **Password** (with show/hide toggle & **Forgot password?**) and **Email code / link** (6–8 digit OTP input + resend cooldown).
    - Create account enforces min 8-char password + confirm password match.
    - New `/auth/reset-password` page + API revokes other active sessions (`signOut({ scope: "others" })`) on reset.
    - Callback route supports both PKCE `code` and cross-device `token_hash` email links, always redirects to canonical app URL with `Cache-Control: no-store` and `Referrer-Policy: no-referrer`.
  - **Cloudflare Named Tunnel `inboxhog-prod`:** Created Tunnel `7f814cae-51dd-4932-8606-8661660fc0a8`, routed `inboxhog.com` & `www.inboxhog.com` → `http://inboxhog:3005`, replaced Hostinger's default `A` record with proxied `CNAME inboxhog.com -> 7f814cae-51dd-4932-8606-8661660fc0a8.cfargotunnel.com`, and added a **301 Redirect Rule** (`www.inboxhog.com` → `https://inboxhog.com`).
  - **Meta Developer Dashboard Updated:** Added `https://inboxhog.com/api/auth/meta/callback` (Valid OAuth Redirect URIs + Unified Login dropdown) and updated Data Deletion Callback URL to `https://inboxhog.com/api/meta/data-deletion` (left Webhook Callback URL untouched until the tunnel token starts).
  - **Security & QA Audit #16 (`PASS`):** Zero `CRITICAL`, zero `HIGH`, resolved all `4` MEDIUM and key LOW findings (`Object.hasOwn` `?error=` guard, sanitized errors, session revocation on reset, prod fail-closed Turnstile guard, `183` files `0` SAST violations, `64/64` pages built, `70/70` tests passing).
- **Supabase & Meta callbacks verified live:**
  - **Supabase (`labpcqioaisxrlwyyyab`):** `Site URL` = `https://inboxhog.com`, Redirect URLs (`4/4` verified after reload): `https://inboxhog.com/auth/callback`, `https://inboxhog.com/auth/reset-password`, `http://localhost:3005/auth/callback`, `http://localhost:3005/auth/reset-password`. Attack Protection CAPTCHA confirmed **OFF**; Google OAuth currently **DISABLED** (callback: `https://labpcqioaisxrlwyyyab.supabase.co/auth/v1/callback`). Also confirmed `0005` tables are already present in Postgres!
  - **Pending quick user actions:**
  1. Grab the **`inboxhog-prod`** Tunnel token from Cloudflare Zero Trust, add `CLOUDFLARE_TUNNEL_TOKEN`, `NEXT_PUBLIC_APP_URL=https://inboxhog.com`, and `TURNSTILE_HOSTNAMES=inboxhog.com` to root `.env`, run `docker compose --profile tunnel up -d --build`, then switch Meta's Webhook URL to `https://inboxhog.com/api/webhooks/meta`.
  2. Set up Google Cloud OAuth Client ID/Secret with callback **`https://labpcqioaisxrlwyyyab.supabase.co/auth/v1/callback`** and paste into Supabase Google Provider.

---

## 2026-12-24 · Stage 1 — Cloud Hosting (Docker VPS + Cloudflare Tunnel), R2 Auto-Delete, Turnstile & Edge WAF (`PASS`)
- **What changed:**
  - **Cloudflare Domain, R2 & Turnstile Live:** Activated `inboxhog.com` on Cloudflare (Full strict SSL, Always Use HTTPS, Automatic HTTPS Rewrites, `min_tls_version: 1.2`), created `inboxhog-media` bucket with `media.inboxhog.com` (`ssl: active`, `minTLS: 1.2`), CORS for `inboxhog.com` + `localhost:3005`, 35-day auto-delete + 1-day multipart abort lifecycle rules, least-privilege `inboxhog-media-rw` token, and `InboxHog Auth` Turnstile widget.
  - **Live Cloudflare Edge Security Rules:** Added 3 Custom WAF rules (skip managed WAF/rate-limit for signed `/api/webhooks/`, `/api/workers/`, `/api/mcp`, `/api/v1/`; block `/.env`, `/.git`, `/wp-admin`, `/wp-login`, `/xmlrpc.php`, `/phpmyadmin`; managed challenge high-threat auth traffic) + 1 Free rate-limit rule (`20 req/10s` on `/login`, `/api/auth/`, `/oauth/`). Kept Free Bot Fight Mode `OFF` so Meta/QStash/n8n/CLI webhooks are never blocked.
  - **Instant R2 Video Auto-Delete ([`r2-presign.ts`](file:///Users/ankur/Ankur%20builds/inboxhog/packages/shared/src/r2-presign.ts), [`r2.ts`](file:///Users/ankur/Ankur%20builds/inboxhog/apps/web/src/lib/r2.ts), [`publish-reel/route.ts`](file:///Users/ankur/Ankur%20builds/inboxhog/apps/web/src/app/api/workers/publish-reel/route.ts), [`reels/schedule/route.ts`](file:///Users/ankur/Ankur%20builds/inboxhog/apps/web/src/app/api/reels/schedule/route.ts)):** Added zero-dependency SigV4 `DELETE` signing to wipe MP4s immediately after Instagram confirms publishing or when a user cancels a scheduled Reel (35-day lifecycle rule acts as the backstop).
  - **Cloudflare Turnstile Server Verification ([`turnstile.ts`](file:///Users/ankur/Ankur%20builds/inboxhog/packages/shared/src/turnstile.ts), [`lib/turnstile.ts`](file:///Users/ankur/Ankur%20builds/inboxhog/apps/web/src/lib/turnstile.ts), [`api/auth/email/route.ts`](file:///Users/ankur/Ankur%20builds/inboxhog/apps/web/src/app/api/auth/email/route.ts), [`login/page.tsx`](file:///Users/ankur/Ankur%20builds/inboxhog/apps/web/src/app/login/page.tsx)):** Moved email/password/magic-link login behind `/api/auth/email` with fail-closed `siteverify`, action/hostname verification, single-use widget resets, and `<Script onError>` feedback.
  - **Docker VPS + Cloudflare Tunnel & Enforced CSP ([`Dockerfile`](file:///Users/ankur/Ankur%20builds/inboxhog/Dockerfile), [`docker-compose.yml`](file:///Users/ankur/Ankur%20builds/inboxhog/docker-compose.yml), [`next.config.ts`](file:///Users/ankur/Ankur%20builds/inboxhog/apps/web/next.config.ts), [`VPS_CLOUDFLARE_TUNNEL_DEPLOY.md`](file:///Users/ankur/Ankur%20builds/inboxhog/docs/VPS_CLOUDFLARE_TUNNEL_DEPLOY.md)):** Added optional `cloudflared` profile, `NEXT_PUBLIC_TURNSTILE_SITE_KEY` build arg, enforced `Content-Security-Policy` (with `media-src` + `challenges.cloudflare.com`), and `Cross-Origin-Opener-Policy: same-origin-allow-popups`.
  - **Security & QA Audit #15 (`PASS`):** Fixed the Supabase CAPTCHA single-use token conflict in deploy docs, added atomic row-level double-publish claim in `publish-reel`, added `media-src` to CSP, hardened `r2-presign.ts`/`turnstile.ts`/`api/auth/email`, and verified `security:scan` (`181` files, `0` violations), `next build` (`62/62` pages), Vitest (`13/13` files, `70/70` tests), Docker rebuild, and live HTTP checks.
- **Important honest notes:**
  - The live Docker container at `http://127.0.0.1:3005` reads root **`.env`**, not `apps/web/.env.local` — copy the 7 R2 + Turnstile keys into root `.env` too and rebuild (`docker compose up -d --build`) so Turnstile & R2 are active in Docker as well as `npm run dev`.
  - Remember to keep Supabase Auth CAPTCHA **OFF** while `/api/auth/email` handles Turnstile verification.
- **Next action:** Move to **Stage 2 — Robust API Metering, Usage Quotas & Hard Spend Caps**.

---

## 2026-12-24 · Minimalist Overlay-Driven Dashboard Redesign & Audit #14 (`PASS`)
- **What changed:**
  - **Calm, Viewport-Contained Pages + Overlay Workflow:** Replaced inline "Google Form" stacks and long scrolling pages with animated right-side drawers ([`slide-over.tsx`](file:///Users/ankur/Ankur%20builds/inboxhog/apps/web/src/components/ui/slide-over.tsx)), centered modals ([`dialog-modal.tsx`](file:///Users/ankur/Ankur%20builds/inboxhog/apps/web/src/components/ui/dialog-modal.tsx)), spring toggle switches ([`toggle-switch.tsx`](file:///Users/ankur/Ankur%20builds/inboxhog/apps/web/src/components/ui/toggle-switch.tsx)), and a coordinated Escape/scroll-lock stack ([`overlay-stack.ts`](file:///Users/ankur/Ankur%20builds/inboxhog/apps/web/src/components/ui/overlay-stack.ts)).
  - **Authentic Instagram Mobile Preview ([`InstagramPhonePreview.tsx`](file:///Users/ankur/Ankur%20builds/inboxhog/apps/web/src/components/dashboard/InstagramPhonePreview.tsx)):** Pixel-faithful iPhone bezel switching live between `Reel` | `Comments` | `DM` with exact ASCII word-boundary keyword matching and an interactive test input.
  - **Split-Screen Automation Studio ([`AutomationStudioOverlay.tsx`](file:///Users/ankur/Ankur%20builds/inboxhog/apps/web/src/components/dashboard/AutomationStudioOverlay.tsx)):** Full-height editor with inline name, Recipes popover, Draft/Auto switch, 3 calm toggle-driven step cards on the left, and live `<InstagramPhonePreview />` on the right.
  - **Clean Library, Home, Contacts, AI, Onboarding & Settings:**
    - `Automations` (`/dashboard/schedule`): Playbooks/Sequences/Calendar/Live Feed tabs, folder modal, Grid/List view, Reel Scheduler inside a `SlideOver`.
    - `Home` (`/dashboard`): 1-viewport greeting, `System x/y` checklist modal, unified 4-column hairline metric bar.
    - `Contacts` (`/dashboard/leads`): full-viewport table, `Add contact`/`New tag` modals, Contact Inspector `SlideOver` with `<ToggleSwitch />` controls.
    - `InboxHog AI` (`/dashboard/ai`): `+ Add source` modal, `Test AI` Playground `SlideOver`, toggle-driven skills.
    - `Onboarding` (`/dashboard/onboarding`) & `Settings` (`/dashboard/settings`): upgraded preview, Invite modal, `<ToggleSwitch />` controls everywhere.
  - **Exact Landing Typography & Monochrome + Cobalt Palette:** Zero `uppercase` classes (`0 matches`) and zero `bg-`/`text-` `emerald`/`green`/`amber`/`yellow` rainbow status classes (`0 matches`) across the entire dashboard.
  - **Security & QA Audit #14 (`PASS`):** Resolved all `3` HIGH, `7` MEDIUM, and key `LOW` findings (in-overlay error alerts, `accountsRef` reset guard, `nowMs` hydration fix, shared `overlay-stack`, keyboard-accessible cards/rows, iOS auto-zoom fixes, safe date formatters, partial optimistic rollbacks, and honest sidebar switcher copy).
  - **Verified Live:** `security:scan` (`178` files, `0` violations), `typecheck`, `next build` (`61/61` pages), Vitest (`12/12` files, `64/64` tests), Docker rebuilt, and live HTTP checks passed (`/api/health -> 200`, APIs `401`, dashboard routes `307`).
- **Important honest notes:**
  - `InstagramPhonePreview` currently uses bundled `/images/creator-card-1.jpg` because image generation returned an HTTP 503 capacity error (easy swap once available).
  - The top sidebar account switcher is clearly labeled *"view filter coming soon"* until cross-page account filtering ships.
  - Remember to commit & push your uncommitted local changes to GitHub and apply `0004_workspace_api_keys.sql` + `0005_company_saas_os.sql` in Supabase SQL Editor.
- **Next action:** Review all redesigned screens live at `http://localhost:3005/dashboard`.

---

## 2026-12-24 · Wave 2 — Company SaaS OS (Automation Builder v3, Contacts OS, Pro Inbox) & Audit #13 (`PASS`)
- **What changed:**
  - **Automation Builder v3 (`/dashboard/schedule`):**
    - Replaced the static simulator card with a calibrated [`PlaybookIphonePreview.tsx`](file:///Users/ankur/Ankur%20builds/inboxhog/apps/web/src/components/dashboard/PlaybookIphonePreview.tsx) switching live between **`Post` | `Comments` | `DM`** with exact word-boundary keyword matching mirroring the live worker.
    - Added **Specific Reel targeting** (`target_scope: "specific_post"` + `target_media_id`) wired into `playbook-matcher.ts`, `process-event/route.ts`, and `LiveInstagramFeedTab.tsx`. (`next_post` is safely disabled and blocked in the matcher until auto-bind on publish ships.)
    - Added **Folders** (`automation_folders`), **Search / Filter / Sort**, **Grid / List view**, move-to-folder, **Reusable Templates** (`user_templates`), **Follow-for-Link prompt** (preview/stored), and **Sequences** tab (`automation_sequences`).
  - **Contacts OS (`/dashboard/leads`):**
    - Added color-coded **Tags** (`contact_tags` / `lead_tag_links`), tag filtering, multi-select **Bulk Action bar** (`Add tag`, `Pause automations`, `Unsubscribe`, `Merge 2 selected`, `Delete`), per-row Pause/Unsubscribe/Delete buttons, and safe contact **Merge** preserving opt-out (`unsubscribed`) and pause flags.
    - Worker `process-event` now checks `automations_paused` and `status === 'unsubscribed'` **before** mutating leads or firing outbound webhooks, failing closed on DB errors.
  - **Pro Inbox (`/dashboard/inbox`):**
    - Added **`Open` / `Drafts` / `Favorites` / `Done` / `Paused`** filters + Label filters.
    - Added thread header **Favorite star**, **Mark as Done**, and **Follow-up Reminder** popover (with date + UTC + Clear button).
    - Added Composer Pro toolbar (**Emoji picker**, **Canned Replies `/` popover** with inline create/delete moved cleanly outside the IG send `<form>`, and **Internal Note mode** that saves timestamped notes to the contact profile instead of sending to Instagram).
    - Added **`Profile` | `History`** tabs inside the Contact Inspector with color-coded conversation labels and chronological delivery/AI timeline.
  - **Security & QA Audit #13 (`PASS`):** Zero `CRITICAL`, zero IDORs/RLS gaps; resolved all `5` HIGH, `7` MEDIUM, and `4` LOW findings (`0` `uppercase` matches, `0` SAST violations across `173` files, `61/61` pages built, `64/64` Vitest tests passing, Docker rebuilt).
- **Important honest notes:**
  - **Run `supabase/migrations/0005_company_saas_os.sql`** in Supabase SQL Editor to persist folders, sequences, templates, tags, pause/unsubscribe, labels, favorites, reminders, and canned replies. Everything degrades gracefully without `500` errors beforehand.
  - `Follow-for-Link` is stored & previewed only (automatic follow check isn't enforced in the worker yet); `Sequences` save blueprints in Postgres (timed QStash dispatch ships next); `Templates` save reusable snapshots (no public share URL route yet); `Reminders` display as badges without push notification delivery yet.
- **Next action:** Preview `/dashboard/schedule`, `/dashboard/leads`, and `/dashboard/inbox` live on `http://localhost:3005`, apply `0005_company_saas_os.sql` in Supabase, and test the full Wave 1 + Wave 2 flows!

---

## 2026-12-24 · Wave 1 — Company SaaS OS (Multi-Account Hub, Onboarding, InboxHog AI, Analytics, Settings) & Audit #12 (`PASS`)
- **What changed:**
  - **Expanded Company Schema (`0005_company_saas_os.sql`):** Added additive columns on `social_accounts`, `workspaces`, `playbooks`, `leads`, and `conversations`, plus 11 new RLS-protected tables (`automation_folders`, `automation_sequences`, `contact_tags`, `lead_tag_links`, `inbox_labels`, `conversation_label_links`, `canned_responses`, `ai_knowledge_sources`, `ai_skills_config`, `workspace_invitations`, `user_templates`) with composite tenant FKs, owner/admin RLS policies, triggers, and `CHECK` constraints.
  - **Sidebar Multi-Account Switcher & Profile Popover (`DashboardShell.tsx`):** Reorganized navigation into 8 company modules (`Home`, `Contacts`, `Automations`, `InboxHog AI`, `Inbox`, `Analytics`, `Agent Connect`, `Settings`), added a top Instagram account switcher (honoring Pin/Hide once `0005` runs), and added a bottom profile menu (`Manage accounts`, `Guided onboarding`, `Billing & plan`, `API & MCP docs`, `Sign out`).
  - **Manage Accounts Hub (`/dashboard/accounts`):** Multi-account table with search, Pin/Hide actions, `Show hidden` toggle, `My Templates`, `API & MCP`, and `Settings` tabs.
  - **Guided Onboarding (`/dashboard/onboarding`):** 4-step wizard with 1-click Meta Instagram connect (returns right back to Step 2) and a calibrated live `<IPhoneMockup />` preview switching between Reel comments and private DM.
  - **InboxHog AI Hub & Playground (`/dashboard/ai`):** Manage brand FAQ/text/URL knowledge sources, toggle AI Replies / AI Comments / goals, and test replies live in the **AI Playground** modal (explicitly badges preview excerpts whenever no live LLM key is configured or a BYO key fails).
  - **Growth Analytics (`/dashboard/analytics`):** `Last 7 / 30 / 90 days` KPI strip, daily messaging bar chart, 90-day Playbook breakdown table, and full-range formula-safe CSV export.
  - **Company Settings & Team Roster (`/dashboard/settings`):** Left sub-nav (`Channels`, `General`, `Notifications`, `Team & Groups`, `Billing & Invoices`, `Webhooks & AI Keys`) preserving IG Connect/Disconnect and BYO AI/webhook controls.
  - **Security & QA Audit #12 (`PASS`):** Resolved all `3` HIGH, `8` MEDIUM, and key `LOW` findings (`0` `uppercase` matches, `0` SAST violations across `163` files, `54/54` pages built, `63/63` Vitest tests passing, Docker rebuilt).
- **Important honest notes:**
  - **Apply `supabase/migrations/0005_company_saas_os.sql` (and `0004_workspace_api_keys.sql` if pending)** in Supabase SQL Editor to persist Pin/Hide, AI Knowledge/Skills, Company Settings, and Team Invites. Everything degrades gracefully without 500s beforehand.
  - Team invitations save to the roster now (automated invite email delivery is on the roadmap), URL sources store reference links (paste key details into content until crawling ships), and the sidebar switcher currently changes local display state until cross-page account filtering ships in Wave 2.
- **Next action:** Preview `/dashboard/accounts`, `/dashboard/onboarding`, `/dashboard/ai`, `/dashboard/analytics`, and `/dashboard/settings`, apply `0005_company_saas_os.sql`, and say the word to start **Wave 2** (Automation Builder with `<IPhoneMockup />` Post/Comments/DM preview + Contacts OS + Pro Inbox).

---

## 2026-12-24 · Dashboard v2 Redesign, Visual Calendar, Live IG Feed, Instagram Direct Inbox & Audit #11 (`PASS`)
- **What changed:**
  - **Editorial Overview + Guided Launchpad + Actionable Insights:** Rebuilt [`DashboardOverviewClient.tsx`](file:///Users/ankur/Ankur%20builds/inboxhog/apps/web/src/components/dashboard/DashboardOverviewClient.tsx) & [`page.tsx`](file:///Users/ankur/Ankur%20builds/inboxhog/apps/web/src/app/dashboard/page.tsx) in Monid Cobalt Clean light theme with your landing page fonts (`Instrument Sans`, `Instrument Serif` italic cobalt accents, `Figtree`), a 3-step first-win Launchpad, live data-driven next-step insights, clean funnel outcome bars, upcoming Reels, recent leads, and collapsible System Readiness.
  - **Visual Block Workflow Builder + 5 1-Click Recipes + Live Simulator:** Upgraded [`SchedulePlaybookStudio.tsx`](file:///Users/ankur/Ankur%20builds/inboxhog/apps/web/src/components/dashboard/SchedulePlaybookStudio.tsx) with connected step blocks (`Trigger → Public Reply → Opening DM & Whitelist → AI Closer`), 5 one-click templates, and a sticky **Live Workflow Simulator** where you can test any comment and watch the reply + DM fire instantly.
  - **Postiz-Style Visual Calendar + Live Instagram Feed:** Built [`VisualCalendarView.tsx`](file:///Users/ankur/Ankur%20builds/inboxhog/apps/web/src/components/dashboard/VisualCalendarView.tsx) (Month/Week calendar showing attached Playbook badges & click-to-schedule days), [`LiveInstagramFeedTab.tsx`](file:///Users/ankur/Ankur%20builds/inboxhog/apps/web/src/components/dashboard/LiveInstagramFeedTab.tsx), and authenticated `/api/instagram/media` (`fetchInstagramMedia` in [`meta.ts`](file:///Users/ankur/Ankur%20builds/inboxhog/apps/web/src/lib/meta.ts)).
  - **Authentic Instagram Direct Inbox:** Redesigned [`RealtimeInbox.tsx`](file:///Users/ankur/Ankur%20builds/inboxhog/apps/web/src/components/dashboard/RealtimeInbox.tsx) with Story-ring avatars, pure white canvas, grouped `#EFEFEF` inbound & cobalt gradient outbound bubbles, cobalt-ice AI Draft cards, rounded-full composer, and toggleable Contact & Lead Inspector (`View profile ↗`).
  - **Zero `uppercase` AI-slop labels** left across all dashboard files (`0` matches).
  - **Security & QA Audit #11 (`PASS`):** Resolved `2` HIGH, `7` MEDIUM, and key `LOW` findings (`AbortController` account-switch guard, `mediaId` account-wide clarity, safe URL hostname allowlists & invalid-date guard, upcoming Reels query filter, SSR hydration fixes, calendar UTC→local conversion, partial Realtime cache guard, Leads `notes` export parity, keyboard `Escape` + IME guards, and accessibility polish).
- **Next action:** Sign into `http://localhost:3005/dashboard` to explore Dashboard v2, test the Workflow Simulator, Visual Calendar, Live IG Feed, and Instagram Direct Inbox!

---

## 2026-12-24 · Restored Fruitful Hero Sky Backdrop + Light-Mode Homepage Pricing + Zero All-Caps Polish
- **What changed:**
  - **Restored Hero Sky & Ambient Cards:** Brought back the Fruitful luminous ice-blue sky gradient (`#EAF3FB → #D9EBF9 → #EEF5FC → #FFFFFF`) and 5 softly blurred floating depth cards with scroll parallax inside [`ScrollInsetHero.tsx`](file:///Users/ankur/Ankur%20builds/inboxhog/apps/web/src/components/landing/ScrollInsetHero.tsx). Removed both vertical side guide lines while keeping your rotating headline (widened so `"80% cheaper than [MC] ManyChat"` fits cleanly on 1 line) and 5-tab cobalt meadow tutorial dashboard intact.
  - **Synced Homepage Pricing with `/pricing`:** Replaced the old dark-Pro homepage [`PricingSection.tsx`](file:///Users/ankur/Ankur%20builds/inboxhog/apps/web/src/components/landing/PricingSection.tsx) with the Monid Cobalt Clean light-mode [`pricing-card.tsx`](file:///Users/ankur/Ankur%20builds/inboxhog/apps/web/src/components/ui/pricing-card.tsx) (3 light cards, highlighted cobalt Pro tier, Monthly/Annually Save 20% toggle, Detailed Feature Comparison table, and light-mode Self-Host banner).
  - **Removed Generic All-Caps Labels:** Stripped every `uppercase` CSS class (`0` matches left) across landing components, `/pricing`, `/compare`, `/help`, `/docs`, and search modal so all typography stays cleanly in `Instrument Sans Variable`, `Instrument Serif`, and `Figtree Variable`.
- **Next action:** Refresh `http://localhost:3005/` and `http://localhost:3005/pricing` to preview the updated hero sky, homepage pricing cards, and typography polish.

---

## 2026-12-24 · Detailed `/pricing` Cards, Monthly/Annual Toggle & Comparison Table
- **What changed:**
  - **Reusable 3-Tier Pricing Component:** Created [`pricing-card.tsx`](file:///Users/ankur/Ankur%20builds/inboxhog/apps/web/src/components/ui/pricing-card.tsx) styled in Monid Cobalt Clean (`Instrument Sans Variable`, `Instrument Serif` italic cobalt accents, `Figtree Variable`, `Geist Mono`) with an animated **Monthly / Annually (Save 20%)** spring toggle, featured **Pro** card (`Most Popular`), aligned quota summary chips, 12-row **Detailed Feature Comparison** table (responsive horizontal scroll on mobile), and a `#0F1117` self-host banner with copyable `docker compose up -d`.
  - **Wired into `/pricing`:** Updated [`PricingCalculatorClient.tsx`](file:///Users/ankur/Ankur%20builds/inboxhog/apps/web/src/components/public/PricingCalculatorClient.tsx) to open directly on **Detailed plans** while keeping **Calculate my plan** one tab away. Selecting any tier routes to `/login?plan=<id>&cycle=<cycle>`.
- **Next action:** Preview `http://localhost:3005/pricing` alongside the redesigned homepage hero at `http://localhost:3005/`.

---

## 2026-12-24 · Hero Redesign (Dynamic Headline + Cobalt Meadow Backdrop + 5-Tab Interactive Window)
- **What changed:**
  - **Dynamic Rotating Headline (MailCheap-style):** Updated [`ScrollInsetHero.tsx`](file:///Users/ankur/Ankur%20builds/inboxhog/apps/web/src/components/landing/ScrollInsetHero.tsx) with a smooth blur-crossfade headline (`Run your Instagram DMs` + rotating comparison slides with inline badges for ManyChat, LinkDM, Inrō, AI agents, and self-hosted AGPL-3.0) in `Instrument Sans Variable` and `Instrument Serif` italic cobalt accents. Pauses on hover/focus, advances on click, and respects reduced-motion preferences.
  - **Bespoke Cobalt Meadow Hero Backdrop (Folio-Topaz framing):** Generated a custom 16:9 painterly white-to-cobalt rolling-hills and wildflower meadow artwork matching the footer palette (`#FFFFFF` → `#C5DCF5` → `#4176D4` → `#0B132B`) and saved it to [`hero-cobalt-meadow.jpg`](file:///Users/ankur/Ankur%20builds/inboxhog/apps/web/public/images/hero-cobalt-meadow.jpg), with subtle scroll parallax behind the floating browser window.
  - **5-Tab Interactive Tutorial Browser Window:** Replaced the older 3-step laptop mockup with a MailCheap-style glass pill bar and synced sidebar powering 5 working interactive views (`Playbooks`, `Schedule`, `Inbox`, `Leads`, `Agents & MCP`) — including clickable keyword triggers, Draft vs Auto-Send toggle, Day/Time Reel scheduler, Pause/Resume AI + Approve Draft, Leads CRM filters + CSV export confirmation, and 1-click Copy for Remote MCP / CLI / n8n.
- **Next action:** Preview the updated hero live at `http://localhost:3005/`, then run `0004_workspace_api_keys.sql` in Supabase and push changes to GitHub when ready.

---

## 2026-12-24 · MailCheap-Inspired Public Pages (`/pricing`, `/compare`, `/help`, `/docs`, `/llms.txt`) + `⌘K` Search + Collapsible Sidebar
- **What changed:**
  - **Collapsible Hover-Expanding Dashboard Sidebar:** Built `sidebar.tsx` + updated `DashboardShell.tsx` (`68px → 256px` hover/focus rail, rounded-tl-2xl elevated panel, reduced-motion safe).
  - **4 New Public Pages (in Light-Mode Monid Cobalt theme & fonts):**
    - `/pricing`: Interactive `Calculate my plan` | `Browse plans` toggle with live quota bars and `VIBE20` (-20%) switch.
    - `/compare`: 2-column cost-bar chart (`500` / `5,000` / `25,000` contacts), competitor grid (ManyChat, LinkDM, InstantDM, Inrō, CreatorFlow, Scheduler+ManyChat), and interactive Feature Matrix / 3-Step Switch modal.
    - `/help`: Sticky category sidebar, categorized article cards, article reader with copyable snippets, and popular questions.
    - `/docs`: Sticky guide + endpoint-count sidebar, REST/MCP base URL cards, 1-2-3 setup timeline, Authentication / Errors / MCP / CLI / Webhooks / Self-Hosting guides, and 2-column copyable API endpoint docs.
  - **Global `⌘K` Search Modal & `/llms.txt`:** Instant keyboard-navigable search across Help, API, MCP, and Pages plus an agent-readable `/llms.txt` summary.
  - **Navigation & Footer Wired:** Updated `FloatingNav` and `EditorialFooter` to link directly to `/pricing`, `/compare`, `/help`, `/docs`, and `/llms.txt`.
- **Next action:** Check all 4 live pages on `http://127.0.0.1:3005`, then run `0004_workspace_api_keys.sql` in Supabase, commit & push to GitHub, connect Cloudflare R2, and deploy to a permanent HTTPS URL.

---

## 2026-12-24 · Seamless `/oauth/authorize` 1-Click Instagram Connect + Static API Keys (`ih_live_...`) + Audit #10 (`PASS`)
- **What changed:**
  - **Inline 1-Click Instagram Connect inside `/oauth/authorize`:** New developers running `npx inboxhog login` or adding `/api/mcp` in Claude/ChatGPT now see **Step 1 · Instagram Account** right inside the consent screen — clicking **Connect Instagram (1 click)** opens Meta OAuth and drops them straight back onto the Authorize screen via signed, allowlisted `returnTo` state (zero need to hunt for Settings first). Restyled `/oauth/authorize` and `OAuthConsentForm` to Light-Mode Monid Cobalt.
  - **Static Workspace API Keys (`ih_live_...`) for n8n, Zapier, Make & Self-Host MCP Proxy:** Added [`0004_workspace_api_keys.sql`](file:///Users/ankur/Ankur%20builds/inboxhog/supabase/migrations/0004_workspace_api_keys.sql) (RLS + column grants hiding `key_hash`), 192-bit CSPRNG key generation (`POST /api/agents/api-keys`), instant revocation (`DELETE /api/agents/api-keys/[id]`), `X-API-Key` & `Bearer ih_live_...` auth across `/api/v1/*` and `/api/mcp`, `ih_live_`/`ih_code_` log redaction, `WorkspaceApiKeysPanel` in `/dashboard/agents#api-keys`, and a quick link from `/dashboard/settings`.
  - **Security Head Audit #10 (`PASS`):** `0` CRITICAL, `0` HIGH; resolved all `4` MEDIUM and quick `LOW` findings (post-encoding `returnTo` length & cookie size guard, case-insensitive `Bearer` + `X-API-Key` parsing, expired keys excluded from active 25-key cap + `Expired` badge, `/oauth/authorize` param length validation, `metaConnected` spoofing check, `logger.ts` redaction expansion, redacted Meta callback error logs, `formatUtcDate` NaN guard, and `WorkspaceApiKeysPanel` UX/a11y polish).
- **Next action:** Paste [`0004_workspace_api_keys.sql`](file:///Users/ankur/Ankur%20builds/inboxhog/supabase/migrations/0004_workspace_api_keys.sql) into your Supabase SQL Editor to activate live Static API Keys, then connect Cloudflare R2 and deploy to a permanent HTTPS domain.

---

## 2026-12-24 · Light-Mode Monid Cobalt Dashboard Redesign, Speed/Realtime Upgrades & Audit #9 (`PASS`)
- **What changed:**
  - **Light-Mode Redesign (inspired by ManyChat, Intercom, Featurebase, Lemni & Twenty):** Replaced the dark AI-slop dashboard with a clean `#FFFFFF` / `#F8F9FB` light-mode shell and `#EFF6FF` / `#1D4ED8` cobalt accents across Overview, 3-Pane Realtime Inbox, Playbooks & Reel Studio, Leads CRM, Agent Connect, Billing, and Settings.
  - **Real Speed Upgrades (why clicks felt instant now):** Switched to compiled standalone Docker production builds (no more on-demand dev recompiles), collapsed 2 sequential workspace DB queries into 1 relational join, preloaded the first thread's messages server-side on Inbox mount, added a client message cache (`0ms` thread switching), patched Realtime `INSERT`/`UPDATE` events directly in memory, added optimistic Pause/Resume AI, Draft Approve/Dismiss, Manual Reply, and Leads updates, plus `loading.tsx` skeletons and a top navigation shimmer bar.
  - **Workspace Customization & Better Workflows:** Built `PATCH /api/settings/workspace` & `POST /api/settings/workspace/test-webhook` (Admin RBAC, CSRF origin check, AES-256-GCM encryption, DNS-pinned HTTPS) so you can rename your workspace, save a BYO AI key (Gemini/OpenAI/Anthropic), and configure/test n8n/Zapier outgoing webhooks. Upgraded Playbooks with Edit mode, multi-link allowlist, `{{handle}}` chip, and a sticky **Live Instagram Comment/DM Preview**.
  - **Bug Fixes & Link Cleanups:** Fixed the silent CLI/MCP `publish-reel` QStash payload mismatch (`{ postId, stage: "create", attempt: 0 }`) in `inbox-actions.ts`, fixed `github.com/inboxhog/inboxhog` → `github.com/AnkurFulzele21/inboxhog` across landing/agents snippets, and aligned landing pricing specs with Dodo Billing (`25` Agency accounts, `VIBE20` monthly launch coupon, AI Closer under Pro/Agency + BYO self-host).
  - **Security Head Audit #9 (`PASS`):** Resolved all `3 HIGH`, `5 MEDIUM`, and `5 LOW` findings (`UTC_TIME_FMT`, optimistic rollback/thread guards, Cmd-click shimmer guard, `draft_pending` dedupe, saved-URL webhook test guard, deterministic workspace ordering, mobile drawer a11y + iOS zoom-safe inputs, sanitized webhook error reasons, HTTPS port allowlist `443`/`8443`, CSRF check on sign-out, `reel.scheduled` audit log, `hasEmail` & search export filters).
- **Next action:** Commit and push these changes to `AnkurFulzele21/inboxhog` (private), connect Cloudflare R2 to live-test 1 MP4 Reel upload + publish, deploy to a permanent HTTPS domain, test Dodo `test_mode` checkout, record your 45s demo GIF, and create a real Discord invite link before Phase 7.

---

## 2026-12-23 · Phase 6 — Docker Self-Host Pack, Rate Limiting, Converting README & Audit #8 (`PASS`)
- **What changed:**
  - **Docker Self-Hosting Pack:** Added `output: "standalone"` in `apps/web/next.config.ts`, multi-stage non-root `Dockerfile`, hardened `docker-compose.yml` (`127.0.0.1` default bind, `cap_drop: ALL`, `no-new-privileges`, `/api/health` probe), `.dockerignore`, and `railway.json`.
  - **1-Click Deploy & Setup Docs:** Wrote [`docs/DEPLOY_TEMPLATES.md`](file:///Users/ankur/Ankur%20builds/inboxhog/docs/DEPLOY_TEMPLATES.md) (Coolify, Railway, Elestio, Vercel), [`docs/SELF_HOSTING_META_SETUP.md`](file:///Users/ankur/Ankur%20builds/inboxhog/docs/SELF_HOSTING_META_SETUP.md) (10-minute Meta Unified Login setup), and [`docs/MONITORING_AND_UPTIME.md`](file:///Users/ankur/Ankur%20builds/inboxhog/docs/MONITORING_AND_UPTIME.md).
  - **Converting GitHub README, Official AGPL-3.0 `LICENSE` & 10 Good First Issues:** Rewrote root `README.md` with clear outcome copy, CLI/MCP/Docker quickstarts, and an honest demo GIF slot; downloaded the verbatim official GNU AGPL-3.0 text (`661` lines) into `LICENSE`; wrote `10` scoped community tickets in `docs/GOOD_FIRST_ISSUES.md`.
  - **Rate Limiting & Structured Logging:** Built bounded LRU `SlidingWindowRateLimiter` (`packages/shared/src/rate-limit.ts` + tests) wired into all `13` public endpoints (webhooks, OAuth, MCP, `/api/v1/*`), plus redacted JSON logger (`apps/web/src/lib/logger.ts`) with DNS-pinned HTTPS `ERROR_MONITOR_WEBHOOK_URL` alerts and `10s` cooldown.
  - **Security Head Audit #8 (`PASS`):** Resolved all `3 HIGH`, `4 MEDIUM`, and `5 LOW` findings (gated `cf-connecting-ip` behind `TRUST_PROXY_HEADERS`, DNS-pinned error alerts, `--env-file` + root `.env` fallback in `doctor` and `subscribe-ig-webhooks.mjs`, LRU eviction & clock-rollback safety, dynamic `PORT` healthcheck, read-only container bundle, `fileURLToPath` tracing root, expanded log redaction, and split playbook rate-limit buckets).
- **Next action:** Record your 45-second dogfooded Reel-to-Lead demo GIF for `README.md`, run `docker compose up -d --build` on a Docker host to verify the container live, and move into **Phase 7** (GitHub Trending launch + npm publish + AI marketplace submissions).

---

## 2026-12-23 · Phase 5 — Agent-First Moat + Security Audit #7 (`PASS`)
- **What changed:**
  - **OAuth 2.1 + PKCE + Dynamic Client Registration:** Built RFC 8414 & RFC 9728 discovery metadata (`/.well-known/*`), `/oauth/register`, `/oauth/authorize` consent screen (with Cloud vs Self-Hosted Proxy toggle and redirect origin display), `/api/oauth/approve`, and `/oauth/token` (atomic single-use auth code + rotating refresh tokens with replay family revocation).
  - **Remote Streamable HTTP MCP Server (`/api/mcp`):** Wired 6 workspace-scoped tools (`list_playbooks`, `create_or_update_playbook`, `schedule_instagram_reel`, `list_inbox_conversations`, `approve_or_send_dm`, `get_daily_lead_report`) with per-tool OAuth scope checks, strict Zod validation, and transparent encrypted Self-Host Cloud Proxy relay.
  - **7 Bearer-Authenticated `/api/v1/*` Endpoints + Live `inboxhog` CLI (`v0.2.0`):** Wired all 7 CLI commands (`login`, `reels:schedule`, `playbooks:create`, `inbox:list`, `inbox:reply`, `leads:export`, `stats:daily`) with `0600` atomic credential storage, safe JSON parsing, fetch timeouts, and safe Windows browser launch. Finalized `skills/inboxhog/SKILL.md` (`66` lines) and upgraded `/dashboard/agents` with live token/proxy management.
  - **Security Head Audit #7 (`PASS`):** Resolved all `1 CRITICAL`, `7 HIGH`, `7 MEDIUM`, and `3 LOW` findings (locked down `oauth_tokens` RLS/column grants, added `family_id` replay revocation & active membership checks, per-tool MCP scopes & Zod validation, admin-only proxy creation, fail-closed proxy deletion, full 8-group IPv6 SSRF parser, loop detection, `after()` usage timestamps, DCR rate limiting, Private Reply fallback in shared inbox actions, UTC date formatting, and `Cache-Control: no-store`).
- **Next action:** Paste [0003_oauth_agent_tables.sql](file:///Users/ankur/Ankur%20builds/inboxhog/supabase/migrations/0003_oauth_agent_tables.sql) into Supabase SQL Editor to activate live OAuth 2.1, then test `inboxhog login` / `/api/mcp` or start **Phase 6** (Docker self-host pack + converting README + production deploy).

---

## 2026-12-23 · Live Instagram Unified Login + Comment-to-DM + Gemini 3.5 Flash Lite + Audit #6
- **What changed:**
  - **Meta 2026 Unified Login Support:** Upgraded OAuth and Graph API (`meta.ts`, `connect`, `callback`) to support Meta's new Unified Login (`facebook.com/dialog/oauth` + `graph.facebook.com/v27.0` + never-expiring System User tokens) while staying backward-compatible with legacy Instagram Login.
  - **Live End-to-End Verification:** Connected `@ankur_mp4`, registered app + account webhooks (`comments`, `messages`, `messaging_postbacks`), verified live comment → rotated public reply → Private DM → AI stays active → **Gemini 3.5 Flash Lite** AI Closer follow-up → automatic Lead Capture (`@gaj8_geek` in `/dashboard/leads`)!
  - **Real-World Meta Quirk Fixes:** Handled Unified Login's `new_ig_dm_item` vs `ig_dm_item` Base64 cursor mismatch (`normalizeMetaMessageId`) so InboxHog stops pausing itself on its own DMs; switched Gemini default model from retired `gemini-2.5-flash` to `gemini-3.5-flash-lite`; added 1-click **`Switch to Auto-Send`** button on Playbooks; added Inbox auto-sync polling & fixed hydration warnings.
  - **Security Head Audit #6 (`PASS`):** Patched all `4 HIGH`, `7 MEDIUM`, and `6 LOW` findings (AI history filtering & turn coalescing, DM cap refunds on failure, draft retry safety, non-retryable fallback gates, 7-day comment draft window accuracy, dev origin hardening, and explicit tenant filters on all worker queries).
- **Next action:** Build **Phase 5 — Agent-First Moat** (OAuth 2.1 + PKCE + Dynamic Client Registration, `/api/v1/*`, live `npx inboxhog` CLI, Remote MCP `/api/mcp`, Self-Host Cloud Proxy, and final `SKILL.md`).

---

## 2026-12-23 · Phase 4 — Defensive SAST, ManyChat-Inspired Dashboard UI, Realtime Inbox & Dodo Billing
- **What changed:**
  - **Defensive Security Upgrade:** Added `.semgrep/inboxhog-security.yml` custom SAST rules + `npm run security:scan`, upgraded `security-qa-head` charter (`4` defensive lenses), and added OWASP HTTP Security Headers + `Content-Security-Policy-Report-Only` in `apps/web/next.config.ts`. *(Strictly defensive SAST/config checks; no active exploit scanner like Nuclei was installed or run.)*
  - **ManyChat-Inspired Interactive Dashboard UI (Dark Cobalt, Zero Flowchart Canvas):**
    - `/dashboard/schedule`: Direct-to-R2 MP4 uploader with live progress bar + 3-field Playbook creator + Live/Pause toggle & Reels status list.
    - `/dashboard/inbox`: Realtime 3-pane Inbox (Filters → Thread List → Live Thread) with 24h Meta reply window timer, Pause/Resume AI, Pending Drafts approval banner, and auto-pause manual replies.
    - `/dashboard/leads`: Interactive Leads CRM with intent filter, inline notes editor, source Reel badge, Add Lead form, and formula-safe CSV/JSON export.
    - `/dashboard`: Daily Outcomes overview (inbound caught, DMs sent, emails, hot leads, pending drafts, failed Reels, IG token expiry health) + quick-start cards.
    - `/dashboard/agents`: Copy-ready Agent Connect snippets (`npx inboxhog login`, `SKILL.md`, `/api/mcp`) and live proxy list (live OAuth 2.1 ships in Phase 5).
    - `/dashboard/billing`: Single-page Dodo Payments billing (`Starter $29` / `Pro $79` / `Agency $199`, `VIBE20` 20% launch coupon, 7-day trial) + Stage 1 transparent banner + signed `/api/webhooks/dodo` handler (`50/50` unit tests passing).
  - **Security Head Audit #5:** Patched all 5 HIGH and 5 MEDIUM findings immediately (atomic draft claim, anti-ban DM cap on manual/approved replies, Dodo redirect URL allowlist, authoritative `product_id` → plan webhook mapping, `supabase_realtime` migration `0002_enable_realtime.sql`, CSP-Report-Only, SAST parity, and inline notes editor).
- **Next action:** Paste `supabase/migrations/0002_enable_realtime.sql` into Supabase SQL Editor to turn on live Inbox push updates, then say **"start phase 5"** to build the Agent-First Moat (`npx inboxhog` live CLI + OAuth 2.1 PKCE + Remote MCP + Self-Host Cloud Proxy)!

---

## 2026-12-23 · Phase 3 — R2 Reel Scheduler, AI Closer Guardrails, Leads CRM & Audit #4
- **What changed:**
  - Fixed Upstash MCP visibility in `~/.gemini/config/mcp_config.json` (`url` → `serverUrl` to match working remote OAuth servers).
  - Built zero-dependency shared modules + tests (`46/46` passing): Cloudflare R2 AWS SigV4 presigner (`r2-presign.ts`, signed with `content-length`), 3-layer AI Closer guardrails (`ai-guardrails.ts` with prompt-injection tests), Excel/Sheets formula-safe CSV exporter (`csv.ts`), and HMAC + SSRF IPv4/IPv6 guard (`outbound-webhook.ts`).
  - Built Phase 3 backend APIs: `POST /api/media/presign`, `GET/POST /api/playbooks`, `PATCH/DELETE /api/playbooks/[id]`, `GET/POST /api/reels/schedule`, `POST /api/workers/publish-reel` (Meta Reels container → backoff polling → publish + Resend failure alert), and `GET/POST/PATCH /api/leads` (including safe CSV download).
  - Built multi-provider AI Closer (`OpenAI`, `Anthropic`, `Gemini` + workspace BYO key, failing closed on decrypt error) wired into `/api/workers/process-event` alongside automatic lead upsert + DNS-pinned signed outgoing webhooks (`lead.captured`, `lead.hot`).
  - Completed **Security Head Audit #4** and patched all 3 HIGH, 6 MEDIUM, and key LOW findings (IPv6 mapped SSRF bypass, DNS pinning, `Content-Length` signing, AI `auto_send` decrypt/send error handling, real 24h Meta window timestamps, `publish-reel` retry safety, and prompt-spoofing defense).
- **Next action:** Reload Antigravity to sign into **`upstash`** MCP if desired, and proceed to **Phase 4** (Dashboard UI for Schedule + Playbook, Realtime 3-Pane Inbox, Leads CRM table, Agent Connect & Dodo Payments Billing)! Add Cloudflare R2 + 1 AI provider key whenever you want to live-test uploads and AI DMs.

---

## 2026-12-23 · Phase 2 — Meta Instagram OAuth, Webhook Dedupe, QStash Queue & Audit #3
- **What changed:**
  - Built zero-dependency shared modules + unit tests (`30/30` passing): Upstash QStash HS256 JWT verifier (`qstash.ts`), Meta webhook payload normalizer (`meta-webhook.ts`), and keyword/emoji Playbook matcher (`playbook-matcher.ts`).
  - Built full Instagram Business Login OAuth flow (`/api/auth/meta/connect`, `/api/auth/meta/callback`, `/api/auth/meta/disconnect`) with CSRF state cookies, 60-day long-lived token exchange, AES-256-GCM encryption, cross-tenant takeover protection, and a confirmation dialog before disconnecting.
  - Built silent 14-day pre-expiry token refresh cron (`/api/cron/refresh-tokens`) with optional once-per-day Resend failure alerts.
  - Upgraded `/api/webhooks/meta` with atomic Postgres `webhook_events` deduplication + Upstash QStash publishing (3–15s randomized anti-ban delay) and built `/api/workers/process-event` (idempotent retries, atomic daily DM cap, `draft_approve` default safety mode, human echo auto-pause).
  - Wired persistent Meta Data Deletion execution (`/api/meta/data-deletion`) and live confirmation status lookup (`/data-deletion?code=...`).
  - Upgraded `/dashboard/settings` (real Instagram Connect / Disconnect card) and `/dashboard` (live workspace counts from Supabase).
  - Verified live via `npm run test:phase2` (5x replay → 1 row; 500-event burst + 50 replays → `0` errors) and completed **Security Head Audit #3** (patched all 6 HIGH, 5 MEDIUM, and LOW findings).
- **Next action:** Connect your test Instagram account over HTTPS tunnel (`cloudflared tunnel --url http://localhost:3005`) to test live OAuth + webhooks — or proceed to **Phase 3 (Reel Scheduler with Cloudflare R2, AI Closer Guardrails & Leads CRM)**.

---

## 2026-12-23 · Phase 1 — Database Schema, Strict RLS, Auth, Dashboard Shell & Legal Pages
- **What changed:**
  - Wrote the full multi-channel Postgres migration (`supabase/migrations/0001_initial_schema.sql`) with 12 tables, unique constraints, performance indexes, strict Row Level Security on every tenant table, service-role lock on `webhook_events`, and automatic workspace creation on signup.
  - Added automated cross-tenant isolation test (`npm run test:rls`).
  - Wired Supabase Auth (`Google OAuth`, `Email + Password`, `Magic Link`) at `/login`, `/auth/callback` (with open-redirect protection), and `/auth/signout`.
  - Built the protected dark dev-grade dashboard shell (`/dashboard` + `schedule`, `inbox`, `leads`, `agents`, `billing`, `settings`) with responsive mobile drawer and live infrastructure readiness panel.
  - Shipped mandatory Meta App Review legal pages (`/privacy`, `/terms`, `/data-deletion`) + HMAC-verified callback `/api/meta/data-deletion`, and updated footer links to point to the real pages.
  - Stripped trailing `/rest/v1/` from `NEXT_PUBLIC_SUPABASE_URL` in `apps/web/.env.local`, added strict root-origin URL validation to `npm run doctor`, `apps/web/src/lib/env.ts`, and `scripts/test-rls-isolation.mjs`, and verified live cross-tenant RLS isolation (`npm run test:rls` passed).
- **Next action:** Start **Phase 2** (Meta Instagram OAuth, Webhook Gate & Anti-Ban Queue).

---

## 2026-12-23 · Security & Monitoring Team Setup
- **What changed:** Hired a permanent read-only **Cybersecurity Head & QA Auditor** (`security-qa-head`) to audit every phase for security holes, real bugs, dead code, and AI hallucinations. Added a live founder dashboard command (`npm run status`) that shows roadmap progress bars, env readiness gates, latest security verdict, and changed files grouped by folder.
- **Key files added:** `docs/agents/security-qa-head.md`, `docs/SECURITY_AUDIT_LOG.md`, `docs/CHANGELOG_FOUNDER.md`, `scripts/founder-status.mjs`.
- **Next action:** Review the first security audit in `docs/SECURITY_AUDIT_LOG.md`, then add your Supabase keys to start Phase 1.

---

## 2026-12-23 · Phase 0 — Local Security, Env Readiness & Meta Webhook Gate
- **What changed:**
  - Created your private `apps/web/.env.local` file (protected by `.gitignore` so it never uploads to GitHub) and auto-generated a 32-byte encryption key (`TOKEN_ENCRYPTION_KEY`) and Meta webhook verify token (`META_WEBHOOK_VERIFY_TOKEN`).
  - Built `GET /api/webhooks/meta` (Meta verification handshake with constant-time compare) and `POST /api/webhooks/meta` (raw-body HMAC-SHA256 signature verification).
  - Expanded `/api/health` to report live boolean readiness across all 8 services (without ever exposing secret values).
  - Added `npm run doctor` to check which keys are ready vs. missing.
  - Wrote step-by-step setup instructions in `docs/PHASE_0_SETUP_GUIDE.md`.
- **Key files added/updated:** `apps/web/src/lib/env.ts`, `apps/web/src/app/api/health/route.ts`, `apps/web/src/app/api/webhooks/meta/route.ts`, `scripts/check-phase0.mjs`, `docs/PHASE_0_SETUP_GUIDE.md`.
- **Next action:** Paste Supabase keys into `apps/web/.env.local` to unlock Phase 1 (database schema, RLS security, login, dashboard shell, and legal pages).

---

## 2026-12-22 to 2026-12-23 · Landing Page & Brand Identity Finalized
- **What changed:** Locked **InboxHog** name and **Palette 1 (Monid Cobalt Clean)**, bundled local typography (`Instrument Sans Variable`, `Figtree Variable`, `Instrument Serif` + italic), built the centered glowing Tubelight Navbar, interactive MacBook tutorial hero, sticky phone journey, scroll-drawing SVG bento grid, timeline, workflow masonry, fanned product cards, interactive pricing cards, FAQ, and animated Cobalt rolling-ridge footer (`MeadowRiseFooter`).
- **Key files added/updated:** `apps/web/src/app/page.tsx`, `apps/web/src/components/landing/*`, `apps/web/src/components/ui/tubelight-navbar.tsx`, `apps/web/src/components/ui/meadow-rise-footer.tsx`.
- **Status:** Marketing site design finalized; interactive previews inside the hero and modals are **demo UI** until Phases 1–4 connect the real database, Meta API, and AI engine.

---

## 2026-12-14 · Day 1 — Monorepo Scaffold (Commit `aa4aa7e`)
- **What changed:** Created monorepo (`packages/shared`, `packages/cli`, `apps/web`), AES-256-GCM token encryption & Meta HMAC verification (`8/8` unit tests passing), Zod schemas + `validateApprovedLinks()` anti-hallucination guardrail, initial CLI command scaffold, and `SKILL.md` draft.
