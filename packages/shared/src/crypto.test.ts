import crypto from "node:crypto";
import { describe, expect, it } from "vitest";
import {
  decryptSecret,
  encryptSecret,
  verifyMetaWebhookSignature,
} from "./crypto.js";

const VALID_HEX_KEY =
  "0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef";

describe("AES-256-GCM token vault", () => {
  it("encrypts and decrypts a Meta access token cleanly", () => {
    const token = "IGQWRP_mock_meta_long_lived_token_12345";
    const encrypted = encryptSecret(token, VALID_HEX_KEY);

    expect(encrypted.startsWith("v1:")).toBe(true);
    expect(encrypted).not.toContain(token);
    expect(decryptSecret(encrypted, VALID_HEX_KEY)).toBe(token);
  });

  it("produces unique ciphertexts for identical plaintexts using random IVs", () => {
    const token = "same-token-value";
    const first = encryptSecret(token, VALID_HEX_KEY);
    const second = encryptSecret(token, VALID_HEX_KEY);

    expect(first).not.toBe(second);
    expect(decryptSecret(first, VALID_HEX_KEY)).toBe(token);
    expect(decryptSecret(second, VALID_HEX_KEY)).toBe(token);
  });

  it("rejects tampered ciphertext or invalid key", () => {
    const encrypted = encryptSecret("secret-token", VALID_HEX_KEY);
    const parts = encrypted.split(":");
    const flippedCiphertext =
      (parts[3][0] === "a" ? "b" : "a") + parts[3].slice(1);
    const tampered = [parts[0], parts[1], parts[2], flippedCiphertext].join(":");

    expect(() => decryptSecret(tampered, VALID_HEX_KEY)).toThrow();
    expect(() => encryptSecret("secret-token", "too-short")).toThrow();
  });

  it("rejects truncated GCM auth tags and malformed hex IV/tag inputs", () => {
    const encrypted = encryptSecret("secret-token", VALID_HEX_KEY);
    const parts = encrypted.split(":");
    const truncatedTag = [parts[0], parts[1], parts[2].slice(0, 8), parts[3]].join(":");
    const badIv = [parts[0], "zz" + parts[1].slice(2), parts[2], parts[3]].join(":");

    expect(() => decryptSecret(truncatedTag, VALID_HEX_KEY)).toThrow();
    expect(() => decryptSecret(badIv, VALID_HEX_KEY)).toThrow();
  });
});

describe("verifyMetaWebhookSignature", () => {
  const appSecret = "meta_app_secret_test";
  const payload = JSON.stringify({ object: "instagram", entry: [] });

  it("accepts a valid sha256 signature header", () => {
    const sig =
      "sha256=" +
      crypto.createHmac("sha256", appSecret).update(payload, "utf8").digest("hex");

    expect(verifyMetaWebhookSignature(payload, sig, appSecret)).toBe(true);
  });

  it("rejects missing or invalid signatures", () => {
    expect(verifyMetaWebhookSignature(payload, null, appSecret)).toBe(false);
    expect(verifyMetaWebhookSignature(payload, "sha256=deadbeef", appSecret)).toBe(
      false
    );
  });
});
