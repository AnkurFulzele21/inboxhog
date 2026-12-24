import crypto from "node:crypto";
import { sanitizeMetaReturnTo } from "@inboxhog/shared";

export const META_OAUTH_COOKIE_NAME = "inboxhog_meta_oauth_state";
export const META_OAUTH_TTL_MS = 10 * 60 * 1000;

export interface MetaOAuthStatePayload {
  state: string;
  userId: string;
  workspaceId: string;
  iat: number;
  returnTo?: string;
}

function deriveCookieKey(tokenEncryptionKeyHex: string): Buffer {
  const normalized = tokenEncryptionKeyHex.trim();
  if (!/^[0-9a-f]{64}$/i.test(normalized)) {
    throw new Error("TOKEN_ENCRYPTION_KEY must be a 64-character hex string.");
  }
  // Domain-separated HMAC key derived from TOKEN_ENCRYPTION_KEY (never reuses AES key directly).
  return crypto
    .createHmac("sha256", Buffer.from(normalized, "hex"))
    .update("inboxhog:meta-oauth-state:v1", "utf8")
    .digest();
}

function toBase64Url(buf: Buffer): string {
  return buf.toString("base64").replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}

function fromBase64Url(input: string): Buffer | null {
  if (!/^[A-Za-z0-9\-_]+$/.test(input)) return null;
  const padded = input.replace(/-/g, "+").replace(/_/g, "/");
  return Buffer.from(padded, "base64");
}

export function signMetaOAuthStateCookie(
  payload: MetaOAuthStatePayload,
  tokenEncryptionKeyHex: string
): string {
  const key = deriveCookieKey(tokenEncryptionKeyHex);
  const body = toBase64Url(Buffer.from(JSON.stringify(payload), "utf8"));
  const sig = toBase64Url(
    crypto.createHmac("sha256", key).update(body, "utf8").digest()
  );
  return `${body}.${sig}`;
}

export function verifyMetaOAuthStateCookie(
  cookieValue: string | undefined,
  expectedState: string,
  tokenEncryptionKeyHex: string
): MetaOAuthStatePayload | null {
  if (
    !cookieValue ||
    !expectedState ||
    !/^[0-9a-f]{64}$/i.test(tokenEncryptionKeyHex.trim())
  ) {
    return null;
  }
  const parts = cookieValue.split(".");
  if (parts.length !== 2) return null;
  const [body, sig] = parts;
  if (!body || !sig) return null;

  const actualSig = fromBase64Url(sig);
  const key = deriveCookieKey(tokenEncryptionKeyHex);
  const expectedSig = crypto.createHmac("sha256", key).update(body, "utf8").digest();
  if (!actualSig || actualSig.length !== expectedSig.length) return null;
  if (!crypto.timingSafeEqual(actualSig, expectedSig)) return null;

  const payloadBuf = fromBase64Url(body);
  if (!payloadBuf) return null;

  let parsed: MetaOAuthStatePayload;
  try {
    parsed = JSON.parse(payloadBuf.toString("utf8")) as MetaOAuthStatePayload;
  } catch {
    return null;
  }

  if (
    typeof parsed.state !== "string" ||
    typeof parsed.userId !== "string" ||
    typeof parsed.workspaceId !== "string" ||
    typeof parsed.iat !== "number" ||
    !Number.isFinite(parsed.iat) ||
    (parsed.returnTo !== undefined && typeof parsed.returnTo !== "string")
  ) {
    return null;
  }

  const now = Date.now();
  if (now - parsed.iat > META_OAUTH_TTL_MS || parsed.iat > now + 30_000) {
    return null;
  }

  const actualStateBuf = Buffer.from(parsed.state, "utf8");
  const expectedStateBuf = Buffer.from(expectedState, "utf8");
  if (actualStateBuf.length !== expectedStateBuf.length) return null;
  if (!crypto.timingSafeEqual(actualStateBuf, expectedStateBuf)) return null;

  return {
    ...parsed,
    returnTo: sanitizeMetaReturnTo(parsed.returnTo),
  };
}

/**
 * Verifies the cookie signature, TTL, and user/workspace binding without checking
 * the query `state` value — used only to route `oauth_denied` / `invalid_state`
 * errors safely back to the page that started the Meta login.
 */
export function peekVerifiedMetaReturnTo(
  cookieValue: string | undefined,
  userId: string,
  workspaceId: string,
  tokenEncryptionKeyHex: string
): string {
  const fallback = "/dashboard/settings";
  if (!cookieValue || !/^[0-9a-f]{64}$/i.test(tokenEncryptionKeyHex.trim())) {
    return fallback;
  }
  const parts = cookieValue.split(".");
  if (parts.length !== 2) return fallback;
  const [body, sig] = parts;
  if (!body || !sig) return fallback;

  const actualSig = fromBase64Url(sig);
  const key = deriveCookieKey(tokenEncryptionKeyHex);
  const expectedSig = crypto.createHmac("sha256", key).update(body, "utf8").digest();
  if (!actualSig || actualSig.length !== expectedSig.length) return fallback;
  if (!crypto.timingSafeEqual(actualSig, expectedSig)) return fallback;

  const payloadBuf = fromBase64Url(body);
  if (!payloadBuf) return fallback;

  let parsed: MetaOAuthStatePayload;
  try {
    parsed = JSON.parse(payloadBuf.toString("utf8")) as MetaOAuthStatePayload;
  } catch {
    return fallback;
  }

  if (
    typeof parsed.userId !== "string" ||
    typeof parsed.workspaceId !== "string" ||
    typeof parsed.iat !== "number" ||
    !Number.isFinite(parsed.iat) ||
    (parsed.returnTo !== undefined && typeof parsed.returnTo !== "string")
  ) {
    return fallback;
  }

  const now = Date.now();
  if (now - parsed.iat > META_OAUTH_TTL_MS || parsed.iat > now + 30_000) {
    return fallback;
  }
  if (parsed.userId !== userId || parsed.workspaceId !== workspaceId) {
    return fallback;
  }

  return sanitizeMetaReturnTo(parsed.returnTo);
}
