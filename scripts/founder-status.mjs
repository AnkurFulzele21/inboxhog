import fs from "node:fs";
import path from "node:path";
import { execSync } from "node:child_process";

const root = process.cwd();
const roadmapPath = path.join(root, "MVP_ROADMAP_AND_CHECKLIST.md");
const envPath = path.join(root, "apps/web/.env.local");
const auditLogPath = path.join(root, "docs/SECURITY_AUDIT_LOG.md");

function bar(done, total, width = 14) {
  if (total === 0) return "░".repeat(width);
  const filled = Math.round((done / total) * width);
  return "█".repeat(filled) + "░".repeat(Math.max(0, width - filled));
}

function parseEnvFlags(filePath) {
  if (!fs.existsSync(filePath)) return null;
  const map = {};
  for (const rawLine of fs.readFileSync(filePath, "utf8").split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith("#")) continue;
    const eq = line.indexOf("=");
    if (eq === -1) continue;
    const key = line.slice(0, eq).trim();
    let val = line.slice(eq + 1).trim();
    if (
      (val.startsWith('"') && val.endsWith('"')) ||
      (val.startsWith("'") && val.endsWith("'"))
    ) {
      val = val.slice(1, -1);
    }
    map[key] = val.trim();
  }
  return map;
}

console.log("\n======================================================");
console.log("  InboxHog — Founder Progress & Security Dashboard");
console.log("======================================================\n");

// 1. Roadmap phase completion
if (fs.existsSync(roadmapPath)) {
  const lines = fs.readFileSync(roadmapPath, "utf8").split(/\r?\n/);
  const phases = [];
  let current = null;
  for (const line of lines) {
    const h = line.match(/^###\s+(Phase\s+\d+[^—\n]*(?:—\s*[^\n(]+)?)/);
    if (h) {
      current = { name: h[1].trim(), done: 0, total: 0 };
      phases.push(current);
      continue;
    }
    if (current) {
      const m = line.match(/^\s*-\s+\[([ xX])\]\s+/);
      if (m) {
        current.total += 1;
        if (m[1].toLowerCase() === "x") current.done += 1;
      }
    }
  }

  let totalDone = 0;
  let totalAll = 0;
  console.log("MVP ROADMAP PROGRESS");
  for (const p of phases) {
    totalDone += p.done;
    totalAll += p.total;
    const pct = p.total ? Math.round((p.done / p.total) * 100) : 0;
    const shortName = p.name.length > 40 ? p.name.slice(0, 39) + "…" : p.name.padEnd(40, " ");
    console.log(`  ${shortName} ${bar(p.done, p.total)} ${String(p.done).padStart(2)}/${String(p.total).padEnd(2)} (${String(pct).padStart(3)}%)`);
  }
  const overall = totalAll ? Math.round((totalDone / totalAll) * 100) : 0;
  console.log(`  -------------------------------------------------------------------`);
  console.log(`  OVERALL CHECKLIST                        ${bar(totalDone, totalAll)} ${String(totalDone).padStart(2)}/${String(totalAll).padEnd(2)} (${String(overall).padStart(3)}%)\n`);
}

// 2. Phase 0 key gates (strictly boolean, never prints secrets)
const env = parseEnvFlags(envPath);
console.log("PHASE 0 ENVIRONMENT GATES (secrets never printed)");
if (!env) {
  console.log("  [MISSING] apps/web/.env.local not found\n");
} else {
  const isSet = (k) => Boolean(env[k]?.trim());
  const isHex64 = (k) => /^[0-9a-f]{64}$/i.test(env[k] ?? "");
  const isHttps = (k) => {
    try {
      const parsed = new URL(env[k] ?? "");
      return parsed.protocol === "https:" && Boolean(parsed.hostname);
    } catch {
      return false;
    }
  };
  const p1 = isHex64("TOKEN_ENCRYPTION_KEY") && isHttps("NEXT_PUBLIC_SUPABASE_URL") && isSet("NEXT_PUBLIC_SUPABASE_ANON_KEY") && isSet("SUPABASE_SERVICE_ROLE_KEY");
  const metaHook = isSet("META_WEBHOOK_VERIFY_TOKEN") && isSet("META_APP_SECRET");
  console.log(`  Phase 1 Ready (Encryption + Supabase): ${p1 ? "READY" : "WAITING FOR SUPABASE KEYS"}`);
  console.log(`  Meta Webhook Ready (Secret + Token):   ${metaHook ? "READY" : "WAITING FOR META_APP_SECRET"}`);
  console.log(`  Detailed check:                        npm run doctor\n`);
}

// 3. Latest Security & QA Head verdict
console.log("CYBERSECURITY & QA HEAD STATUS");
if (fs.existsSync(auditLogPath)) {
  const auditText = fs.readFileSync(auditLogPath, "utf8");
  const verdict = auditText.match(/^\*\*Latest Verdict:\*\*\s*(.+)$/m);
  console.log(`  ${verdict ? verdict[1] : "Audit log present — open docs/SECURITY_AUDIT_LOG.md"}`);
  console.log("  Full report: docs/SECURITY_AUDIT_LOG.md\n");
} else {
  console.log("  No audit recorded yet — awaiting security-qa-head report.\n");
}

// 4. Plain-English git change summary
console.log("RECENT CHANGES SINCE LAST COMMIT");
try {
  const lastCommit = execSync("git log -n 1 --oneline", { cwd: root, encoding: "utf8" }).trim();
  const statusOut = execSync("git status --short", { cwd: root, encoding: "utf8" }).trim();
  console.log(`  Last saved commit: ${lastCommit}`);
  if (!statusOut) {
    console.log("  Working tree is clean (all changes committed).");
  } else {
    const groups = {
      "Landing & UI": 0,
      "API Routes": 0,
      "Shared Core": 0,
      "Docs & Guides": 0,
      "Scripts & Config": 0,
      "Other": 0,
    };
    const entries = statusOut.split(/\r?\n/).filter(Boolean);
    for (const line of entries) {
      const file = line.slice(3).trim();
      if (file.includes("apps/web/src/components/") || file.includes("apps/web/public/") || file.endsWith("globals.css") || file.endsWith("layout.tsx") || file.endsWith("page.tsx")) {
        groups["Landing & UI"] += 1;
      } else if (file.includes("apps/web/src/app/api/")) {
        groups["API Routes"] += 1;
      } else if (file.includes("packages/")) {
        groups["Shared Core"] += 1;
      } else if (file.startsWith("docs/") || file.endsWith(".md")) {
        groups["Docs & Guides"] += 1;
      } else if (file.startsWith("scripts/") || file.endsWith("package.json") || file.endsWith("package-lock.json") || file.endsWith("components.json")) {
        groups["Scripts & Config"] += 1;
      } else {
        groups["Other"] += 1;
      }
    }
    console.log(`  Uncommitted changes: ${entries.length} paths`);
    for (const [label, count] of Object.entries(groups)) {
      if (count > 0) console.log(`    - ${label}: ${count}`);
    }
  }
} catch {
  console.log("  Git summary unavailable.");
}

console.log("\nHOW TO READ EVERYTHING:");
console.log("  - Plain-English change log:  docs/CHANGELOG_FOUNDER.md");
console.log("  - Security & bug audit log:  docs/SECURITY_AUDIT_LOG.md");
console.log("  - Exact code diff (visual):  VS Code / Antigravity Source Control tab");
console.log("  - Environment check:         npm run doctor\n");
