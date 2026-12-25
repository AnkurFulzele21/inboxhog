#!/usr/bin/env node
import { spawn } from "node:child_process";
import crypto from "node:crypto";
import fs from "node:fs";
import http from "node:http";
import os from "node:os";
import path from "node:path";

const VERSION = "0.2.2";
const DEFAULT_BASE_URL = "https://inboxhog.com";
const CREDENTIALS_DIR = path.join(os.homedir(), ".inboxhog");
const CREDENTIALS_PATH = path.join(CREDENTIALS_DIR, "credentials.json");
const CLI_CLIENT_ID = "inboxhog-cli";
const ALL_SCOPES = [
  "reels:write",
  "playbooks:write",
  "inbox:read",
  "inbox:write",
  "leads:read",
  "stats:read",
  "mcp:tools",
].join(" ");

interface Credentials {
  instanceUrl: string;
  accessToken: string;
  refreshToken: string;
  expiresAt: number;
  scope: string;
}

interface CommandDef {
  name: string;
  usage: string;
  summary: string;
  status: "ready";
}

const COMMANDS: readonly CommandDef[] = [
  {
    name: "login",
    usage: "inboxhog login [--url https://inboxhog.com]",
    summary:
      "Authenticate via browser OAuth 2.1 + PKCE so tokens stay in ~/.inboxhog/credentials.json (0600).",
    status: "ready",
  },
  {
    name: "whoami",
    usage: "inboxhog whoami [--json]",
    summary: "Show current connected workspace URL, scopes, and token expiration (never prints tokens).",
    status: "ready",
  },
  {
    name: "logout",
    usage: "inboxhog logout [--json]",
    summary: "Remove local credentials from ~/.inboxhog/credentials.json.",
    status: "ready",
  },
  {
    name: "reels:schedule",
    usage:
      'inboxhog reels:schedule --video <path.mp4> --caption "<text>" --at <ISO8601> [--playbook <id>] [--json]',
    summary:
      "Upload an MP4 Reel and schedule publishing with an optional Automation.",
    status: "ready",
  },
  {
    name: "playbooks:list",
    usage: "inboxhog playbooks:list [--json]  (alias: automations:list)",
    summary: "List all Instagram Comment-to-DM & AI Closer automations in your workspace.",
    status: "ready",
  },
  {
    name: "playbooks:create",
    usage:
      'inboxhog playbooks:create --keyword <WORD> --offer <url> [--name "<name>"] [--mode draft_approve|auto_send] [--json]  (alias: automations:create)',
    summary:
      "Create a 3-field Comment-to-DM & AI Closer automation without flowchart boilerplate.",
    status: "ready",
  },
  {
    name: "inbox:list",
    usage:
      "inboxhog inbox:list [--status all|pending_drafts|unread|paused] [--conversation <id>] [--json]",
    summary: "List live Instagram DM threads and pending AI drafts.",
    status: "ready",
  },
  {
    name: "inbox:reply",
    usage:
      'inboxhog inbox:reply --conversation <id> (--approve | --text "<message>") [--json]',
    summary:
      "Approve a pending AI draft or send a manual DM within the 24h Meta window.",
    status: "ready",
  },
  {
    name: "leads:export",
    usage: "inboxhog leads:export [--intent hot|warm|cold] [--format json|csv] [--json]",
    summary: "Export captured Instagram leads and extracted emails.",
    status: "ready",
  },
  {
    name: "stats:daily",
    usage: "inboxhog stats:daily [--json]",
    summary:
      "Fetch daily outcome metrics: inbound caught, DMs sent, emails captured, hot leads.",
    status: "ready",
  },
];

function getFlag(args: string[], name: string): string | undefined {
  const prefix = `${name}=`;
  for (let i = 0; i < args.length; i++) {
    const arg = args[i];
    if (arg.startsWith(prefix)) {
      return arg.slice(prefix.length);
    }
    if (arg === name) {
      const next = args[i + 1];
      if (next === undefined) return undefined;
      return next;
    }
  }
  return undefined;
}

function safeJsonParse<T>(text: string): T | null {
  try {
    return JSON.parse(text) as T;
  } catch {
    return null;
  }
}

function toBase64Url(buf: Buffer): string {
  return buf
    .toString("base64")
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/g, "");
}

