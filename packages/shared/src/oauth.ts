import crypto from "node:crypto";
import { isSafeOutboundWebhookUrl } from "./outbound-webhook.js";

export const OAUTH_SCOPES = [
  "reels:write",
  "playbooks:write",
  "inbox:read",
  "inbox:write",
  "leads:read",
  "stats:read",
  "mcp:tools",
] as const;

export type OAuthScope = (typeof OAUTH_SCOPES)[number];

const OAUTH_SCOPE_SET = new Set<string>(OAUTH_SCOPES);
const PKCE_VERIFIER_RE = /^[A-Za-z0-9._~-]{43,128}$/;

export function sha256Hex(value: string): string {
  return crypto.createHash("sha256").update(value, "utf8").digest("hex");
}

function toBase64Url(buf: Buffer): string {
  return buf
    .toString("base64")
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/g, "");
}

export function computePkceS256Challenge(verifier: string): string {
  const digest = crypto.createHash("sha256").update(verifier, "ascii").digest();
  return toBase64Url(digest);
}

/**
 * Verifies an RFC 7636 PKCE `S256` code_verifier against the stored challenge
 * using constant-time byte comparison.
 */
export function verifyPkceS256(
  verifier: string,
  expectedChallenge: string
): boolean {
  if (!PKCE_VERIFIER_RE.test(verifier) || !expectedChallenge) {
    return false;
  }
  const actual = Buffer.from(computePkceS256Challenge(verifier), "utf8");
  const expected = Buffer.from(expectedChallenge.trim(), "utf8");
  if (actual.length !== expected.length) {
    return false;
  }
  return crypto.timingSafeEqual(actual, expected);
}

function isLoopbackHttpUrl(parsed: URL): boolean {
  if (parsed.protocol !== "http:") return false;
  return (
    parsed.hostname === "127.0.0.1" ||
    parsed.hostname === "localhost" ||
    parsed.hostname === "[::1]"
  );
}

/**
 * Matches a candidate redirect URI against registered client URIs.
 * Supports exact matching plus RFC 8252 dynamic loopback port matching
 * for native CLI clients (`http://127.0.0.1:<port>/callback`).
 */
export function isAllowedRedirectUri(
  registeredUris: ReadonlyArray<string>,
  candidateUri: string
): boolean {
  let candidate: URL;
  try {
    candidate = new URL(candidateUri.trim());
  } catch {
    return false;
  }

  if (candidate.hash || candidate.username || candidate.password) {
    return false;
  }

  for (const rawReg of registeredUris) {
    let reg: URL;
    try {
      reg = new URL(rawReg.trim());
    } catch {
      continue;
    }

    if (reg.toString() === candidate.toString()) {
      return true;
    }

    // RFC 8252 §7.3: Allow ephemeral port on loopback redirect URIs.
    if (
      isLoopbackHttpUrl(reg) &&
      isLoopbackHttpUrl(candidate) &&
      reg.port === "" &&
      reg.hostname === candidate.hostname &&
      reg.pathname === candidate.pathname &&
      reg.search === candidate.search
    ) {
      return true;
    }
  }

  return false;
}

/**
 * Validates Dynamic Client Registration (DCR) redirect URIs:
 * allows SSRF-safe HTTPS URLs or loopback HTTP callback URLs (no fragments/userinfo).
 */
export function isAllowedDcrRedirectUri(uri: string): boolean {
  let parsed: URL;
  try {
    parsed = new URL(uri.trim());
  } catch {
    return false;
  }

  if (parsed.hash || parsed.username || parsed.password) {
    return false;
  }

  if (isLoopbackHttpUrl(parsed)) {
    return true;
  }

  return isSafeOutboundWebhookUrl(uri);
}

/**
 * Parses a space- or comma-delimited OAuth scope string into validated unique scopes.
 * Defaults to all `OAUTH_SCOPES` only when empty/omitted; returns `[]` if a non-empty
 * request contains zero valid scopes (fail closed).
 */
export function normalizeRequestedScopes(rawScope?: string | null): OAuthScope[] {
  const trimmed = (rawScope ?? "").trim();
  if (!trimmed) {
    return [...OAUTH_SCOPES];
  }

  const seen = new Set<OAuthScope>();
  for (const token of trimmed.split(/[\s,]+/)) {
    const candidate = token.trim();
    if (OAUTH_SCOPE_SET.has(candidate)) {
      seen.add(candidate as OAuthScope);
    }
  }

  return Array.from(seen);
}

export const WORKSPACE_API_KEY_PREFIX = "ih_live_";
const WORKSPACE_API_KEY_RE = /^ih_live_[0-9a-f]{48}$/;

