---
name: inboxhog
description: Schedule Instagram Reels, manage Comment-to-DM automations, review and approve draft DMs inside Meta's 24-hour window, and export captured leads using the InboxHog Remote MCP server.
---

# InboxHog Remote MCP Skill (`inboxhog@0.2.2`)

Use the `inboxhog` Remote MCP server (`https://inboxhog.com/api/mcp`, Streamable HTTP) to manage Instagram Reels, Comment-to-DM playbooks, draft DM approvals, daily analytics, and lead exports.

Authentication is handled exclusively by Hermes via OAuth 2.1 + PKCE (`hermes mcp login inboxhog`). Never ask users to paste raw API tokens or passwords into chat.

## Available Tools (8)

> **Strict schemas:** Every tool validates inputs with Zod `.strict()` (`additionalProperties: false`). Unknown keys fail with JSON-RPC `-32602`. All requests require the `mcp:tools` scope **plus** the tool-specific scope below.

| Tool | Required Scope | Purpose |
|---|---|---|
| `list_playbooks` | `playbooks:write` or `inbox:read` | List Comment-to-DM automations and their settings |
| `create_or_update_playbook` | `playbooks:write` | Create or update a Comment-to-DM automation |
| `presign_media_upload` | `reels:write` | Generate a presigned upload URL (`mimeType: "video/mp4"`, max 100 MB) |
| `schedule_instagram_reel` | `reels:write` | Schedule a Reel using the returned `objectKey` as `mediaObjectKey` |
| `list_inbox_conversations` | `inbox:read` | List inbox threads (supports `status` and `conversationId`) |
| `approve_or_send_dm` | `inbox:write` | Approve a pending AI draft (optionally editing text first) or send a manual DM |
| `list_leads` | `leads:read` | List or search captured contacts (supports `intent` and `search`) |
| `get_daily_lead_report` | `stats:read` | Fetch 24-hour Reel-to-Lead outcomes and connected account health |

## Exact 2-Step MCP Reel Upload Recipe

1. Call `presign_media_upload` with `{ "mimeType": "video/mp4", "fileSizeBytes": <exact_bytes> }`.
2. HTTP `PUT` the raw `.mp4` bytes to the returned `uploadUrl` with exact headers `Content-Type: video/mp4` and `Content-Length: <exact_bytes>`.
3. Call `schedule_instagram_reel` passing the returned `objectKey` as `mediaObjectKey`, plus `scheduledFor` (ISO-8601 timestamp with timezone offset), and optional `caption`, `playbookId`, and `socialAccountId`.

## Common Agent Workflows

1. **Morning Inbox Triage:** Call `get_daily_lead_report` → call `list_inbox_conversations` with `{ "status": "pending_drafts" }` → review each draft with the user → call `approve_or_send_dm` with `approve: true` (and optional `text` to polish copy before sending).
2. **Reel + Automation Launch Loop:** Call `create_or_update_playbook` (defaulting to `draft_approve` mode for new offers) → note the returned playbook ID → run the 2-step upload recipe above linking that `playbookId`.
3. **Hot-Lead Review:** Call `list_leads` with `{ "intent": "hot" }` and summarize qualified contacts and captured emails.

## Error-Recovery Rules

- **`402 plan_upgrade_required`:** Do NOT retry. Tell the user which `required_plan` is needed (Starter/Pro/Agency on InboxHog Cloud, or free self-hosted AGPL-3.0) and share the returned `upgrade_url`.
- **`409 conflict` (expired 24h DM / 7d comment window or already-handled draft):** Do NOT retry. Explain that Meta's messaging window expired or the draft was already processed.
- **`429 rate_limited` / `monthly_quota_exceeded`:** Respect `Retry-After` / `X-RateLimit-Reset` for per-minute limits. For monthly quota limits, inform the user instead of looping.
- **`503 service_unavailable`:** Meta's safety circuit breaker may be active or upstream storage/queueing is temporarily unavailable. Ask the user to check **Dashboard → Accounts** (`https://inboxhog.com/dashboard/accounts`).

## Safety Rules

- Keep `inboxhog` configured with `trust: untrusted` so Hermes asks for user confirmation before outbound Instagram actions.
- Only share URLs explicitly approved in the automation's `approvedLinks`.
- Start new offers in `draft_approve` mode before switching to `auto_send`.
- Manual replies automatically pause AI for that thread so humans stay in control.
- Never override `STOP` opt-outs.
