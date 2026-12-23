#!/usr/bin/env node
/**
 * Phase 5 verification check:
 * - Confirms CLI builds and all 7 commands report status "ready"
 * - Confirms per-command --help works
 * - Confirms OAuth PKCE S256 & SSRF blocking across loopback/metadata/private/IPv6-mapped ranges
 * - Confirms SKILL.md stays under 120 lines
 */
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, "..");

async function main() {
  const cliEntry = path.join(rootDir, "packages", "cli", "dist", "index.js");
  assert.ok(fs.existsSync(cliEntry), "CLI dist/index.js missing — run npm run build.");

  const helpOut = execFileSync(process.execPath, [cliEntry, "--help", "--json"], {
    encoding: "utf8",
  });
  const helpJson = JSON.parse(helpOut);
  assert.equal(helpJson.name, "inboxhog");
  assert.equal(helpJson.commands.length, 7, "Expected 7 CLI commands.");

  for (const cmd of helpJson.commands) {
    assert.equal(cmd.status, "ready", `Command ${cmd.name} must be status=ready`);
    const cmdHelp = execFileSync(
      process.execPath,
      [cliEntry, cmd.name, "--help", "--json"],
      { encoding: "utf8" }
    );
    const parsed = JSON.parse(cmdHelp);
    assert.equal(parsed.ok, true);
    assert.equal(parsed.name, cmd.name);
  }

  // Import built shared OAuth helpers
  const shared = await import(
    path.join(rootDir, "packages", "shared", "dist", "index.js")
  );
  const verifier = "dBjftJeZ4CVP-mB92K27uhbUJU1p1r_wW1gFWFOEjXk";
  const challenge = shared.computePkceS256Challenge(verifier);
  assert.equal(shared.verifyPkceS256(verifier, challenge), true);
  assert.equal(shared.verifyPkceS256(verifier + "Z", challenge), false);

  const ssrfTargets = [
    "http://127.0.0.1:8080/mcp",
    "https://127.0.0.1/api/mcp",
    "https://169.254.169.254/latest/meta-data",
    "https://10.0.0.1/api/mcp",
    "https://192.168.1.1/api/mcp",
    "https://[::1]/api/mcp",
    "https://[::ffff:7f00:1]/api/mcp",
    "https://localhost/api/mcp",
  ];
  for (const bad of ssrfTargets) {
    assert.equal(
      shared.isSafeOutboundWebhookUrl(bad),
      false,
      `SSRF target must be rejected: ${bad}`
    );
  }
  assert.equal(
    shared.isSafeOutboundWebhookUrl("https://hog.example.com"),
    true
  );

  // Verify SKILL.md is concise (< 120 lines)
  const skillText = fs.readFileSync(
    path.join(rootDir, "skills", "inboxhog", "SKILL.md"),
    "utf8"
  );
  const skillLines = skillText.split(/\r?\n/).length;
  assert.ok(skillLines < 120, `SKILL.md too long (${skillLines} lines; max 119).`);

  console.log(
    `PASS: Phase 5 verified (7/7 CLI commands ready, PKCE S256 OK, ${ssrfTargets.length}/${ssrfTargets.length} SSRF targets blocked, SKILL.md=${skillLines} lines).`
  );
}

main().catch((err) => {
  console.error("FAIL:", err instanceof Error ? err.message : String(err));
  process.exit(1);
});

