# InboxHog — Cybersecurity & QA Audit Log

Maintained by the read-only **`security-qa-head`** agent. Every phase gets audited for security flaws, real bugs, dead code, and AI hallucinations.

**Latest Verdict:** `PASS` (Audit #22 — `0` CRITICAL, `2` HIGH, `7` MEDIUM, and `5` LOW findings resolved; Reel Scheduler v2 local timezone, edit/reschedule/delete, Instagram-native options & QStash cancellation verified)

---

## Audit #22 · 2026-12-24 · Reel Scheduler v2 (Local Timezone, Edit/Reschedule/Delete & Meta Graph Options) (`security-qa-head`)

**Initial Verdict:** `ACTION REQUIRED` → **Updated after immediate fixes:** `PASS`  
**CRITICAL Issues:** `0` · **HIGH:** `2` (resolved) · **MEDIUM:** `7` (resolved) · **LOW:** `5` (resolved)

### Fixed Immediately in This Turn
1. **`HIGH` Circuit-breaker re-enqueue dropped by stale-job guard (`api/workers/publish-reel/route.ts`):** Saved `cbJob.messageId` back to `scheduled_posts.qstash_message_id` on `stage === "create"` so delayed retries execute normally.
2. **`HIGH` `PATCH` reschedule double-publish race (`api/reels/schedule/[id]/route.ts`):** Guarded `PATCH` update with `.in("status", ["scheduled", "draft", "failed"])`; cancelled newly enqueued job and returned `409` if zero rows updated.
3. **`MEDIUM` Cancel-before-publish & DB-failure orphan (`api/reels/schedule/[id]/route.ts`):** Reordered to publish the new QStash job **first**, apply guarded DB update (rolling back the new job on failure), and only then cancel the old `qstash_message_id`.
4. **`MEDIUM` Stale `poll` job failing rescheduled post (`api/workers/publish-reel/route.ts`):** Bound `poll` payloads to `containerId` and returned `noop` on mismatch or missing container while `status === "scheduled"`.
5. **`MEDIUM` ISO string mismatch causing needless reschedules (`api/reels/schedule/[id]/route.ts`):** Switched time-change check to `Date.parse(nextScheduledIso) !== Date.parse(existing.scheduled_for)`.
6. **`MEDIUM` `DELETE` TOCTOU race & missing `isWorkspaceMediaKey` defense (`api/reels/schedule/route.ts`, `publish-reel/route.ts`):** Guarded `DELETE` with `.neq("status", "publishing")` (unless stuck `>10m`), added `isWorkspaceMediaKey` before deleting video keys, and reused `coverKey` fallback for R2 cover cleanup.
7. **`MEDIUM` Rate limits, `qstash_message_id` error check & `migrationRequired` flag (`api/reels/schedule/route.ts`, `api/reels/schedule/[id]/route.ts`, `ReelComposerDrawer.tsx`, `SchedulePlaybookStudio.tsx`):** Added `enforceRateLimit` on `POST`/`DELETE`, logged `qstash_message_id` update errors, returned `migrationRequired: true` on pre-`0009` fallback with UI notice.
8. **`MEDIUM` Calendar hydration mismatch (`VisualCalendarView.tsx`):** Guarded `todayKey` and `postsByDay` behind `mounted`.
9. **`LOW` UI & schema polish (`SchedulePlaybookStudio.tsx`, `VisualCalendarView.tsx`, `ReelComposerDrawer.tsx`, `schemas.ts`, `meta.ts`, `0009_reel_scheduler_options.sql`):** Removed duplicate Edit button on grid cards, made `onDeletePost` return `Promise<boolean>`, deduplicated `collaborators` case-insensitively, stabilized `ReelComposerDrawer` `useEffect` deps, added `htmlFor`/`id` labels, and added `check (jsonb_typeof(publish_options) = 'object')`.

---

## Audit #21 · 2026-12-24 · Sprint A Billing (Razorpay + Dodo), KYC Legal Pages & AI Multi-Provider Failover (`security-qa-head`)

**Initial Verdict:** `ACTION REQUIRED` → **Updated after immediate fixes:** `PASS`  
**CRITICAL Issues:** `1` (resolved) · **HIGH:** `3` (resolved) · **MEDIUM:** `5` (resolved) · **LOW:** `4` (resolved)

### Fixed Immediately in This Turn
1. **`CRITICAL` Non-existent `workspaces.plan` update in Razorpay webhook (`api/webhooks/razorpay/route.ts`):** Removed the `workspaces.update` call so `public.subscriptions` remains the single source of truth (matching Dodo webhook and `usage-quotas.ts`).
2. **`HIGH` Cross-provider / stale checkout overwrite (`api/webhooks/razorpay/route.ts`):** Filtered `existingBySubRes` with `.eq("provider", "razorpay")` and refused to overwrite an existing subscription bound to another ID/provider in `active`/`trialing`/`paused`/`on_hold`/`pending`.
3. **`HIGH` Out-of-order downgrade & `"cancelled"` vs `"canceled"` quota leak (`api/webhooks/razorpay/route.ts`, `lib/usage-quotas.ts`):** Dropped stale out-of-order webhook events using `created_at` vs `updated_at`; updated `resolveWorkspacePlan` to grant paid quotas strictly on `"active"`/`"trialing"` (respecting `cancel_at_period_end` once `current_period_end <= now()`).
4. **`HIGH` Missing Razorpay cancel UI & USD/coupon mismatch (`api/billing/razorpay/cancel/route.ts`, `BillingClient.tsx`, `dashboard/billing/page.tsx`):** Added owner/admin CSRF-protected cancel-at-period-end route and UI button; hid Dodo `VIBE20` coupon copy and clarified INR checkout totals when Razorpay is selected.
5. **`MEDIUM` Checkout guard, unknown `plan_id` / `23503`, Gemini retry & timeout budget, failed-parse token spend, KYC notes (`api/billing/razorpay/checkout/route.ts`, `api/webhooks/razorpay/route.ts`, `lib/ai-closer.ts`, `api/workers/process-event/route.ts`, `app/contact/page.tsx`):** Added `NEXT_PUBLIC_APP_URL` prod guard, per-workspace rate limit, `expire_by` (24h), broader blocked statuses; logged unmapped `plan_id` and handled `23503` FK gracefully; enabled Gemini fallback on `404 | 429 | 503` (max 2 models), `9s` per-attempt timeout with `24s` shared chain deadline, accumulated `attemptedUsages` across every HTTP-200 attempt; added operator & Grievance Officer details on `/contact` (add physical street address + phone when submitting live Razorpay KYC).
6. **`LOW` Redirect allowlist, raw-byte HMAC, `env.ts`, XML escaping & a11y (`packages/shared/src/razorpay.ts`, `lib/billing-urls.ts`, `lib/env.ts`, `lib/ai-closer.ts`, `BillingClient.tsx`, `app/terms/page.tsx`):** Removed `api.razorpay.com` and rejected explicit ports; verified Razorpay HMAC directly over raw `Buffer` + full 64-char SHA-256 fallback ID + checked DB/audit errors; updated `readyForFullMvp` to `dodoReady || razorpayReady`; XML-escaped `aiCloserGoal` and link labels; added `aria-pressed` on gateway toggle; added `/privacy` link and governing law clause to `/terms`.

---

## Audit #20 · 2026-12-24 · Full 8-Tool Remote MCP, Branded Google OIDC, OAuth Consent Redesign & StatusNotice (`security-qa-head`)

**Initial Verdict:** `ACTION REQUIRED` → **Updated after immediate fixes:** `PASS`  
**CRITICAL Issues:** `0` · **HIGH:** `0` · **MEDIUM:** `6` (resolved) · **LOW:** `10` (resolved)

### Baseline Verified
- All 8 MCP tools (`list_playbooks`, `create_or_update_playbook`, `presign_media_upload`, `schedule_instagram_reel`, `list_inbox_conversations`, `approve_or_send_dm`, `list_leads`, `get_daily_lead_report`) enforce `.strict()` Zod schemas, required OAuth scopes, workspace isolation, and `enforceWorkspaceApiQuota`.
- Branded Google OIDC (`start` + `callback`) uses PKCE `S256`, 32-byte `state` with `timingSafeEqual`, SHA-256 bound nonce (`sha256Hex(rawNonce)` to Google, `rawNonce` to Supabase `signInWithIdToken`), AES-256-GCM HttpOnly `SameSite=Lax` cookie scoped to `/api/auth/google`, `Cache-Control: no-store`, `Referrer-Policy: no-referrer`, and strict open-redirect checks.
- Zero client value-imports of `@inboxhog/shared`, zero `uppercase` classes, zero rainbow colors across all audited auth/OAuth/notice files.

### Fixed Immediately in This Turn
1. **`MEDIUM` Prototype lookup HTTP 500 on `POST /api/mcp` (`api/mcp/route.ts`):** Guarded `TOOL_SCOPES[toolName]` with `Object.hasOwn(TOOL_SCOPES, toolName)`.
2. **`MEDIUM` Prototype lookup HTTP 500 on `/oauth/authorize` (`oauth/authorize/page.tsx`):** Guarded `META_ERROR_MESSAGES[metaErrorCode]` with `Object.hasOwn(META_ERROR_MESSAGES, metaErrorCode)`.
3. **`MEDIUM` Unthrottled `GET /api/mcp` (`api/mcp/route.ts`):** Added `enforceRateLimit(request, "mcp:get", { windowMs: 60_000, maxRequests: 60 })`.
4. **`MEDIUM` Unthrottled `GET /api/auth/google/callback` (`api/auth/google/callback/route.ts`):** Added `enforceRateLimit(request, "auth:google:callback", { windowMs: 60_000, maxRequests: 30 })` with `no-store` and `no-referrer`.
5. **`MEDIUM` Collapsed self-hosted proxy state trap (`OAuthConsentForm.tsx`):** Added visible `"Target: Self-hosted — Edit"` chip when collapsed, added `!proxyLabel.trim()` disabled check, and linked `aria-controls="oauth-details-panel"`.
6. **`MEDIUM` Overstated static consent copy (`oauth/authorize/page.tsx`):** Dynamically generated the primary consent sentence from the exact requested `scopes`.
7. **`LOW` Schema, proxy & a11y polish:** Tightened `PresignMediaArgsSchema` (`video/mp4`, `500 MB` max), synced `MCP_TOOLS` JSON schemas (`socialAccountId`, nullable `playbookId`), sanitized unexpected MCP tool errors, validated `x-inboxhog-proxy-hop`, rejected non-object `params.arguments`, wrapped proxy error returns in `withQuota`, checked `iat` future-bound + `typeof id_token === "string"` + partial-config warning in Google OIDC, enforced base64url `code_challenge` & `clientId <= 128`, sanitized `data.nextPath` on `/login`, restricted hash cleanup to `error=`, and added focus/ARIA polish on `StatusNotice` / `reset-password`.

---

## Audit #19 · 2026-12-24 · Stage 4 QStash + Realtime Latency Optimization (`security-qa-head`)

**Initial Verdict:** `ACTION REQUIRED` → **Updated after immediate fixes:** `PASS`  
**CRITICAL Issues:** `0` · **HIGH:** `5` (resolved) · **MEDIUM:** `5` (resolved) · **LOW:** `6` (key items resolved)

### Baseline Verified
- Tenant isolation in `preIngestInboundEvent` scoped by `workspace_id` + `social_account_id` after raw-body HMAC-SHA256 verification.
- `messagesOnly=1` enforces auth, UUID validation, user-scoped SSR client + `.eq("workspace_id", ...)`, and `Cache-Control: no-store`.
- `Server-Timing` headers emit only `total;dur=<ms>` (zero PII/secrets).
- Zero `uppercase` classes or rainbow colors in `RealtimeInbox.tsx`.

### Fixed Immediately in This Turn
1. **`HIGH` Non-atomic `unread_count` + double-increment on pre-ingest partial failure/retry (`0008_realtime_and_indexes.sql`, `meta-ingest.ts`, `process-event/route.ts`):** Added `service_role`-only `increment_conversation_unread` atomic RPC; inserted inbound messages **first** (`insertMessageIdempotent` returning `{ inserted, id }`), incrementing `unread_count` **only** when newly inserted — eliminating lost concurrent updates, partial-failure double increments, and retry inflation.
2. **`HIGH` 1s `dm_echo` race falsely pausing AI (`process-event/route.ts`):** Inserted outbound `delivery_state: "queued"` placeholder rows **before** calling Meta in both AI Closer and opening-template branches so fast `dm_echo` webhooks match Check C and never falsely pause AI.
3. **`HIGH` Deleted `webhook_events` bypass & duplicate worker concurrency (`0008_realtime_and_indexes.sql`, `process-event/route.ts`):** Returned `ignored: "event_missing"` when `webhookEventId` is absent from DB (after publish timeout rollback), and added soft atomic `processing_started_at` 60-second lease claim (gracefully skipped pre-`0008`).
4. **`HIGH` Optimistic `temp-*` reconciliation hijack (`RealtimeInbox.tsx`):** Tightened predicate strictly to `outbound && !is_echo && !is_ai_generated && (queued || sent)` and switched `tempId` to `crypto.randomUUID()`.
5. **`HIGH` `draftCounts` double-decrement with Realtime live (`RealtimeInbox.tsx`):** Added `pendingDraftTransitionsRef` so the matching Realtime `UPDATE` does not decrement a second time after an optimistic draft approve/dismiss.
6. **`MEDIUM` `last_message_preview` race & chunk `try/catch` (`meta-ingest.ts`, `webhooks/meta/route.ts`):** Guarded `last_message_preview` with `eventMs >= storedMs`, capped `23505` recursion to `attempt < 2`, stripped leading `@` in `hasRealHandle` and self-comment checks, and wrapped chunk callbacks in `try/catch`.
7. **`MEDIUM` Unnecessary `conversations` WAL footprint & missing index (`0008_realtime_and_indexes.sql`, `api/inbox/route.ts`):** Dropped `replica identity full` from `conversations` (kept on `messages` for `old.delivery_state`), added `idx_messages_ws_conv_created_id` + `idx_messages_ws_draft_pending`, added `.order("id", { ascending: false })` tie-breakers, and returned `400` on `messagesOnly=1` without `conversationId`.
8. **`MEDIUM` `QSTASH_URL` HTTPS guard (`qstash.ts`):** Enforced valid URL without credentials and `https:` in production.
9. **`MEDIUM` Singleton & Realtime lifecycle hardening (`browser.ts`, `RealtimeInbox.tsx`):** Added `resetSupabaseBrowserClient()`, capped `messagesCacheRef` at 25 threads, merged GET responses with in-flight `temp-*` bubbles, paused WS reconnects while hidden, and handled Realtime `DELETE` events.

---

## Audit #18 · 2026-12-24 · Stage 3 Meta Anti-Ban & Compliance Engine (`security-qa-head`)

**Initial Verdict:** `ACTION REQUIRED` → **Updated after immediate fixes:** `PASS`  
**CRITICAL Issues:** `0` · **HIGH:** `6` (resolved) · **MEDIUM:** `5` (resolved) · **LOW:** `5` (key items resolved)

### Baseline Verified
- `supabase/migrations/0007_meta_compliance.sql`: RLS enabled on `contact_automation_cooldowns` (member SELECT-only), `security definer` + `set search_path = public`, `REVOKE ALL FROM public, anon, authenticated; GRANT EXECUTE TO service_role;`, `FOR UPDATE` row locking.
- `leads.status` CHECK constraint (`IN ('subscribed', 'unsubscribed')` in `0005_company_saas_os.sql`) matches `process-event/route.ts` opt-out/opt-in values.
- Zero client value-imports of `@inboxhog/shared`, zero `uppercase` classes, zero rainbow colors, zero XSS sinks in `settings/page.tsx` and `CompanySettingsClient.tsx`.

### Fixed Immediately in This Turn
1. **`HIGH` `STOP`/`START` confirmation DM circuit-breaker bypass, numeric-ID opt-out bypass & manual-pause override (`process-event/route.ts`):** Looked up leads by BOTH `conversation_id` AND `ig_handle`; skipped duplicate confirmation DMs when already in target state; preserved manual human takeover (`START` only unpauses threads previously paused by opt-out); gated confirmation DMs through `claimAccountDmBudget` / `releaseAccountDmBudget` and persisted `progress.dm_sent`.
2. **`HIGH` `PATCH /api/accounts` `clearCircuitBreaker` clearing `needs_reconnect` (`accounts/route.ts`, `CompanySettingsClient.tsx`, `auth/meta/callback/route.ts`):** Stopped `clearCircuitBreaker` from clearing `needs_reconnect`; now only a fresh OAuth reconnect clears `needs_reconnect`.
3. **`HIGH` Double-DM & invalid window fallback (`drafts/[messageId]/route.ts`, `process-event/route.ts`, `reply/route.ts`, `inbox-actions.ts`):** Added `already_replied` guard to draft approvals; restricted `process-event` private-reply fallback strictly to non-comment threads with an active `<24h` DM window; restricted direct-DM -> private-reply fallback strictly to `classification.category === "window_closed"`.
4. **`HIGH` Duplicate `handleMetaComplianceError` calls on comment reply errors (`process-event/route.ts`):** Removed duplicate inner handler before rethrowing to avoid duplicate audit logs and alert emails.
5. **`HIGH` Cross-window budget refund inflation (`0007_meta_compliance.sql`, `dm-rate-limit.ts`, `process-event/route.ts`, `drafts/[messageId]/route.ts`, `reply/route.ts`):** Returned `hourly_reset_at` / `daily_reset_at` from `claim_account_dm_budget` and matched them in `release_account_dm_budget` so late failures never inflate a new window.
6. **`HIGH` Telemetry shortening active 60-min policy-block circuit breaker (`meta-compliance-runtime.ts`):** Guarded `circuit_breaker_until` to only extend (never shorten), guarded `meta_usage_pct` to `max(90, existing)` on `rate_limit`, deduplicated owner alert emails on state transition, and sanitized plain-text email subjects separately from HTML-escaped bodies.
7. **`MEDIUM` PL/pgSQL `NULL` guards, composite FK & pruning index (`0007_meta_compliance.sql`):** Added `is null or` parameter checks, switched `contact_automation_cooldowns` to composite FK `(workspace_id, social_account_id)`, and added `idx_contact_cooldowns_triggered_at`.
8. **`MEDIUM` `publish-reel` circuit-breaker/reconnect enforcement & header telemetry (`publish-reel/route.ts`):** Added `needs_reconnect` and `circuit_breaker_until` guards (delaying Reels cleanly via QStash during cooldowns), recorded `getInstagramContainerStatus` usage headers, and switched `fallbackOrigin` to `getCanonicalAppUrl`.
9. **`MEDIUM` Header byte cap, strict numeric parsing, surrogate-pair safety & consent keyword polish (`meta-compliance.ts`, `meta-compliance.test.ts`):** Capped usage headers at `16_384` chars, rejected boolean/empty numeric coercion, prevented splitting UTF-16 surrogate pairs on 1,000-char truncation, stripped smart quotes / zero-width chars, and added unit tests (`15/15` test files, `91/91` tests passing).
10. **`MEDIUM` Cooldown ordering & transient fallback (`process-event/route.ts`, `meta-compliance-runtime.ts`):** Moved `claimAccountDmBudget` before `claimContactPlaybookCooldown` so capped events don't burn 10-min cooldowns; fell back to bounded in-memory cooldown map on transient RPC errors; passed `res.headers` in `meta.ts` for `subscribeInstagramAccountWebhooks` and `fetchInstagramMedia`.

---

## Audit #17 · 2026-12-24 · Stage 2 API Metering, Usage Quotas & Hard AI Spend Caps (`security-qa-head`)

**Initial Verdict:** `ACTION REQUIRED` → **Updated after immediate fixes:** `PASS`  
**CRITICAL Issues:** `0` · **HIGH:** `1` (resolved) · **MEDIUM:** `6` (resolved) · **LOW:** `5` (key items resolved)

### Baseline Verified
- `supabase/migrations/0006_usage_quotas.sql`: RLS enabled on both tables (`workspace_usage_monthly` SELECT-only for members, `platform_usage_daily` service-role only), `security definer` + `set search_path = public`, `REVOKE ALL FROM public, anon, authenticated; GRANT EXECUTE TO service_role;`, strict column allowlist before `format('%I', v_col)`, `FOR UPDATE` row lock, non-negative CHECKs, date-key regexes.
- Zero `byo_llm_key_enc` ciphertext leaves the server; client `BillingClient.tsx` uses `import type` only; zero `uppercase` or rainbow `(bg|text)-(emerald|green|amber|yellow)-` classes in Billing/AI UI.

### Fixed Immediately in This Turn
1. **`HIGH` Global daily AI cap drain by exhausted workspace (`apps/web/src/lib/usage-quotas.ts`):** Reordered `reserveAiCallQuota()` to consume per-workspace monthly quota **first**, calling `consume_platform_ai_slot` only after the workspace slot is allowed.
2. **`MEDIUM` Manual/approved DM quota bypass (`apps/web/src/lib/inbox-actions.ts`):** Added `reserveMonthlyQuota(..., "dms_sent")` after `claimDailyDmSlot()` in both draft-approval and manual-reply branches (refunding daily slot + returning `429` if exceeded).
3. **`MEDIUM` Fail-open BYO lookup on DB error (`process-event/route.ts`, `ai/playground/route.ts`):** Checked `wsRes.error` and failed closed so transient Supabase errors never silently bill platform AI keys.
4. **`MEDIUM` Monthly DM slot burned on daily-cap block (`process-event/route.ts`):** Reordered to claim daily anti-ban slot **before** monthly DM quota (refunding daily slot if monthly quota reached).
5. **`MEDIUM` Premature Reel quota consumption (`inbox-actions.ts`, `v1/reels/schedule/route.ts`, `mcp/route.ts`):** Moved `reserveMonthlyQuota(..., "reels_scheduled")` inside `scheduleReelForWorkspace` right before `scheduled_posts` insert (after all validation passes), and widened return status union to include `429`.
6. **`MEDIUM` Shared alert columns & `p_limit = 0` guard (`0006_usage_quotas.sql`):** Split into `ai_alert_80_sent_at`, `ai_alert_100_sent_at`, `dm_alert_80_sent_at`, `dm_alert_100_sent_at` (with `alter table ... add column if not exists` upgrade path) and restricted `p_limit = 0` strictly to `byo_ai_calls`.
7. **`MEDIUM` Playground quota burned with no LLM key (`ai/playground/route.ts`):** Added pre-check for BYO or platform LLM env keys before calling `reserveAiCallQuota()`.
8. **`LOW` Header & a11y polish:** Wrapped MCP proxy responses in `withQuota()`, aligned `X-RateLimit-Reset` with `Retry-After: 3600` on monthly `429`, used `draft:comment:${commentId}` on comment DM quota drafts, passed `{ limit, resetEpochSec }` to `rateLimitJsonResponse` across `/api/v1/*`, and added `role="progressbar"` + ARIA attributes on Billing meter bars.

---

## Audit #16 · 2026-12-24 · Foolproof Auth System, Turnstile Enforcement & Tunnel Setup (`security-qa-head`)

**Initial Verdict:** `PASS_WITH_FIXES` → **Updated after immediate fixes:** `PASS`  
**CRITICAL Issues:** `0` · **HIGH:** `0` · **MEDIUM:** `4` (resolved) · **LOW:** `7` (key items resolved)

### Baseline Verified
- All 5 email auth modes (`signin`, `signup`, `magic`, `verify_otp`, `forgot`) enforce CSRF origin check, 8 KB bounded JSON, Zod validation, `Cache-Control: no-store`, and fail-closed Turnstile verification.
- Zero `.env` secret files tracked in Git (only `.env.example`); root `.env` synced silently with `chmod 600`. Only 4 intentionally public `NEXT_PUBLIC_*` variables exist in `apps/web/src`.
- Live Docker test confirmed Turnstile rejects both missing and dummy tokens with `HTTP 403` (`"Human verification failed. Please retry."`).

### Fixed Immediately in This Turn
1. **`MEDIUM` Prototype lookup crash on `/login?error=constructor` (`apps/web/src/app/login/page.tsx`):** Guarded `SAFE_ERROR_MESSAGES[errParam]` with `Object.hasOwn(SAFE_ERROR_MESSAGES, errParam)`.
2. **`MEDIUM` Raw Supabase `error.message` leakage (`api/auth/email/route.ts`, `api/auth/reset-password/route.ts`):** Replaced raw error strings in `magic` and `reset-password` with fixed, non-leaking messages (plus explicit `429` mapping).
3. **`MEDIUM` Active session revocation after password reset (`api/auth/reset-password/route.ts`):** Added `await supabase.auth.signOut({ scope: "others" }).catch(() => {})` after `updateUser({ password })` succeeds.
4. **`MEDIUM` Production Turnstile silent-skip guard (`apps/web/src/lib/turnstile.ts`):** Failed closed in `NODE_ENV === "production"` when both keys are missing unless explicit `ALLOW_DISABLE_TURNSTILE=true` is set.
5. **`LOW` Callback & client polish (`auth/callback/route.ts`, `login/page.tsx`, `auth/reset-password/page.tsx`):** Forced `type=recovery` to always redirect to `/auth/reset-password`, added `Referrer-Policy: no-referrer` + `try/catch` wrapping Supabase auth calls, mirrored `<= 500` & `new URL()` origin check in `getSafeNextPath`, added `maxLength={200}` and `aria-pressed={showPw}`, and cleared the post-reset redirect timer on unmount.

---

## Audit #15 · 2026-12-24 · Stage 1 Cloud, R2 Auto-Delete, Turnstile & Edge WAF (`security-qa-head`)

**Initial Verdict:** `PASS_WITH_FIXES` → **Updated after immediate fixes:** `PASS`  
**CRITICAL Issues:** `0` · **HIGH:** `1` (resolved) · **MEDIUM:** `5` (resolved) · **LOW:** `10` (key items resolved)

### Baseline Verified
- SigV4 `DELETE` signing (`createR2SignedDeleteRequest`) uses sorted canonical headers, empty SHA-256 payload hash, RFC 3986 path encoding, and blocks traversal/leading-`/`/backslash/control chars.
- `deleteR2Object` never throws, handles `200`/`204`/`404` cleanly, and never breaks Reel publishing on failure; `DELETE /api/reels/schedule` enforces origin check, auth, workspace scope, UUID validation, and status guard (`scheduled`, `draft`, `failed` only).
- `/api/auth/email` enforces CSRF origin check, 8 KB bounded JSON, Zod validation, `Cache-Control: no-store` on every return path, open-redirect guard, and cookie-forwarding `createSupabaseServerClient()`.
- Live Cloudflare Edge Rules applied on `inboxhog.com` (`min_tls_version: 1.2`, `media.inboxhog.com minTLS: 1.2`, 3 Custom WAF rules including webhook/API skip, 1 Free auth rate-limit rule `20 req/10s`, Free Bot Fight Mode kept `OFF`).

### Fixed Immediately in This Turn
1. **`HIGH` Supabase Auth CAPTCHA conflict (`docs/VPS_CLOUDFLARE_TUNNEL_DEPLOY.md`):** Documented keeping Supabase Auth CAPTCHA **`OFF`** because `/api/auth/email` verifies and consumes the single-use Turnstile token server-side via `siteverify` before calling Supabase Auth (enabling both would break every login).
2. **`MEDIUM` Concurrent poll double-publish race (`apps/web/src/app/api/workers/publish-reel/route.ts`):** Added atomic row-level claim (`.update({ error_message: "__publishing_meta__" }).eq("status", "publishing").is("external_media_id", null).is("error_message", null)`) before invoking `publishInstagramContainer()`, resetting on retryable Meta errors and guarding final update with `.is("external_media_id", null)`.
3. **`MEDIUM` `www` origin & `TURNSTILE_HOSTNAMES` mismatch (`docs/VPS_CLOUDFLARE_TUNNEL_DEPLOY.md`):** Added explicit Cloudflare 301 Redirect Rule instruction (`www.inboxhog.com` → `https://inboxhog.com`) or adding `www.inboxhog.com` to `TURNSTILE_HOSTNAMES`.
4. **`MEDIUM` Build-time `NEXT_PUBLIC_TURNSTILE_SITE_KEY` lockout warning (`docs/VPS_CLOUDFLARE_TUNNEL_DEPLOY.md`):** Clarified that any `NEXT_PUBLIC_*` change requires `docker compose --profile tunnel up -d --build` (not `restart`).
5. **`MEDIUM` Missing `media-src` in enforced CSP (`apps/web/next.config.ts`):** Added `media-src 'self' blob: https:;` alongside `https://challenges.cloudflare.com` in `script-src`/`frame-src` and `Cross-Origin-Opener-Policy: same-origin-allow-popups`.
6. **`LOW` Hardening & cleanup:** Split `getR2S3Config()` so `deleteR2Object()` works even without `R2_PUBLIC_URL` and dropped redundant `Host` header in `fetch()`; rejected empty R2 credentials, `//`, `/./`, control chars, and `..` in bucket name (`r2-presign.ts`); added `"[::1]"` to `LOCAL_HOSTNAMES` (`turnstile.ts`); validated `remoteIp` with `node:net` `isIP()` and hardened `sanitizeNextPath` with `new URL(raw, canonicalOrigin)` (`api/auth/email/route.ts`); added `<Script onError>` UX fallback on `/login`; replaced non-secret literals in `VPS_CLOUDFLARE_TUNNEL_DEPLOY.md` with placeholders; expanded SigV4 DELETE & Turnstile unit tests (`70/70` passing).

---

## Audit #14 · 2026-12-24 · Minimalist Overlay-Driven Dashboard Redesign (`security-qa-head`)

**Initial Verdict:** `PASS_WITH_FIXES` → **Updated after immediate fixes:** `PASS`  
**CRITICAL Issues:** `0` · **HIGH:** `3` (resolved) · **MEDIUM:** `7` (resolved) · **LOW:** `3` (key items resolved)

### Baseline Verified
- Zero `dangerouslySetInnerHTML`, zero `javascript:` URLs, zero client value-imports of `@inboxhog/shared`, zero exposed secrets/tokens.
- `SlideOver`, `DialogModal`, and `AutomationStudioOverlay` expose `role="dialog"`, `aria-modal="true"`, `aria-label`, and `useReducedMotion()`; `ToggleSwitch` exposes `role="switch"` and `aria-checked`.
- Asset verified: `apps/web/public/images/creator-card-1.jpg` exists on disk and is a valid JPEG.
- Honest UI copy verified: Follow-for-Link labeled `"Preview only"`, Sequences notes `"QStash dispatch coming next"`, Team Invite notes `"email delivery coming soon"`, `next_post` disabled.

### Fixed Immediately in This Turn
1. **`HIGH` In-overlay error alerts (`SequencesManagerTab.tsx`, `SchedulePlaybookStudio.tsx`, `LeadsCrmClient.tsx`, `InboxHogAiClient.tsx`, `CompanySettingsClient.tsx`):** Added dedicated error states (`drawerError`, `folderError`, `reelError`, `addError`, `tagError`, `inspectorError`, `inviteError`) rendered inside each active modal/drawer with `role="alert"` instead of behind the backdrop.
2. **`HIGH` Unsaved edits wiped by parent re-render (`AutomationStudioOverlay.tsx`):** Removed `accounts` from the reset `useEffect` deps (using `accountsRef`) so new array references cannot reset in-progress Playbook edits.
3. **`HIGH` `draftExpired` SSR hydration mismatch (`RealtimeInbox.tsx`):** Initialized `nowMs` as `null` until mount `useEffect` sets `Date.now()`, treating `null` as non-expired during SSR.
4. **`MEDIUM` Nested overlay `Escape` & scroll-lock (`ui/overlay-stack.ts`, `slide-over.tsx`, `dialog-modal.tsx`, `AutomationStudioOverlay.tsx`):** Created shared overlay stack so `Escape` pops only the top-most overlay and `document.body.style.overflow` restores only when the stack empties.
5. **`MEDIUM` Honest top account switcher (`DashboardShell.tsx`):** Labeled switcher `"Connected accounts · view filter coming soon"`, added `role="menuitem"`, and added a 6s safety timeout clearing `pendingHref`.
6. **`MEDIUM` Complete Monochrome + Cobalt status sweep (`RealtimeInbox.tsx`, `CopySnippetCard.tsx`, `AccountsManagerClient.tsx`, `WorkspaceApiKeysPanel.tsx`, `AgentConnectionsPanel.tsx`, `BillingClient.tsx`, `WorkspaceCustomizationForm.tsx`):** Eliminated all remaining `bg-` and `text-` `(emerald|green|amber|yellow)` classes and matched the `Hot` intent button to monochrome/cobalt (`RAINBOW_STATUS: 0 matches`).
7. **`MEDIUM` iOS auto-zoom inputs (`LeadsCrmClient.tsx`, `RealtimeInbox.tsx`):** Updated Inspector `<select>`, `<input>`, and `<textarea>` controls to `text-base sm:text-[11px]` / `text-base sm:text-xs`.
8. **`MEDIUM` Unguarded `new Date(...)` formatting (`LeadsCrmClient.tsx`, `RealtimeInbox.tsx`):** Wrapped timestamp formatting in `formatUtcDate()` / `formatUtcTime()` returning `"—"` for invalid dates.
9. **`MEDIUM` Keyboard accessibility (`SchedulePlaybookStudio.tsx`, `LeadsCrmClient.tsx`):** Added `role="button" tabIndex={0}` + Enter/Space handlers on Playbook grid cards and list rows (plus Edit button in list view), and a keyboard-focusable `<button>` trigger on the contact handle cell.
10. **`MEDIUM` Optimistic rollback & concurrency guards (`LeadsCrmClient.tsx`, `SequencesManagerTab.tsx`, `InboxHogAiClient.tsx`):** Switched to keyed partial rollbacks, functional state updaters, partial-success bulk action syncing, and guarded `setTesting(false)` inside `if (abortRef.current === controller)`.
11. **`LOW` Quick polish fixes:** Reset `followGateMsg` on new/prefill Playbooks, added client-side `http:`/`https:` `new URL()` validation for Approved Links, validated `video/mp4` type/extension on Reel upload, reset sequence `steps`/`accountId` and team invite `role`/`group` on submit, replaced General URL-shortener checkbox with `<ToggleSwitch />`, added `aria-pressed` on invite role buttons, skipped redundant PATCH on Contacts `"Done"` when notes unchanged, guarded `setLoadingMsgs(false)` and `noteMode` reset against thread switches, and used `turnSeqRef` instead of `Date.now()` for Playground turn IDs.

---

## Audit #13 · 2026-12-24 · Wave 2 Company SaaS OS (`security-qa-head`)

**Initial Verdict:** `ACTION REQUIRED` → **Updated after immediate fixes:** `PASS`  
**CRITICAL Issues:** `0` · **HIGH:** `5` (resolved) · **MEDIUM:** `7` (resolved) · **LOW:** `4` (resolved)

### Fixed Immediately in This Turn
1. **`HIGH` Unsubscribe/pause compliance order & fail-open check (`process-event/route.ts`):** Moved the `leads` `automations_paused` / `status === 'unsubscribed'` check *above* `upsertLeadFromInteraction()` so opted-out contacts never trigger lead mutations or outbound webhooks; changed non-missing-column DB errors to fail closed (`HTTP 500` retry); removed unused `DAY_MS`.
2. **`HIGH` Contact merge opt-out & tag safety (`api/leads/merge/route.ts`):** Selected and preserved `status` (`unsubscribed` wins), `automations_paused` (`OR`), and `source_post_id`/`conversation_id`; copied `lead_tag_links` before deletion and aborted on error; added best-effort rollback of `primary` if `delete` fails; graceful pre-`0005` fallback.
3. **`HIGH` Unimplemented `next_post` safety (`playbook-matcher.ts`, `playbook-matcher.test.ts`, `SchedulePlaybookStudio.tsx`):** Returned `false` for `targetScope === "next_post"` in `isPlaybookCompatible()` so pending Playbooks never match existing Reels prematurely, and disabled `"Next published Reel (coming soon)"` in the UI dropdown.
4. **`HIGH` Missing `Cache-Control: no-store` (`api/inbox/route.ts`):** Added `headers: NO_STORE` to all remaining `200`/`400`/`500` returns serving private Instagram DMs.
5. **`HIGH` Empty `specific_post` Media ID & stale `PATCH` (`packages/shared/src/schemas.ts`, `api/playbooks/[id]/route.ts`):** Added `.superRefine()` requiring non-empty `targetMediaId` when `targetScope === "specific_post"`, and cleared `target_media_id = null` on `PATCH` whenever switching away from `"specific_post"`.
6. **`MEDIUM` Canned reply inputs inside DM composer `<form>` (`RealtimeInbox.tsx`):** Moved `emojiOpen` and `cannedOpen` popovers outside the main DM composer `<form>` so pressing Enter in canned reply inputs never sends a DM to Instagram.
7. **`MEDIUM` Bulk tag false success notice (`LeadsCrmClient.tsx`):** Returned boolean `ok` from `handleTagAssign` so bulk tag only displays the success notice when the API call succeeds.
8. **`MEDIUM` Pre-`0005` migration banners (`SchedulePlaybookStudio.tsx`, `dashboard/inbox/page.tsx`):** Surfaced `migrationRequired` notice after pre-`0005` `POST /api/playbooks` and added missing-migration banner on `/dashboard/inbox`.
9. **`MEDIUM` Follow-for-Link honesty (`PlaybookIphonePreview.tsx`):** Added explicit `"Preview only"` badge and note clarifying automatic follow checks are coming soon.
10. **`MEDIUM` Stale Live IG Feed copy (`LiveInstagramFeedTab.tsx`):** Updated `"Applies account-wide"` text to `"Targets comments specifically on this post (requires migration 0005)."`.
11. **`MEDIUM` Simulator keyword matching parity (`PlaybookIphonePreview.tsx`):** Replaced naive `.includes()` with exact ASCII word-boundary matching mirroring `playbook-matcher.ts`.
12. **`MEDIUM` Strict template payload & honest toast (`api/automations/templates/route.ts`, `SchedulePlaybookStudio.tsx`):** Replaced `z.record(z.unknown())` with strict `TemplatePayloadSchema` and updated toast copy to *"Saved reusable template"*.
13. **`LOW` Polish & dead-code cleanup:** Added `text-base sm:text-xs` on reminder/canned/bulk/note inputs, reset `noteMode`/popovers on thread switch, added date+UTC + Clear button on reminders, rendered `lbl.color`, added `aria-expanded` on popover triggers, added `200`-contact cap note, stripped `"` and `.` in `escapeLikePattern`, and deleted dead `simResult`/`runSimulation`/`firstPublicReply`/`previewOpeningDm`/`firstValidLink`/`safeDisplayHost` leftovers in `SchedulePlaybookStudio.tsx`.

---

## Audit #12 · 2026-12-24 · Wave 1 Company SaaS OS (`security-qa-head`)

**Initial Verdict:** `ACTION REQUIRED` → **Updated after immediate fixes:** `PASS`  
**CRITICAL Issues:** `0` · **HIGH:** `3` (resolved) · **MEDIUM:** `8` (resolved)

### Fixed Immediately in This Turn
1. **`HIGH` Admin RLS privilege escalation (`0005_company_saas_os.sql`):** Replaced the uniform inline `workspace_members` loop with `public.is_workspace_admin(workspace_id)` for mutations on `ai_knowledge_sources` / `ai_skills_config` and all operations on `workspace_invitations` (preventing non-admin invite email disclosure & self-escalation), and `public.is_workspace_member(workspace_id)` on operational tables to match `0001_initial_schema.sql`.
2. **`HIGH` Cross-tenant foreign-key linking (`0005_company_saas_os.sql`):** Added `UNIQUE (workspace_id, id)` on `automation_folders`, `contact_tags`, `inbox_labels`, and `leads` (prerequisite caught during final review since `0001_initial_schema.sql` omitted it on `leads`), then added composite `(workspace_id, <col>)` FKs on `playbooks.folder_id`, `automation_sequences.social_account_id`, `lead_tag_links`, and `conversation_label_links`.
3. **`HIGH` Onboarding Instagram Connect redirect bug (`packages/shared/src/oauth.ts`, `onboarding/page.tsx`, `OnboardingFlowClient.tsx`):** Added `"/dashboard/onboarding"` to `ALLOWED_META_RETURN_PATHS`, read & displayed `meta_connected` / `meta_error` query params on Step 2, and added `keepalive: true` on `handleFinish()`.
4. **`MEDIUM` AI Playground prompt-injection framing (`lib/ai-closer.ts`, `api/ai/playground/route.ts`):** Isolated knowledge snippets inside `<knowledge_base>` tags with explicit untrusted-reference-data instruction, validated `approved_links` with `ApprovedLinkSchema`, ordered `playbooks` deterministically, and returned sanitized `fallbackReason` (`byo_key_error` / `no_key` / `provider_error`).
5. **`MEDIUM` AI Playground fallback honesty & modal UX (`InboxHogAiClient.tsx`):** Added explicit amber preview badge when `liveModel === false`, wired `Escape` + backdrop close, `aria-live="polite"`, `AbortController` on close/unmount, and reference-link note for URL sources.
6. **`MEDIUM` Knowledge URL SSRF hardening (`api/ai/knowledge/route.ts`):** Reused `isSafeOutboundWebhookUrl` from `@inboxhog/shared` in `SafeHttpsUrlSchema` and added `409 migrationRequired` on `PATCH`/`DELETE`.
7. **`MEDIUM` Team invitation dedupe & honesty (`0005_company_saas_os.sql`, `api/settings/team/route.ts`, `CompanySettingsClient.tsx`):** Added unique partial index `(workspace_id, lower(email)) WHERE status = 'pending'`, restricted invite listing in `GET` to `owner`/`admin`, mapped `23505` → `409`, handled `DELETE` missing-table cleanly, surfaced `membersRes.error`, and updated button/notice copy (*"Save invite"* — email delivery coming soon).
8. **`MEDIUM` Sidebar switcher Pin/Hide & accessibility (`dashboard/layout.tsx`, `DashboardShell.tsx`):** Ordered by `is_pinned` and filtered `is_hidden` (with graceful pre-`0005` fallback), removed `.slice(0, 6)` truncation with a scrollable list, and added `Escape` close + `role="menu"` / `aria-haspopup="menu"`.
9. **`MEDIUM` Settings shallow JSONB merge & IANA timezone (`api/settings/company/route.ts`):** Merged `notification_prefs` & `invoice_details` instead of overwriting omitted sibling keys, validated IANA timezones, and verified `.maybeSingle()` returned a row (`404` if missing).
10. **`MEDIUM` Triggers, CHECK constraints & Postgres error codes (`0005_company_saas_os.sql`, `api/accounts/route.ts`, `dashboard/{accounts,ai,settings}/page.tsx`):** Attached `public.set_updated_at()` to `automation_sequences` & `ai_skills_config`, added idempotent `CHECK` constraints, tightened missing-table/column detection to `42P01`/`PGRST205`/`42703`/`PGRST204`, separated `settings/page.tsx` error checks + JSONB `typeof` guards, and replaced unbounded `conversations` scans with exact per-account counts.
11. **`LOW` Analytics range/CSV/ordering fixes (`dashboard/analytics/page.tsx`, `AnalyticsDashboardClient.tsx`):** Added `.order("created_at", { ascending: false })` + 90-day filter on `conversations`, kept full `rangeDays` buckets for CSV export while charting the latest 14 days, matched `sanitizeCsvCell` (`\0` + leading whitespace), used explicit `"en-US"` locale, and deferred `URL.revokeObjectURL`.

---

## Audit #11 · 2026-12-24 · Dashboard v2 Redesign, Visual Calendar, Live IG Feed & Instagram Direct Inbox (`security-qa-head`)

**Initial Verdict:** `ACTION REQUIRED` → **Updated after immediate fixes:** `PASS`  
**CRITICAL Issues:** `0` · **HIGH:** `2` (resolved) · **MEDIUM:** `7` (resolved)

### Fixed Immediately in This Turn
1. **`HIGH` Stale-fetch race on rapid account switch (`LiveInstagramFeedTab.tsx`):** Added `AbortController` + `reqSeqRef` sequence guard, abort on account switch/unmount, and cleared `items`/`handle` before loading the new account.
2. **`HIGH` Dropped `mediaId` honesty mismatch (`LiveInstagramFeedTab.tsx`, `SchedulePlaybookStudio.tsx`, `DashboardOverviewClient.tsx`, `schedule/page.tsx`):** Updated labels/notices to clearly state *"Create Playbook from post"* / *"Applies account-wide to matching comments"* until per-post `target_media_id` schema binding is added.
3. **`MEDIUM` Invalid `timestamp` crash guard (`LiveInstagramFeedTab.tsx`, `meta.ts`):** Added `formatUtcDate` checking `Number.isNaN(d.getTime())`, guarded `fetchInstagramMedia` `limit` with `Number.isFinite`, and added hostname allowlists (`cdninstagram.com`, `fbcdn.net`, `instagram.com`) on `safeHttpsUrl`.
4. **`MEDIUM` `upcomingPosts` filter & ordering (`dashboard/page.tsx`):** Filtered `.in("status", ["scheduled", "publishing"]).gte("scheduled_for", new Date().toISOString())` sorted ascending.
5. **`MEDIUM` Hydration safety (`DashboardOverviewClient.tsx`, `SchedulePlaybookStudio.tsx`, `RealtimeInbox.tsx`):** Moved `Date.now()`, local `scheduledLocal`, and `timezoneLabel` into `useEffect` and added `suppressHydrationWarning` on relative expiry text.
6. **`MEDIUM` Calendar UTC-to-local drift (`SchedulePlaybookStudio.tsx`):** Converted clicked UTC calendar day (`${isoDay}T12:00:00Z`) to local `datetime-local` input format.
7. **`MEDIUM` Partial Realtime cache bug (`RealtimeInbox.tsx`):** Only cache Realtime `INSERT` messages when the conversation is already cached or currently selected; compute `alreadyKnown` before updating cache.
8. **`MEDIUM` Leads CSV/JSON search parity (`api/leads/route.ts`):** Added `notes.ilike.%${queryParam}%` so export matches table search.
9. **`MEDIUM` & `LOW` Accessibility & cleanup:** Added `Escape` close handler on `VisualCalendarView` dialog, `aria-expanded` on collapsibles, `aria-pressed` on toggle chips, `aria-hidden` on collapsed sidebar email, `text-base sm:text-xs` on Live Feed `<select>`, stripped leading `@` on preview avatar initials, IME `!isComposing` guard + `form.requestSubmit()` in Inbox composer, and removed 3 unused imports.

---

## Audit #5 · 2026-12-23 · Phase 4 Defensive Security, Interactive Dashboard, Realtime Inbox & Dodo Billing (`security-qa-head`)

**Initial Verdict:** `ACTION REQUIRED` → **Updated after immediate fixes:** `PASS WITH NOTES`  
**CRITICAL Issues:** `0`

### Defensive Security Stack Upgrade
- Added custom Semgrep SAST ruleset (`.semgrep/inboxhog-security.yml`) + local runner (`npm run security:scan` → `95+` source files, `0` violations).
- Upgraded `security-qa-head` charter (`docs/agents/security-qa-head.md`) to 4 defensive lenses (OWASP Top 10 / Semgrep SAST, Supabase RLS & HTTP Security Headers, Real Bugs, Anti-Hallucination).
- Added OWASP baseline HTTP Security Headers in `apps/web/next.config.ts` (`HSTS`, `nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy`, `Permissions-Policy`, `Content-Security-Policy-Report-Only`).
- *(Note: strictly defensive SAST & config auditing — no active offensive exploit scanner such as Nuclei was installed or run against external hosts.)*

### Fixed Immediately in This Turn
1. **`HIGH` Non-atomic draft approval race (`drafts/[messageId]/route.ts`):** Added atomic `UPDATE ... SET delivery_state = 'queued' ... WHERE delivery_state = 'draft_pending'` claim *before* calling Meta (reverting to `draft_pending` on delivery failure), and changed `dismiss` to `.maybeSingle()` returning `409 Conflict`.
2. **`HIGH` Missing daily DM cap on manual reply & draft approve (`lib/dm-rate-limit.ts`, `reply/route.ts`, `drafts/[messageId]/route.ts`):** Extracted shared `claimDailyDmSlot` CAS helper and enforced `MAX_DAILY_DMS_PER_ACCOUNT` (returning `429`) across both manual operator routes.
3. **`HIGH` Unvalidated external Dodo redirect URLs (`lib/dodo-url.ts`, `billing/checkout/route.ts`, `billing/portal/route.ts`, `BillingClient.tsx`):** Enforced strict `https:` + `*.dodopayments.com` allowlist on both server and client before `window.location.assign`.
4. **`HIGH` Dodo webhook hardening (`webhooks/dodo/route.ts`):** Added Zod payload validation, subscription event allowlist, **authoritative `product_id` → plan mapping** from `DODO_PRODUCT_*_ID` env vars, safe date parsing, row-existence check before audit logging, and moved audit/welcome email outside the idempotency rollback boundary.
5. **`HIGH` Billing checkout duplicate & email guards (`billing/checkout/route.ts`, `billing/portal/route.ts`):** Validated `context.email`, rejected duplicate active subscriptions (`409`), reused `external_customer_id`, required `NEXT_PUBLIC_APP_URL` in production, and returned `500` on `sub.error` in portal route.
6. **`MEDIUM` `Content-Security-Policy-Report-Only` header (`apps/web/next.config.ts`):** Added baseline CSP-Report-Only policy with `frame-ancestors 'none'`, `object-src 'none'`, and `base-uri 'self'`.
7. **`MEDIUM` SAST rule parity & client barrel guard (`.semgrep/inboxhog-security.yml`, `scripts/security-sast-check.mjs`):** Synced all 6 rules 1:1 (including `inboxhog-no-next-public-secret`, `inboxhog-no-client-shared-barrel`, `innerHTML`/`document.write`, and reversed signature equality checks) and handled `ENOENT` properly when detecting Semgrep CLI.
8. **`MEDIUM` Realtime Inbox publication & concurrency (`0002_enable_realtime.sql`, `RealtimeInbox.tsx`, `api/inbox/route.ts`):** Added SQL migration enabling `supabase_realtime` for `conversations` and `messages`, held `selectedId` in a ref (single workspace subscription), added request sequence guard against stale thread races, returned newest 200 messages (`desc` + `.reverse()`), and trimmed `editedText`.
9. **`MEDIUM` Leads CRM inline notes & source badge (`LeadsCrmClient.tsx`):** Added inline `notes` editor (`PATCH /api/leads`), `notes` input on Add Lead form, notes search, and `source_post_id` column.
10. **`MEDIUM` Client bundle isolation (`BillingClient.tsx`, `RealtimeInbox.tsx`):** Removed value imports of the Node-only `@inboxhog/shared` barrel from Client Components.

### Next Action
- Run [0002_enable_realtime.sql](file:///Users/ankur/Ankur%20builds/inboxhog/supabase/migrations/0002_enable_realtime.sql) in your Supabase SQL Editor to activate live `< 1s` push events inside the Realtime Inbox!

---

## Audit #4 · 2026-12-23 · Phase 3 R2 Reel Scheduler, AI Closer, Leads CRM & Webhooks (`security-qa-head`)

**Initial Verdict:** `ACTION REQUIRED` → **Updated after immediate fixes:** `PASS WITH NOTES`  
**CRITICAL Issues:** `0`

### Fixed Immediately in This Turn
1. **`HIGH` AI Closer `auto_send` unguarded decrypt/send (`process-event/route.ts`):** Moved `decryptSecret` *above* `claimDailyDmSlot` inside `try/catch` and wrapped `sendInstagramDirectMessage` so permanent Meta errors record `failed` + `dm.send_failed` audit log without retrying or burning LLM/DM slots.
2. **`HIGH` IPv4-mapped IPv6 SSRF bypass (`packages/shared/src/outbound-webhook.ts`):** Parsed WHATWG hex-pair `::ffff:xxxx:yyyy` forms (`[::ffff:7f00:1]`, `[::ffff:a9fe:a9fe]`), blocked `ff00::/8`, `64:ff9b::/96`, `2002::/16`, and deprecated IPv4-compatible IPv6, stripped trailing dots (`localhost.`), and added URL-level regression tests.
3. **`HIGH` & `MEDIUM` `publish-reel` state machine (`publish-reel/route.ts`):** Checked DB errors on `container_id` and `published` updates, handled `PUBLISHED` status gracefully, released `"publishing"` claim on retryable Stage 1 errors so QStash retries cleanly, returned `500` on QStash re-enqueue failures, guarded `markPostFailed` with `.neq("status", "published")`, and rejected unknown `stage` values with `400`.
4. **`MEDIUM` 24h Meta window bypass (`process-event/route.ts`):** Normalized `event.timestamp` (seconds vs. ms) and passed the real event timestamp into `evaluateAiCloserGuardrails` (instead of overwriting `last_inbound_at` with `now()` first).
5. **`MEDIUM` R2 SigV4 `Content-Length` enforcement (`packages/shared/src/r2-presign.ts`, `lib/r2.ts`):** Signed `content-length;content-type;host` headers and validated `objectKey` / `contentLength` bounds inside `createR2PresignedPutUrl`.
6. **`MEDIUM` Outgoing webhook DNS rebinding & unsigned fallback (`lib/outbound-webhook.ts`):** Replaced second DNS lookup `fetch()` with pinned `node:https` connection (preserving TLS `servername` + `Host`), failed closed if `webhook_secret_enc` cannot decrypt, and logged network/timeout errors to `audit_logs`.
7. **`MEDIUM` Daily DM slot retry burn (`process-event/route.ts`):** Persisted `progress.daily_slot_claimed = true` in `webhook_events.payload` so retries never double-consume daily slots.
8. **`MEDIUM` AI Closer BYO fail-closed, XML transcript isolation & poisoned lead guard (`lib/ai-closer.ts`, `process-event/route.ts`):** Stopped silent fallback to platform keys when BYO key fails decrypt, switched transcript to role-based XML-escaped `<message>` blocks (sanitizing `approvedLinks[].label` newlines), and skipped AI-extracted lead upsert/webhooks when `guardrail.reason === "unauthorized_url"`.
9. **`LOW` Hygiene fixes:** Restricted `POST /api/reels/schedule` to `.mp4` + matching Playbook `social_account_id` + `<= 365d` window; preserved existing `email` + retried `23505` races in `lib/leads.ts`; fixed `escapeLikePattern` in `/api/leads` (keeps `.`, strips `*`, caps `100` chars); excluded current message by `external_message_id` when loading AI history; returned `404` on concurrent delete race in `PATCH /api/playbooks/[id]`.

---

## Audit #3 · 2026-12-23 · Phase 2 Meta OAuth, Webhook Gate & QStash Queue (`security-qa-head`)

**Initial Verdict:** `ACTION REQUIRED` → **Updated after immediate fixes:** `PASS WITH NOTES`  
**CRITICAL Issues:** `0`

### Fixed Immediately in This Turn
1. **`HIGH` Cross-tenant OAuth takeover & unchecked SELECT (`callback/route.ts`):** Checked `existing.error`, rejected any `external_account_id` belonging to another workspace (including paused `is_active = false` rows), and replaced `.upsert()` with scoped `.update()` / `.insert()` (mapping `23505` to `account_linked_elsewhere`).
2. **`HIGH` QStash v2 destination URL encoding (`lib/qstash.ts`):** Switched from `encodeURIComponent(destinationUrl)` to raw validated destination URL (`https:`/`http:`, no userinfo) with `AbortSignal.timeout(10_000)`.
3. **`HIGH` Non-atomic anti-ban daily DM cap (`process-event/route.ts`):** Replaced read-after-send write with an optimistic CAS `claimDailyDmSlot()` loop executed *before* calling Meta APIs.
4. **`HIGH` Non-idempotent multi-step send on retry (`process-event/route.ts`):** Persisted `public_reply_done`, `public_reply_id`, `dm_sent`, and `dm_message_id` inside `webhook_events.payload` after each successful Meta call so retries never duplicate public replies or DMs.
5. **`HIGH` Unchecked data-deletion DB errors (`data-deletion/route.ts`):** Checked SELECT, DELETE, and receipt INSERT errors (returning `500` so Meta retries), validated plain JSON object + `algorithm: "HMAC-SHA256"`, and added `multipart/form-data` parsing.
6. **`HIGH` `safety_mode = 'draft_approve'` unenforced (`process-event/route.ts`):** Enforced `draft_approve` strictly by saving outbound DMs as `delivery_state: "draft_pending"` unless the Playbook is explicitly switched to `auto_send`.
7. **`MEDIUM` Disconnect CSRF & cascade warning (`disconnect/route.ts`, `DisconnectAccountButton.tsx`, `settings/page.tsx`):** Added `Origin`/`Referer` check, `4 KB` body cap, confirmation dialog explaining cascade deletion, and honest disconnect banner copy.
8. **`MEDIUM` Cron body cap, batch starvation & alert spam (`refresh-tokens/route.ts`):** Checked `CRON_SECRET` before reading body, added `16 KB` cap, ordered oldest non-expired tokens first, added optimistic concurrency `.eq("access_token_enc", ...)`, and deduplicated Resend failure alerts to once per account per UTC day.
9. **`MEDIUM` `META_INSTAGRAM_APP_SECRET` mismatch (`lib/meta.ts`, `webhooks/meta/route.ts`, `data-deletion/route.ts`, `lib/env.ts`):** Shared `getMetaSigningSecrets()` consistently across OAuth, webhooks, data deletion, and env readiness.
10. **`MEDIUM` Handle overwrite & conversation races (`process-event/route.ts`):** Preserved real `@handle` over numeric IG user ID on messaging/echo events, checked `existing.error`/`update.error`, and handled `23505` race by re-fetching.
11. **`LOW` Hygiene polish:** Added `parseMetaJson()` retryable error wrapper + `AbortSignal.timeout()` (`lib/meta.ts`), raw-buffer HMAC + rollback logging (`webhooks/meta/route.ts`), `decryptSecret()` inside `try/catch` + strict `isValidNormalizedEvent()` + deterministic playbook order (`process-event/route.ts`), safe `?next=` preservation (`login/page.tsx`), `[\r\n]` stripping on alert subjects, hex key assert (`meta-oauth-state.ts`), honest `data-deletion/page.tsx` copy, and safe `maxDailyDms` clamping.

### Remaining Live Tests (User Action Required)
- Connect Ankur's real IG Professional account over Cloudflare Tunnel / HTTPS staging URL to verify live Meta OAuth token exchange (`v1:...`) and QStash v2 delivery end to end.
- Add `QSTASH_URL` live test on comment → public reply + private DM (`< 20s`).

---

## Audit #2 · 2026-12-23 · Phase 1 Schema, RLS, Auth & Legal (`security-qa-head`)

**Verdict:** `PASS WITH NOTES` — **Safe to proceed to Phase 2**  
**CRITICAL Issues:** `0`

### Fixed Immediately in This Turn
1. **`HIGH` Cross-tenant FK injection:** Added `unique (workspace_id, id)` on parent tables and composite foreign keys `(workspace_id, <fk>)` on `playbooks`, `scheduled_posts`, `conversations`, `messages`, and `leads` in `supabase/migrations/0001_initial_schema.sql`.
2. **`HIGH` `SECURITY DEFINER` execute privileges:** Revoked `EXECUTE` on `handle_new_user()` from `public, anon, authenticated`; scoped `is_workspace_member()` / `is_workspace_admin()` strictly to `authenticated`; pinned `set search_path = ''` on `set_updated_at()`.
3. **`HIGH` Data-deletion body size & malformed input:** Added `16 KB` cap, `4 KB` `signed_request` cap, `try/catch` parsing, strict base64url validation, and canonical `NEXT_PUBLIC_APP_URL` status URL in `apps/web/src/app/api/meta/data-deletion/route.ts`.
4. **`MEDIUM` Open-redirect backslash bypass:** Hardened `sanitizeRedirectPath()` in `apps/web/src/app/auth/callback/route.ts` to block `\` and control chars and validate `parsed.origin === origin`.
5. **`MEDIUM` Role-based admin writes:** Added `is_workspace_admin(uuid)` locking `workspaces_update`, `social_accounts`, and `mcp_proxy_connections` mutations to `owner`/`admin`.
6. **`MEDIUM` Duplicate message guard:** Added partial unique index `idx_messages_conv_ext_id` on `messages(conversation_id, external_message_id)`.
7. **`LOW` Settings fallback role:** Changed `context?.role ?? "owner"` to `"—"` in `apps/web/src/app/dashboard/settings/page.tsx`.

### Queued for Phase 2 / Polish
- Wire persistent data-deletion job execution + `?code=` lookup once `social_accounts` holds live Meta IDs in Phase 2.
- Expand `npm run test:rls` to assert `subscriptions`, `audit_logs`, and cross-tenant FK injection rejections.
- Minor polish: add `import "server-only";` in `admin.ts`, React `cache()` in `workspace.ts`, and minor ARIA tab/drawer attributes.

---

## Audit #1 · 2026-12-23 · Phase 0 Baseline (`security-qa-head`)

**Initial Verdict:** `ACTION REQUIRED` → **Updated after immediate fixes:** `PASS WITH NOTES`  
**CRITICAL Issues:** `0`

### Fixed Immediately in This Turn

| # | Sev | Issue | Fix Applied |
|---|---|---|---|
| 1 | `HIGH` | `POST /api/webhooks/meta` read the full request body before checking signature/size (DoS risk). | Added `sha256=<64 hex>` pre-check, `1 MB` hard cap on `content-length` and `rawBuffer.byteLength`, and verified HMAC over raw bytes in `apps/web/src/app/api/webhooks/meta/route.ts`. |
| 2 | `HIGH` | `ApprovedLinkSchema` accepted `javascript:`, `data:`, and `file:` URLs. | Restricted to `http:`/`https:` without userinfo (`@`) in `packages/shared/src/schemas.ts` + regression test. |
| 3 | `HIGH` | `validateApprovedLinks` could be bypassed by `https://evil@inboxhog.com/guide`, `//evil.com`, or `www.evil.com`. | Rejected userinfo in `normalizeUrl()`, preserved URL `#hash`, and matched protocol-relative & `www.` links in `packages/shared/src/schemas.ts` + regression tests. |
| 4 | `MEDIUM` | Public `GET /api/health` leaked config posture, phase gates, and billing mode. | Restricted detailed readiness payload to non-production or Bearer `HEALTH_CHECK_TOKEN` (`timingSafeEqual`); public callers see only `{ ok, service, timestamp }`. |
| 5 | `MEDIUM` | `decryptSecret()` did not validate IV/authTag hex length or enforce `authTagLength: 16`. | Added strict 24-hex IV, 32-hex authTag, even-hex ciphertext checks + `authTagLength: 16` in `packages/shared/src/crypto.ts` + regression test. |
| 6 | `MEDIUM` | Footer newsletter faked `"You're in!"` while discarding submitted emails. | Set `newsletter={false}` in `EditorialFooter.tsx` until a real email API route exists. |
| 7 | `MEDIUM` | Hero walkthrough modal displayed internal `"Phase 6 demo MP4"` copy. | Replaced with honest `"Product walkthrough coming soon"` copy + `"Illustrative studio preview"` caption. |
| 8 | `LOW` | `GET /api/webhooks/meta` lacked challenge length cap, `nosniff`, and hashed token compare. | Added `<= 256` cap, `x-content-type-options: nosniff`, and SHA-256 `timingSafeEqual`. |
| 9 | `LOW` | Weak `startsWith("https://")` checks in `env.ts` & `check-phase0.mjs`; quote/trim mismatch in `founder-status.mjs`. | Switched all 3 to strict `new URL()` + `.trim()` + quote stripping. |
| 10 | `LOW` | `PlaybookInputSchema` allowed `triggerType: "keyword"` with `triggerKeywords: []`. | Added `.superRefine()` requiring `>= 1` keyword + regression test. |
| 11 | `LOW` | Late/dead `key.length !== KEY_BYTES` check inside `encryptSecret()`. | Cleaned up dead post-encrypt check in `packages/shared/src/crypto.ts`. |

### Queued for Phase 1 / Pre-Launch (Tracked Honestly)

- **Legal pages & real links (Phase 1):** `/privacy`, `/terms`, `/data-deletion` (currently `#faq` links); real social handles & pricing checkout (currently GitHub links before Dodo checkout is built in Phase 4).
- **Modal & mobile nav accessibility (Polish pass):** Add `role="dialog"`, `aria-modal="true"`, `Escape` handler to hero/masonry modals; swap masonry `<div role="button">` to native `<button>`; add `aria-label` on mobile tubelight icons.
- **`PhoneJourneySection` minor UX:** Prevent scroll inertia from overriding clicked option #3 (`Agent CLI & MCP`).
- **Pre-launch cleanup:** Remove unused `@rive-app/react-canvas` if not needed; put full GNU AGPL-3.0 text inside `LICENSE`; clear clipboard `setTimeout` on unmount; default `OpeningCurtain` safe for reduced motion.
- **Anti-hallucination tracker (Planned, not built yet):** `Dockerfile` / `docker-compose.yml` (Phase 5), `/api/mcp` OAuth 2.1 endpoint (Phase 5), Dodo checkout & `VIBE20` coupon (Phase 4), live `npx inboxhog` API calls (Phase 5).

### What Is Real vs. Demo Right Now

| Area | Status | Reality |
|---|---|---|
| AES-256-GCM vault & HMAC-SHA256 | **REAL** | Hardened & unit tested (`packages/shared/src/crypto.ts`). |
| Playbook schema & URL whitelist | **REAL** | Hardened & unit tested (`packages/shared/src/schemas.ts`). |
| Meta webhook gate (`GET`/`POST`) | **REAL (Phase 0)** | Constant-time token check, 1 MB cap, HMAC check; DB dedupe & QStash come in Phase 2. |
| `/api/health`, `npm run doctor`, `npm run status` | **REAL** | Live boolean checks; production health details gated behind `HEALTH_CHECK_TOKEN`. |
| `npx inboxhog` CLI | **SCAFFOLD** | Parses flags/commands; live API calls wire up in Phase 5. |
| Landing page previews & pricing | **DEMO / MARKETING** | Local React state demos; real backend wires up across Phases 1–4. |
| Auth, Supabase DB/RLS, QStash, R2, AI, Billing, MCP, Docker | **NOT BUILT YET** | Env placeholders ready; implementation starts in Phase 1. |


---

## Audit #8 · 2026-12-23 · Phase 6 Zero-Bug Hardening, Docker Pack & Converting README (`security-qa-head`)

- **Scope:** `packages/shared/src/rate-limit.ts`, `apps/web/src/lib/{rate-limit,logger}.ts`, 13 rate-limited routes, `apps/web/next.config.ts` (`standalone`), `Dockerfile`, `docker-compose.yml`, `.dockerignore`, `railway.json`, `.env.example`, `README.md`, `LICENSE`, `docs/*`, `scripts/phase6-hardening-check.mjs`, `scripts/check-phase0.mjs`, `scripts/subscribe-ig-webhooks.mjs`.
- **Initial Findings:** `0` CRITICAL · `3` HIGH · `4` MEDIUM · `5` LOW → **ALL 12 RESOLVED**
- **Patches Applied:**
  1. **HIGH #1 (Proxy header spoofing):** Gated `cf-connecting-ip` behind `TRUST_PROXY_HEADERS=cloudflare`, switched `x-forwarded-for` to rightmost valid IP (`net.isIP()` validated), and added `enforceRateLimitByKey()` helper in `apps/web/src/lib/rate-limit.ts`.
  2. **HIGH #2 (`ERROR_MONITOR_WEBHOOK_URL` SSRF & alert storm):** Replaced raw `fetch()` with DNS-pinned `node:https` request (no redirect following, blocks private/reserved IPs, `rejectUnauthorized: true`, `3s` timeout) plus per-event 10s cooldown in `apps/web/src/lib/logger.ts`.
  3. **HIGH #3 (Root `.env` vs `apps/web/.env.local` mismatch):** Added `--env-file <path>` and `apps/web/.env.local` → `.env` fallback in `scripts/check-phase0.mjs` and `scripts/subscribe-ig-webhooks.mjs`.
  4. **MEDIUM #4 (Rate-limiter LRU & clock rollback):** Validated `maxTrackedKeys`, refreshed LRU ordering via `delete()`+`set()`, discarded future timestamps, clamped `retryAfterSec <= windowMs/1000`, and bounded eviction scans in `packages/shared/src/rate-limit.ts` (+ regression tests).
  5. **MEDIUM #5 (Dynamic `PORT` healthcheck):** Updated `Dockerfile` `HEALTHCHECK` to probe `process.env.PORT || '3005'`.
  6. **MEDIUM #6 (Log redaction & serialization):** Expanded `SENSITIVE_KEY_RE`, scrubbed `Bearer` tokens and URL query secrets in strings, serialized `Date` via `.toISOString()`, and wrapped `JSON.stringify` in `try/catch`.
  7. **MEDIUM #7 (`outputFileTracingRoot` stability):** Resolved from `fileURLToPath(import.meta.url)` instead of `process.cwd()` in `apps/web/next.config.ts`.
  8. **LOW #8–12:** Copied standalone app artifacts read-only (`root:root`) in `Dockerfile`; defaulted Compose port bind to `127.0.0.1:${PORT:-3005}:3005` + `cap_drop: ["ALL"]`; added `*.pem`, `*.key`, `.inboxhog/` to `.dockerignore`; returned `NO_STORE_HEADERS` + `temporarily_unavailable` on `/oauth/token` 429, exposed `Retry-After` on `/oauth/register` CORS, split `/api/v1/playbooks` GET/POST buckets, and included `maxTrackedKeys` in cache key; extended `.env.example` secret suffix regex in `phase6-hardening-check.mjs`; clarified account-level `messages,comments` webhook subscription in `docs/SELF_HOSTING_META_SETUP.md`.
- **Final Verdict:** **`PASS`** (0 CRITICAL, 0 HIGH, 0 MEDIUM remaining; ready for Phase 7 launch blitz after recording the 45s demo GIF & running `docker compose up --build` on a Docker host).

---

## Audit #9 · 2026-12-24 · Light-Mode Dashboard Redesign, Speed/Realtime Upgrades & Workspace Settings API (`security-qa-head`)

- **Scope:** `apps/web/src/components/dashboard/*` (`DashboardShell`, `RealtimeInbox`, `SchedulePlaybookStudio`, `LeadsCrmClient`, `WorkspaceCustomizationForm`, `AgentConnectionsPanel`, `CopySnippetCard`), `apps/web/src/app/dashboard/*`, `apps/web/src/app/api/settings/workspace/{route,test-webhook/route}.ts`, `apps/web/src/lib/{workspace-settings,outbound-webhook,inbox-actions,supabase/workspace}.ts`, `apps/web/src/app/api/leads/route.ts`, `apps/web/src/app/auth/signout/route.ts`, `packages/shared/src/outbound-webhook.ts`, and `apps/web/src/components/landing/PricingSection.tsx`.
- **Initial Verdict:** `PASS WITH NOTES` (`0` CRITICAL · `3` HIGH · `5` MEDIUM · `5` LOW) → **ALL FIXED (except tangential note on `publish-reel` double-publish claim tracked for Phase 7)**
- **Patches Applied:**
  1. **HIGH #1 (Optimistic Inbox stale closures & rollback):** Keyed `handleTogglePause`, `handleDraftAction`, and `handleManualReply` to captured `targetConvId`, read/patched latest `messagesCacheRef` instead of stale render closures, guarded UI updates with `selectedIdRef.current === targetConvId`, restored `prevConvSnapshot` on manual reply failure, and restored draft input with `setReplyText((cur) => cur || trimmed)`.
  2. **HIGH #2 (`UTC_TIME_FMT` & hydration safety):** Added explicit `timeZone: "UTC"` (+ `UTC` suffix) to `UTC_TIME_FMT` and added `suppressHydrationWarning` on both `windowInfo.label` spans in `RealtimeInbox.tsx`.
  3. **HIGH #3 (`pendingHref` stuck on modifier/middle clicks):** Guarded `onClick` handlers in `DashboardShell.tsx` against `metaKey`, `ctrlKey`, `shiftKey`, `altKey`, and non-zero mouse button before setting `pendingHref` or closing the mobile drawer.
  4. **MEDIUM #4 (Pricing / Billing alignment):** Aligned `PricingSection.tsx` with `DODO_PLANS` (Agency `25 IG accounts`, AI Closer clearly under Pro/Agency & Self-Host BYO key, Launch `VIBE20` 20% off monthly label instead of conflicting yearly framing).
  5. **MEDIUM #5 (`draft_pending` double-counting):** Checked `alreadyKnown` against `messagesCacheRef` before incrementing `draftCounts` on Realtime `INSERT`.
  6. **MEDIUM #6 (Unsaved webhook URL test trap):** Tracked `savedWebhookUrl` in `WorkspaceCustomizationForm.tsx` and disabled **Send Test Event** until the URL matches the saved value.
  7. **MEDIUM #7 (Multi-workspace determinism):** Added `.order("created_at", { ascending: true })` before `.limit(1).maybeSingle()` in `apps/web/src/lib/supabase/workspace.ts`.
  8. **MEDIUM #8 (Mobile layout, iOS zoom & a11y):** Added `min-h-0` on mobile Inbox thread `<aside>`; switched mobile form controls to `text-base sm:text-xs` / `sm:text-sm`; added explicit `aria-label`s across Inbox, Settings, Leads, and Schedule forms; added `Escape` close, `role="dialog"`, `aria-modal`, `aria-expanded`, `aria-hidden` backdrop, and `aria-current="page"` in `DashboardShell.tsx`.
  9. **LOW #9–13:** Sanitized `result.reason` allowlist in `/api/settings/workspace/test-webhook`; restricted HTTPS ports to `443`/`8443` in `isSafeOutboundWebhookUrl`; added `hasEmail=true` and `q` passthrough on `/api/leads` export; cleared `byo_llm_provider` when `clearByoLlmKey` is true; added `isAllowedMutationOrigin` CSRF check to `POST /auth/signout`; logged `reel.scheduled` in `audit_logs` inside `scheduleReelForWorkspace`; fixed concurrent optimistic delete rollback in `AgentConnectionsPanel.tsx`; added `aria-live="polite"` + unmount timer cleanup in `CopySnippetCard.tsx`.
- **Verification:** `npm run security:scan` (`127` files, `0` violations), `npm run build` (`41/41` static pages), `npm run typecheck` (`0` errors), `npm run test` (`12/12` files, `61/61` passed).
- **Final Verdict:** **`PASS`** (0 CRITICAL, 0 HIGH, 0 MEDIUM remaining; tracked tangential note: add atomic DB claim before `publishInstagramContainer` in `publish-reel/route.ts` ahead of live MP4 launch).

---

## Audit #10 · 2026-12-24 · Inline `/oauth/authorize` Connect Instagram Flow & Static Workspace API Keys (`security-qa-head`)

- **Scope:** `packages/shared/src/oauth{.ts,.test.ts}`, `supabase/migrations/0004_workspace_api_keys.sql`, `apps/web/src/lib/{meta-oauth-state,oauth,logger}.ts`, `apps/web/src/app/api/auth/meta/{connect,callback}/route.ts`, `apps/web/src/app/oauth/authorize/page.tsx`, `apps/web/src/components/oauth/OAuthConsentForm.tsx`, `apps/web/src/app/api/mcp/route.ts`, `apps/web/src/app/api/agents/api-keys/{route,[id]/route}.ts`, `apps/web/src/components/dashboard/WorkspaceApiKeysPanel.tsx`, and `apps/web/src/app/dashboard/{agents,settings}/page.tsx`.
- **Initial Verdict:** `PASS WITH NOTES` (`0` CRITICAL · `0` HIGH · `4` MEDIUM · `8` LOW) → **ALL MEDIUM & QUICK LOW FINDINGS RESOLVED**
- **Patches Applied:**
  1. **MEDIUM #1 (Cookie size & `returnTo` query expansion):** Checked *post-encoding* length `<= 1500` in `sanitizeMetaReturnTo` (+ non-ASCII percent-encoding regression test), whitelisted only the 7 OAuth params in `/oauth/authorize/page.tsx`, and added a `< 3800`-byte cookie fallback in `connect/route.ts`.
  2. **MEDIUM #2 (Empty `Bearer` shadowing `X-API-Key`):** Switched `authenticateBearerToken` in `apps/web/src/lib/oauth.ts` to case-insensitive `/^Bearer\s+(.+)$/i` and restricted `X-API-Key` header fallback to `WORKSPACE_API_KEY_PREFIX` (`ih_live_`).
  3. **MEDIUM #3 (Expired keys counting toward 25-key cap):** Filtered active count in `POST /api/agents/api-keys` with `.or("expires_at.is.null,expires_at.gt.<now>")` and added an `"Expired"` badge in `WorkspaceApiKeysPanel.tsx`.
  4. **MEDIUM #4 (`/oauth/authorize` vs `/api/oauth/approve` mismatch):** Added up-front length validation (`code_challenge` 43–128, `redirect_uri` <= 400, `state` <= 512) in `/oauth/authorize/page.tsx` and required `connectedAccounts.length > 0` for the `metaConnected` banner.
  5. **LOW & Cleanup fixes:** Expanded `logger.ts` redaction (`x[-_]?api[-_]?key|raw[-_]?key`, `ih_(?:live|at|rt|code)_`); added redacted `logWarn`/`logError` in Meta `callback/route.ts`; guarded `tokenEncryptionKeyHex` format and `Number.isFinite(parsed.iat)` in `meta-oauth-state.ts`; in `WorkspaceApiKeysPanel.tsx` added `formatUtcDate` NaN guard, `revealedKeyId` clearing on revoke, `copiedTarget` reset, `Set<string>` `busyIds`, clipboard error notice, `<fieldset>`/`<legend>`, and updated copy; added `disabled:opacity-50` on Deny button in `OAuthConsentForm.tsx`; guarded `token_expires_at` date formatting in `settings/page.tsx`.
- **Verification:** `npm run security:scan` (`130` files, `0` violations), `npm run build` (`42/42` static pages), `npm run typecheck` (`0` errors), `npm run test` (`12/12` files, `63/63` passed).
- **Final Verdict:** **`PASS`** (0 CRITICAL, 0 HIGH, 0 MEDIUM remaining; run `supabase/migrations/0004_workspace_api_keys.sql` in Supabase SQL Editor to activate live Static API Keys).

---

## Audit #7 · 2026-12-23 · Phase 5 Agent-First Moat Security & Bug Audit (`security-qa-head`)

- **Scope:** `supabase/migrations/0003_oauth_agent_tables.sql`, OAuth 2.1 + PKCE + DCR routes, `/api/v1/*`, `/api/mcp`, Self-Host Cloud Proxy (`lib/oauth.ts`, `outbound-webhook.ts`), `lib/inbox-actions.ts`, `/dashboard/agents`, `OAuthConsentForm.tsx`, and `packages/cli` (`v0.2.0`).
- **Initial Findings:** `1` CRITICAL · `7` HIGH · `7` MEDIUM · `3` LOW → **ALL 18 RESOLVED**
- **Patches Applied:**
  1. **CRITICAL #1 (`oauth_tokens` RLS & grants):** Dropped `oauth_tokens_update_owner_or_self` completely; revoked direct grants on `oauth_clients`, `oauth_authorization_codes`, and `oauth_tokens` from `anon, authenticated`; re-granted column-scoped `SELECT` excluding `access_token_hash` and `refresh_token_hash`.
  2. **HIGH #2 (MCP per-tool scope enforcement):** Added `TOOL_SCOPES` enforcement for all 6 MCP tools in `/api/mcp` returning JSON-RPC `-32001` (`403`) on missing scopes.
  3. **HIGH #3 (MCP argument validation):** Added strict Zod schemas for all 6 MCP tools (`z.boolean().optional()` for `approve`, UUID checks, `max(1000)` on `text`) returning `-32602` on invalid args.
  4. **HIGH #4 (Self-hosted proxy RBAC bypass):** Restricted `target === "self_hosted"` in `/api/oauth/approve` to `owner`/`admin` (`403`) and hid the toggle for non-admins on `OAuthConsentForm`.
  5. **HIGH #5 (Fail-closed proxy deletion):** Added `target_mode` column (`cloud` | `self_hosted`) on `oauth_authorization_codes` & `oauth_tokens`, switched `proxy_connection_id` FKs to `on delete cascade`, explicitly revoked linked tokens & purged unconsumed codes in `DELETE /api/agents/proxies/[id]` (returning `404` when absent), and made `/api/mcp` fail closed when `targetMode === "self_hosted"`.
  6. **HIGH #6 (Removed member token revocation):** Verified active `workspace_members` membership on Bearer auth (`lib/oauth.ts`) and both OAuth grants (`/oauth/token`), revoking tokens if membership is removed.
  7. **HIGH #7 (Refresh `client_id` & replay family revocation):** Required `client_id` on `refresh_token` grant (bound in CAS update), added `family_id` column + index, and revoked the entire token family on replay of a revoked refresh token.
  8. **HIGH #8 (Windows CLI command injection):** Validated `http:`/`https:` URL and replaced `cmd /c start` with `rundll32 url.dll,FileProtocolHandler` in `packages/cli/src/index.ts`.
  9. **MEDIUM #9 (Lazy Supabase updates):** Executed `last_used_at` (`lib/oauth.ts`) and `last_ping_at` (`/api/mcp`) updates via Next.js `after()` with `{ error }` logging.
  10. **MEDIUM #10 (Proxy & IPv6 SSRF hardening):** Added `X-InboxHog-Proxy-Hop` loop guard, rejected query/fragment/same-origin proxy URLs, handled `204`/`304`/empty `202` responses without crashing, skipped TLS `servername` for IP literals (`rejectUnauthorized: true`), and replaced IPv6 prefix checks with full 8-group uint16 parsing (`parseIpv6Groups`) blocking expanded mapped IPv6, Teredo, site-local, documentation, benchmarking, discard, and NAT64.
  11. **MEDIUM #11 (DCR rate limit & consent phishing):** Added bounded sliding-window IP rate limiting (`10/15m`, max `5,000` IPs) on `POST /oauth/register` and displayed `redirect_uri` origin + unverified DCR badge on `OAuthConsentForm`.
  12. **MEDIUM #12 (Comment Private Reply via CLI/MCP):** Added `< 7d` comment eligibility lookup + `sendInstagramPrivateReply` fallback to manual replies in `lib/inbox-actions.ts`.
  13. **MEDIUM #13 (Unchecked DB errors & proxy rollback):** Checked all 7 query errors in `getDailyStatsForWorkspace`, checked message/conversation/audit/QStash errors in `inbox-actions.ts`, rolled back inserted proxy rows if auth code insert fails in `/api/oauth/approve`, and surfaced query errors in `/dashboard/agents`.
  14. **MEDIUM #14 (CLI parse/timeout/atomic writes):** Added `safeJsonParse`, `AbortSignal.timeout` (`30s` API / `120s` R2 PUT), atomic temp-file + `renameSync` credential writes (`0600`), `server.on("error", reject)`, and `server.closeAllConnections?.()`.
  15. **MEDIUM #15 (Hydration & Revoke UX):** Replaced `toLocaleString()` with deterministic UTC `Intl.DateTimeFormat` in `AgentConnectionsPanel.tsx`; selected `user_id` and hid Revoke for non-owned tokens of non-admins.
  16. **LOW #16–18:** Added `Cache-Control: no-store` on all `/api/v1/*` and `/api/mcp`, CORS + `OPTIONS` on `/oauth/register` and `/oauth/token` + `Access-Control-Expose-Headers` on `/api/mcp`; added lower bound (`now - 5m`) on `scheduledFor`; failed closed on unknown OAuth scopes (`normalizeRequestedScopes("unknown:only") === []` + consent rejection); synced `packages/cli/package.json` to `0.2.0`, improved `getFlag` and removed redundant ternary; added `aria-pressed` + `<form>` wrapper on `OAuthConsentForm`; removed internal migration filename from public error text; and consolidated `/api/v1/playbooks` `GET` scope check to one DB lookup.
- **Final Verdict:** **`PASS`** (0 CRITICAL, 0 HIGH, 0 MEDIUM remaining; run `supabase/migrations/0003_oauth_agent_tables.sql` in Supabase SQL Editor for live OAuth 2.1 activation).

---

## Audit #6 — Pre-Phase 5 Full-Delta Security & Bug Audit (2026-12-23)

- **Scope:** Meta Unified Login (`v27.0`), OAuth connect/callback, Private Reply & DM fallbacks, self-echo filtering (`normalizeMetaMessageId`), Gemini `3.5-flash-lite` AI Closer, Inbox polling/hydration, Playbook mode toggle, `next.config.ts`, `scripts/subscribe-ig-webhooks.mjs`, and `.env.example`.
- **Initial Findings:** `0` CRITICAL · `4` HIGH · `7` MEDIUM · `6` LOW/CLEANUP → **ALL RESOLVED**
- **Patches Applied:**
  1. **HIGH-1 (AI History Filtering & Turn Coalescing):** Filtered `process-event` `historyRes` to `.eq("workspace_id", ...).in("delivery_state", ["received", "sent"])` with error check; updated `buildRoleMessages` in `ai-closer.ts` to drop leading assistant turns and coalesce consecutive same-role turns.
  2. **HIGH-2 (Unchecked Supabase Errors in Echo/Progress):** Added error checks on `evRow`, `knownOutbound`, `existingConv`, `recentOutbound`, and error logging in `saveEventProgress`.
  3. **HIGH-3 (Queued Draft Stranding & DM Cap Refunds):** Added CAS `releaseDailyDmSlot()` in `dm-rate-limit.ts`; wrapped `claimDailyDmSlot` in `try/catch` (reverting drafts to `draft_pending` on error); refunded reserved slots on permanent Meta delivery failures across `drafts`, `reply`, and `process-event`.
  4. **HIGH-4 (Retryable Fallback Gate & Public Reply Dedupe):** Gated all Private Reply ↔ Direct DM fallbacks with `!err.isRetryable`; deduped public comment replies across draft retries via `audit_logs` (`comment.public_reply_sent`); checked `reply/route.ts` DB errors and enabled `< 7d` comment Private Reply when the 24h DM window has elapsed.
  5. **MEDIUM-1..7:** Derived `allowedDevOrigins` from `NEXT_PUBLIC_APP_URL`/`ALLOWED_DEV_ORIGINS` only in non-prod; anchored 7-day comment draft window to `messages.created_at` and exposed `is_comment_draft` from `/api/inbox`; cleared stale drafts on thread switch, deduped optimistic manual replies, disabled Approve on empty edits; added base64url/NUL-safe `normalizeMetaMessageId`, narrowed plain body echo match to 30s, included `queued` outbound rows, and added secondary self-comment handle check; branched `refreshLongLivedToken` for Unified Login (`POST fb_exchange_token`); filtered Gemini thought parts and added `maxOutputTokens: 450` / `max_tokens: 450` + empty-string-to-null Zod preprocessing; added explicit `.eq("workspace_id", ...)` on all remaining admin worker queries and production origin enforcement in `getCanonicalAppUrl`.
  6. **LOW/CLEANUP-1..6:** Added `busyPlaybookId` guards, keyword passthrough for `story_reply`/`dm_inbound`, `htmlFor`/`id` labels, `role="status"`/`role="alert"`, and `suppressHydrationWarning` in `SchedulePlaybookStudio.tsx`; lowercased `x-hub-signature-256` before compare; moved Unified Login `client_secret` to `POST` body and canceled unused fetch response; hardened `scripts/subscribe-ig-webhooks.mjs` IV/tag regex and per-account `try/catch`; documented missing env keys in `.env.example`; deduplicated `claimDailyDmSlot`/`getMaxDailyDms` and `META_PRIVATE_REPLY_WINDOW_MS`; stored `sending` in ref in `RealtimeInbox.tsx`; aligned `settings/page.tsx` copy to live controls + `"Never expires (System User token)"`; expanded `reply/route.ts` Private Reply lookup to inbound numeric comment IDs.
- **Final Verdict:** **`PASS`** (0 CRITICAL, 0 HIGH, 0 MEDIUM remaining; ready for Phase 5).
