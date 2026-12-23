# Production Monitoring, Logging & Uptime Guide

InboxHog ships with zero-dependency structured JSON logging, optional redacted error webhooks, and authenticated health diagnostics.

---

## 1. Uptime Monitoring (`/api/health`)

- **Public check (safe for UptimeRobot / Better Stack / Pingdom):**
  ```http
  GET https://<your-domain>/api/health
  ```
  Returns minimal `{ "ok": true, "service": "inboxhog", "timestamp": "..." }` in production so config posture is never leaked.

- **Authenticated readiness check (recommended for CI / internal monitors):**
  Set `HEALTH_CHECK_TOKEN=$(openssl rand -hex 24)` and send:
  ```http
  GET https://<your-domain>/api/health
  Authorization: Bearer <HEALTH_CHECK_TOKEN>
  ```
  Returns boolean readiness across Supabase, Meta, QStash, R2, AI providers, Dodo, and Resend (never secret values).

- **Webhook reachability check:**
  Monitor `GET https://<your-domain>/api/webhooks/meta?hub.mode=subscribe&hub.verify_token=<token>&hub.challenge=ping` expecting HTTP `200` and body `ping`.

---

## 2. Structured JSON Logging & Redaction

Server errors routed through `apps/web/src/lib/logger.ts` emit single-line JSON to stdout/stderr:

```json
{"ts":"2026-12-23T16:47:49.000Z","level":"error","service":"inboxhog","event":"webhook.meta.enqueue_failed","meta":{"eventType":"comment"}}
```

Keys matching `token`, `secret`, `password`, `authorization`, `cookie`, `api_key`, or `*enc` are automatically redacted to `[REDACTED]`.

---

## 3. Optional Error Webhook Alerts

To forward errors to Slack, Discord, PagerDuty, or a custom Sentry/incident relay:
1. Set `ERROR_MONITOR_WEBHOOK_URL` to a public **HTTPS** endpoint (localhost and private IPs are blocked via `isSafeOutboundWebhookUrl`).
2. Only redacted JSON payloads are sent with a strict `3s` timeout; alert failures never crash application requests.

---

## 4. Queue & Rate-Limit Operations

- **Upstash QStash Dead-Letter Queue (DLQ):** Check QStash Console → **DLQ** weekly for exhausted Reel publishes or webhook worker retries.
- **In-Memory Rate Limits:** Built-in sliding-window limiters protect `/api/webhooks/meta` (`300/min`), `/api/webhooks/dodo` (`120/min`), `/oauth/register` (`10/15m`), `/oauth/token` (`60/5m`), `/api/oauth/approve` (`30/5m`), `/api/mcp` (`120/min`), and `/api/v1/*` (`120/min`). For multi-region/high-scale deployments, put Cloudflare WAF or Upstash Redis rate limiting in front.
- **Token Refresh Cron:** Schedule a daily request to `POST https://<your-domain>/api/cron/refresh-tokens` with `Authorization: Bearer <CRON_SECRET>` if using legacy 60-day Instagram tokens.
