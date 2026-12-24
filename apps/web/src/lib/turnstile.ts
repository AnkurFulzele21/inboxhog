import {
  evaluateTurnstileResponse,
  isValidTurnstileToken,
  resolveTurnstileHostnames,
  type TurnstileVerifyResult,
} from "@inboxhog/shared";

export async function verifyTurnstileServer(params: {
  token: unknown;
  expectedAction: string;
  remoteIp?: string;
  canonicalOrigin: string;
}): Promise<{ ok: true; skipped?: true } | { ok: false; reason: string }> {
  const siteKey = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY?.trim() ?? "";
  const secret = (
    process.env.TURNSTILE_SECRET_KEY ??
    process.env.TURNSTILE_SECRET ??
    ""
  ).trim();

  // Graceful skip for local dev or explicit self-hoster opt-out; fail closed in production.
  if (!siteKey && !secret) {
    if (
      process.env.NODE_ENV === "production" &&
      process.env.ALLOW_DISABLE_TURNSTILE !== "true"
    ) {
      return {
        ok: false,
        reason: "Turnstile must be configured in production.",
      };
    }
    return { ok: true, skipped: true };
  }

  // Fail closed if only one side is configured.
  if (!secret) {
    return { ok: false, reason: "Turnstile secret is not configured." };
  }

  if (!isValidTurnstileToken(params.token)) {
    return { ok: false, reason: "Missing or invalid Turnstile token." };
  }

  const expectedHostnames = resolveTurnstileHostnames({
    envHostnames: process.env.TURNSTILE_HOSTNAMES,
    canonicalOrigin: params.canonicalOrigin,
    nodeEnv: process.env.NODE_ENV,
  });
  if (expectedHostnames.size === 0) {
    return { ok: false, reason: "No allowed Turnstile hostnames configured." };
  }

  const body = new URLSearchParams({
    secret,
    response: params.token,
  });
  if (params.remoteIp?.trim()) {
    body.set("remoteip", params.remoteIp.trim());
  }

  let result: TurnstileVerifyResult;
  try {
    const res = await fetch(
      "https://challenges.cloudflare.com/turnstile/v0/siteverify",
      {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        signal: AbortSignal.timeout(10_000),
        body,
      }
    );
    if (!res.ok) {
      return { ok: false, reason: `Turnstile upstream returned ${res.status}.` };
    }
    result = (await res.json()) as TurnstileVerifyResult;
  } catch {
    return { ok: false, reason: "Turnstile verification request failed." };
  }

  return evaluateTurnstileResponse({
    result,
    expectedAction: params.expectedAction,
    expectedHostnames,
  });
}