function saveCredentials(creds: Credentials): void {
  fs.mkdirSync(CREDENTIALS_DIR, { recursive: true, mode: 0o700 });
  const tmpPath = path.join(
    CREDENTIALS_DIR,
    `.credentials.${process.pid}.${crypto.randomBytes(6).toString("hex")}.tmp`
  );
  fs.writeFileSync(tmpPath, JSON.stringify(creds, null, 2), {
    encoding: "utf8",
    mode: 0o600,
  });
  try {
    fs.chmodSync(CREDENTIALS_DIR, 0o700);
    fs.chmodSync(tmpPath, 0o600);
  } catch {
    // Non-POSIX filesystems may ignore chmod.
  }
  fs.renameSync(tmpPath, CREDENTIALS_PATH);
  try {
    fs.chmodSync(CREDENTIALS_PATH, 0o600);
  } catch {
    // Non-POSIX filesystems may ignore chmod.
  }
}

function loadCredentials(): Credentials | null {
  try {
    if (!fs.existsSync(CREDENTIALS_PATH)) return null;
    const raw = fs.readFileSync(CREDENTIALS_PATH, "utf8");
    const parsed = JSON.parse(raw) as Partial<Credentials>;
    if (!parsed.instanceUrl || !parsed.accessToken) return null;
    return {
      instanceUrl: parsed.instanceUrl.replace(/\/+$/, ""),
      accessToken: parsed.accessToken,
      refreshToken: parsed.refreshToken ?? "",
      expiresAt: typeof parsed.expiresAt === "number" ? parsed.expiresAt : 0,
      scope: parsed.scope ?? "",
    };
  } catch {
    return null;
  }
}

function openBrowser(url: string): void {
  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    return;
  }
  if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
    return;
  }
  const safeUrl = parsed.toString();
  const platform = process.platform;
  const cmd =
    platform === "darwin"
      ? "open"
      : platform === "win32"
        ? "rundll32"
        : "xdg-open";
  const spawnArgs =
    platform === "win32"
      ? ["url.dll,FileProtocolHandler", safeUrl]
      : [safeUrl];
  try {
    const child = spawn(cmd, spawnArgs, {
      stdio: "ignore",
      detached: true,
    });
    child.unref();
  } catch {
    // Fallback URL is always printed for manual open.
  }
}

async function refreshCredentials(creds: Credentials): Promise<Credentials | null> {
  if (!creds.refreshToken) return null;
  const res = await fetch(`${creds.instanceUrl}/oauth/token`, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      grant_type: "refresh_token",
      refresh_token: creds.refreshToken,
      client_id: CLI_CLIENT_ID,
    }).toString(),
    signal: AbortSignal.timeout(30_000),
  });
  if (!res.ok) return null;
  const data = safeJsonParse<{
    access_token?: string;
    refresh_token?: string;
    expires_in?: number;
    scope?: string;
  }>(await res.text());
  if (!data?.access_token) return null;
  const next: Credentials = {
    instanceUrl: creds.instanceUrl,
    accessToken: data.access_token,
    refreshToken: data.refresh_token ?? creds.refreshToken,
    expiresAt: Date.now() + (data.expires_in ?? 3600) * 1000,
    scope: data.scope ?? creds.scope,
  };
  saveCredentials(next);
  return next;
}

async function apiRequest(
  pathname: string,
  init: { method?: string; body?: unknown; accept?: string } = {}
): Promise<{ status: number; ok: boolean; text: string; instanceUrl: string }> {
  let creds = loadCredentials();
  if (!creds) {
    throw new Error('Not authenticated. Run "npx inboxhog login" first.');
  }

  let attemptedRefresh = false;
  if (creds.expiresAt && creds.expiresAt - Date.now() < 60_000 && creds.refreshToken) {
    attemptedRefresh = true;
    const refreshed = await refreshCredentials(creds);
    if (refreshed) {
      creds = refreshed;
    } else {
      throw new Error('Session expired or revoked. Run "npx inboxhog login" to sign in again.');
    }
  }

  const doFetch = (token: string) =>
    fetch(`${creds!.instanceUrl}${pathname}`, {
      method: init.method ?? "GET",
      headers: {
        Authorization: `Bearer ${token}`,
        Accept: init.accept ?? "application/json",
        ...(init.body !== undefined ? { "Content-Type": "application/json" } : {}),
      },
      ...(init.body !== undefined ? { body: JSON.stringify(init.body) } : {}),
      signal: AbortSignal.timeout(30_000),
    });

  let res = await doFetch(creds.accessToken);
  if (res.status === 401 && creds.refreshToken && !attemptedRefresh) {
    attemptedRefresh = true;
    const refreshed = await refreshCredentials(creds);
    if (refreshed) {
      creds = refreshed;
      res = await doFetch(creds.accessToken);
    } else {
      throw new Error('Session expired or revoked. Run "npx inboxhog login" to sign in again.');
    }
  }

  return {
    status: res.status,
    ok: res.ok,
    text: await res.text(),
    instanceUrl: creds.instanceUrl,
  };
}

