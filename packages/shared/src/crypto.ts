import crypto from "node:crypto";

const VERSION_PREFIX = "v1";
const IV_BYTES = 12;
const KEY_BYTES = 32;

function parseHexKey(hexKey: string): Buffer {
  const normalized = hexKey.trim();
  if (!/^[0-9a-fA-F]{64}$/.test(normalized)) {
    throw new Error(
      "TOKEN_ENCRYPTION_KEY must be a 64-character hex string (32 bytes)."
    );
  }
  return Buffer.from(normalized, "hex");
}

/**
 * Encrypts sensitive tokens (e.g. Meta OAuth access tokens) with AES-256-GCM.
 * Returns `v1:<ivHex>:<authTagHex>:<ciphertextHex>`.
 */
export function encryptSecret(plaintext: string, hexKey: string): string {
  if (!plaintext) {
    throw new Error("Cannot encrypt an empty secret.");
  }

  const key = parseHexKey(hexKey);
  const iv = crypto.randomBytes(IV_BYTES);
  const cipher = crypto.createCipheriv("aes-256-gcm", key, iv);
  const encrypted = Buffer.concat([
    cipher.update(plaintext, "utf8"),
    cipher.final(),
  ]);
  const authTag = cipher.getAuthTag();

  return [
    VERSION_PREFIX,
    iv.toString("hex"),
    authTag.toString("hex"),
    encrypted.toString("hex"),
  ].join(":");
}

/**
 * Decrypts a token previously encrypted by `encryptSecret`.
 * Throws if format is invalid, key mismatches, or ciphertext was tampered with.
 */
export function decryptSecret(encoded: string, hexKey: string): string {
  const parts = encoded.split(":");
  if (parts.length !== 4 || parts[0] !== VERSION_PREFIX) {
    throw new Error("Invalid encrypted secret format.");
  }

  const [, ivHex, authTagHex, ciphertextHex] = parts;
  if (!/^[0-9a-f]{24}$/i.test(ivHex)) {
    throw new Error("Invalid encrypted IV format.");
  }
  if (!/^[0-9a-f]{32}$/i.test(authTagHex)) {
    throw new Error("Invalid encrypted auth tag format.");
  }
  if (!/^[0-9a-f]+$/i.test(ciphertextHex) || ciphertextHex.length % 2 !== 0) {
    throw new Error("Invalid encrypted ciphertext format.");
  }

  const key = parseHexKey(hexKey);
  if (key.length !== KEY_BYTES) {
    throw new Error("Invalid encryption key length.");
  }
  const iv = Buffer.from(ivHex, "hex");
  const authTag = Buffer.from(authTagHex, "hex");
  const ciphertext = Buffer.from(ciphertextHex, "hex");

  const decipher = crypto.createDecipheriv("aes-256-gcm", key, iv, {
    authTagLength: 16,
  });
  decipher.setAuthTag(authTag);

  const decrypted = Buffer.concat([
    decipher.update(ciphertext),
    decipher.final(),
  ]);

  return decrypted.toString("utf8");
}

/**
 * Verifies Meta Graph API webhook `X-Hub-Signature-256` headers
 * using constant-time comparison to prevent timing side-channel attacks.
 */
export function verifyMetaWebhookSignature(
  rawBody: string,
  signatureHeader: string | null,
  appSecret: string
): boolean {
  if (!signatureHeader || !appSecret) {
    return false;
  }

  const expected =
    "sha256=" +
    crypto.createHmac("sha256", appSecret).update(rawBody, "utf8").digest("hex");

  const actualBuf = Buffer.from(signatureHeader, "utf8");
  const expectedBuf = Buffer.from(expected, "utf8");

  if (actualBuf.length !== expectedBuf.length) {
    return false;
  }

  return crypto.timingSafeEqual(actualBuf, expectedBuf);
}
