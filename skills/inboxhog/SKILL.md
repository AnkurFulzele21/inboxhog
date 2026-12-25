---
name: inboxhog
description: Schedule Instagram Reels, manage Comment-to-DM AI Closer playbooks, review draft DMs, and export captured leads using the npx inboxhog CLI or Remote MCP server.
---

# InboxHog Agent Workflow Skill

Use the `npx inboxhog` CLI (or the Remote MCP endpoint `/api/mcp`) instead of crafting raw HTTP requests.
Never paste or request raw API tokens in chat — authenticate once via browser OAuth 2.1 + PKCE (`npx inboxhog login`). Credentials stay inside `~/.inboxhog/credentials.json` (`0600`).

## Local CLI Workflow (Claude Code, Cursor, OpenClaw, Codex)

1. **Authenticate once (Cloud or self-hosted):**
   ```bash
   npx inboxhog login
   # or self-hosted: npx inboxhog login --url https://hog.yourdomain.com
   ```
2. **Discover available commands & flags:**
   ```bash
   npx inboxhog --help
   npx inboxhog reels:schedule --help
   ```
3. **Check daily Reel-to-Lead outcomes:**
   ```bash
   npx inboxhog stats:daily --json
   ```
4. **Review pending AI DM drafts:**
   ```bash
   npx inboxhog inbox:list --status pending_drafts --json
   ```
5. **Approve a draft or reply inside the 24h Meta window (7d for comments):**
   ```bash
   npx inboxhog inbox:reply --conversation <conversation_id> --approve --json
   npx inboxhog inbox:reply --conversation <conversation_id> --text "Happy to help!" --json
   ```
6. **Create a 3-field Playbook and schedule a Reel with it attached:**
   ```bash
   npx inboxhog playbooks:create --keyword GUIDE --offer "https://inboxhog.com" --mode draft_approve --json
   npx inboxhog reels:schedule --video ./reel.mp4 --caption "Comment GUIDE below" --at "2026-12-25T14:00:00Z" --playbook <playbook_id> --json
   ```
7. **Export qualified leads:**
   ```bash
   npx inboxhog leads:export --intent hot --format json
   npx inboxhog leads:export --intent warm --format csv
   ```

## Remote MCP Server (ChatGPT, Claude Web, Perplexity)

Point any OAuth 2.1-capable MCP client to:
`https://inboxhog.com/api/mcp`

Available tools (8):
- `list_playbooks`
- `create_or_update_playbook`
- `presign_media_upload`
- `schedule_instagram_reel`
- `list_inbox_conversations`
- `approve_or_send_dm`
- `list_leads`
- `get_daily_lead_report`

During OAuth consent, choose **Connect InboxHog Cloud** or **Use my self-hosted instance** to relay calls through the encrypted Cloud MCP Proxy.

## Safety Rules
- Only share URLs explicitly approved in the Playbook's `approvedLinks`.
- Start new offers in `--mode draft_approve` before switching to `--mode auto_send`.
- Manual replies automatically pause AI for that thread so humans stay in control.