function extractApiError(text: string, status: number, fallback: string): string {
  const json = safeJsonParse<{ error?: string; error_description?: string }>(text);
  const detail = json?.error_description || json?.error;
  return detail || `${fallback} (${status}): ${text.slice(0, 180)}`;
}

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const ISO_OFFSET_RE =
  /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2}(\.\d{1,3})?)?(Z|[+-]\d{2}:\d{2})$/i;
const MAX_REEL_UPLOAD_BYTES = 100 * 1024 * 1024;

function printOutput(data: unknown, asJson: boolean, humanText?: string): void {
  if (asJson || !humanText) {
    console.log(JSON.stringify(data, null, 2));
    return;
  }
  console.log(humanText);
}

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

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function renderCallbackHtml(options: {
  ok: boolean;
  headline: string;
  italicWord: string;
  message: string;
  dashboardUrl: string;
}): string {
  const headline = escapeHtml(options.headline);
  const italicWord = escapeHtml(options.italicWord);
  const message = escapeHtml(options.message);
  const dashboardUrl = escapeHtml(options.dashboardUrl);
  const badgeBg = options.ok ? "#1D4ED8" : "#0B0D12";
  const statusLabel = options.ok ? "Connected" : "Action needed";
  const statusBg = options.ok ? "#EFF6FF" : "#F8F9FB";
  const statusColor = options.ok ? "#1D4ED8" : "#B42318";
  const statusBorder = options.ok ? "#DBEAFE" : "#E4E7EC";

  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>InboxHog — ${headline} ${italicWord}</title>
  <link rel="preconnect" href="https://fonts.googleapis.com" />
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
  <link href="https://fonts.googleapis.com/css2?family=Instrument+Sans:wght@400;500;600&family=Instrument+Serif:ital@0;1&display=swap" rel="stylesheet" />
  <style>
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body {
      min-height: 100vh;
      display: flex;
      align-items: center;
      justify-content: center;
      padding: 24px;
      background: linear-gradient(180deg, #F4F8FF 0%, #E6EFFF 100%);
      color: #0B0D12;
      font-family: "Instrument Sans", -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
      -webkit-font-smoothing: antialiased;
    }
    .card {
      width: 100%;
      max-width: 460px;
      background: #FFFFFF;
      border: 1px solid #E4E7EC;
      border-radius: 28px;
      padding: 40px 36px;
      text-align: center;
      box-shadow: 0 24px 64px rgba(29, 78, 216, 0.10);
    }
    .badge {
      width: 56px;
      height: 56px;
      margin: 0 auto 20px;
      border-radius: 18px;
      background: ${badgeBg};
      display: flex;
      align-items: center;
      justify-content: center;
      box-shadow: 0 10px 24px rgba(29, 78, 216, 0.24);
    }
    .pill {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      padding: 4px 12px;
      border-radius: 9999px;
      border: 1px solid ${statusBorder};
      background: ${statusBg};
      color: ${statusColor};
      font-size: 12px;
      font-weight: 600;
      margin-bottom: 18px;
    }
    .dot {
      width: 6px;
      height: 6px;
      border-radius: 9999px;
      background: currentColor;
    }
    h1 {
      font-family: "Instrument Serif", Georgia, serif;
      font-size: 44px;
      line-height: 1.04;
      font-weight: 400;
      letter-spacing: -0.025em;
      color: #0B0D12;
    }
    h1 em {
      font-style: italic;
      color: ${options.ok ? "#1D4ED8" : "#525866"};
    }
    p {
      margin-top: 14px;
      font-size: 15px;
      line-height: 1.6;
      color: #475467;
    }
    .btn {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      width: 100%;
      height: 48px;
      margin-top: 28px;
      border-radius: 9999px;
      background: #1D4ED8;
      color: #FFFFFF;
      text-decoration: none;
      font-size: 14px;
      font-weight: 600;
      box-shadow: 0 8px 24px rgba(29, 78, 216, 0.22);
      transition: background-color 150ms ease;
    }
    .btn:hover { background: #1E40AF; }
    .hint {
      margin-top: 16px;
      font-size: 12.5px;
      color: #667085;
    }
  </style>
</head>
<body>
  <main class="card">
    <div class="badge" aria-hidden="true">
      <svg width="32" height="32" viewBox="0 0 28 28" fill="none" xmlns="http://www.w3.org/2000/svg">
        <path d="M6.5 8.5L4.5 4.8L9.6 6.7C10.9 6.3 12.4 6 14 6C15.6 6 17.1 6.3 18.4 6.7L23.5 4.8L21.5 8.5C23.1 10.1 24 12.2 24 14.6V17.5C24 21.1 21.1 24 17.5 24H10.5C6.9 24 4 21.1 4 17.5V14.6C4 12.2 4.9 10.1 6.5 8.5Z" fill="#FFFFFF"/>
        <rect x="9.5" y="13.2" width="9" height="5.6" rx="2.8" fill="${badgeBg}"/>
        <circle cx="12.2" cy="16" r="1.05" fill="#FFFFFF"/>
        <circle cx="15.8" cy="16" r="1.05" fill="#FFFFFF"/>
      </svg>
    </div>
    <span class="pill"><span class="dot"></span>${statusLabel}</span>
    <h1>${headline} <em>${italicWord}</em></h1>
    <p>${message}</p>
    <a class="btn" href="${dashboardUrl}">Open Agent Connect</a>
    <p class="hint">Safe to close this window anytime.</p>
  </main>
</body>
</html>`;
}

async function runLogin(args: string[], asJson: boolean): Promise<void> {
  const rawUrl = (getFlag(args, "--url") ?? DEFAULT_BASE_URL).replace(/\/+$/, "");
  const parsedBase = new URL(rawUrl);
  if (
    parsedBase.protocol !== "https:" &&
    !(
      parsedBase.protocol === "http:" &&
      (parsedBase.hostname === "127.0.0.1" || parsedBase.hostname === "localhost")
    )
  ) {
    throw new Error("Instance URL must use HTTPS (or http://localhost for local dev).");
  }

  const codeVerifier = toBase64Url(crypto.randomBytes(48));
  const codeChallenge = toBase64Url(
    crypto.createHash("sha256").update(codeVerifier, "ascii").digest()
  );
  const state = toBase64Url(crypto.randomBytes(24));

  const authResult = await new Promise<{ code: string; redirectUri: string }>(
    (resolve, reject) => {
      const server = http.createServer((req, res) => {
        const reqUrl = new URL(req.url ?? "/", "http://127.0.0.1");
        if (reqUrl.pathname === "/favicon.ico") {
          res.writeHead(204);
          res.end();
          return;
        }
        if (reqUrl.pathname !== "/callback") {
          res.writeHead(404);
          res.end("Not found");
          return;
        }
        const errParam = reqUrl.searchParams.get("error");
        const code = reqUrl.searchParams.get("code") ?? "";
        const returnedState = reqUrl.searchParams.get("state") ?? "";
        const dashboardUrl = `${parsedBase.origin}/dashboard/agents`;
        const htmlHeaders = {
          "Content-Type": "text/html; charset=utf-8",
          "Cache-Control": "no-store",
          Connection: "close",
        };

        if (errParam) {
          res.writeHead(400, htmlHeaders);
          res.end(
            renderCallbackHtml({
              ok: false,
              headline: "Sign-in",
              italicWord: "cancelled",
              message: "Authorization was cancelled before completing. Run login again whenever you're ready.",
              dashboardUrl,
            })
          );
          clearTimeout(timeout);
          server.close();
          server.closeIdleConnections?.();
          server.unref();
          reject(new Error(`OAuth denied: ${errParam}`));
          return;
        }
        const expectedBuf = Buffer.from(state, "utf8");
        const returnedBuf = Buffer.from(returnedState, "utf8");
        const stateMatches =
          expectedBuf.length === returnedBuf.length &&
          crypto.timingSafeEqual(expectedBuf, returnedBuf);
        if (!code || !stateMatches) {
          // Respond 400 to stray/prefetched callbacks without prematurely killing the active login listener.
          res.writeHead(400, htmlHeaders);
          res.end(
            renderCallbackHtml({
              ok: false,
              headline: "Link",
              italicWord: "expired",
              message: "This sign-in callback could not be verified. Run login again in your terminal.",
              dashboardUrl,
            })
          );
          return;
        }

        const addr = server.address();
        const port = typeof addr === "object" && addr ? addr.port : 0;
        res.writeHead(200, htmlHeaders);
        res.end(
          renderCallbackHtml({
            ok: true,
            headline: "You're",
            italicWord: "connected",
            message: "Your InboxHog CLI is paired and ready. You can close this browser tab and return to your terminal.",
            dashboardUrl,
          })
        );
        clearTimeout(timeout);
        server.close();
        server.closeIdleConnections?.();
        server.unref();
        resolve({ code, redirectUri: `http://127.0.0.1:${port}/callback` });
      });

      const timeout = setTimeout(() => {
        server.close();
        server.closeAllConnections?.();
        reject(new Error("Login timed out after 3 minutes."));
      }, 180_000);
      timeout.unref?.();

      server.on("error", (err) => {
        clearTimeout(timeout);
        reject(err);
      });
      server.on("close", () => clearTimeout(timeout));
      server.listen(0, "127.0.0.1", () => {
        const addr = server.address();
        const port = typeof addr === "object" && addr ? addr.port : 0;
        const redirectUri = `http://127.0.0.1:${port}/callback`;

        const authUrl = new URL(`${parsedBase.origin}/oauth/authorize`);
        authUrl.searchParams.set("client_id", CLI_CLIENT_ID);
        authUrl.searchParams.set("redirect_uri", redirectUri);
        authUrl.searchParams.set("response_type", "code");
        authUrl.searchParams.set("scope", ALL_SCOPES);
        authUrl.searchParams.set("state", state);
        authUrl.searchParams.set("code_challenge", codeChallenge);
        authUrl.searchParams.set("code_challenge_method", "S256");

        if (!asJson) {
          console.log(`Opening browser to authorize InboxHog CLI:\n  ${authUrl.toString()}\n`);
        }
        openBrowser(authUrl.toString());
      });
    }
  );

  const tokenRes = await fetch(`${parsedBase.origin}/oauth/token`, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      grant_type: "authorization_code",
      code: authResult.code,
      client_id: CLI_CLIENT_ID,
      redirect_uri: authResult.redirectUri,
      code_verifier: codeVerifier,
    }).toString(),
    signal: AbortSignal.timeout(30_000),
  });

  const tokenJson =
    safeJsonParse<{
      access_token?: string;
      refresh_token?: string;
      expires_in?: number;
      scope?: string;
      error_description?: string;
      error?: string;
    }>(await tokenRes.text()) ?? {};
  if (!tokenRes.ok || !tokenJson.access_token) {
    throw new Error(
      tokenJson.error_description || tokenJson.error || `Token exchange failed (${tokenRes.status}).`
    );
  }

  saveCredentials({
    instanceUrl: parsedBase.origin,
    accessToken: tokenJson.access_token,
    refreshToken: tokenJson.refresh_token ?? "",
    expiresAt: Date.now() + (tokenJson.expires_in ?? 3600) * 1000,
    scope: tokenJson.scope ?? ALL_SCOPES,
  });

  // Never print raw tokens to stdout.
  printOutput(
    {
      ok: true,
      instanceUrl: parsedBase.origin,
      credentialsPath: CREDENTIALS_PATH,
      scope: tokenJson.scope ?? ALL_SCOPES,
    },
    asJson,
    `Authenticated with ${parsedBase.origin}. Credentials saved securely to ${CREDENTIALS_PATH} (mode 0600).`
  );
}

