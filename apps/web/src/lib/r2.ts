import {
  buildWorkspaceMediaKey,
  createR2PresignedPutUrl,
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

export function getR2Config(): R2Config | null {
  const accountId = process.env.R2_ACCOUNT_ID?.trim() ?? "";
  const accessKeyId = process.env.R2_ACCESS_KEY_ID?.trim() ?? "";
  const secretAccessKey = process.env.R2_SECRET_ACCESS_KEY?.trim() ?? "";
  const bucketName = process.env.R2_BUCKET_NAME?.trim() ?? "";
  const publicUrl = process.env.R2_PUBLIC_URL?.trim().replace(/\/+$/, "") ?? "";

  if (
    !accountId ||
    !accessKeyId ||
    !secretAccessKey ||
    !bucketName ||
    !publicUrl
  ) {
    return null;
  }

  try {
    const parsed = new URL(publicUrl);
    if (parsed.protocol !== "https:") return null;
  } catch {
    return null;
  }

  return { accountId, accessKeyId, secretAccessKey, bucketName, publicUrl };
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
