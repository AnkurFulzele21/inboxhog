import crypto from "node:crypto";

export const ALLOWED_MEDIA_MIME_TYPES = [
  "video/mp4",
  "image/jpeg",
  "image/png",
] as const;

export type AllowedMediaMimeType = (typeof ALLOWED_MEDIA_MIME_TYPES)[number];

export const MAX_MEDIA_BYTES = 100 * 1024 * 1024; // 100 MB

const MIME_TO_EXT: Record<AllowedMediaMimeType, string> = {
  "video/mp4": "mp4",
  "image/jpeg": "jpg",
  "image/png": "png",
};

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function isAllowedMediaMimeType(value: string): value is AllowedMediaMimeType {
  return (ALLOWED_MEDIA_MIME_TYPES as ReadonlyArray<string>).includes(value);
}

/**
 * Generates an immutable, workspace-scoped R2 object key.
 * Never incorporates user-supplied filenames.
 */
export function buildWorkspaceMediaKey(params: {
  workspaceId: string;
  mimeType: AllowedMediaMimeType;
  now?: Date;
}): string {
  if (!UUID_REGEX.test(params.workspaceId)) {
    throw new Error("Invalid workspaceId UUID.");
  }
  const ext = MIME_TO_EXT[params.mimeType];
  const now = params.now ?? new Date();
  const yyyy = String(now.getUTCFullYear());
  const mm = String(now.getUTCMonth() + 1).padStart(2, "0");
  return `${params.workspaceId}/reels/${yyyy}/${mm}/${crypto.randomUUID()}.${ext}`;
}

/**
 * Validates that an R2 object key strictly belongs to the given workspace
 * and matches the server-generated path shape (blocks traversal and spoofing).
 */
export function isWorkspaceMediaKey(
  objectKey: string,
  workspaceId: string
): boolean {
  if (!UUID_REGEX.test(workspaceId)) return false;
  if (!objectKey || objectKey.includes("..") || objectKey.includes("\\")) {
    return false;
  }
  const pattern = new RegExp(
    `^${workspaceId}/reels/\\d{4}/\\d{2}/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\\.(mp4|jpg|png)$`,
    "i"
  );
  return pattern.test(objectKey);
}

function sha256Hex(data: string): string {
  return crypto.createHash("sha256").update(data, "utf8").digest("hex");
}

function hmacSha256(key: string | Buffer, data: string): Buffer {
  return crypto.createHmac("sha256", key).update(data, "utf8").digest();
}