async function runReelsSchedule(args: string[], asJson: boolean): Promise<void> {
  const videoPath = getFlag(args, "--video");
  const caption = getFlag(args, "--caption") ?? "";
  const at = getFlag(args, "--at");
  const playbookId = getFlag(args, "--playbook");

  if (!videoPath || !at) {
    throw new Error(
      'Required flags: --video <path.mp4> --at <ISO8601-with-tz> [--caption "..."] [--playbook <id>]'
    );
  }
  if (!ISO_OFFSET_RE.test(at.trim()) || Number.isNaN(Date.parse(at.trim()))) {
    throw new Error(
      'Invalid --at timestamp. Use ISO-8601 with a timezone offset (e.g. "2026-12-30T15:00:00Z" or "2026-12-30T20:30:00+05:30").'
    );
  }
  if (playbookId && !UUID_RE.test(playbookId.trim())) {
    throw new Error(`Invalid --playbook UUID: ${playbookId}`);
  }
  const resolved = path.resolve(videoPath);
  if (!fs.existsSync(resolved)) {
    throw new Error(`Video file not found: ${resolved}`);
  }
  if (!resolved.toLowerCase().endsWith(".mp4")) {
    throw new Error("Only .mp4 files are supported for Instagram Reels.");
  }

  const stat = fs.statSync(resolved);
  if (!stat.isFile()) {
    throw new Error(`Video path is not a regular file: ${resolved}`);
  }
  if (stat.size <= 0 || stat.size > MAX_REEL_UPLOAD_BYTES) {
    throw new Error(
      `Video file size must be between 1 byte and 100 MB (got ${(stat.size / (1024 * 1024)).toFixed(1)} MB).`
    );
  }
  const presignRes = await apiRequest("/api/v1/media/presign", {
    method: "POST",
    body: { mimeType: "video/mp4", fileSizeBytes: stat.size },
  });
  const presignJson = safeJsonParse<{
    uploadUrl?: string;
    objectKey?: string;
  }>(presignRes.text);
  if (!presignRes.ok || !presignJson?.uploadUrl || !presignJson.objectKey) {
    throw new Error(extractApiError(presignRes.text, presignRes.status, "Presign failed"));
  }

  const fileBuf = fs.readFileSync(resolved);
  const putRes = await fetch(presignJson.uploadUrl, {
    method: "PUT",
    headers: {
      "Content-Type": "video/mp4",
      "Content-Length": String(fileBuf.byteLength),
    },
    body: fileBuf,
    signal: AbortSignal.timeout(120_000),
  });
  if (!putRes.ok) {
    throw new Error(`Video upload failed (HTTP ${putRes.status}).`);
  }

  const schedRes = await apiRequest("/api/v1/reels/schedule", {
    method: "POST",
    body: {
      mediaObjectKey: presignJson.objectKey,
      caption,
      scheduledFor: at.trim(),
      ...(playbookId ? { playbookId: playbookId.trim() } : {}),
    },
  });
  const schedJson = safeJsonParse<{ post?: unknown }>(schedRes.text);
  if (!schedRes.ok || !schedJson) {
    throw new Error(extractApiError(schedRes.text, schedRes.status, "Schedule failed"));
  }

  printOutput(
    { ok: true, post: schedJson.post },
    asJson,
    `Scheduled Reel successfully for ${at.trim()}.`
  );
}

