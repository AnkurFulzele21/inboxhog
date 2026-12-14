#!/usr/bin/env node

const VERSION = "0.1.0";

interface CommandDef {
  name: string;
  usage: string;
  summary: string;
  status: "scaffolded" | "ready";
}

const COMMANDS: readonly CommandDef[] = [
  {
    name: "login",
    usage: "inboxhog login [--url https://inboxhog.com]",
    summary:
      "Authenticate via browser OAuth PKCE so API tokens stay outside LLM chat context.",
    status: "scaffolded",
  },
  {
    name: "reels:schedule",
    usage:
      'inboxhog reels:schedule --video <path> --caption "<text>" --at <ISO8601> [--playbook <id>]',
    summary:
      "Upload a Reel to Cloudflare R2 and schedule publishing with an optional pre-attached Playbook.",
    status: "scaffolded",
  },
  {
    name: "playbooks:create",
    usage:
      'inboxhog playbooks:create --keyword <WORD> --offer <url> [--mode draft_approve|auto_send]',
    summary:
      "Create a 3-field Comment-to-DM & AI Closer playbook without flowchart boilerplate.",
    status: "scaffolded",
  },
  {
    name: "inbox:list",
    usage: "inboxhog inbox:list [--status pending_drafts|open|qualified]",
    summary: "List live Instagram DM threads and pending AI drafts.",
    status: "scaffolded",
  },
  {
    name: "inbox:reply",
    usage:
      'inboxhog inbox:reply --conversation <id> (--approve | --text "<message>")',
    summary: "Approve a pending AI draft or send a manual DM within the 24h Meta window.",
    status: "scaffolded",
  },
  {
    name: "leads:export",
    usage: "inboxhog leads:export [--intent hot|warm|cold] [--format json|csv]",
    summary: "Export captured Instagram leads and extracted emails.",
    status: "scaffolded",
  },
  {
    name: "stats:daily",
    usage: "inboxhog stats:daily [--json]",
    summary:
      "Fetch daily outcome metrics: comments caught, DMs opened, emails captured, hot leads.",
    status: "scaffolded",
  },
];

function printHelp(asJson: boolean): void {
  if (asJson) {
    console.log(
      JSON.stringify(
        {
          name: "inboxhog",
          version: VERSION,
          description:
            "Open-source, agent-first CLI for InboxHog (Instagram Reel scheduling + AI DM closer).",
          commands: COMMANDS,
        },
        null,
        2
      )
    );
    return;
  }

  console.log(`inboxhog v${VERSION} — Agent-First Instagram Growth CLI\n`);
  console.log("Usage:");
  console.log("  npx inboxhog <command> [options]\n");
  console.log("Commands:");
  for (const cmd of COMMANDS) {
    console.log(`  ${cmd.name.padEnd(18)} ${cmd.summary}`);
    console.log(`  ${"".padEnd(18)} Usage: ${cmd.usage}`);
  }
  console.log("\nGlobal Flags:");
  console.log("  --help, -h         Show command help");
  console.log("  --version, -v      Print CLI version");
  console.log("  --json             Output machine-readable JSON for AI agents");
}

function main(): void {
  const args = process.argv.slice(2);
  const asJson = args.includes("--json");
  const positional = args.filter((arg) => !arg.startsWith("-"));
  const commandName = positional[0];

  if (args.includes("--version") || args.includes("-v")) {
    console.log(asJson ? JSON.stringify({ version: VERSION }) : VERSION);
    return;
  }

  if (args.length === 0 || args.includes("--help") || args.includes("-h")) {
    printHelp(asJson);
    return;
  }

  const matched = COMMANDS.find((cmd) => cmd.name === commandName);
  if (!matched) {
    const errPayload = {
      ok: false,
      error: `Unknown command "${commandName}". Run "inboxhog --help" to inspect supported commands.`,
    };
    console.error(
      asJson ? JSON.stringify(errPayload, null, 2) : errPayload.error
    );
    process.exitCode = 1;
    return;
  }

  const output = {
    ok: true,
    command: matched.name,
    status: matched.status,
    usage: matched.usage,
    note: "Day 1 CLI command interface ready; live OAuth PKCE & Cloud API endpoints ship in Week 3 (Days 15-16).",
  };

  console.log(
    asJson
      ? JSON.stringify(output, null, 2)
      : `[inboxhog] ${matched.name} (${matched.status}): ${output.note}\nUsage: ${matched.usage}`
  );
}

main();
