# Meta App Review Submission Checklist — InboxHog

**Legal Entity:** `Buildkar Media` (Micro Enterprise · Sole Proprietorship · `UDYAM-MH-10-0032909`)  
**Registered Address:** `Kannamwar Nagar, Chamorshi Road, Gadchiroli, Maharashtra 442605, India`  
**Phone:** `+91 9130593679` · **Email:** `support@inboxhog.com`  
**Meta Business Portfolio to Verify:** **`1038837598646615`** (`Buildkar Media` — DO NOT verify duplicate `2059663071375227`!)  
**Meta App Note:** Create/use a clean single-use-case (`INSTAGRAM_BUSINESS`) app under Portfolio `1038837598646615` with App Purpose = **Clients**. (Legacy App `1477061157871830` had 15 unused use cases and a stuck draft.)  
**Production Domain:** `https://inboxhog.com`  
**OAuth Callback:** `https://inboxhog.com/api/auth/meta/callback`  
**Webhook Callback:** `https://inboxhog.com/api/webhooks/meta`  
**Data Deletion Callback:** `https://inboxhog.com/api/meta/data-deletion`

> **Important (Oct 9, 2026 Policy Update):** Meta **retired Tech Provider Access Verification**. All 4 Unified Login Instagram scopes report `requirements: ["ONLY_BV"]` — only **Meta Business Verification + App Review** are required.

---

## 1. Basic Settings Blockers (Meta Console → App Settings → Basic)

- [ ] **App Icon (1024 × 1024 PNG):** Upload high-res InboxHog hog emblem on `#1D4ED8` cobalt or clean monochrome background.
- [ ] **Privacy Policy URL:** `https://inboxhog.com/privacy`
- [ ] **Terms of Service URL:** `https://inboxhog.com/terms`
- [ ] **Data Deletion Callback URL:** `https://inboxhog.com/api/meta/data-deletion`
- [ ] **App Domains:** `inboxhog.com`
- [ ] **Category:** `Business and Pages` (or `Messaging`)
- [ ] **Contact Email:** Verify domain email (`support@inboxhog.com` — not personal Gmail).
- [ ] **OAuth Redirect URIs:** Production `https://inboxhog.com/api/auth/meta/callback` only (remove temporary `*.app.lhr.life` / `*.trycloudflare.com` tunnel URLs).
- [ ] **Unified Login Config Scopes:** Keep **ONLY** the 4 required scopes (`instagram_basic`, `instagram_manage_comments`, `instagram_manage_messages`, `instagram_content_publish`). Remove `ads_read` / `ads_management`.

---

## 2. Built-In Compliance & Anti-Ban Safeguards

Include these details in your App Review reviewer notes:

- **Unified Login Data Deletion:** `POST /api/meta/data-deletion` verifies `signed_request` HMAC-SHA256 in constant time, matches either `external_account_id` or `meta_app_scoped_user_id` (`GET /v27.0/me?fields=id`), calls `DELETE /{ig_account_id}/subscribed_apps` best-effort, deletes the account row, and serves live completion status at `/data-deletion?code=ih_del_...`.
- **Clean Disconnect:** `POST /api/auth/meta/disconnect` unsubscribes app webhooks via `DELETE /{ig_account_id}/subscribed_apps` before purging the encrypted token.
- **Pre-OAuth Permission Disclosure:** Every **Connect Instagram** button renders a 4-bullet permission disclosure explaining each scope before redirecting to Meta Login.
- **AI Transparency:** Optional workspace toggle in **Dashboard → AI → Skills & goals** (`disclose_ai_assistant`) prepends `[Automated assistant] ` to AI-generated replies.
- **Messaging Windows:** 24-hour standard DM window and 7-day Comment Private Reply window strictly enforced.
- **Opt-Out / Re-Opt-In Consent:** Whole-message `STOP`, `UNSUBSCRIBE`, `CANCEL`, `OPT OUT`, `QUIT`, `END`, `REMOVE ME` immediately pause all automations and AI replies; `START` restores automated replies without overriding manual human takeover.
- **Rate Limits & Circuit Breaker:** Per-account hourly (`60`/hr default, `180`/hr ceiling) and daily (`200`/24h default) buckets, `x-app-usage` / `x-business-use-case-usage` adaptive throttling, and automatic 60-minute pause on error codes `368`/`2022`.
- **Human-in-the-Loop Safety:** New automations default to `draft_approve`, manual replies auto-pause AI, and an approved-URL whitelist blocks unauthorized links.

---

## 3. Permissions & Screencast Plan (4 Separate Silent MP4s, ≤ 1440px, English)

> **CRITICAL RULE:** **NEVER showcase Follow-Gate** in any App Review screencast. Demonstrate only clean Comment-to-DM delivery, 24h Inbox + human takeover + `STOP` opt-out, and Reel publishing on `https://inboxhog.com`.

Ensure at least **1 successful Graph API call per scope** is logged in the past 30 days before submitting:

1. **`instagram_basic`**
   - Sign in to `https://inboxhog.com` → **Dashboard → Accounts** showing the 4-bullet pre-OAuth permission disclosure → click **Connect Instagram** → complete Meta Login → show connected `@handle` and token status.
2. **`instagram_manage_comments`**
   - Create/open an Automation in `draft_approve` mode (no Follow-Gate) linked to a test Reel and keyword.
   - Comment the keyword from a tester account → show the webhook event and public comment reply queued/posted cleanly.
3. **`instagram_manage_messages`**
   - Approve the pending DM draft in **Dashboard → Inbox**, show delivery in Instagram, pause AI by replying manually (human takeover), then send `STOP` from the tester account to show instant opt-out confirmation.
4. **`instagram_content_publish`**
   - Open **Dashboard → Schedule**, upload a short vertical `.mp4` Reel, add a caption, schedule it, and show it published to Instagram (with automatic post-publish R2 media cleanup).

---

## 4. Legal & KYC URLs Live on `https://inboxhog.com`

- Privacy Policy: `https://inboxhog.com/privacy`
- Terms of Service: `https://inboxhog.com/terms`
- Refund, Cancellation & Delivery Policy: `https://inboxhog.com/refund`
- Acceptable Use & Anti-Spam Policy: `https://inboxhog.com/acceptable-use`
- Cookie & Local Storage Policy: `https://inboxhog.com/cookies`
- Security & Data Protection: `https://inboxhog.com/security`
- Data Processing Addendum (DPA): `https://inboxhog.com/dpa`
- Data Deletion Instructions: `https://inboxhog.com/data-deletion`
- Contact & Grievance Officer: `https://inboxhog.com/contact`
