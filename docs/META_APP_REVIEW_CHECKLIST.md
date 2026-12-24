# Meta App Review Submission Checklist — InboxHog

**Meta App:** `Inboxhog`  
**App ID:** `1477061157871830`  
**Production Domain:** `https://inboxhog.com`  
**OAuth Callback:** `https://inboxhog.com/api/auth/meta/callback`  
**Webhook Callback:** `https://inboxhog.com/api/webhooks/meta`  
**Data Deletion Callback:** `https://inboxhog.com/api/meta/data-deletion`

---

## 1. Basic Settings Blockers (Meta Console → App Settings → Basic)

- [ ] **App Icon (1024 × 1024 PNG):** Upload high-res InboxHog hog emblem on `#1D4ED8` cobalt or clean monochrome background.
- [ ] **Privacy Policy URL:** `https://inboxhog.com/privacy`
- [ ] **Terms of Service URL:** `https://inboxhog.com/terms`
- [ ] **Category:** `Business and Pages` (or `Messaging`)
- [ ] **Data Deletion Callback URL:** `https://inboxhog.com/api/meta/data-deletion`
- [ ] **App Domains:** `inboxhog.com`

---

## 2. Built-In Compliance & Anti-Ban Safeguards (Already Implemented in Stage 3)

Include these details in your App Review reviewer notes so Meta approves smoothly on the first pass:

- **Messaging Windows:**
  - Standard inbound DM / Story reply window strictly enforced at **24 hours**.
  - Comment Private Reply window strictly enforced at **7 days** (single private reply per comment; duplicate `already_replied` errors safely skipped without double-sending).
- **Opt-Out / Re-Opt-In Consent:**
  - Whole-message detection of `STOP`, `UNSUBSCRIBE`, `CANCEL`, `OPT OUT`, `QUIT`, `END`, `REMOVE ME` immediately marks the contact `unsubscribed`, pauses all automations/AI, logs `contact.opted_out`, and sends one short confirmation DM.
  - Replying `START` / `UNSTOP` / `RESUME` / `SUBSCRIBE` cleanly re-enables replies (`subscribed`).
- **Rate Limits & Adaptive Throttling:**
  - Per-account **hourly DM bucket** (`60`/hr default, hard ceiling `180`/hr — strictly below Meta's `200`/hr ceiling).
  - Per-account **daily DM bucket** (`200`/24h default).
  - Live parsing of `x-app-usage` and `x-business-use-case-usage` response headers with automatic queue pacing slowdown at `>= 75%` and protective auto-pause at `>= 95%` or non-zero `estimated_time_to_regain_access`.
- **Policy-Block Circuit Breaker:**
  - Error codes `368` / `2022` immediately **halt retries**, trip a 60-minute account circuit breaker, log `account.circuit_breaker_tripped`, and alert the workspace owner via Resend email.
  - Token invalidation (`190` / subcodes `458`, `460`, `463`, `467`) flags `needs_reconnect = true` and prompts 1-click reconnection.
- **Anti-Spam Deduplication & Content Hygiene:**
  - Atomic webhook deduplication via `webhook_events (channel, external_event_id)`.
  - **10-minute per-(account, contact, playbook/media) cooldown** prevents repeated replies when the same user comments multiple times.
  - Outbound DMs are normalized and clamped to Meta's **1,000-character** limit.
- **Human-in-the-Loop Safety:**
  - New Playbooks default to **`draft_approve`** safety mode.
  - Outgoing human/mobile DM echoes auto-pause AI replies immediately.
  - AI Closer enforces an approved-URL whitelist (hallucinated URLs are held as drafts).

---

## 3. Permissions & Screencast Script (All 4 Required Scopes)

Record a single crisp 2–3 minute screen recording (English voiceover or clear captions, 1080p) demonstrating the real flow on `https://inboxhog.com`:

1. **`instagram_business_basic`**
   - Show signing into `https://inboxhog.com` → **Settings → Channels → Connect Instagram**.
   - Show the Meta consent dialog, completing login, and returning to Settings where `@handle`, token expiry, and anti-ban shield metrics appear.
2. **`instagram_business_manage_comments`**
   - Create/open a Playbook in `draft_approve` mode (or test mode) bound to a specific Reel or keyword.
   - Leave a comment containing the trigger keyword on the test Instagram Reel from a second tester account.
   - Show the webhook arriving and the public reply + private reply draft appearing in InboxHog.
3. **`instagram_business_manage_messages`**
   - Approve the pending draft or reply directly inside **Dashboard → Inbox**.
   - Show the DM arriving in Instagram, then reply `STOP` from the tester account to demonstrate instant automated opt-out compliance, and reply `START` to show opt-in restoration.
4. **`instagram_business_content_publish`**
   - Open **Dashboard → Schedule**, upload a short vertical `.mp4` Reel (stored temporarily on Cloudflare R2 `media.inboxhog.com`), add caption, schedule it, and show it publishing to Instagram via Graph API `media` → `media_publish` (with automatic media deletion from R2 immediately after publish).

---

## 4. Reviewer Test Instructions (Paste Into Meta Submission)

- Provide a dedicated test account email/password (or Magic Link instructions) with a pre-configured InboxHog workspace.
- Explain clearly that InboxHog is an open-source (`GNU AGPL-3.0-only`) creator workflow tool where users explicitly connect their own Instagram Professional account via official Meta Login and retain full control over drafts, automations, and instant disconnect/data deletion.
