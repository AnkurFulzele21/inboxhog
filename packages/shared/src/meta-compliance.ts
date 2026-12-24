/**
 * Pure Meta Instagram Graph API v27.0 compliance & anti-ban helpers.
 * Zero I/O, zero Node-only imports (safe in shared tests & server runtimes).
 */

export const META_MAX_DM_CHARS = 1000;
export const META_MAX_COMMENT_REPLY_CHARS = 2200;

export const DEFAULT_HOURLY_DM_CAP = 60;
/** Strictly below Meta's 200/hr rolling Instagram messaging ceiling. */
export const HARD_HOURLY_DM_CEILING = 180;

export const DEFAULT_DAILY_DM_CAP = 200;
export const HARD_DAILY_DM_CEILING = 2000;

/** 10-minute cooldown per (account, participant, playbook/media) to avoid comment-spam loops. */
export const CONTACT_PLAYBOOK_COOLDOWN_SECONDS = 600;
export const POLICY_BLOCK_COOLDOWN_MINUTES = 60;

export type ConsentKeywordDecision = "opt_out" | "opt_in" | null;

const OPT_OUT_KEYWORDS = new Set([
  "stop",
  "stop all",
  "stopall",
  "unsubscribe",
  "unsub",
  "opt out",
  "optout",
  "opt-out",
  "cancel",
  "end",
  "quit",
  "no more",
  "remove me",
]);

const OPT_IN_KEYWORDS = new Set([
  "start",
  "unstop",
  "subscribe",
  "resume",
  "opt in",
  "optin",
  "opt-in",
]);

/**
 * Strict whole-message consent keyword classifier.
 * Ignores long sentences so conversational replies like
 * "don't stop making videos!" or "how do I start?" never falsely toggle consent.
 */