async function runWhoami(asJson: boolean): Promise<void> {
  const creds = loadCredentials();
  if (!creds) {
    printOutput(
      { ok: true, authenticated: false, credentialsPath: CREDENTIALS_PATH },
      asJson,
      'Not signed in. Run "npx inboxhog login" to connect your workspace.'
    );
    return;
  }
  const expired = creds.expiresAt > 0 && creds.expiresAt <= Date.now();
  const payload = {
    ok: true,
    authenticated: true,
    instanceUrl: creds.instanceUrl,
    credentialsPath: CREDENTIALS_PATH,
    scopes: creds.scope.split(/\s+/).filter(Boolean),
    expiresAt: creds.expiresAt > 0 ? new Date(creds.expiresAt).toISOString() : null,
    expired,
    hasRefreshToken: Boolean(creds.refreshToken),
  };
  const summary = [
    `Connected to: ${payload.instanceUrl}`,
    `Credentials:  ${payload.credentialsPath}`,
    `Scopes:       ${payload.scopes.join(", ") || "(default)"}`,
    `Token expiry: ${payload.expiresAt ?? "unknown"}${expired ? " (expired — will auto-refresh)" : ""}`,
  ].join("\n");
  printOutput(payload, asJson, summary);
}

async function runLogout(asJson: boolean): Promise<void> {
  const existed = fs.existsSync(CREDENTIALS_PATH);
  if (existed) {
    fs.rmSync(CREDENTIALS_PATH, { force: true });
  }
  printOutput(
    { ok: true, removed: existed, credentialsPath: CREDENTIALS_PATH },
    asJson,
    existed
      ? `Signed out. Removed ${CREDENTIALS_PATH}.`
      : "Already signed out (no local credentials found)."
  );
}

