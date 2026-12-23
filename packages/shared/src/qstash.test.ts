import crypto from "node:crypto";
import { describe, expect, it } from "vitest";
import { verifyQstashSignature } from "./qstash.js";

function b64url(input: string | Buffer): string {
  return Buffer.from(input)
    .toString("base64")
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/g, "");
}

function signTestJwt(
  payload: Record<string, unknown>,
  key: string,
  header: Record<string, unknown> = { alg: "HS256", typ: "JWT" }
): string {
  const h = b64url(JSON.stringify(header));
  const p = b64url(JSON.stringify(payload));
  const sig = b64url(
    crypto.createHmac("sha256", key).update(`${h}.${p}`, "utf8").digest()
  );
  return `${h}.${p}.${sig}`;
}

describe("verifyQstashSignature", () => {
  const currentKey = "sig_current_test_key_123";
  const nextKey = "sig_next_test_key_456";
  const url = "https://inboxhog.com/api/workers/process-event";
  const rawBody = JSON.stringify({ event: "comment", id: "123" });
  const now = 1_700_000_000;
  const sha256B64 = crypto.createHash("sha256").update(rawBody, "utf8").digest("base64");
  const sha256B64Url = b64url(
    crypto.createHash("sha256").update(rawBody, "utf8").digest()
  );

  const basePayload = {
    iss: "Upstash",
    sub: url,
    exp: now + 300,
    nbf: now - 10,
    body: sha256B64Url,
  };

  it("accepts a valid JWT signed with currentSigningKey", () => {
    const signature = signTestJwt(basePayload, currentKey);
    expect(
      verifyQstashSignature({
        signature,
        rawBody,
        expectedUrl: url,
        currentSigningKey: currentKey,
        nextSigningKey: nextKey,
        nowSeconds: now,
      })
    ).toEqual({ ok: true });
  });

  it("accepts a valid JWT signed with rotated nextSigningKey", () => {
    const signature = signTestJwt(basePayload, nextKey);
    expect(
      verifyQstashSignature({
        signature,
        rawBody,
        expectedUrl: url,
        currentSigningKey: currentKey,
        nextSigningKey: nextKey,
        nowSeconds: now,
      })
    ).toEqual({ ok: true });
  });

  it("accepts standard padded base64 body hash", () => {
    const signature = signTestJwt({ ...basePayload, body: sha256B64 }, currentKey);
    expect(
      verifyQstashSignature({
        signature,
        rawBody,
        expectedUrl: url,
        currentSigningKey: currentKey,
        nowSeconds: now,
      })
    ).toEqual({ ok: true });
  });

  it("rejects alg: none", () => {
    const signature = signTestJwt(basePayload, currentKey, { alg: "none", typ: "JWT" });
    const res = verifyQstashSignature({
      signature,
      rawBody,
      expectedUrl: url,
      currentSigningKey: currentKey,
      nowSeconds: now,
    });
    expect(res.ok).toBe(false);
    expect(res.reason).toBe("unsupported_alg");
  });

  it("rejects expired tokens", () => {
    const signature = signTestJwt({ ...basePayload, exp: now - 1 }, currentKey);
    const res = verifyQstashSignature({
      signature,
      rawBody,
      expectedUrl: url,
      currentSigningKey: currentKey,
      nowSeconds: now,
    });
    expect(res.ok).toBe(false);
    expect(res.reason).toBe("token_expired");
  });

  it("rejects future nbf tokens", () => {
    const signature = signTestJwt({ ...basePayload, nbf: now + 30 }, currentKey);
    const res = verifyQstashSignature({
      signature,
      rawBody,
      expectedUrl: url,
      currentSigningKey: currentKey,
      nowSeconds: now,
    });
    expect(res.ok).toBe(false);
    expect(res.reason).toBe("token_not_yet_valid");
  });

  it("rejects wrong issuer", () => {
    const signature = signTestJwt({ ...basePayload, iss: "EvilIssuer" }, currentKey);
    const res = verifyQstashSignature({
      signature,
      rawBody,
      expectedUrl: url,
      currentSigningKey: currentKey,
      nowSeconds: now,
    });
    expect(res.ok).toBe(false);
    expect(res.reason).toBe("invalid_issuer");
  });

  it("rejects mismatched subject URL", () => {
    const signature = signTestJwt(
      { ...basePayload, sub: "https://other.example/api/workers/process-event" },
      currentKey
    );
    const res = verifyQstashSignature({
      signature,
      rawBody,
      expectedUrl: url,
      currentSigningKey: currentKey,
      nowSeconds: now,
    });
    expect(res.ok).toBe(false);
    expect(res.reason).toBe("subject_mismatch");
  });

  it("rejects tampered body", () => {
    const signature = signTestJwt(basePayload, currentKey);
    const res = verifyQstashSignature({
      signature,
      rawBody: JSON.stringify({ event: "comment", id: "999" }),
      expectedUrl: url,
      currentSigningKey: currentKey,
      nowSeconds: now,
    });
    expect(res.ok).toBe(false);
    expect(res.reason).toBe("body_hash_mismatch");
  });
});
