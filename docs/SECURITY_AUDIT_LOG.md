# InboxHog — Cybersecurity & QA Audit Log

Maintained by the read-only **`security-qa-head`** agent. Every phase gets audited for security flaws, real bugs, dead code, and AI hallucinations.

**Latest Verdict:** `PASS` (Phase 6 Audit #8 — `0` CRITICAL; all `3` HIGH, `4` MEDIUM, and `5` LOW findings resolved; full Docker pack, standalone build, rate limiting, structured logging, AGPL-3.0 `LICENSE`, converting `README.md`, and 10 Good First Issues complete)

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
