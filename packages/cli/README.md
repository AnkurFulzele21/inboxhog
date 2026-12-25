# inboxhog

Agent-first CLI for [InboxHog](https://inboxhog.com) — schedule Instagram Reels, manage Comment-to-DM & AI Closer automations, reply in your inbox, and export leads directly from your terminal or coding agent.

## Quick start

```bash
npx inboxhog login
npx inboxhog whoami
npx inboxhog stats:daily
```

Tokens are acquired via browser OAuth 2.1 + PKCE and stored locally at `~/.inboxhog/credentials.json` (`0600` permissions). Pass `--json` on any command for machine-readable agent output.

## Commands

| Command | Description |
| --- | --- |
| `login [--url https://inboxhog.com]` | Browser OAuth 2.1 + PKCE sign-in |
| `whoami [--json]` | Inspect active workspace URL, scopes, and expiry (never prints tokens) |
| `logout [--json]` | Remove local credentials |
| `playbooks:list [--json]` | List automations (alias: `automations:list`) |
| `playbooks:create --keyword <WORD> --offer <url> [--name "..."] [--mode draft_approve\|auto_send]` | Create an automation (alias: `automations:create`) |
| `reels:schedule --video <path.mp4> --at <ISO8601-with-tz> [--caption "..."] [--playbook <id>]` | Upload MP4 (≤100 MB) and schedule an Instagram Reel (`--at` requires timezone offset, e.g. `2026-12-30T15:00:00Z`) |
| `inbox:list [--status all\|pending_drafts\|unread\|paused] [--conversation <id>]` | List live Instagram DM threads & AI drafts, or inspect one thread |
| `inbox:reply --conversation <id> (--approve \| --text "...")` | Approve an AI draft or send a manual DM |
| `leads:export [--intent hot\|warm\|cold] [--format json\|csv]` | Export captured handles & emails |
| `stats:daily [--json]` | Daily inbound, DM, lead, and publish outcome metrics |

## Remote MCP Server

Connect Claude, Cursor, Windsurf, or Antigravity directly to InboxHog's hosted Streamable HTTP MCP endpoint:

- **Server URL:** `https://inboxhog.com/api/mcp`
- **Auth:** OAuth 2.1 + PKCE (auto-discovered via RFC 9728 / RFC 8414) or a revocable static API key (`ih_live_...`) via `X-API-Key` / `Authorization: Bearer`.

## License

`AGPL-3.0-only` — see https://github.com/AnkurFulzele21/inboxhog
