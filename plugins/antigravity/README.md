# InboxHog Plugin for Google Antigravity

Official **InboxHog** plugin bundle for **Google Antigravity**, combining:

- **Remote MCP Server (`https://inboxhog.com/api/mcp`)** — Streamable HTTP with OAuth 2.1 + PKCE (`8` strict-schema tools for Reels, Comment-to-DM playbooks, AI DM drafts, inbox threads, leads, and daily reports).
- **Workflow Skill (`skills/inboxhog/SKILL.md`)** — Best-practice recipes for safe `draft_approve` automations, 2-step MP4 Reel uploads, lead exports, and error recovery.

## Install Locally

```bash
git clone https://github.com/AnkurFulzele21/inboxhog.git
agy plugin install ./inboxhog/plugins/antigravity
```

Authenticate through the browser OAuth 2.1 consent screen when prompted — no API keys are pasted into chat or stored in this repository.

## Available MCP Tools (8)

- `list_playbooks`
- `create_or_update_playbook`
- `presign_media_upload`
- `schedule_instagram_reel`
- `list_inbox_conversations`
- `approve_or_send_dm`
- `list_leads`
- `get_daily_lead_report`

## Links

- Documentation: https://inboxhog.com/docs
- Official MCP Registry: `com.inboxhog/inboxhog@0.2.2`
- Support: support@inboxhog.com
- Privacy Policy: https://inboxhog.com/privacy
