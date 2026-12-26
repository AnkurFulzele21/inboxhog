/**
 * Client-safe OAuth redirect helpers (zero Node imports).
 * Kept in sync with `packages/shared/src/oauth.ts`.
 */

export const MAX_AUTH_NEXT_PATH_LENGTH = 2500;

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
      if (
        target.protocol === "http:" &&
        (host === "127.0.0.1" || host === "localhost" || host === "[::1]")
      ) {
        return "your local agent";
      }
    } catch {
      // Fall through to generic label.
    }
  }

  return "your AI agent";
}