async function runPlaybooksList(asJson: boolean): Promise<void> {
  const res = await apiRequest("/api/v1/playbooks");
  const json = safeJsonParse<{
    playbooks?: Array<{
      id: string;
      name: string;
      trigger_type: string;
      trigger_keywords?: string[];
      safety_mode: string;
      is_active: boolean;
    }>;
    error?: string;
  }>(res.text);
  if (!res.ok || !json) {
    throw new Error(extractApiError(res.text, res.status, "Automations fetch failed"));
  }
  const list = json.playbooks ?? [];
  const summary =
    list.length === 0
      ? "No automations found in this workspace."
      : list
          .map(
            (pb) =>
              `- ${pb.name} (${pb.id}) | ${pb.is_active ? "live" : "paused"} | ${pb.safety_mode} | ${pb.trigger_keywords?.join(", ") || pb.trigger_type}`
          )
          .join("\n");
  printOutput({ ok: true, count: list.length, playbooks: list }, asJson, summary);
}

async function runPlaybooksCreate(args: string[], asJson: boolean): Promise<void> {
  const keyword = getFlag(args, "--keyword");
  const offerUrl = getFlag(args, "--offer");
  const name = getFlag(args, "--name");
  const mode = (getFlag(args, "--mode") ?? "draft_approve").trim().toLowerCase();

  if (!keyword || !offerUrl) {
    throw new Error(
      "Required flags: --keyword <WORD> --offer <url> [--name <name>] [--mode draft_approve|auto_send]"
    );
  }
  if (mode !== "draft_approve" && mode !== "auto_send") {
    throw new Error(
      `Invalid --mode "${mode}". Use "draft_approve" or "auto_send".`
    );
  }

  const keywords = keyword
    .split(",")
    .map((k) => k.trim())
    .filter(Boolean);
  if (keywords.length === 0) {
    throw new Error("Provide at least one non-empty keyword in --keyword.");
  }

  const res = await apiRequest("/api/v1/playbooks", {
    method: "POST",
    body: {
      name: name ?? `${keywords[0]} Playbook`,
      triggerType: "keyword",
      triggerKeywords: keywords,
      approvedLinks: [{ label: "Offer Link", url: offerUrl }],
      safetyMode: mode,
    },
  });
  const json = safeJsonParse<{
    playbook?: { id?: string; name?: string; safety_mode?: string };
  }>(res.text);
  if (!res.ok || !json) {
    throw new Error(extractApiError(res.text, res.status, "Playbook creation failed"));
  }

  const effectiveMode = json.playbook?.safety_mode ?? mode;
  printOutput(
    { ok: true, playbook: json.playbook },
    asJson,
    `Created Playbook "${json.playbook?.name}" (id: ${json.playbook?.id}, mode: ${effectiveMode}).`
  );
}

