import type { NextRequest } from "next/server";

/**
 * Verifies same-origin for cookie-authenticated mutations.
 * Requires an explicit `Origin` or `Referer` matching `canonicalOrigin` or request origin.
 */
export function isAllowedMutationOrigin(
  request: NextRequest,
  canonicalOrigin: string
): boolean {
  const originHeader = request.headers.get("origin");
  if (originHeader) {
    return (
      originHeader === canonicalOrigin ||
      originHeader === request.nextUrl.origin
    );
  }
  const referer = request.headers.get("referer");
  if (referer) {
    try {
      const refOrigin = new URL(referer).origin;
      return (
        refOrigin === canonicalOrigin || refOrigin === request.nextUrl.origin
      );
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
