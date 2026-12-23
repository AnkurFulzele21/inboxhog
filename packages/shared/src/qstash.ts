import crypto from "node:crypto";

export interface QstashVerifyInput {
  signature: string | null;
  rawBody: string;
  expectedUrl: string;
  currentSigningKey: string;
  nextSigningKey?: string;
  nowSeconds?: number;
}

export interface QstashVerifyResult {
  ok: boolean;
  reason?: string;
}

function isBase64Url(input: string): boolean {
  return /^[A-Za-z0-9\-_]+$/.test(input);
}

function toBase64Url(input: string): string {
  return input.replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}

function decodeBase64UrlJson(segment: string): Record<string, unknown> | null {
  if (!isBase64Url(segment)) return null;
  try {
    const padded = segment.replace(/-/g, "+").replace(/_/g, "/");
    const json = Buffer.from(padded, "base64").toString("utf8");
    const parsed = JSON.parse(json) as unknown;
    return parsed && typeof parsed === "object" && !Array.isArray(parsed)
      ? (parsed as Record<string, unknown>)
      : null;
  } catch {
    return null;
  }
}

function safeEqualUtf8(a: string, b: string): boolean {
  const bufA = Buffer.from(a, "utf8");
  const bufB = Buffer.from(b, "utf8");
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

function verifyHmacWithKey(
  signingInput: string,
  actualSigSegment: string,
  signingKey: string
): boolean {
  if (!signingKey.trim() || !isBase64Url(actualSigSegment)) return false;
  const expectedSig = toBase64Url(
    crypto.createHmac("sha256", signingKey).update(signingInput, "utf8").digest("base64")
  );
  return safeEqualUtf8(actualSigSegment, expectedSig);
}

function normalizeUrlForCompare(raw: string): string {
  return raw.endsWith("/") ? raw.slice(0, -1) : raw;
}

/**
 * Verifies an Upstash QStash `Upstash-Signature` HS256 JWT without external deps.
 * Checks algorithm, HMAC signature (current + optional next key), `iss`, `nbf`,
 * `exp`, destination `sub`, and SHA-256 `body` digest in constant time.
 */
export function verifyQstashSignature(input: QstashVerifyInput): QstashVerifyResult {
  const token = input.signature?.trim() ?? "";
  if (!token) return { ok: false, reason: "missing_signature" };

  const parts = token.split(".");
  if (parts.length !== 3) return { ok: false, reason: "malformed_jwt" };

  const [headerSeg, payloadSeg, sigSeg] = parts;
  if (!headerSeg || !payloadSeg || !sigSeg) {
    return { ok: false, reason: "malformed_jwt" };
  }

  const header = decodeBase64UrlJson(headerSeg);
  if (!header || header.alg !== "HS256") {
    return { ok: false, reason: "unsupported_alg" };
  }

  const signingInput = `${headerSeg}.${payloadSeg}`;
  const validCurrent = verifyHmacWithKey(
    signingInput,
    sigSeg,
    input.currentSigningKey
  );
  const validNext =
    !validCurrent && input.nextSigningKey
      ? verifyHmacWithKey(signingInput, sigSeg, input.nextSigningKey)
      : false;

  if (!validCurrent && !validNext) {
    return { ok: false, reason: "invalid_signature" };
  }

  const payload = decodeBase64UrlJson(payloadSeg);
  if (!payload) return { ok: false, reason: "malformed_payload" };

  if (payload.iss !== "Upstash") {
    return { ok: false, reason: "invalid_issuer" };
  }

  const now = input.nowSeconds ?? Math.floor(Date.now() / 1000);
  if (typeof payload.nbf !== "number" || typeof payload.exp !== "number") {
    return { ok: false, reason: "missing_claims" };
  }
  if (now < payload.nbf - 5) {
    return { ok: false, reason: "token_not_yet_valid" };
  }
  if (now >= payload.exp) {
    return { ok: false, reason: "token_expired" };
  }

  if (typeof payload.sub !== "string") {
    return { ok: false, reason: "missing_subject" };
  }
  if (
    payload.sub !== input.expectedUrl &&
    normalizeUrlForCompare(payload.sub) !== normalizeUrlForCompare(input.expectedUrl)
  ) {
    return { ok: false, reason: "subject_mismatch" };
  }

  if (typeof payload.body !== "string") {
    return { ok: false, reason: "missing_body_hash" };
  }
  const actualBodyHash = toBase64Url(payload.body);
  const expectedBodyHash = toBase64Url(
    crypto.createHash("sha256").update(input.rawBody, "utf8").digest("base64")
  );
  if (!safeEqualUtf8(actualBodyHash, expectedBodyHash)) {
    return { ok: false, reason: "body_hash_mismatch" };
  }

  return { ok: true };
}
