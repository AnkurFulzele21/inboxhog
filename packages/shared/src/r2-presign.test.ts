import { describe, expect, it } from "vitest";
import {
  buildWorkspaceMediaKey,
  createR2PresignedPutUrl,
  createR2SignedDeleteRequest,
  isAllowedMediaMimeType,
  isWorkspaceMediaKey,
} from "./r2-presign.js";

describe("r2-presign", () => {
  const wsA = "11111111-1111-4111-8111-111111111111";
  const wsB = "22222222-2222-4222-8222-222222222222";

  it("validates allowed MIME types strictly", () => {
    expect(isAllowedMediaMimeType("video/mp4")).toBe(true);
    expect(isAllowedMediaMimeType("image/jpeg")).toBe(true);
    expect(isAllowedMediaMimeType("image/png")).toBe(true);
    expect(isAllowedMediaMimeType("text/html")).toBe(false);
    expect(isAllowedMediaMimeType("image/svg+xml")).toBe(false);
  });

  it("builds and verifies workspace-scoped media keys", () => {
    const key = buildWorkspaceMediaKey({
      workspaceId: wsA,
      mimeType: "video/mp4",
      now: new Date("2026-12-23T00:00:00Z"),
    });
    expect(key.startsWith(`${wsA}/reels/2026/12/`)).toBe(true);
    expect(key.endsWith(".mp4")).toBe(true);
    expect(isWorkspaceMediaKey(key, wsA)).toBe(true);
    expect(isWorkspaceMediaKey(key, wsB)).toBe(false);
    expect(isWorkspaceMediaKey(`${wsA}/reels/2026/12/../../evil.mp4`, wsA)).toBe(false);
    expect(isWorkspaceMediaKey(`${wsA}/reels/2026/12/file.html`, wsA)).toBe(false);
  });

  it("generates deterministic SigV4 presigned PUT URLs", () => {
    const fixedDate = new Date("2026-12-23T12:00:00Z");
    const objectKey = `${wsA}/reels/2026/12/33333333-3333-4333-8333-333333333333.mp4`;
    const first = createR2PresignedPutUrl({
      accountId: "acc12345",
      accessKeyId: "AKIAEXAMPLE",
      secretAccessKey: "secret-example",
      bucket: "inboxhog-media",
      objectKey,
      contentType: "video/mp4",
      contentLength: 1024,
      expiresInSeconds: 900,
      now: fixedDate,
    });
    const second = createR2PresignedPutUrl({
      accountId: "acc12345",
      accessKeyId: "AKIAEXAMPLE",
      secretAccessKey: "secret-example",
      bucket: "inboxhog-media",
      objectKey,
      contentType: "video/mp4",
      contentLength: 1024,
      expiresInSeconds: 900,
      now: fixedDate,
    });

    expect(first.uploadUrl).toBe(second.uploadUrl);
    const parsed = new URL(first.uploadUrl);
    expect(parsed.hostname).toBe("acc12345.r2.cloudflarestorage.com");
    expect(parsed.searchParams.get("X-Amz-Algorithm")).toBe("AWS4-HMAC-SHA256");
    expect(parsed.searchParams.get("X-Amz-SignedHeaders")).toBe("content-length;content-type;host");
    expect(parsed.searchParams.get("X-Amz-Expires")).toBe("900");
    expect(parsed.searchParams.get("X-Amz-Signature")).toMatch(/^[0-9a-f]{64}$/);
  });

  it("clamps expiration bounds", () => {
    const objectKey = `${wsA}/reels/2026/12/33333333-3333-4333-8333-333333333333.jpg`;
    expect(
      createR2PresignedPutUrl({
        accountId: "acc123",
        accessKeyId: "k",
        secretAccessKey: "s",
        bucket: "inboxhog-media",
        objectKey,
        contentType: "image/jpeg",
        contentLength: 512,
        expiresInSeconds: 5,
      }).expiresInSeconds
    ).toBe(60);
    expect(
      createR2PresignedPutUrl({
        accountId: "acc123",
        accessKeyId: "k",
        secretAccessKey: "s",
        bucket: "inboxhog-media",
        objectKey,
        contentType: "image/jpeg",
        contentLength: 512,
        expiresInSeconds: 99_999,
      }).expiresInSeconds
    ).toBe(3600);
  });

  it("generates deterministic SigV4 DELETE requests and rejects traversal", () => {
    const fixedDate = new Date("2026-12-24T12:00:00Z");
    const objectKey = `${wsA}/reels/2026/12/33333333-3333-4333-8333-333333333333.mp4`;
    const first = createR2SignedDeleteRequest({
      accountId: "acc12345",
      accessKeyId: "AKIAEXAMPLE",
      secretAccessKey: "secret-example",
      bucket: "inboxhog-media",
      objectKey,
      now: fixedDate,
    });
    const second = createR2SignedDeleteRequest({
      accountId: "acc12345",
      accessKeyId: "AKIAEXAMPLE",
      secretAccessKey: "secret-example",
      bucket: "inboxhog-media",
      objectKey,
      now: fixedDate,
    });

    expect(first).toEqual(second);
    expect(first.url).toBe(
      `https://acc12345.r2.cloudflarestorage.com/inboxhog-media/${objectKey}`
    );
    expect(first.headers["x-amz-date"]).toBe("20261224T120000Z");
    expect(first.headers["x-amz-content-sha256"]).toBe(
      "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855"
    );
    expect(first.headers.Authorization).toMatch(
      /^AWS4-HMAC-SHA256 Credential=AKIAEXAMPLE\/20261224\/auto\/s3\/aws4_request, SignedHeaders=host;x-amz-content-sha256;x-amz-date, Signature=[0-9a-f]{64}$/
    );

    expect(() =>
      createR2SignedDeleteRequest({
        accountId: "acc12345",
        accessKeyId: "AKIAEXAMPLE",
        secretAccessKey: "secret-example",
        bucket: "inboxhog-media",
        objectKey: `${wsA}/../evil.mp4`,
        now: fixedDate,
      })
    ).toThrow("Invalid R2 object key.");

    expect(() =>
      createR2SignedDeleteRequest({
        accountId: "acc12345",
        accessKeyId: "AKIAEXAMPLE",
        secretAccessKey: "secret-example",
        bucket: "bad_bucket!",
        objectKey,
        now: fixedDate,
      })
    ).toThrow("Invalid R2 bucket name.");

    expect(() =>
      createR2SignedDeleteRequest({
        accountId: "acc12345",
        accessKeyId: "",
        secretAccessKey: "secret-example",
        bucket: "inboxhog-media",
        objectKey,
        now: fixedDate,
      })
    ).toThrow("Missing R2 S3 credentials.");

    expect(() =>
      createR2SignedDeleteRequest({
        accountId: "acc12345",
        accessKeyId: "AKIAEXAMPLE",
        secretAccessKey: "secret-example",
        bucket: "inboxhog-media",
        objectKey: `/${objectKey}`,
        now: fixedDate,
      })
    ).toThrow("Invalid R2 object key.");
  });
});
