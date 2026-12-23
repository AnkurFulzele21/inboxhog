# 10 Curated `good first issue` Tickets

Ready to open on GitHub before the `v1.0.0` launch. Every issue points to real files in this repository and stays intentionally small (`1–3` hours each).

---

### 1. Add `playbooks:list` command to the CLI
- **Labels:** `good first issue`, `cli`, `enhancement`
- **Files:** `packages/cli/src/index.ts`, `skills/inboxhog/SKILL.md`
- **Scope:** Add a `playbooks:list [--json]` command calling `GET /api/v1/playbooks` (endpoint already exists). Follow the exact `safeJsonParse` + `printOutput` pattern used by `inbox:list`.

### 2. Add `leads:list` CSV column toggle (`--fields`)
- **Labels:** `good first issue`, `cli`
- **Files:** `packages/cli/src/index.ts`, `packages/shared/src/csv.ts`
- **Scope:** Allow selecting specific columns (e.g. `ig_handle,email,intent`) when exporting leads while keeping formula-injection escaping intact (`csv.test.ts`).

### 3. Add a Copy cURL button to `/dashboard/agents` for Remote MCP testing
- **Labels:** `good first issue`, `ui`, `dx`
- **Files:** `apps/web/src/components/dashboard/CopySnippetCard.tsx`, `apps/web/src/app/dashboard/agents/page.tsx`
- **Scope:** Add a copyable `curl` snippet showing `initialize` + `tools/list` against `${appUrl}/api/mcp` with placeholder `<YOUR_ACCESS_TOKEN>`.

### 4. Add keyboard `Escape` handler & focus trap to landing modals
- **Labels:** `good first issue`, `accessibility`, `ui`
- **Files:** `apps/web/src/components/landing/`
- **Scope:** Add `role="dialog"`, `aria-modal="true"`, and `Escape`-to-close on hero walkthrough and masonry modals; swap `<div role="button">` triggers to native `<button>`.

### 5. Scaffold Threads / LinkedIn webhook normalizer stubs
- **Labels:** `good first issue`, `shared`, `integrations`
- **Files:** `packages/shared/src/schemas.ts`, `packages/shared/src/meta-webhook.ts`
- **Scope:** Add unit-tested payload normalizer interfaces matching `SocialChannelSchema` without changing active Instagram behavior.

### 6. Add Playbook search & safety-mode filter on `/dashboard/schedule`
- **Labels:** `good first issue`, `ui`
- **Files:** `apps/web/src/components/dashboard/SchedulePlaybookStudio.tsx`
- **Scope:** Add a lightweight client-side filter bar (`All` / `Auto-Send` / `Draft Approve` + keyword search) above the Playbook card list.

### 7. Add `QStash` & `R2` setup quick-links inside `/dashboard/settings`
- **Labels:** `good first issue`, `ui`, `docs`
- **Files:** `apps/web/src/app/dashboard/settings/page.tsx`
- **Scope:** Show concise links to `docs/SELF_HOSTING_META_SETUP.md` beside missing integration readiness rows (no secret values displayed).

### 8. Add unit tests for `SlidingWindowRateLimiter` edge cases
- **Labels:** `good first issue`, `testing`
- **Files:** `packages/shared/src/rate-limit.test.ts`
- **Scope:** Add tests for constructor validation (`windowMs <= 0`, `maxRequests = 0`), blank/oversized key normalization, and clock rollback safety.

### 9. Add `i18n` error-copy extraction for OAuth consent & login pages
- **Labels:** `good first issue`, `ui`, `i18n`
- **Files:** `apps/web/src/components/oauth/OAuthConsentForm.tsx`, `apps/web/src/app/oauth/authorize/page.tsx`
- **Scope:** Move user-facing scope descriptions and button labels into a clean typed dictionary so community translations are easy to PR.

### 10. Add `docker compose` `.env` validation helper script
- **Labels:** `good first issue`, `devops`, `dx`
- **Files:** `scripts/check-phase0.mjs`, `docs/DEPLOY_TEMPLATES.md`
- **Scope:** Add a `--env-file <path>` flag to `npm run doctor` so self-hosters can validate a root `.env` file directly before running `docker compose up -d --build`.
