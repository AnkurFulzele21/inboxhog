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
