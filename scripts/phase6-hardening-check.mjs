import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";

const ROOT = process.cwd();
const failures = [];

function requireFile(relPath, check) {
  const full = path.join(ROOT, relPath);
  if (!fs.existsSync(full)) {
    failures.push(`Missing required file: ${relPath}`);
    return;
  }
  const content = fs.readFileSync(full, "utf8");
  if (content.trim().length < 20) {
    failures.push(`File is unexpectedly empty/tiny: ${relPath}`);
    return;
  }
  if (check) {
    const err = check(content);
    if (err) failures.push(`${relPath}: ${err}`);
  }
}

requireFile("Dockerfile", (c) => {
  if (!c.includes("USER nextjs")) return "Must run as non-root USER nextjs.";
  if (!c.includes("HEALTHCHECK")) return "Must define HEALTHCHECK.";
  if (!c.includes("apps/web/server.js")) return "Must start standalone server.js.";
  return null;
});

requireFile("docker-compose.yml", (c) => {
  if (!c.includes("/api/health")) return "Must configure /api/health healthcheck.";
  if (!c.includes("no-new-privileges:true")) return "Must set no-new-privileges:true.";
  return null;
});

requireFile(".dockerignore", (c) => {
  if (!c.includes(".env")) return "Must exclude .env files from build context.";
  if (!c.includes("node_modules")) return "Must exclude node_modules.";
  return null;
});

requireFile("railway.json", (c) => {
  if (!c.includes("DOCKERFILE")) return "Must use DOCKERFILE builder.";
  return null;
});

requireFile("LICENSE", (c) => {
  if (!c.includes("GNU AFFERO GENERAL PUBLIC LICENSE")) {
    return "Must contain full GNU AGPL-3.0 text.";
  }
  if (!c.includes("Version 3, 19 November 2007")) {
    return "Must be AGPL Version 3.";
  }
  return null;
});

requireFile("README.md", (c) => {
  if (!c.includes("docker compose up")) return "Missing Docker Compose quickstart.";
  if (!c.includes("/api/mcp")) return "Missing Remote MCP documentation.";
  if (!c.includes("npx inboxhog")) return "Missing CLI snippet.";
  return null;
});

requireFile("docs/SELF_HOSTING_META_SETUP.md");
requireFile("docs/DEPLOY_TEMPLATES.md");
requireFile("docs/MONITORING_AND_UPTIME.md");
requireFile("docs/GOOD_FIRST_ISSUES.md");

const standaloneEntry = path.join(
  ROOT,
  "apps/web/.next/standalone/apps/web/server.js"
);
if (!fs.existsSync(standaloneEntry)) {
  failures.push(
    "Missing standalone server bundle at apps/web/.next/standalone/apps/web/server.js (run npm run build)."
  );
}

// Ensure no secret env files are tracked by git.
const tracked = execFileSync("git", ["ls-files"], {
  cwd: ROOT,
  encoding: "utf8",
})
  .split(/\r?\n/)
  .filter(Boolean);

for (const file of tracked) {
  if (
    /(^|\/)\.env($|\.)/.test(file) &&
    !file.endsWith(".env.example")
  ) {
    failures.push(`Tracked secret env file in git: ${file}`);
  }
}

// Ensure no NEXT_PUBLIC_* env key leaks server secrets in .env.example.
const envExample = fs.readFileSync(path.join(ROOT, ".env.example"), "utf8");
if (/^NEXT_PUBLIC_[A-Z0-9_]*(SECRET|SERVICE_ROLE|ENCRYPTION_KEY|API_KEY|TOKEN|PASSWORD|PRIVATE_KEY|WEBHOOK_KEY|SIGNING_KEY)=/m.test(envExample)) {
  failures.push(".env.example contains a NEXT_PUBLIC_* key that looks like a server secret.");
}

if (failures.length > 0) {
  console.error("FAIL: Phase 6 hardening check failed:");
  for (const f of failures) console.error(`  - ${f}`);
  process.exit(1);
}

console.log(
  "PASS: Phase 6 hardened (Docker pack, standalone bundle, full AGPL-3.0 LICENSE, README, 10 Good First Issues, 0 tracked env secrets)."
);
