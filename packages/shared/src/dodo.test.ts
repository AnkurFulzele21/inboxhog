import crypto from "node:crypto";
import { describe, expect, it } from "vitest";
import { verifyDodoWebhookSignature } from "./dodo.js";

function sign(id: string, ts: number, rawBody: string, secret: string): string {
  const key = Buffer.from(secret.slice(6), "base64");
  const sig = crypto
    .createHmac("sha256", key)
    .update(`${id}.${ts}.${rawBody}`, "utf8")
    .digest("base64");
  return `v1,${sig}`;
}

describe("verifyDodoWebhookSignature", () => {
  const secret = `whsec_${Buffer.from("super-secret-dodo-test-key-32b!!").toString("base64")}`;
  const rawBody = JSON.stringify({ type: "subscription.active", data: { id: "sub_1" } });
  const id = "msg_123";
  const now = 1_700_000_000;

  it("accepts a valid Standard Webhooks v1 signature", () => {
    const sig = sign(id, now, rawBody, secret);
    expect(
      verifyDodoWebhookSignature({
        rawBody,
        webhookId: id,
        webhookTimestamp: String(now),
        webhookSignature: sig,
        secret,
        nowSeconds: now,
      })
    ).toEqual({ ok: true });
  });

  it("accepts valid signature within multiple space-delimited rotated signatures", () => {
    const oldSig = "v1,aW52YWxpZHNpZ25hdHVyZQ==";
    const validSig = sign(id, now, rawBody, secret);
    expect(
      verifyDodoWebhookSignature({
        rawBody,
        webhookId: id,
        webhookTimestamp: String(now),
        webhookSignature: `${oldSig} ${validSig}`,
        secret,
        nowSeconds: now,
      })
    ).toEqual({ ok: true });
  });

  it("rejects stale timestamps outside replay tolerance", () => {
    const sig = sign(id, now - 301, rawBody, secret);
    expect(
      verifyDodoWebhookSignature({
        rawBody,
        webhookId: id,
        webhookTimestamp: String(now - 301),
        webhookSignature: sig,
        secret,
        nowSeconds: now,
      })
    ).toEqual({ ok: false, reason: "timestamp_out_of_tolerance" });
  });

  it("rejects tampered body and malformed headers", () => {
    const sig = sign(id, now, rawBody, secret);
    expect(
      verifyDodoWebhookSignature({
        rawBody: '{"tampered":true}',
        webhookId: id,
        webhookTimestamp: String(now),
        webhookSignature: sig,
        secret,
        nowSeconds: now,
      })
    ).toEqual({ ok: false, reason: "signature_mismatch" });

    expect(
      verifyDodoWebhookSignature({
        rawBody,
        webhookId: null,
        webhookTimestamp: String(now),
        webhookSignature: sig,
        secret,
        nowSeconds: now,
      })
    ).toEqual({ ok: false, reason: "missing_headers" });
  });
});
