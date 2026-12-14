# InboxHog

**The Open-Source, Agent-First ManyChat + Reel Publisher for Instagram.**  
Schedule Reels, catch every comment & DM, qualify leads with AI, and close calls or sales via a clean Web UI, 1-line CLI (`npx inboxhog`), or ChatGPT/Claude MCP.

Cloud (`inboxhog.com`) · Quick Start · Skill (`SKILL.md`) · Roadmap

---

## Monorepo Map

| Path | Package | Purpose |
|---|---|---|
| `apps/web` | `@inboxhog/web` | Next.js 16 Dashboard, Meta Webhooks, QStash Workers, OAuth 2.1 + `/api/mcp` |
| `packages/shared` | `@inboxhog/shared` | Multi-channel Zod schemas, AES-256-GCM vault, Meta HMAC & AI link guardrails |
| `packages/cli` | `inboxhog` | Thin 1-line npm OAuth CLI (`npx inboxhog login`) |
| `skills/inboxhog` | `SKILL.md` | Installable workflow skill for OpenClaw, Claude Code, Cursor & Antigravity |

---

## Quick Start

1. Copy `.env.example` to `.env` and fill in your keys (`openssl rand -hex 32` for `TOKEN_ENCRYPTION_KEY`).
2. Install dependencies:
   ```bash
   npm install
   ```
3. Run tests, typecheck, and dev server:
   ```bash
   npm run test
   npm run typecheck
   npm run dev
   ```
4. Inspect the agent CLI:
   ```bash
   node packages/cli/dist/index.js --help
   ```

---

## License

GNU Affero General Public License v3.0 (`AGPL-3.0`). Self-host freely; if you modify and host a competing SaaS, keep your improvements open source.