async function runInboxList(args: string[], asJson: boolean): Promise<void> {
  const status = getFlag(args, "--status") ?? "all";
  const conversationId = getFlag(args, "--conversation");
  const qs = new URLSearchParams({ status });
  if (conversationId) qs.set("conversationId", conversationId);

  const res = await apiRequest(`/api/v1/inbox?${qs.toString()}`);
  const json = safeJsonParse<{
    conversations?: Array<{
      id: string;
      participant_handle: string;
      ai_paused: boolean;
      pending_drafts: unknown[];
      last_message_preview: string;
    }>;
    messages?: Array<{
      direction: string;
      delivery_state: string;
      body: string;
      created_at?: string;
    }>;
  }>(res.text);
  if (!res.ok || !json) {
    throw new Error(extractApiError(res.text, res.status, "Inbox fetch failed"));
  }

  const summary =
    conversationId && Array.isArray(json.messages)
      ? json.messages.length === 0
        ? "No messages found in this conversation."
        : json.messages
            .map(
              (m) =>
                `[${m.direction} · ${m.delivery_state}] ${m.body.replace(/\s+/g, " ").trim()}`
            )
            .join("\n")
      : (json.conversations ?? []).length === 0
        ? "No conversations match that filter."
        : (json.conversations ?? [])
            .map(
              (c) =>
                `- @${c.participant_handle} (${c.id}) | drafts=${c.pending_drafts.length} | ai_paused=${c.ai_paused}\n  "${c.last_message_preview}"`
            )
            .join("\n");
  printOutput({ ok: true, ...json }, asJson, summary);
}

async function runInboxReply(args: string[], asJson: boolean): Promise<void> {
  const conversationId = getFlag(args, "--conversation");
  const approve = args.includes("--approve");
  const text = getFlag(args, "--text");

  if (!conversationId || (!approve && !text)) {
    throw new Error(
      'Required flags: --conversation <id> (--approve | --text "<message>")'
    );
  }

  const res = await apiRequest(
    `/api/v1/inbox/${encodeURIComponent(conversationId)}/reply`,
    {
      method: "POST",
      body: { approve, ...(text ? { text } : {}) },
    }
  );
  const json = safeJsonParse<{ mode?: string; message?: unknown }>(res.text);
  if (!res.ok || !json) {
    throw new Error(extractApiError(res.text, res.status, "Reply failed"));
  }

  printOutput(
    { ok: true, ...json },
    asJson,
    `Sent successfully (${json.mode}).`
  );
}

