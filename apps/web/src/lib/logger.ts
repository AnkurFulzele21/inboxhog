import dns from "node:dns/promises";
import https from "node:https";
import net from "node:net";
import {
  isPrivateOrReservedIp,
  isSafeOutboundWebhookUrl,
} from "@inboxhog/shared";

type LogLevel = "info" | "warn" | "error";

const SENSITIVE_KEY_RE =
  /(token|secret|password|authorization|cookie|api_?key|x[-_]?api[-_]?key|raw[-_]?key|private_?key|signing_?key|encryption_?key|service_?role_?key|webhook_?key|access_?key|credential|signature|email|enc$)/i;

const ALERT_COOLDOWN_MS = 10_000;
const MAX_COOLDOWN_KEYS = 500;
const lastAlertSent = new Map<string, number>();

function scrubString(value: string): string {
  const clipped = value.length > 500 ? `${value.slice(0, 500)}…` : value;
  return clipped
    .replace(/Bearer\s+[A-Za-z0-9._~+/=-]+/gi, "Bearer [REDACTED]")
    .replace(/\bih_(?:live|at|rt|code)_[A-Za-z0-9_-]+/g, "[REDACTED_KEY]")
    .replace(/([?&](?:access_token|token|code|key|secret)=)[^&\s]+/gi, "$1[REDACTED]");
}

function redactValue(value: unknown, depth = 0): unknown {
  if (depth > 4) return "[depth-limit]";
  if (value === null || value === undefined) return value;
  if (typeof value === "string") return scrubString(value);
  if (typeof value === "number" || typeof value === "boolean") return value;
  if (value instanceof Date) {
    return Number.isNaN(value.getTime()) ? "Invalid Date" : value.toISOString();
  }
  if (value instanceof Error) {
    return {
      name: value.name,
      message: scrubString(value.message),
    };
  }
  if (Array.isArray(value)) {
    return value.slice(0, 20).map((item) => redactValue(item, depth + 1));
  }
  if (typeof value === "object") {
    const out: Record<string, unknown> = {};
    for (const [key, val] of Object.entries(value as Record<string, unknown>)) {
      out[key] = SENSITIVE_KEY_RE.test(key)
        ? "[REDACTED]"
        : redactValue(val, depth + 1);
    }
    return out;
  }
  return scrubString(String(value));
}

function shouldSendAlert(event: string): boolean {
  const now = Date.now();
  const prev = lastAlertSent.get(event) ?? 0;
  if (now - prev < ALERT_COOLDOWN_MS) return false;
  if (lastAlertSent.size >= MAX_COOLDOWN_KEYS && !lastAlertSent.has(event)) {
    const oldest = lastAlertSent.keys().next().value;
    if (oldest !== undefined) lastAlertSent.delete(oldest);
  }
  lastAlertSent.delete(event);
  lastAlertSent.set(event, now);
  return true;
}

function emit(level: LogLevel, event: string, meta?: Record<string, unknown>) {
  const entry: Record<string, unknown> = {
    ts: new Date().toISOString(),
    level,
    service: "inboxhog",
    event,
    ...(meta ? { meta: redactValue(meta) } : {}),
  };

  let line: string;
  try {
    line = JSON.stringify(entry);
  } catch {
    line = JSON.stringify({
      ts: new Date().toISOString(),
      level,
      service: "inboxhog",
      event,
      meta: "[unserializable]",
    });
  }

  if (level === "error") {
    console.error(line);
    if (shouldSendAlert(event)) {
      void notifyErrorMonitor(line);
    }
  } else if (level === "warn") {
    console.warn(line);
  } else {
    console.info(line);
  }
}

/**
 * Sends redacted JSON alerts over DNS-pinned HTTPS without following redirects,
 * preventing SSRF via DNS rebinding or HTTP 302 bounces.
 */
async function notifyErrorMonitor(payload: string): Promise<void> {
  const hookUrl = process.env.ERROR_MONITOR_WEBHOOK_URL?.trim() ?? "";
  if (!hookUrl || !isSafeOutboundWebhookUrl(hookUrl)) return;

  let targetUrl: URL;
  try {
    targetUrl = new URL(hookUrl);
  } catch {
    return;
  }

  const hostname = targetUrl.hostname.replace(/^\[|\]$/g, "").replace(/\.+$/, "");
  let resolvedIps: Array<{ address: string; family: number }>;
  try {
    resolvedIps = await dns.lookup(hostname, { all: true });
  } catch {
    return;
  }

  if (
    resolvedIps.length === 0 ||
    resolvedIps.some((record) => isPrivateOrReservedIp(record.address))
  ) {
    return;
  }

  const target = resolvedIps[0];
  const family: 4 | 6 = target.family === 6 ? 6 : 4;

  await new Promise<void>((resolve) => {
    const req = https.request(
      {
        host: target.address,
        port: targetUrl.port ? Number(targetUrl.port) : 443,
        path: `${targetUrl.pathname}${targetUrl.search}`,
        method: "POST",
        family,
        servername: net.isIP(hostname) === 0 ? hostname : undefined,
        rejectUnauthorized: true,
        headers: {
          "Content-Type": "application/json",
          "Content-Length": String(Buffer.byteLength(payload, "utf8")),
          Host: targetUrl.host,
        },
        timeout: 3_000,
      },
      (res) => {
        res.resume();
        res.on("end", () => resolve());
        res.on("error", () => resolve());
      }
    );
    req.on("timeout", () => {
      req.destroy();
      resolve();
    });
    req.on("error", () => resolve());
    req.write(payload);
    req.end();
  });
}

export function logInfo(event: string, meta?: Record<string, unknown>): void {
  emit("info", event, meta);
}

export function logWarn(event: string, meta?: Record<string, unknown>): void {
  emit("warn", event, meta);
}

export function logError(event: string, meta?: Record<string, unknown>): void {
  emit("error", event, meta);
}