export function detectConsentKeyword(text: string): ConsentKeywordDecision {
  if (typeof text !== "string") return null;
  const normalized = text
    .replace(/[\u200B-\u200D\uFEFF]/g, "")
    .trim()
    .replace(/^[\s.,!?;:'"“”‘’()[\]{}~]+|[\s.,!?;:'"“”‘’()[\]{}~]+$/g, "")
    .replace(/\s+/g, " ")
    .toLowerCase();

  if (!normalized || normalized.length > 32) {
    return null;
  }
  if (OPT_OUT_KEYWORDS.has(normalized)) return "opt_out";
  if (OPT_IN_KEYWORDS.has(normalized)) return "opt_in";
  return null;
}

export interface MetaUsageTelemetry {
  hasHeader: boolean;
  callCountPct: number;
  cpuTimePct: number;
  totalTimePct: number;
  maxUsagePct: number;
  estimatedRegainMinutes: number;
  shouldThrottle: boolean;
  shouldPause: boolean;
}

const MAX_USAGE_HEADER_BYTES = 16_384;

function clampInt(val: unknown, min: number, max: number): number | null {
  if (typeof val !== "number" && !(typeof val === "string" && val.trim() !== "")) {
    return null;
  }
  const num = Number(val);
  if (!Number.isFinite(num)) return null;
  return Math.min(max, Math.max(min, Math.round(num)));
}

function readHeaderValue(
  headers: Headers | Record<string, string | null | undefined>,
  name: string
): string | null {
  if (typeof (headers as Headers).get === "function") {
    return (headers as Headers).get(name);
  }
  const lowerTarget = name.toLowerCase();
  const record = headers as Record<string, string | null | undefined>;
  for (const key of Object.keys(record)) {
    if (key.toLowerCase() === lowerTarget) {
      const value = record[key];
      return typeof value === "string" ? value : null;
    }
  }
  return null;
}

/**
 * Parses Meta `x-app-usage` and `x-business-use-case-usage` response headers.
 * Never throws on missing or malformed header values.
 */
export function parseMetaUsageHeaders(
  headers: Headers | Record<string, string | null | undefined>
): MetaUsageTelemetry {
  let hasHeader = false;
  let callCountPct = 0;
  let cpuTimePct = 0;
  let totalTimePct = 0;
  let estimatedRegainMinutes = 0;

  const absorbEntry = (entry: unknown) => {
    if (!entry || typeof entry !== "object") return;
    const obj = entry as Record<string, unknown>;
    if ("call_count" in obj) {
      const parsed = clampInt(obj.call_count, 0, 100);
      if (parsed !== null) {
        callCountPct = Math.max(callCountPct, parsed);
        hasHeader = true;
      }
    }
    if ("total_cputime" in obj) {
      const parsed = clampInt(obj.total_cputime, 0, 100);
      if (parsed !== null) {
        cpuTimePct = Math.max(cpuTimePct, parsed);
        hasHeader = true;
      }
    }
    if ("total_time" in obj) {
      const parsed = clampInt(obj.total_time, 0, 100);
      if (parsed !== null) {
        totalTimePct = Math.max(totalTimePct, parsed);
        hasHeader = true;
      }
    }
    if ("estimated_time_to_regain_access" in obj) {
      const parsed = clampInt(obj.estimated_time_to_regain_access, 0, 1440);
      if (parsed !== null) {
        estimatedRegainMinutes = Math.max(estimatedRegainMinutes, parsed);
        hasHeader = true;
      }
    }
  };

  const appUsageRaw = readHeaderValue(headers, "x-app-usage");
  if (appUsageRaw && appUsageRaw.length <= MAX_USAGE_HEADER_BYTES) {
    try {
      const parsed = JSON.parse(appUsageRaw) as unknown;
      absorbEntry(parsed);
    } catch {
      // Ignore malformed Meta header
    }
  }

  const bucUsageRaw = readHeaderValue(headers, "x-business-use-case-usage");
  if (bucUsageRaw && bucUsageRaw.length <= MAX_USAGE_HEADER_BYTES) {
    try {
      const parsed = JSON.parse(bucUsageRaw) as unknown;
      if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
        for (const entries of Object.values(parsed as Record<string, unknown>)) {
          if (Array.isArray(entries)) {
            for (const item of entries) {
              absorbEntry(item);
            }
          }
        }
      }
    } catch {
      // Ignore malformed Meta header
    }
  }

  const maxUsagePct = Math.max(callCountPct, cpuTimePct, totalTimePct);
  return {
    hasHeader,
    callCountPct,
    cpuTimePct,
    totalTimePct,
    maxUsagePct,
    estimatedRegainMinutes,
    shouldThrottle: maxUsagePct >= 75,
    shouldPause: maxUsagePct >= 95 || estimatedRegainMinutes > 0,
  };
}

export type MetaErrorCategory =
  | "policy_block"
  | "token_invalid"
  | "rate_limit"
  | "window_closed"
  | "already_replied"
  | "server_error"
  | "permanent";

export interface MetaErrorClassification {
  category: MetaErrorCategory;
  isRetryable: boolean;
  tripCircuitBreaker: boolean;
  cooldownMinutes: number;
  needsReconnect: boolean;
}

const RATE_LIMIT_CODES = new Set([4, 17, 32, 613, 80001, 80004]);
const TOKEN_INVALID_SUBCODES = new Set([458, 460, 463, 467]);

/**
 * Classifies Meta Graph API errors to enforce safe backoff, circuit breaking,
 * token reconnect prompts, and non-retryable terminal handling.
 */
export function classifyMetaError(params: {
  status: number;
  code?: number;
  subcode?: number;
  message?: string;
}): MetaErrorClassification {
  const { status, code, subcode } = params;
  const message = params.message ?? "";

  if (code === 368 || code === 2022) {
    return {
      category: "policy_block",
      isRetryable: false,
      tripCircuitBreaker: true,
      cooldownMinutes: POLICY_BLOCK_COOLDOWN_MINUTES,
      needsReconnect: false,
    };
  }

  if (
    code === 190 ||
    (subcode !== undefined && TOKEN_INVALID_SUBCODES.has(subcode))
  ) {
    return {
      category: "token_invalid",
      isRetryable: false,
      tripCircuitBreaker: false,
      cooldownMinutes: 0,
      needsReconnect: true,
    };
  }

  if (status === 429 || (code !== undefined && RATE_LIMIT_CODES.has(code))) {
    return {
      category: "rate_limit",
      isRetryable: true,
      tripCircuitBreaker: false,
      cooldownMinutes: 15,
      needsReconnect: false,
    };
  }

  if (
    code === 10 ||
    code === 551 ||
    subcode === 2018278 ||
    /outside.*allowed.*window|24.?hour/i.test(message)
  ) {
    return {
      category: "window_closed",
      isRetryable: false,
      tripCircuitBreaker: false,
      cooldownMinutes: 0,
      needsReconnect: false,
    };
  }

  if (
    subcode === 2534014 ||
    /already.*private.*repl|comment.*already/i.test(message)
  ) {
    return {
      category: "already_replied",
      isRetryable: false,
      tripCircuitBreaker: false,
      cooldownMinutes: 0,
      needsReconnect: false,
    };
  }

  if (
    code === 9007 ||
    subcode === 2207027 ||
    /media.*not ready|media id is not available/i.test(message)
  ) {
    return {
      category: "server_error",
      isRetryable: true,
      tripCircuitBreaker: false,
      cooldownMinutes: 0,
      needsReconnect: false,
    };
  }

  if (status >= 500) {
    return {
      category: "server_error",
      isRetryable: true,
      tripCircuitBreaker: false,
      cooldownMinutes: 0,
      needsReconnect: false,
    };
  }

  return {
    category: "permanent",
    isRetryable: false,
    tripCircuitBreaker: false,
    cooldownMinutes: 0,
    needsReconnect: false,
  };
}

export interface OutboundDmComplianceResult {
  ok: boolean;
  sanitizedText: string;
  truncated: boolean;
  linkCount: number;
  warnings: string[];
}

/**
 * Normalizes and validates outbound Instagram DM copy against Meta's 1,000-character
 * limit and basic spam-link hygiene.
 */
export function validateOutboundDmCompliance(
  text: string
): OutboundDmComplianceResult {
  const warnings: string[] = [];
  const normalized = (typeof text === "string" ? text : "")
    .replace(/\r\n/g, "\n")
    .replace(/\r/g, "\n")
    .replace(/\n{4,}/g, "\n\n\n")
    .trim();

  let sanitizedText = normalized;
  let truncated = false;

  if (sanitizedText.length > META_MAX_DM_CHARS) {
    const slice = sanitizedText.slice(0, META_MAX_DM_CHARS - 1);
    const lastBreak = Math.max(slice.lastIndexOf(" "), slice.lastIndexOf("\n"));
    let cut =
      lastBreak >= META_MAX_DM_CHARS - 160 ? slice.slice(0, lastBreak) : slice;
    cut = cut.trimEnd();
    if (cut.length > 0) {
      const lastCodeUnit = cut.charCodeAt(cut.length - 1);
      if (lastCodeUnit >= 0xd800 && lastCodeUnit <= 0xdbff) {
        cut = cut.slice(0, -1);
      }
    }
    sanitizedText = `${cut}…`;
    truncated = true;
    warnings.push(
      `Message exceeded Meta's ${META_MAX_DM_CHARS}-character DM limit and was truncated.`
    );
  }

  const linkMatches = sanitizedText.match(/https?:\/\/[^\s)]+/gi);
  const linkCount = linkMatches ? linkMatches.length : 0;
  if (linkCount > 3) {
    warnings.push(
      `Message contains ${linkCount} links; more than 3 links can increase spam-filter risk.`
    );
  }

  return {
    ok: sanitizedText.length > 0,
    sanitizedText,
    truncated,
    linkCount,
    warnings,
  };
}

/**
 * Computes human-like randomized queue delay in seconds, adaptively backing off
 * when Meta API usage headers indicate throttling risk.
 */
export function computeComplianceDelaySeconds(params: {
  eventType: "comment" | "story_reply" | "dm_inbound" | "dm_echo";
  metaUsagePct?: number;
  randomInt?: (min: number, maxExclusive: number) => number;
}): number {
  const rng =
    params.randomInt ??
    ((min: number, maxExclusive: number) =>
      min + Math.floor(Math.random() * Math.max(1, maxExclusive - min)));

  if (params.eventType === "dm_echo") {
    return 1;
  }

  let delay: number;
  switch (params.eventType) {
    case "dm_inbound":
      delay = rng(1, 4);
      break;
    case "story_reply":
      delay = rng(2, 6);
      break;
    case "comment":
    default:
      delay = rng(3, 10);
      break;
  }

  const usage = Number.isFinite(params.metaUsagePct)
    ? (params.metaUsagePct as number)
    : 0;
  if (usage >= 90) {
    delay += 30;
  } else if (usage >= 75) {
    delay += 12;
  }

  return Math.max(1, Math.floor(delay));
}
