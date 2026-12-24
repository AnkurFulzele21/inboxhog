import {
  buildWorkspaceMediaKey,
  createR2PresignedPutUrl,
  createR2SignedDeleteRequest,
  isAllowedMediaMimeType,
  MAX_MEDIA_BYTES,
  type AllowedMediaMimeType,
} from "@inboxhog/shared";

export interface R2Config {
  accountId: string;
  accessKeyId: string;
  secretAccessKey: string;
  bucketName: string;
  publicUrl: string;
}

interface R2S3Config {
  accountId: string;
  accessKeyId: string;
  secretAccessKey: string;
  bucketName: string;
}

function getR2S3Config(): R2S3Config | null {
  const accountId = process.env.R2_ACCOUNT_ID?.trim() ?? "";
  const accessKeyId = process.env.R2_ACCESS_KEY_ID?.trim() ?? "";
  const secretAccessKey = process.env.R2_SECRET_ACCESS_KEY?.trim() ?? "";
  const bucketName = process.env.R2_BUCKET_NAME?.trim() ?? "";

  if (!accountId || !accessKeyId || !secretAccessKey || !bucketName) {
    return null;
  }
  return { accountId, accessKeyId, secretAccessKey, bucketName };
}

export function getR2Config(): R2Config | null {
  const s3 = getR2S3Config();
  const publicUrl = process.env.R2_PUBLIC_URL?.trim().replace(/\/+$/, "") ?? "";
  if (!s3 || !publicUrl) {
    return null;
  }

  try {
    const parsed = new URL(publicUrl);
    if (parsed.protocol !== "https:") return null;
  } catch {
    return null;
  }

  return { ...s3, publicUrl };
}

export function getPublicMediaUrl(objectKey: string): string | null {
  const cfg = getR2Config();
  if (!cfg) return null;
  if (!objectKey || objectKey.includes("..") || objectKey.includes("\\")) {
    return null;
  }
  const encodedKey = objectKey.split("/").map(encodeURIComponent).join("/");
  return `${cfg.publicUrl}/${encodedKey}`;
}

export function presignWorkspaceUpload(params: {
  workspaceId: string;
  mimeType: string;
  fileSizeBytes: number;
}):
  | {
      ok: true;
      uploadUrl: string;
      objectKey: string;
      publicUrl: string;
      contentType: AllowedMediaMimeType;
      expiresInSeconds: number;
    }
  | { ok: false; status: 400 | 503; error: string } {
  const cfg = getR2Config();
  if (!cfg) {
    return {
      ok: false,
      status: 503,
      error: "Cloudflare R2 storage is not configured yet.",
    };
  }

  if (!isAllowedMediaMimeType(params.mimeType)) {
    return {
      ok: false,
      status: 400,
      error: "Only video/mp4, image/jpeg, and image/png files are allowed.",
    };
  }

  if (
    !Number.isFinite(params.fileSizeBytes) ||
    params.fileSizeBytes <= 0 ||
    params.fileSizeBytes > MAX_MEDIA_BYTES
  ) {
    return {
      ok: false,
      status: 400,
      error: "File size must be between 1 byte and 100 MB.",
    };
  }

  const objectKey = buildWorkspaceMediaKey({
    workspaceId: params.workspaceId,
    mimeType: params.mimeType,
  });

  const { uploadUrl, expiresInSeconds } = createR2PresignedPutUrl({
    accountId: cfg.accountId,
    accessKeyId: cfg.accessKeyId,
    secretAccessKey: cfg.secretAccessKey,
    bucket: cfg.bucketName,
    objectKey,
    contentType: params.mimeType,
    contentLength: Math.floor(params.fileSizeBytes),
    expiresInSeconds: 900,
  });

  const publicUrl = `${cfg.publicUrl}/${objectKey
    .split("/")
    .map(encodeURIComponent)
    .join("/")}`;

  return {
    ok: true,
    uploadUrl,
    objectKey,
    publicUrl,
    contentType: params.mimeType,
    expiresInSeconds,
  };
}

/**
 * Best-effort signed R2 object deletion. Treats 200, 204, and 404 as success.
 * Never throws so publish workers remain resilient (35-day R2 lifecycle rule is the backstop).
 */
export async function deleteR2Object(objectKey: string): Promise<{
  ok: boolean;
  status?: number;
  skipped?: boolean;
  error?: string;
}> {
  const cfg = getR2S3Config();
  if (!cfg) {
    return { ok: false, skipped: true, error: "R2 not configured." };
  }

  try {
    const { url, headers } = createR2SignedDeleteRequest({
      accountId: cfg.accountId,
      accessKeyId: cfg.accessKeyId,
      secretAccessKey: cfg.secretAccessKey,
      bucket: cfg.bucketName,
      objectKey,
    });

    const fetchHeaders = { ...headers };
    delete fetchHeaders.Host;

    const res = await fetch(url, {
      method: "DELETE",
      headers: fetchHeaders,
      signal: AbortSignal.timeout(10_000),
    });

    if (res.status === 200 || res.status === 204 || res.status === 404) {
      return { ok: true, status: res.status };
    }
    return { ok: false, status: res.status, error: `R2 DELETE returned ${res.status}.` };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "R2 DELETE failed.",
    };
  }
}
