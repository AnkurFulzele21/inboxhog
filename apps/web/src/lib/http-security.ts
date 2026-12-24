import type { NextRequest } from "next/server";

function matchesAllowedOrigin(
  candidateOrigin: string,
  request: NextRequest,
  canonicalOrigin: string
): boolean {
  if (
    candidateOrigin === canonicalOrigin ||
    candidateOrigin === request.nextUrl.origin
  ) {
    return true;
  }

  let cand: URL;
  try {
    cand = new URL(candidateOrigin);
  } catch {
    return false;
  }
  if (cand.protocol !== "http:" && cand.protocol !== "https:") {
    return false;
  }

  const hostHeader = request.headers.get("host")?.trim().toLowerCase();
  if (!hostHeader || cand.host.toLowerCase() !== hostHeader) {
    return false;
  }

  if (cand.protocol === "https:") {
    return true;
  }

  return (
    request.nextUrl.protocol === "http:" &&
    request.headers.get("x-forwarded-proto")?.toLowerCase() !== "https"
  );
}

/**
 * Verifies same-origin for cookie-authenticated mutations.
 * Requires an explicit `Origin` or `Referer` matching `canonicalOrigin`,
 * `request.nextUrl.origin`, or the request's exact `Host` header (so Docker
 * containers bound to `0.0.0.0` accept `localhost` / `127.0.0.1` same-origin requests).
 */
export function isAllowedMutationOrigin(
  request: NextRequest,
  canonicalOrigin: string
): boolean {
  const originHeader = request.headers.get("origin");
  if (originHeader) {
    return matchesAllowedOrigin(originHeader, request, canonicalOrigin);
  }
  const referer = request.headers.get("referer");
  if (referer) {
    try {
      const refOrigin = new URL(referer).origin;
      return matchesAllowedOrigin(refOrigin, request, canonicalOrigin);
    } catch {
      return false;
    }
  }
  return false;
}

/**
 * Enforces a hard byte limit on incoming JSON request bodies before parsing.
 */
export async function readBoundedJson<T = unknown>(
  request: NextRequest,
  maxBytes: number
): Promise<
  | { ok: true; data: T }
  | { ok: false; status: 400 | 413; error: string }
> {
  const contentLengthHeader = request.headers.get("content-length");
  if (contentLengthHeader) {
    const len = Number(contentLengthHeader);
    if (!Number.isFinite(len) || len > maxBytes) {
      return { ok: false, status: 413, error: "Payload too large." };
    }
  }

  const rawBuffer = Buffer.from(await request.arrayBuffer());
  if (rawBuffer.byteLength > maxBytes) {
    return { ok: false, status: 413, error: "Payload too large." };
  }

  try {
    const data = JSON.parse(rawBuffer.toString("utf8")) as T;
    return { ok: true, data };
  } catch {
    return { ok: false, status: 400, error: "Malformed JSON body." };
  }
}
