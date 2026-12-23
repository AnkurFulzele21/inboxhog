# InboxHog — Plain-English Founder Changelog

A simple log of every change made to InboxHog so you can track what was built, what is real vs. demo, and what comes next — without reading raw code.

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
