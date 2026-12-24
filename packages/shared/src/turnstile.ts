const LOCAL_HOSTNAMES = new Set(["localhost", "127.0.0.1", "::1", "[::1]"]);

export interface TurnstileVerifyResult {
  success?: boolean;
  action?: string;
  hostname?: string;
  "error-codes"?: string[];
}

export function isValidTurnstileToken(token: unknown): token is string {
  return (
    typeof token === "string" &&
    token.trim().length > 0 &&
    token.length <= 2048
  );
}

/**
 * Resolves the strict allowed hostname set for Turnstile siteverify.
 * When `TURNSTILE_HOSTNAMES` is provided, strips localhost/127.0.0.1 in production
 * whenever the canonical app origin itself is not localhost.
 */
export function resolveTurnstileHostnames(params: {
  envHostnames?: string;
  canonicalOrigin: string;
  nodeEnv?: string;
}): Set<string> {
  let canonicalHost = "";
  try {
    canonicalHost = new URL(params.canonicalOrigin).hostname.toLowerCase();
  } catch {
    canonicalHost = "";
  }

  const isProdNonLocal =
    params.nodeEnv === "production" &&
    Boolean(canonicalHost) &&
    !LOCAL_HOSTNAMES.has(canonicalHost);

  const raw = params.envHostnames?.trim() ?? "";
  const hosts = new Set<string>();

  if (raw.length > 0) {
    for (const part of raw.split(",")) {
      const cleaned = part.trim().toLowerCase();
      if (!cleaned) continue;
      if (isProdNonLocal && LOCAL_HOSTNAMES.has(cleaned)) continue;
      hosts.add(cleaned);
    }
    return hosts;
  }

  if (canonicalHost) {
    hosts.add(canonicalHost);
  }
  return hosts;
}

/**
 * Evaluates a Cloudflare Turnstile siteverify JSON payload strictly.
 */
export function evaluateTurnstileResponse(params: {
  result: TurnstileVerifyResult | null | undefined;
  expectedAction: string;
  expectedHostnames: Set<string>;
}): { ok: true } | { ok: false; reason: string } {
  const { result, expectedAction, expectedHostnames } = params;
  if (expectedHostnames.size === 0) {
    return { ok: false, reason: "No allowed Turnstile hostnames configured." };
  }
  if (!result || result.success !== true) {
    return { ok: false, reason: "Turnstile verification failed." };
  }
  if (result.action !== expectedAction) {
    return { ok: false, reason: "Turnstile action mismatch." };
  }
  const hostname =
    typeof result.hostname === "string"
      ? result.hostname.trim().toLowerCase()
      : "";
  if (!hostname || !expectedHostnames.has(hostname)) {
    return { ok: false, reason: "Turnstile hostname mismatch." };
  }
  return { ok: true };
}
