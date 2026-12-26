import crypto from "node:crypto";
import type { NextResponse } from "next/server";
import { sanitizeAuthNextPath } from "@inboxhog/shared";

export const OAUTH_PENDING_COOKIE_NAME = "ih_oauth_pending";
export const OAUTH_PENDING_TTL_MS = 15 * 60 * 1000;

interface PendingOAuthPayload {
  returnTo: string;
  iat: number;
}

function deriveCookieKey(tokenEncryptionKeyHex: string): Buffer {
  const normalized = tokenEncryptionKeyHex.trim();
  if (!/^[0-9a-f]{64}$/i.test(normalized)) {
    throw new Error("TOKEN_ENCRYPTION_KEY must be a 64-character hex string.");
  }
  return crypto
    .createHmac("sha256", Buffer.from(normalized, "hex"))
    .update("inboxhog:oauth-pending:v1", "utf8")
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

function sanitizePendingReturnTo(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  const sanitized = sanitizeAuthNextPath(raw, "https://inboxhog.local", "");
  if (!sanitized.startsWith("/oauth/authorize?")) return null;
  return sanitized;
}

export function signPendingOAuthCookie(
  returnTo: string,
  encryptionKeyHex: string
): string | null {
  const safeReturnTo = sanitizePendingReturnTo(returnTo);
  if (!safeReturnTo) return null;
  if (!/^[0-9a-f]{64}$/i.test(encryptionKeyHex.trim())) return null;

  const key = deriveCookieKey(encryptionKeyHex);
  const payload: PendingOAuthPayload = {
    returnTo: safeReturnTo,
    iat: Date.now(),
  };
  const body = toBase64Url(Buffer.from(JSON.stringify(payload), "utf8"));
  const sig = toBase64Url(
    crypto.createHmac("sha256", key).update(body, "utf8").digest()
  );
  const cookieValue = `${body}.${sig}`;
  return Buffer.byteLength(cookieValue, "utf8") <= 3800 ? cookieValue : null;
}

export function verifyPendingOAuthCookie(
  cookieValue: string | undefined,
  encryptionKeyHex: string
): string | null {
  if (!cookieValue || !/^[0-9a-f]{64}$/i.test(encryptionKeyHex.trim())) {
    return null;
  }
  const parts = cookieValue.split(".");
  if (parts.length !== 2) return null;
  const [body, sig] = parts;
  if (!body || !sig) return null;

  const actualSig = fromBase64Url(sig);
  const key = deriveCookieKey(encryptionKeyHex);
  const expectedSig = crypto.createHmac("sha256", key).update(body, "utf8").digest();
  if (!actualSig || actualSig.length !== expectedSig.length) return null;
  if (!crypto.timingSafeEqual(actualSig, expectedSig)) return null;

  const payloadBuf = fromBase64Url(body);
  if (!payloadBuf) return null;

  let parsed: PendingOAuthPayload;
  try {
    parsed = JSON.parse(payloadBuf.toString("utf8")) as PendingOAuthPayload;
  } catch {
    return null;
  }

  if (
    typeof parsed.returnTo !== "string" ||
    typeof parsed.iat !== "number" ||
    !Number.isFinite(parsed.iat)
  ) {
    return null;
  }

  const now = Date.now();
  if (now - parsed.iat > OAUTH_PENDING_TTL_MS || parsed.iat > now + 30_000) {
    return null;
  }

  return sanitizePendingReturnTo(parsed.returnTo);
}

export function setPendingOAuthCookie(
  response: NextResponse,
  returnTo: string,
  secure: boolean
): boolean {
  const encryptionKey = process.env.TOKEN_ENCRYPTION_KEY?.trim() ?? "";
  const signed = signPendingOAuthCookie(returnTo, encryptionKey);
  if (!signed) return false;

  response.cookies.set(OAUTH_PENDING_COOKIE_NAME, signed, {
    httpOnly: true,
    sameSite: "lax",
    secure,
    path: "/",
    maxAge: Math.floor(OAUTH_PENDING_TTL_MS / 1000),
  });
  return true;
}

export function clearPendingOAuthCookie(
  response: NextResponse,
  secure: boolean
): void {
  response.cookies.set(OAUTH_PENDING_COOKIE_NAME, "", {
    httpOnly: true,
    sameSite: "lax",
    secure,
    path: "/",
    maxAge: 0,
  });
}
