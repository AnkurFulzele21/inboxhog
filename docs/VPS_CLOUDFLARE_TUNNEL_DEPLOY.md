# InboxHog Production Deploy — Docker VPS + Cloudflare Tunnel

This guide deploys **InboxHog** (`inboxhog.com`) on a low-cost Ubuntu VPS (e.g., Hostinger KVM 2 / Hetzner CX22, ~\$5–\$12/mo flat) with **zero public app ports exposed**. All traffic flows through **Cloudflare Edge → Cloudflare Tunnel → `inboxhog:3005`**.

---

## 1. Lock Down the VPS Firewall (UFW)

Never expose port `3005` (or `80`/`443`) to the public internet.

```bash
sudo apt update && sudo apt upgrade -y
sudo apt install -y ca-certificates curl ufw
sudo ufw default deny incoming
sudo ufw default allow outgoing
sudo ufw allow OpenSSH
sudo ufw enable
sudo ufw status
```

Install Docker Engine + Compose plugin:

```bash
curl -fsSL https://get.docker.com | sh
sudo usermod -aG docker $USER
newgrp docker
```

---

## 2. Create a Cloudflare Tunnel (Zero Open Ports)

1. Go to **Cloudflare Zero Trust Dashboard** → **Networks** → **Tunnels** → **Create a tunnel** → **Cloudflared**.
2. Name it `inboxhog-prod`.
3. Copy the **`CLOUDFLARE_TUNNEL_TOKEN`** from the install command (only the JWT token after `--token`).
4. Under **Public Hostname**, add your route:
   - `inboxhog.com` → Service: `http://inboxhog:3005`
   - *(Recommended)* Add a **Cloudflare Redirect Rule** redirecting `www.inboxhog.com` → `https://inboxhog.com` (301) so cookies, OAuth, and `TURNSTILE_HOSTNAMES=inboxhog.com` share one canonical origin. (If you instead serve `www.inboxhog.com` directly, add it to the Tunnel and set `TURNSTILE_HOSTNAMES=inboxhog.com,www.inboxhog.com`.)
   - *(Remove any old default registrar `A inboxhog.com` record if Cloudflare prompts you to replace it with the Tunnel CNAME.)*

---

## 3. Configure Root `.env` on the VPS

Clone your private repo (`git clone ... /opt/inboxhog && cd /opt/inboxhog`) and create `/opt/inboxhog/.env` (`chmod 600 .env`). Never commit `.env`.

Required production keys:
- `NEXT_PUBLIC_APP_URL=https://inboxhog.com`
- `NEXT_PUBLIC_SUPABASE_URL=<your supabase url>`
- `NEXT_PUBLIC_SUPABASE_ANON_KEY=<your supabase anon key>`
- `SUPABASE_SERVICE_ROLE_KEY=<your supabase service role key>` *(use Supabase Transaction Pooler port `6543` for any direct DB connections)*
- `TOKEN_ENCRYPTION_KEY=<64-char hex key>`
- `QSTASH_TOKEN`, `QSTASH_CURRENT_SIGNING_KEY`, `QSTASH_NEXT_SIGNING_KEY`
- `META_APP_ID`, `META_APP_SECRET`, `META_WEBHOOK_VERIFY_TOKEN`
- `DODO_PAYMENTS_API_KEY`, `DODO_PAYMENTS_ENVIRONMENT` (`test_mode` or `live_mode`), `DODO_PAYMENTS_WEBHOOK_KEY`, `DODO_PRODUCT_STARTER_ID`, `DODO_PRODUCT_PRO_ID`, `DODO_PRODUCT_AGENCY_ID`
- `GOOGLE_OAUTH_CLIENT_ID`, `GOOGLE_OAUTH_CLIENT_SECRET` *(direct branded `inboxhog.com` Google OIDC)*
- `GEMINI_API_KEY` *(and optional `OPENAI_API_KEY` / `ANTHROPIC_API_KEY`)*
- `R2_ACCOUNT_ID=<your cloudflare account id>`
- `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`
- `R2_BUCKET_NAME=inboxhog-media`
- `R2_PUBLIC_URL=https://media.inboxhog.com`
- `NEXT_PUBLIC_TURNSTILE_SITE_KEY=<your turnstile site key>`
- `TURNSTILE_SECRET_KEY=<your turnstile secret>`
- `TURNSTILE_HOSTNAMES=inboxhog.com` *(never include `localhost` or `127.0.0.1` in production!)*
- `CLOUDFLARE_TUNNEL_TOKEN=<your tunnel token from step 2>`

---

## 4. Launch Both Containers (Turnkey Script + Zero-Downtime Cutover)

Fastest path on a fresh Ubuntu 22.04/24.04 VPS after cloning to `/opt/inboxhog` and uploading `.env`:

```bash
sudo bash scripts/vps-setup.sh /opt/inboxhog
```

The script configures UFW (blocking public ports `3005`, `80`, and `443`), installs Docker if missing, enforces `chmod 600 .env`, verifies `TURNSTILE_HOSTNAMES` has no `localhost`, builds and starts both containers, and checks `http://127.0.0.1:3005/api/health`.

Or run manually:

```bash
docker compose --profile tunnel up -d --build
docker compose ps
```

**Zero-downtime cutover from a local MacBook/laptop tunnel:**
Cloudflare Named Tunnel (`inboxhog-prod`) supports multiple connectors simultaneously.
1. Start the VPS stack **first** with the same `CLOUDFLARE_TUNNEL_TOKEN` and wait until `docker compose ps` reports `inboxhog` as `healthy` and Cloudflare Zero Trust shows 2 active connectors.
2. Only **after** the VPS connector is healthy, stop the MacBook containers with `docker compose --profile tunnel down` — traffic shifts to the VPS with **0 seconds of downtime**.

Check health:

```bash
curl -fsS https://inboxhog.com/api/health
```

Updates later take one command (**required whenever any `NEXT_PUBLIC_*` variable changes** — do not use `docker compose restart` alone, because `NEXT_PUBLIC_*` values are baked into the client bundle at build time):

```bash
git pull && docker compose --profile tunnel up -d --build
```

---

## 5. Auth & Callback Configuration

1. **Keep Supabase Auth Attack Protection CAPTCHA `OFF`:** `/api/auth/email` already verifies and consumes the **single-use** Cloudflare Turnstile token server-side via `siteverify` before calling Supabase Auth. Enabling Supabase's built-in CAPTCHA at the same time will cause valid logins to fail because the token has already been spent. (Protect direct Supabase traffic with Cloudflare Turnstile + WAF rate limiting on `/login`, `/api/auth/`, and `/oauth/`.)
2. **Supabase Auth → URL Configuration:**
   - Site URL: `https://inboxhog.com`
   - Redirect URLs: `https://inboxhog.com/auth/callback`
3. **Meta Developer Dashboard:**
   - Webhook Callback URL: `https://inboxhog.com/api/webhooks/meta`
   - OAuth Redirect URI: `https://inboxhog.com/api/auth/meta/callback`
   - Data Deletion URL: `https://inboxhog.com/api/meta/data-deletion`
4. **Dodo Payments Dashboard:**
   - Webhook URL: `https://inboxhog.com/api/webhooks/dodo`
5. **Cloudflare Bot Fight Mode:** Leave Free **Bot Fight Mode `OFF`** — it cannot be skipped by WAF rules and can block Meta, QStash, n8n, or CLI requests. Our custom WAF Skip/Block/Challenge rules + Rate Limit rule + Turnstile cover real threats without breaking webhooks.
