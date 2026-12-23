import fs from "node:fs";
import path from "node:path";

function resolveEnvPath() {
  const flagIdx = process.argv.indexOf("--env-file");
  if (flagIdx !== -1 && process.argv[flagIdx + 1]) {
    return path.resolve(process.cwd(), process.argv[flagIdx + 1]);
  }
  const localWebEnv = path.resolve(process.cwd(), "apps/web/.env.local");
  if (fs.existsSync(localWebEnv)) return localWebEnv;
  return path.resolve(process.cwd(), ".env");
}

const envPath = resolveEnvPath();

function parseEnv(filePath) {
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
    map[key] = val;
  }
  return map;
}

const env = parseEnv(envPath);
if (!env) {
  console.error("MISSING: apps/web/.env.local does not exist.");
  console.error("Copy .env.example to apps/web/.env.local and re-run npm run doctor.");
  process.exit(1);
}

const isSet = (key) => Boolean(env[key]?.trim());
const isHttps = (key) => {
  try {
    const parsed = new URL(env[key]?.trim() ?? "");
    return parsed.protocol === "https:" && Boolean(parsed.hostname);
  } catch {
    return false;
  }
};
const isHttpsOrigin = (key) => {
  try {
    const parsed = new URL(env[key]?.trim() ?? "");
    return (
      parsed.protocol === "https:" &&
      Boolean(parsed.hostname) &&
      parsed.pathname === "/" &&
      !parsed.search &&
      !parsed.hash
    );
  } catch {
    return false;
  }
};
const isHex64 = (key) => /^[0-9a-f]{64}$/i.test(env[key]?.trim() ?? "");

const GROUPS = [
  {
    name: "Core Encryption & App",
    checks: [
      { key: "NEXT_PUBLIC_APP_URL", ok: isSet("NEXT_PUBLIC_APP_URL") },
      { key: "TOKEN_ENCRYPTION_KEY (64-char hex)", ok: isHex64("TOKEN_ENCRYPTION_KEY") },
    ],
  },
  {
    name: "Supabase (Unlocks Phase 1)",
    checks: [
      { key: "NEXT_PUBLIC_SUPABASE_URL (https://<ref>.supabase.co, no path)", ok: isHttpsOrigin("NEXT_PUBLIC_SUPABASE_URL") },
      { key: "NEXT_PUBLIC_SUPABASE_ANON_KEY", ok: isSet("NEXT_PUBLIC_SUPABASE_ANON_KEY") },
      { key: "SUPABASE_SERVICE_ROLE_KEY", ok: isSet("SUPABASE_SERVICE_ROLE_KEY") },
    ],
  },
  {
    name: "Meta Developer App (Development Mode)",
    checks: [
      { key: "META_APP_ID", ok: isSet("META_APP_ID") },
      { key: "META_APP_SECRET", ok: isSet("META_APP_SECRET") },
      { key: "META_WEBHOOK_VERIFY_TOKEN", ok: isSet("META_WEBHOOK_VERIFY_TOKEN") },
    ],
  },
  {
    name: "Upstash QStash (Phase 2/3 Queues)",
    checks: [
      { key: "QSTASH_TOKEN", ok: isSet("QSTASH_TOKEN") },
      { key: "QSTASH_CURRENT_SIGNING_KEY", ok: isSet("QSTASH_CURRENT_SIGNING_KEY") },
      { key: "QSTASH_NEXT_SIGNING_KEY", ok: isSet("QSTASH_NEXT_SIGNING_KEY") },
    ],
  },
  {
    name: "Cloudflare R2 (Phase 3 Reel Storage)",
    checks: [
      { key: "R2_ACCOUNT_ID", ok: isSet("R2_ACCOUNT_ID") },
      { key: "R2_ACCESS_KEY_ID", ok: isSet("R2_ACCESS_KEY_ID") },
      { key: "R2_SECRET_ACCESS_KEY", ok: isSet("R2_SECRET_ACCESS_KEY") },
      { key: "R2_BUCKET_NAME", ok: isSet("R2_BUCKET_NAME") },
      { key: "R2_PUBLIC_URL (https://)", ok: isHttps("R2_PUBLIC_URL") },
    ],
  },
  {
    name: "AI Provider (At least 1 required)",
    anyOf: true,
    checks: [
      { key: "OPENAI_API_KEY", ok: isSet("OPENAI_API_KEY") },
      { key: "ANTHROPIC_API_KEY", ok: isSet("ANTHROPIC_API_KEY") },
      { key: "GEMINI_API_KEY", ok: isSet("GEMINI_API_KEY") },
    ],
  },
  {
    name: "Dodo Payments (test_mode)",
    checks: [
      { key: "DODO_PAYMENTS_API_KEY", ok: isSet("DODO_PAYMENTS_API_KEY") },
      { key: "DODO_PAYMENTS_WEBHOOK_KEY", ok: isSet("DODO_PAYMENTS_WEBHOOK_KEY") },
      { key: "DODO_PAYMENTS_ENVIRONMENT", ok: isSet("DODO_PAYMENTS_ENVIRONMENT") },
    ],
  },
  {
    name: "Resend (Email Alerts)",
    checks: [
      { key: "RESEND_API_KEY", ok: isSet("RESEND_API_KEY") },
      { key: "RESEND_FROM_EMAIL", ok: isSet("RESEND_FROM_EMAIL") },
    ],
  },
];

console.log("\nInboxHog Phase 0 Environment Doctor (values never printed)\n");

let allReady = true;
for (const group of GROUPS) {
  const groupOk = group.anyOf
    ? group.checks.some((c) => c.ok)
    : group.checks.every((c) => c.ok);
  if (!groupOk) allReady = false;
  console.log(`[${groupOk ? "READY" : "TODO "}] ${group.name}`);
  for (const c of group.checks) {
    console.log(`   ${c.ok ? "✓" : "○"} ${c.key}`);
  }
}

const phase1Ready =
  isHex64("TOKEN_ENCRYPTION_KEY") &&
  isHttpsOrigin("NEXT_PUBLIC_SUPABASE_URL") &&
  isSet("NEXT_PUBLIC_SUPABASE_ANON_KEY") &&
  isSet("SUPABASE_SERVICE_ROLE_KEY");

const webhookReady = isSet("META_WEBHOOK_VERIFY_TOKEN") && isSet("META_APP_SECRET");

console.log("\nGates:");
console.log(`  Phase 1 Ready (Encryption + Supabase): ${phase1Ready ? "YES" : "NO — add Supabase keys to unlock Phase 1"}`);
console.log(`  Meta Webhook Ready (Secret + Token):   ${webhookReady ? "YES" : "NO — add META_APP_SECRET"}`);
console.log(`  Full MVP Keys Ready:                   ${allReady ? "YES" : "NO — fill remaining TODO items above"}\n`);
console.log("Setup walkthrough: docs/PHASE_0_SETUP_GUIDE.md");
