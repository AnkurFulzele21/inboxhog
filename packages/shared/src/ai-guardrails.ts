import {
  validateApprovedLinks,
  type AiCloserOutput,
  type ApprovedLink,
  type SafetyMode,
} from "./schemas.js";

export const META_REPLY_WINDOW_MS = 24 * 60 * 60 * 1000;
export const META_PRIVATE_REPLY_WINDOW_MS = 7 * 24 * 60 * 60 * 1000;

export type GuardrailDecision =
  | { action: "auto_send"; reason: "approved" }
  | {
      action: "draft_pending";
      reason:
        | "unauthorized_url"
        | "ai_paused"
        | "model_requested_human"
        | "draft_approve_mode";
      unauthorizedUrls?: string[];
    }
  | { action: "blocked_window_expired"; reason: "meta_24h_window_expired" };

/**
 * Evaluates all 3 hard AI Closer guardrails before any outbound DM can fire:
 * 1. Approved URL whitelist (blocks hallucinated or prompt-injected URLs).
 * 2. Meta 24-hour customer messaging window.
 * 3. Default `draft_approve` safety mode, `ai_paused`, and `shouldPauseForHuman`.
 */
export function evaluateAiCloserGuardrails(params: {
  output: AiCloserOutput;
  approvedLinks: ReadonlyArray<ApprovedLink>;
  safetyMode: SafetyMode;
  aiPaused: boolean;
  lastInboundAt: string | Date;
  now?: Date;
}): GuardrailDecision {
  // Hard Guardrail 1 — Approved URL Whitelist
  const linkCheck = validateApprovedLinks(
    params.output.replyText,
    params.approvedLinks
  );
  if (!linkCheck.ok) {
    return {
      action: "draft_pending",
      reason: "unauthorized_url",
      unauthorizedUrls: linkCheck.unauthorizedUrls,
    };
  }

  // Hard Guardrail 2 — 24-Hour Meta Window
  const nowMs = (params.now ?? new Date()).getTime();
  const lastInboundMs =
    params.lastInboundAt instanceof Date
      ? params.lastInboundAt.getTime()
      : new Date(params.lastInboundAt).getTime();

  if (!Number.isFinite(lastInboundMs) || nowMs - lastInboundMs >= META_REPLY_WINDOW_MS) {
    return {
      action: "blocked_window_expired",
      reason: "meta_24h_window_expired",
    };
  }

  // Hard Guardrail 3 — Safety Mode / Human Pause
  if (params.aiPaused) {
    return { action: "draft_pending", reason: "ai_paused" };
  }
  if (params.output.shouldPauseForHuman) {
    return { action: "draft_pending", reason: "model_requested_human" };
  }
  if (params.safetyMode !== "auto_send") {
    return { action: "draft_pending", reason: "draft_approve_mode" };
  }

  return { action: "auto_send", reason: "approved" };
}

export const DEFAULT_AI_PROVIDER_ORDER = ["gemini", "openai", "anthropic"] as const;
export type AiProviderId = (typeof DEFAULT_AI_PROVIDER_ORDER)[number];

/**
 * Parses a comma-separated `AI_PROVIDER_ORDER` env value into a deduplicated,
 * allowlisted provider failover sequence (defaults to gemini -> openai -> anthropic).
 */
export function parseAiProviderOrder(raw?: string | null): AiProviderId[] {
  const allowed = new Set<string>(DEFAULT_AI_PROVIDER_ORDER);
  const parsed: AiProviderId[] = [];
  if (raw) {
    for (const part of raw.split(",")) {
      const cleaned = part.trim().toLowerCase();
      if (allowed.has(cleaned) && !parsed.includes(cleaned as AiProviderId)) {
        parsed.push(cleaned as AiProviderId);
      }
    }
  }
  return parsed.length > 0 ? parsed : [...DEFAULT_AI_PROVIDER_ORDER];
}

/**
 * Lightweight fallback email extractor so obvious emails in inbound DMs
 * are captured into `leads` even when no AI provider key is configured yet.
 */
export function extractEmailFallback(text: string): string | null {
  const match = text.match(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,24}/);
  if (!match) return null;
  const candidate = match[0].toLowerCase().trim();
  return candidate.length <= 254 ? candidate : null;
}

const AI_DISCLOSURE_PREFIX = "[Automated assistant] ";
const AI_DISCLOSURE_PATTERN =
  /\b(automated\s+assistant|ai\s+assistant|virtual\s+assistant)\b/i;

/**
 * Optionally prepends a clear automated-assistant disclosure to AI-generated
 * DM replies while keeping total length <= 1000 UTF-16 code units without
 * splitting surrogate pairs.
 */
export function applyAiAssistantDisclosure(
  replyText: string,
  enabled: boolean
): string {
  if (!enabled || !replyText.trim()) return replyText;
  if (AI_DISCLOSURE_PATTERN.test(replyText)) return replyText;

  const combined = `${AI_DISCLOSURE_PREFIX}${replyText.trim()}`;
  if (combined.length <= 1000) return combined;

  let cut = combined.slice(0, 999);
  const lastCode = cut.charCodeAt(cut.length - 1);
  if (lastCode >= 0xd800 && lastCode <= 0xdbff) {
    cut = cut.slice(0, -1);
  }
  return `${cut}…`;
}

const KNOWLEDGE_PLACEHOLDER_TOKEN_RE = /\[[A-Za-z][A-Za-z0-9 /_-]{2,48}\]/g;
const PLACEHOLDER_SOURCE_HOSTS = new Set([
  "yourbrand.com",
  "yourdomain.com",
  "example.com",
]);

/**
 * Finds unfilled template placeholders in knowledge source fields (e.g.
 * `[Offer name]`, `[price]`) or placeholder hostnames in `sourceUrl`
 * (`yourbrand.com`, `yourdomain.com`, `example.com`).
 */
export function findUnfilledKnowledgePlaceholders(input: {
  title?: string;
  content?: string;
  sourceUrl?: string;
}): string[] {
  const found = new Set<string>();

  for (const field of [input.title, input.content]) {
    if (!field) continue;
    const matches = field.match(KNOWLEDGE_PLACEHOLDER_TOKEN_RE);
    if (!matches) continue;
    for (const token of matches) {
      found.add(token);
    }
  }

  const rawUrl = input.sourceUrl?.trim();
  if (rawUrl) {
    try {
      const host = new URL(rawUrl).hostname.toLowerCase();
      for (const placeholderHost of PLACEHOLDER_SOURCE_HOSTS) {
        if (host === placeholderHost || host.endsWith(`.${placeholderHost}`)) {
          found.add(host);
          break;
        }
      }
    } catch {
      // Ignore invalid URLs here; schema validation reports URL syntax errors.
    }
  }

  return Array.from(found);
}