function encodeRfc3986(value: string): string {
  return encodeURIComponent(value).replace(
    /[!'()*]/g,
    (ch) => `%${ch.charCodeAt(0).toString(16).toUpperCase()}`
  );
}

function formatAmzDate(date: Date): { amzDate: string; dateStamp: string } {
  const iso = date.toISOString().replace(/[:-]|\.\d{3}/g, "");
  return {
    amzDate: iso,
    dateStamp: iso.slice(0, 8),
  };
}

export interface R2PresignInput {
  accountId: string;
  accessKeyId: string;
  secretAccessKey: string;
  bucket: string;
  objectKey: string;
  contentType: AllowedMediaMimeType;
  contentLength: number;
  expiresInSeconds?: number;
  now?: Date;
}

/**
 * Generates an AWS SigV4 presigned PUT URL for Cloudflare R2 without external SDKs.
 * Signs `content-length`, `content-type`, and `host` headers so declared size limits
 * cannot be bypassed at upload time.
 */
export function createR2PresignedPutUrl(input: R2PresignInput): {
  uploadUrl: string;
  expiresInSeconds: number;
} {
  if (!/^[a-z0-9-]+$/i.test(input.accountId)) {
    throw new Error("Invalid R2 account ID.");
  }
  if (!/^[a-z0-9][a-z0-9.-]{1,62}$/i.test(input.bucket)) {
    throw new Error("Invalid R2 bucket name.");
  }
  if (!input.objectKey || input.objectKey.includes("..") || input.objectKey.includes("\\")) {
    throw new Error("Invalid R2 object key.");
  }
  if (!isAllowedMediaMimeType(input.contentType)) {
    throw new Error("Unsupported media MIME type.");
  }
  if (
    !Number.isInteger(input.contentLength) ||
    input.contentLength <= 0 ||
    input.contentLength > MAX_MEDIA_BYTES
  ) {
    throw new Error("Invalid contentLength for presigned upload.");
  }

  const expiresInSeconds = Math.min(
    3600,
    Math.max(60, Math.floor(input.expiresInSeconds ?? 900))
  );
  const now = input.now ?? new Date();
  const { amzDate, dateStamp } = formatAmzDate(now);
  const region = "auto";
  const service = "s3";
  const host = `${input.accountId}.r2.cloudflarestorage.com`;
  const credentialScope = `${dateStamp}/${region}/${service}/aws4_request`;

  const encodedPath =
    "/" +
    encodeRfc3986(input.bucket) +
    "/" +
    input.objectKey.split("/").map(encodeRfc3986).join("/");

  const queryParams: Array<[string, string]> = [
    ["X-Amz-Algorithm", "AWS4-HMAC-SHA256"],
    ["X-Amz-Credential", `${input.accessKeyId}/${credentialScope}`],
    ["X-Amz-Date", amzDate],
    ["X-Amz-Expires", String(expiresInSeconds)],
    ["X-Amz-SignedHeaders", "content-length;content-type;host"],
  ];

  const canonicalQuery = queryParams
    .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
    .map(([k, v]) => `${encodeRfc3986(k)}=${encodeRfc3986(v)}`)
    .join("&");

  const canonicalHeaders =
    `content-length:${input.contentLength}\n` +
    `content-type:${input.contentType}\n` +
    `host:${host}\n`;

  const canonicalRequest = [
    "PUT",
    encodedPath,
    canonicalQuery,
    canonicalHeaders,
    "content-length;content-type;host",
    "UNSIGNED-PAYLOAD",
  ].join("\n");

  const stringToSign = [
    "AWS4-HMAC-SHA256",
    amzDate,
    credentialScope,
    sha256Hex(canonicalRequest),
  ].join("\n");

  const kDate = hmacSha256(`AWS4${input.secretAccessKey}`, dateStamp);
  const kRegion = hmacSha256(kDate, region);
  const kService = hmacSha256(kRegion, service);
  const kSigning = hmacSha256(kService, "aws4_request");
  const signature = hmacSha256(kSigning, stringToSign).toString("hex");

  const uploadUrl = `https://${host}${encodedPath}?${canonicalQuery}&X-Amz-Signature=${signature}`;
  return { uploadUrl, expiresInSeconds };
}

export interface R2DeleteInput {
  accountId: string;
  accessKeyId: string;
  secretAccessKey: string;
  bucket: string;
  objectKey: string;
  now?: Date;
}

const EMPTY_PAYLOAD_SHA256 =
  "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855";

/**
 * Generates an AWS SigV4 signed DELETE request (URL + headers) for Cloudflare R2
 * without external SDKs. Used to delete Reels immediately after Meta publishes them
 * or when a user cancels a scheduled Reel.
 */
export function createR2SignedDeleteRequest(input: R2DeleteInput): {
  url: string;
  headers: Record<string, string>;
} {
  if (!/^[a-z0-9-]+$/i.test(input.accountId)) {
    throw new Error("Invalid R2 account ID.");
  }
  if (!input.accessKeyId.trim() || !input.secretAccessKey.trim()) {
    throw new Error("Missing R2 S3 credentials.");
  }
  if (
    !/^[a-z0-9][a-z0-9.-]{1,62}$/i.test(input.bucket) ||
    input.bucket.includes("..")
  ) {
    throw new Error("Invalid R2 bucket name.");
  }
  if (
    !input.objectKey ||
    input.objectKey.includes("..") ||
    input.objectKey.includes("\\") ||
    input.objectKey.includes("//") ||
    input.objectKey.includes("/./") ||
    input.objectKey.startsWith("/") ||
    /[\u0000-\u001f]/.test(input.objectKey)
  ) {
    throw new Error("Invalid R2 object key.");
  }

  const now = input.now ?? new Date();
  const { amzDate, dateStamp } = formatAmzDate(now);
  const region = "auto";
  const service = "s3";
  const host = `${input.accountId}.r2.cloudflarestorage.com`;
  const credentialScope = `${dateStamp}/${region}/${service}/aws4_request`;

  const encodedPath =
    "/" +
    encodeRfc3986(input.bucket) +
    "/" +
    input.objectKey.split("/").map(encodeRfc3986).join("/");

  const canonicalHeaders =
    `host:${host}\n` +
    `x-amz-content-sha256:${EMPTY_PAYLOAD_SHA256}\n` +
    `x-amz-date:${amzDate}\n`;
  const signedHeaders = "host;x-amz-content-sha256;x-amz-date";

  const canonicalRequest = [
    "DELETE",
    encodedPath,
    "",
    canonicalHeaders,
    signedHeaders,
    EMPTY_PAYLOAD_SHA256,
  ].join("\n");

  const stringToSign = [
    "AWS4-HMAC-SHA256",
    amzDate,
    credentialScope,
    sha256Hex(canonicalRequest),
  ].join("\n");

  const kDate = hmacSha256(`AWS4${input.secretAccessKey}`, dateStamp);
  const kRegion = hmacSha256(kDate, region);
  const kService = hmacSha256(kRegion, service);
  const kSigning = hmacSha256(kService, "aws4_request");
  const signature = hmacSha256(kSigning, stringToSign).toString("hex");

  const authorization =
    `AWS4-HMAC-SHA256 Credential=${input.accessKeyId}/${credentialScope}, ` +
    `SignedHeaders=${signedHeaders}, Signature=${signature}`;

  return {
    url: `https://${host}${encodedPath}`,
    headers: {
      Host: host,
      "x-amz-date": amzDate,
      "x-amz-content-sha256": EMPTY_PAYLOAD_SHA256,
      Authorization: authorization,
    },
  };
}