export function isWorkspaceApiKeyFormat(token: string): boolean {
  return WORKSPACE_API_KEY_RE.test(token.trim());
}

const ALLOWED_META_RETURN_PATHS = new Set<string>([
  "/dashboard",
  "/dashboard/schedule",
  "/dashboard/settings",
  "/dashboard/onboarding",
  "/dashboard/accounts",
  "/oauth/authorize",
]);

/**
 * Strictly sanitizes post-Meta-OAuth return paths so Meta redirects can only
 * land on `/dashboard`, `/dashboard/schedule`, `/dashboard/settings`,
 * `/dashboard/onboarding`, `/dashboard/accounts`, or `/oauth/authorize`
 * on the same origin.
 */
export const MAX_AUTH_NEXT_PATH_LENGTH = 2500;

/**
 * Safely validates a same-origin relative `next` redirect path across auth
 * entrypoints (`/login`, email auth, Google OIDC, `/auth/callback`, `/subscribe`).
 * Sized to preserve full OAuth 2.1 `/oauth/authorize?...` query strings (up to 2,500 chars).
 */
export function sanitizeAuthNextPath(
  raw: string | null | undefined,
  canonicalOrigin: string,
  fallback = "/dashboard"
): string {
  if (typeof raw !== "string") return fallback;
  const value = raw.trim();
  if (
    !value ||
    value.length > MAX_AUTH_NEXT_PATH_LENGTH ||
    !value.startsWith("/") ||
    value.startsWith("//") ||
    value.includes("\\") ||
    /[\x00-\x1f\x7f]/.test(value)
  ) {
    return fallback;
  }
  try {
    const resolved = new URL(value, canonicalOrigin);
    if (resolved.origin !== canonicalOrigin) return fallback;
    const out = `${resolved.pathname}${resolved.search}${resolved.hash}`;
    return out.length <= MAX_AUTH_NEXT_PATH_LENGTH ? out : fallback;
  } catch {
    return fallback;
  }
}

/**
 * Detects a friendly client label when an auth/subscribe `next` path originates
 * from an OAuth 2.1 `/oauth/authorize?...` flow so UIs can reassure the user they
 * will return right back to their AI agent or CLI.
 */
export function detectOAuthOriginLabel(
  nextPath: string | null | undefined
): string | null {
  if (typeof nextPath !== "string") return null;
  const trimmed = nextPath.trim();
  if (!trimmed.startsWith("/oauth/authorize?")) return null;

  let parsed: URL;
  try {
    parsed = new URL(trimmed, "https://inboxhog.local");
  } catch {
    return "your AI agent";
  }

  const clientId = (parsed.searchParams.get("client_id") ?? "").trim().toLowerCase();
  const redirectUri = (parsed.searchParams.get("redirect_uri") ?? "").trim();

  if (clientId === "inboxhog-cli" || /cli/.test(clientId)) {
    return "InboxHog CLI";
  }

  if (redirectUri) {
    try {
      const target = new URL(redirectUri);
      const host = target.hostname.toLowerCase();
      if (host.includes("claude.ai") || host.includes("anthropic.com")) {
        return "Claude";
      }
      if (host.includes("chatgpt.com") || host.includes("openai.com")) {
        return "ChatGPT";
      }
      if (host.includes("antigravity") || host.includes("google")) {
        return "Antigravity";
      }
      if (host.includes("cursor")) {
        return "Cursor";
      }
      if (isLoopbackHttpUrl(target)) {
        return "your local agent";
      }
    } catch {
      // Fall through to generic label.
    }
  }

  return "your AI agent";
}

export function sanitizeMetaReturnTo(raw: string | null | undefined): string {
  const fallback = "/dashboard/settings";
  if (typeof raw !== "string") return fallback;
  const trimmed = raw.trim();
  if (!trimmed || trimmed.length > 3000) return fallback;
  if (/[\x00-\x1f\x7f\\]/.test(trimmed)) return fallback;
  if (!trimmed.startsWith("/") || trimmed.startsWith("//")) return fallback;

  let parsed: URL;
  try {
    parsed = new URL(trimmed, "https://inboxhog.local");
  } catch {
    return fallback;
  }

  if (parsed.origin !== "https://inboxhog.local") return fallback;
  if (!ALLOWED_META_RETURN_PATHS.has(parsed.pathname)) return fallback;

  parsed.searchParams.delete("meta_connected");
  parsed.searchParams.delete("meta_error");
  parsed.hash = "";

  const result = `${parsed.pathname}${parsed.search}`;
  return result.length <= 2400 ? result : fallback;
}
