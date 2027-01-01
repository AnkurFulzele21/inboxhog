# InboxHog for Hermes Agent

Schedule Instagram Reels, create Comment-to-DM playbooks, review and approve AI-drafted DMs inside Meta's 24-hour window, inspect daily Reel-to-Lead analytics, and export qualified leads using InboxHog's hosted Streamable HTTP MCP server.

This directory is a **config-only Portable Agent Plugins v1 package** (`plugin.json`, `mcp.json`, and `skills/inboxhog/SKILL.md`). No local code is loaded or executed by Hermes.

## Install

```bash
hermes plugins install inboxhog
```

## OAuth Configuration (Required for Hermes 0.23+)

InboxHog authenticates with **OAuth 2.1 + PKCE**. Because Portable Agent Plugins `mcp.json` cannot declare OAuth directly yet, add this block to `~/.hermes/config.yaml`:

```yaml
mcp_servers:
  inboxhog:
    url: "https://inboxhog.com/api/mcp"
    auth: oauth
    trust: untrusted
```

> **Important:** Keep `trust: untrusted` in your `config.yaml` entry, because a `config.yaml` entry replaces the package's default trust setting. Keeping it `untrusted` ensures Hermes asks for confirmation before every tool call and refuses unattended outbound actions.

Then sign in using Hermes's native OAuth flow:

```bash
hermes mcp login inboxhog
```

During OAuth consent, you can connect either **InboxHog Cloud** or your own **self-hosted AGPL-3.0 InboxHog instance** (via the encrypted Cloud MCP Proxy).

## Available MCP Tools (8)

| Tool | Required Scope | Purpose |
|---|---|---|
| `list_playbooks` | `playbooks:write` or `inbox:read` | List Comment-to-DM automations |
| `create_or_update_playbook` | `playbooks:write` | Create or update a Comment-to-DM automation |
| `presign_media_upload` | `reels:write` | Presign an MP4 upload (max 100 MB) |
| `schedule_instagram_reel` | `reels:write` | Schedule a Reel using the uploaded `objectKey` |
| `list_inbox_conversations` | `inbox:read` | List inbox threads and pending AI drafts |
| `approve_or_send_dm` | `inbox:write` | Approve/edit pending draft or send a manual DM |
| `list_leads` | `leads:read` | Search or filter captured contacts |
| `get_daily_lead_report` | `stats:read` | Inspect 24h Reel-to-Lead outcomes and account health |

All tools require the `mcp:tools` scope alongside their tool-specific scope and enforce strict Zod schemas (`additionalProperties: false`).

## Disclosure

- **Config-only package:** Ships `plugin.json`, `mcp.json`, `skills/inboxhog/SKILL.md`, and this `README.md` only. No Python code, hooks, middleware, binaries, or self-updaters are included.
- **Network calls & third-party access:** Connects over Streamable HTTP to `https://inboxhog.com/api/mcp` (operated by Buildkar Media / Ankur Fulzele), which interacts with your authorized Instagram Professional account via Meta's Instagram Graph API (or relays to your self-hosted AGPL-3.0 InboxHog server if selected during OAuth consent).
- **Runtime remote toolset:** The remote MCP server serves its 8-tool schema at runtime outside this pinned commit SHA.
- **Pricing & self-hosting:** InboxHog Cloud includes a 7-day no-card free trial before requiring a paid plan (Starter, Pro, or Agency). Self-hosting via Docker is free under GNU AGPL-3.0.
- **Credentials & telemetry:** OAuth tokens are managed exclusively by Hermes via `hermes mcp login inboxhog`. This plugin package contains no telemetry.
- **Affiliation:** Independent open-source tool, not affiliated with Meta Platforms, Inc. or Instagram.

## Links

- Documentation: [https://inboxhog.com/docs](https://inboxhog.com/docs)
- MCP Overview: [https://inboxhog.com/mcp](https://inboxhog.com/mcp)
- Source Code: [https://github.com/AnkurFulzele21/inboxhog](https://github.com/AnkurFulzele21/inboxhog)
- Privacy Policy: [https://inboxhog.com/privacy](https://inboxhog.com/privacy)
- Support: [support@inboxhog.com](mailto:support@inboxhog.com)
