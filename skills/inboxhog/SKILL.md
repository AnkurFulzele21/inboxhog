---
name: inboxhog
description: Schedule Instagram Reels, attach Comment-to-DM AI Closer playbooks, review draft DMs, and export captured leads using the 1-line inboxhog CLI.
---

# InboxHog Agent Workflow Skill

Use the `npx inboxhog` CLI instead of crafting raw HTTP JSON requests.
Never paste or request raw API tokens inside chat — authenticate once with browser OAuth (`npx inboxhog login`).

## Core Daily Outcome Workflow

1. **Discover available commands & flags:**
   ```bash
   npx inboxhog --help
   ```
2. **Review yesterday's Reel-to-Lead outcomes:**
   ```bash
   npx inboxhog stats:daily --json
   ```
3. **Check pending AI DM drafts awaiting founder approval:**
   ```bash
   npx inboxhog inbox:list --status pending_drafts --json
   ```
4. **Approve a safe draft or reply inside the 24h Meta window:**
   ```bash
   npx inboxhog inbox:reply --conversation <conversation_id> --approve
   ```
5. **Create a 3-field Playbook and pre-attach it to a scheduled Reel:**
   ```bash
   npx inboxhog playbooks:create --keyword VIBE --offer "https://inboxhog.com" --mode draft_approve
   npx inboxhog reels:schedule --video ./reel.mp4 --caption "Comment VIBE below" --at "2026-12-20T14:00:00Z" --playbook <playbook_id>
   ```
6. **Export qualified leads:**
   ```bash
   npx inboxhog leads:export --intent hot --format json
   ```

## Safety Rules
- Only share URLs explicitly approved inside the Playbook's whitelist.
- Start new offers in `--mode draft_approve` before enabling `--mode auto_send`.