async function runLeadsExport(args: string[], asJson: boolean): Promise<void> {
  const intentRaw = getFlag(args, "--intent");
  const intent = intentRaw ? intentRaw.trim().toLowerCase() : undefined;
  if (intent && intent !== "hot" && intent !== "warm" && intent !== "cold") {
    throw new Error(`Invalid --intent "${intentRaw}". Use "hot", "warm", or "cold".`);
  }
  const format = (getFlag(args, "--format") ?? (asJson ? "json" : "csv"))
    .trim()
    .toLowerCase();
  if (format !== "csv" && format !== "json") {
    throw new Error(`Invalid --format "${format}". Use "csv" or "json".`);
  }
  const qs = new URLSearchParams({ format });
  if (intent) qs.set("intent", intent);

  const res = await apiRequest(`/api/v1/leads?${qs.toString()}`, {
    accept: format === "csv" ? "text/csv" : "application/json",
  });
  if (!res.ok) {
    throw new Error(extractApiError(res.text, res.status, "Lead export failed"));
  }

  if (format === "csv") {
    if (asJson) {
      printOutput({ ok: true, format: "csv", csv: res.text }, true);
    } else {
      console.log(res.text);
    }
    return;
  }
  const json = safeJsonParse<{ leads?: unknown[] }>(res.text);
  if (!json) {
    throw new Error(`Lead export returned invalid JSON (${res.status}).`);
  }
  printOutput(
    { ok: true, count: json.leads?.length ?? 0, leads: json.leads ?? [] },
    true
  );
}

async function runStatsDaily(asJson: boolean): Promise<void> {
  const res = await apiRequest("/api/v1/stats/daily");
  const json = safeJsonParse<{
    inboundCaught?: number;
    dmsSent?: number;
    pendingDrafts?: number;
    hotLeadsTotal?: number;
    emailsCapturedTotal?: number;
    failedPublishes?: number;
  }>(res.text);
  if (!res.ok || !json) {
    throw new Error(extractApiError(res.text, res.status, "Stats fetch failed"));
  }

  const summary = [
    "InboxHog — Daily Outcomes (Last 24h)",
    `  Inbound caught:  ${json.inboundCaught ?? 0}`,
    `  DMs sent:        ${json.dmsSent ?? 0}`,
    `  Pending drafts:  ${json.pendingDrafts ?? 0}`,
    `  Hot leads total: ${json.hotLeadsTotal ?? 0}`,
    `  Emails captured: ${json.emailsCapturedTotal ?? 0}`,
    `  Failed Reels:    ${json.failedPublishes ?? 0}`,
  ].join("\n");

  printOutput({ ok: true, ...json }, asJson, summary);
}

async function main(): Promise<void> {
  const args = process.argv.slice(2);
  const asJson = args.includes("--json");
  const commandName = args.find((arg) => !arg.startsWith("-"));

  if (args.includes("--version") || args.includes("-v")) {
    console.log(asJson ? JSON.stringify({ version: VERSION }) : VERSION);
    return;
  }

  if (!commandName) {
    printHelp(asJson);
    return;
  }

  const COMMAND_ALIASES: Record<string, string> = {
    "automations:list": "playbooks:list",
    "automations:create": "playbooks:create",
  };
  const resolvedName = COMMAND_ALIASES[commandName] ?? commandName;

  const matched = COMMANDS.find((cmd) => cmd.name === resolvedName);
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

  if (args.includes("--help") || args.includes("-h")) {
    printOutput(
      { ok: true, ...matched },
      asJson,
      `${matched.name}\n  ${matched.summary}\n  Usage: ${matched.usage}`
    );
    return;
  }

  try {
    switch (matched.name) {
      case "login":
        await runLogin(args, asJson);
        break;
      case "whoami":
        await runWhoami(asJson);
        break;
      case "logout":
        await runLogout(asJson);
        break;
      case "reels:schedule":
        await runReelsSchedule(args, asJson);
        break;
      case "playbooks:list":
        await runPlaybooksList(asJson);
        break;
      case "playbooks:create":
        await runPlaybooksCreate(args, asJson);
        break;
      case "inbox:list":
        await runInboxList(args, asJson);
        break;
      case "inbox:reply":
        await runInboxReply(args, asJson);
        break;
      case "leads:export":
        await runLeadsExport(args, asJson);
        break;
      case "stats:daily":
        await runStatsDaily(asJson);
        break;
    }
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    console.error(asJson ? JSON.stringify({ ok: false, error: msg }, null, 2) : `Error: ${msg}`);
    process.exitCode = 1;
  }
}

void main();
