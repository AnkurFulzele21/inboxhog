/**
 * Returns the canonical public origin for InboxHog webhooks, OAuth callbacks,
 * and QStash worker targets. Strips trailing slashes.
 */
export function getCanonicalAppUrl(fallbackOrigin?: string): string {
  const configured = process.env.NEXT_PUBLIC_APP_URL?.trim();
  if (configured) {
    try {
      const parsed = new URL(configured);
      if (parsed.protocol === "https:" || parsed.protocol === "http:") {
        return parsed.origin;
      }
    } catch {
      // Fall through to validation check below.
    }
    if (process.env.NODE_ENV === "production") {
      throw new Error("NEXT_PUBLIC_APP_URL must be a valid http(s) origin.");
    }
  } else if (process.env.NODE_ENV === "production" && !fallbackOrigin) {
    throw new Error("NEXT_PUBLIC_APP_URL is required in production.");
  }

  if (fallbackOrigin?.trim()) {
    try {
      const parsed = new URL(fallbackOrigin.trim());
      if (parsed.protocol === "https:" || parsed.protocol === "http:") {
        return parsed.origin;
      }
    } catch {
      // Ignore malformed fallback origin.
    }
  }
  return "http://localhost:3005";
}

export interface PublishQstashJobParams {
  path: string;
  body: unknown;
  delaySeconds?: number;
  deduplicationId?: string;
  retries?: number;
  fallbackOrigin?: string;
}

/**
 * Publishes a JSON job to Upstash QStash v2 (`QSTASH_URL` supports US/EU regional hosts).
 * Passes the validated raw destination URL as required by QStash v2 REST API.
 * Never logs or exposes `QSTASH_TOKEN`.
 */
function resolveQstashBaseUrl(): string {
  const rawBaseUrl =
    process.env.QSTASH_URL?.trim().replace(/\/+$/, "") ||
    "https://qstash.upstash.io";
  let parsedBase: URL;
  try {
    parsedBase = new URL(rawBaseUrl);
  } catch {
    throw new Error("QSTASH_URL must be a valid URL.");
  }
  if (
    parsedBase.username ||
    parsedBase.password ||
    (process.env.NODE_ENV === "production"
      ? parsedBase.protocol !== "https:"
      : parsedBase.protocol !== "https:" && parsedBase.protocol !== "http:")
  ) {
    throw new Error("QSTASH_URL must use https:// in production without credentials.");
  }
  return parsedBase.toString().replace(/\/+$/, "");
}

/**
 * Cancels a delayed/queued Upstash QStash message by ID.
 * Returns `true` when cancelled or already delivered/gone (`404`), `false` on error.
 * Never throws so callers can safely clean up or reschedule without crashing.
 */
export async function cancelQstashJob(messageId: string): Promise<boolean> {
  const token = process.env.QSTASH_TOKEN?.trim() ?? "";
  const cleanedId = messageId.trim();
  if (!token || !cleanedId || !/^[a-zA-Z0-9._:-]{6,160}$/.test(cleanedId)) {
    return false;
  }

  try {
    const baseUrl = resolveQstashBaseUrl();
    const res = await fetch(
      `${baseUrl}/v2/messages/${encodeURIComponent(cleanedId)}`,
      {
        method: "DELETE",
        headers: { Authorization: `Bearer ${token}` },
        signal: AbortSignal.timeout(10_000),
      }
    );
    return res.ok || res.status === 404;
  } catch {
    return false;
  }
}

export async function publishQstashJob(
  params: PublishQstashJobParams
): Promise<{ messageId: string }> {
  const token = process.env.QSTASH_TOKEN?.trim() ?? "";
  if (!token) {
    throw new Error("QSTASH_TOKEN is not configured.");
  }

  const baseUrl = resolveQstashBaseUrl();
  const normalizedPath = params.path.startsWith("/")
    ? params.path
    : `/${params.path}`;
  const rawDestination = `${getCanonicalAppUrl(params.fallbackOrigin)}${normalizedPath}`;

  let parsedDest: URL;
  try {
    parsedDest = new URL(rawDestination);
  } catch {
    throw new Error("Invalid QStash destination URL.");
  }
  if (
    (parsedDest.protocol !== "https:" && parsedDest.protocol !== "http:") ||
    parsedDest.username ||
    parsedDest.password
  ) {
    throw new Error("Invalid QStash destination URL protocol or credentials.");
  }

  const publishEndpoint = `${baseUrl}/v2/publish/${parsedDest.toString()}`;

  const headers: Record<string, string> = {
    Authorization: `Bearer ${token}`,
    "Content-Type": "application/json",
    "Upstash-Retries": String(params.retries ?? 3),
  };

  if (params.delaySeconds && params.delaySeconds > 0) {
    headers["Upstash-Delay"] = `${Math.floor(params.delaySeconds)}s`;
  }
  if (params.deduplicationId) {
    headers["Upstash-Deduplication-Id"] = params.deduplicationId;
  }

  const response = await fetch(publishEndpoint, {
    method: "POST",
    headers,
    body: JSON.stringify(params.body),
    signal: AbortSignal.timeout(10_000),
  });

  if (!response.ok) {
    const snippet = (await response.text().catch(() => "")).slice(0, 240);
    throw new Error(
      `QStash publish failed (${response.status}): ${snippet || response.statusText}`
    );
  }

  const json = (await response.json()) as { messageId?: string };
  if (!json?.messageId) {
    throw new Error("QStash publish succeeded without returning messageId.");
  }

  return { messageId: json.messageId };
}
