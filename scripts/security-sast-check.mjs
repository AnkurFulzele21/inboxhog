import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";

const ROOT = process.cwd();
const SCAN_ROOTS = [
  path.join(ROOT, "apps/web/src"),
  path.join(ROOT, "packages/shared/src"),
  path.join(ROOT, "packages/cli/src"),
];

const IGNORE_RE = /(\.test\.[tj]sx?$|[\\/]node_modules[\\/]|[\\/]dist[\\/])/;

const RULES = [
  {
    id: "inboxhog-no-service-role-in-client",
    severity: "ERROR",
    applies: (_rel, text) => /^\s*["']use client["']/m.test(text),
    regex: /\b(SUPABASE_SERVICE_ROLE_KEY|createSupabaseAdminClient)\b/g,
    message: "Client component references service-role Supabase key or admin client.",
  },
  {
    id: "inboxhog-no-client-shared-barrel",
    severity: "ERROR",
    applies: (_rel, text) => /^\s*["']use client["']/m.test(text),
    regex: /^import\s+(?!type\b).*?from\s+["']@inboxhog\/shared["']/gm,
    message: "Client component value-imports @inboxhog/shared barrel (pulls in Node built-ins).",
  },
  {
    id: "inboxhog-no-encrypted-secrets-in-dashboard-rsc",
    severity: "ERROR",
    applies: (rel) =>
      rel.startsWith("apps/web/src/app/dashboard/") ||
      rel.startsWith("apps/web/src/components/dashboard/"),
    regex: /\b(access_token_enc|byo_llm_key_enc|webhook_secret_enc)\b/g,
    message: "Dashboard UI file references an encrypted secret column.",
  },
  {
    id: "inboxhog-no-dangerous-html-or-eval",
    severity: "ERROR",
    applies: () => true,
    regex: /\b(dangerouslySetInnerHTML|innerHTML|document\.write|eval\s*\(|new\s+Function\s*\()/g,
    isAllowlisted: (text, match) => {
      if (match[0] !== "dangerouslySetInnerHTML") return false;
      const start = Math.max(0, match.index - 160);
      const end = Math.min(text.length, match.index + 160);
      const snippet = text.slice(start, end);
      return (
        /type=["']application\/ld\+json["']/.test(snippet) &&
        /dangerouslySetInnerHTML=\{\{\s*__html:\s*serializeJsonLd\(/.test(snippet)
      );
    },
    message: "Forbidden XSS/injection sink detected.",
  },
  {
    id: "inboxhog-no-raw-signature-equality",
    severity: "ERROR",
    applies: () => true,
    regex: /((webhookSignature|signatureHeader|x-hub-signature-256|hub\.verify_token)\s*(===|!==)|(===|!==)\s*(webhookSignature|signatureHeader))/gi,
    message: "Raw equality used on signature or verify token; use crypto.timingSafeEqual.",
  },
  {
    id: "inboxhog-no-next-public-secret",
    severity: "ERROR",
    applies: () => true,
    regex: /\bNEXT_PUBLIC_[A-Z0-9_]*(SECRET|SERVICE_ROLE|ENCRYPTION_KEY|API_KEY|TOKEN)\b/g,
    message: "Server secret accidentally prefixed with NEXT_PUBLIC_.",
  },
];

function walk(dir, out = []) {
  if (!fs.existsSync(dir)) return out;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (IGNORE_RE.test(full)) continue;
    if (entry.isDirectory()) walk(full, out);
    else if (/\.(ts|tsx|js|jsx|mjs)$/.test(entry.name)) out.push(full);
  }
  return out;
}

const files = SCAN_ROOTS.flatMap((d) => walk(d));
const findings = [];

for (const file of files) {
  const rel = path.relative(ROOT, file).replace(/\\/g, "/");
  const text = fs.readFileSync(file, "utf8");
  for (const rule of RULES) {
    if (!rule.applies(rel, text)) continue;
    rule.regex.lastIndex = 0;
    let match;
    while ((match = rule.regex.exec(text)) !== null) {
      if (rule.isAllowlisted && rule.isAllowlisted(text, match)) continue;
      const line = text.slice(0, match.index).split("\n").length;
      findings.push({ rule: rule.id, severity: rule.severity, rel, line, message: rule.message });
    }
  }
}

console.log(`InboxHog Defensive SAST Scan — checked ${files.length} source files`);

// Guard against accidentally pasting real secrets into git-tracked .env.example.
const envExamplePath = path.join(ROOT, ".env.example");
if (fs.existsSync(envExamplePath)) {
  const envExampleLines = fs.readFileSync(envExamplePath, "utf8").split(/\r?\n/);
  const secretValueRe = /(AIza[0-9A-Za-z\-_]{10,}|dodo_(test|live)_\S+|whsec_\S+|sk-[0-9A-Za-z\-_]{10,}|re_[0-9A-Za-z\-_]{10,}|eyJ[0-9A-Za-z\-_]{10,}|pdt_[0-9A-Za-z]{8,})/;
  envExampleLines.forEach((line, idx) => {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) return;
    if (secretValueRe.test(trimmed)) {
      findings.push({
        rule: "inboxhog-no-secret-in-env-example",
        severity: "ERROR",
        rel: ".env.example",
        line: idx + 1,
        message: "Potential real secret or product ID found in git-tracked .env.example; move it to apps/web/.env.local.",
      });
    }
  });
}

// Automatically invoke Semgrep CLI if installed locally.
let semgrepInstalled = false;
try {
  execFileSync("semgrep", ["--version"], { stdio: "ignore" });
  semgrepInstalled = true;
} catch (err) {
  if (err && typeof err === "object" && "code" in err && err.code !== "ENOENT") {
    console.warn(`Semgrep availability check returned unexpected error (${err.code}); falling back to mirror scan.`);
  }
}

if (semgrepInstalled) {
  execFileSync("semgrep", ["--config", ".semgrep/inboxhog-security.yml", "--error", "--quiet", "apps/web/src", "packages"], {
    stdio: "inherit",
  });
} else {
  console.log("Semgrep CLI not installed locally — ran built-in mirror rules from .semgrep/inboxhog-security.yml.");
}

if (findings.length > 0) {
  console.error(`\nFAIL: ${findings.length} SAST violation(s) found:`);
  for (const f of findings) {
    console.error(`  [${f.severity}] ${f.rule} — ${f.rel}:${f.line} — ${f.message}`);
  }
  process.exit(1);
}

console.log("PASS: 0 SAST violations found.");
