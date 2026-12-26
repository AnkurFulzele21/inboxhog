import {
  classifyMetaError,
  parseMetaUsageHeaders,
  type MetaErrorClassification,
  type MetaUsageTelemetry,
} from "@inboxhog/shared";

export const META_IG_SCOPES = [
  "instagram_business_basic",
  "instagram_business_manage_comments",
  "instagram_business_manage_messages",
  "instagram_business_content_publish",
] as const;

const GRAPH_VERSION = "v21.0";
const UNIFIED_GRAPH_VERSION = "v27.0";

export function isUnifiedLoginMode(): boolean {
  return Boolean(process.env.META_LOGIN_CONFIG_ID?.trim());
}

function getGraphApiBase(): string {
  return isUnifiedLoginMode()
    ? `https://graph.facebook.com/${UNIFIED_GRAPH_VERSION}`
    : `https://graph.instagram.com/${GRAPH_VERSION}`;
}

export class MetaApiError extends Error {
  public readonly status: number;
  public readonly code?: number;
  public readonly subcode?: number;
  public readonly isRetryable: boolean;
  public readonly classification: MetaErrorClassification;
  public readonly usage?: MetaUsageTelemetry;

  constructor(params: {
    message: string;
    status: number;
    code?: number;
    subcode?: number;
    isRetryable: boolean;
    classification?: MetaErrorClassification;
    usage?: MetaUsageTelemetry;
  }) {
    super(params.message);
    this.name = "MetaApiError";
    this.status = params.status;
    this.code = params.code;
    this.subcode = params.subcode;
    this.classification =
      params.classification ??
      classifyMetaError({
        status: params.status,
        code: params.code,
        subcode: params.subcode,
        message: params.message,
      });
    this.isRetryable = params.isRetryable;
    this.usage = params.usage;
  }
}

/**
 * Returns configured Meta signing secret(s) consistently across OAuth,
 * webhooks, and data deletion callbacks (supports separate Instagram App Secret).
 */
export function getMetaSigningSecrets(): string[] {
  const candidates = [
    process.env.META_INSTAGRAM_APP_SECRET?.trim() ?? "",
    process.env.META_APP_SECRET?.trim() ?? "",
  ].filter(Boolean);
  return Array.from(new Set(candidates));
}

function getInstagramAppCredentials(): { appId: string; appSecret: string } {
  if (isUnifiedLoginMode()) {
    const appId = process.env.META_APP_ID?.trim() ?? "";
    const appSecret = process.env.META_APP_SECRET?.trim() ?? "";
    if (!appId || !appSecret) {
      throw new Error("META_APP_ID or META_APP_SECRET is not configured.");
    }
    return { appId, appSecret };
  }

  const appId =
    process.env.META_INSTAGRAM_APP_ID?.trim() ||
    process.env.META_APP_ID?.trim() ||
    "";
  const appSecret = getMetaSigningSecrets()[0] ?? "";
  if (!appId || !appSecret) {
    throw new Error("META_APP_ID or META_APP_SECRET is not configured.");
  }
  return { appId, appSecret };
}

function parseMetaJson<T>(text: string, status: number): T {
  try {
    return JSON.parse(text) as T;
  } catch {
    throw new MetaApiError({
      message: `Malformed JSON response from Meta API (${status}).`,
      status,
      isRetryable: true,
    });
  }
}

function buildMetaApiError(
  status: number,
  bodyText: string,
  headers?: Headers
): MetaApiError {
  let message = `Meta API error (${status})`;
  let code: number | undefined;
  let subcode: number | undefined;

  try {
    const parsed = JSON.parse(bodyText) as {
      error?: { message?: string; code?: number; error_subcode?: number };
      error_message?: string;
    };
    if (typeof parsed?.error?.code === "number") {
      code = parsed.error.code;
    }
    if (typeof parsed?.error?.error_subcode === "number") {
      subcode = parsed.error.error_subcode;
    }
    if (parsed?.error?.message) {
      message = parsed.error.message;
    } else if (parsed?.error_message) {
      message = parsed.error_message;
    }
  } catch {
    if (bodyText) {
      message = `${message}: ${bodyText.slice(0, 180)}`;
    }
  }

  const trimmedMessage = message.slice(0, 300);
  const classification = classifyMetaError({
    status,
    code,
    subcode,
    message: trimmedMessage,
  });
  const usage = headers ? parseMetaUsageHeaders(headers) : undefined;

  return new MetaApiError({
    message: trimmedMessage,
    status,
    code,
    subcode,
    isRetryable: classification.isRetryable,
    classification,
    usage,
  });
}

export function buildInstagramAuthorizeUrl(params: {
  state: string;
  redirectUri: string;
  promptLogin?: boolean;
}): string {
  if (isUnifiedLoginMode()) {
    const appId = process.env.META_APP_ID?.trim() ?? "";
    const configId = process.env.META_LOGIN_CONFIG_ID?.trim() ?? "";
    if (!appId || !configId) {
      throw new Error("META_APP_ID or META_LOGIN_CONFIG_ID is not configured.");
    }

    const url = new URL("https://www.facebook.com/dialog/oauth");
    url.searchParams.set("client_id", appId);
    url.searchParams.set("config_id", configId);
    url.searchParams.set("redirect_uri", params.redirectUri);
    url.searchParams.set("response_type", "code");
    url.searchParams.set("override_default_response_type", "true");
    url.searchParams.set("state", params.state);
    if (params.promptLogin !== false) {
      url.searchParams.set("prompt", "login");
    }
    return url.toString();
  }

  const appId =
    process.env.META_INSTAGRAM_APP_ID?.trim() ||
    process.env.META_APP_ID?.trim() ||
    "";
  if (!appId) {
    throw new Error("META_APP_ID is not configured.");
  }

  const url = new URL("https://www.instagram.com/oauth/authorize");
  url.searchParams.set("enable_fb_login", "false");
  url.searchParams.set("force_reauth", "true");
  url.searchParams.set("client_id", appId);
  url.searchParams.set("redirect_uri", params.redirectUri);
  url.searchParams.set("response_type", "code");
  url.searchParams.set("scope", META_IG_SCOPES.join(","));
  url.searchParams.set("state", params.state);
  return url.toString();
}

/**
 * Exchanges an OAuth authorization code for a token:
 * - Unified Login (`META_LOGIN_CONFIG_ID`): single server-to-server call returning a
 *   Business Integration System User Access Token (often non-expiring, `expiresIn: null`).
 * - Legacy Instagram Login: short-lived token immediately upgraded to a 60-day token.
 */
export async function exchangeCodeForLongLivedToken(params: {
  code: string;
  redirectUri: string;
}): Promise<{ accessToken: string; expiresIn: number | null }> {
  const { appId, appSecret } = getInstagramAppCredentials();

  if (isUnifiedLoginMode()) {
    const tokenEndpoint = `https://graph.facebook.com/${UNIFIED_GRAPH_VERSION}/oauth/access_token`;
    const postTokenExchange = async (includeRedirectUri: boolean) => {
      const form = new URLSearchParams({
        client_id: appId,
        client_secret: appSecret,
        code: params.code,
      });
      if (includeRedirectUri) {
        form.set("redirect_uri", params.redirectUri);
      }
      return fetch(tokenEndpoint, {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: form.toString(),
        signal: AbortSignal.timeout(15_000),
      });
    };

    let res = await postTokenExchange(true);
    let text = await res.text();
    if (!res.ok && res.status === 400 && /redirect_uri/i.test(text)) {
      res = await postTokenExchange(false);
      text = await res.text();
    }
    if (!res.ok) {
      throw buildMetaApiError(res.status, text);
    }

    const json = parseMetaJson<{ access_token?: string; expires_in?: number }>(
      text,
      res.status
    );
    if (!json.access_token) {
      throw new Error("Meta Unified Login did not return an access token.");
    }

    return {
      accessToken: json.access_token,
      expiresIn:
        typeof json.expires_in === "number" && json.expires_in > 0
          ? json.expires_in
          : null,
    };
  }

  const form = new URLSearchParams({
    client_id: appId,
    client_secret: appSecret,
    grant_type: "authorization_code",
    redirect_uri: params.redirectUri,
    code: params.code,
  });

  const shortRes = await fetch("https://api.instagram.com/oauth/access_token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: form.toString(),
    signal: AbortSignal.timeout(15_000),
  });
  const shortText = await shortRes.text();
  if (!shortRes.ok) {
    throw buildMetaApiError(shortRes.status, shortText);
  }
  const shortJson = parseMetaJson<{
    access_token?: string;
    data?: Array<{ access_token?: string }>;
  }>(shortText, shortRes.status);
  const shortLivedToken =
    shortJson.access_token ?? shortJson.data?.[0]?.access_token;
  if (!shortLivedToken) {
    throw new Error("Instagram OAuth did not return a short-lived access token.");
  }

  const exchangeUrl = new URL("https://graph.instagram.com/access_token");
  exchangeUrl.searchParams.set("grant_type", "ig_exchange_token");
  exchangeUrl.searchParams.set("client_secret", appSecret);
  exchangeUrl.searchParams.set("access_token", shortLivedToken);

  const longRes = await fetch(exchangeUrl.toString(), {
    method: "GET",
    signal: AbortSignal.timeout(15_000),
  });
  const longText = await longRes.text();
  if (!longRes.ok) {
    throw buildMetaApiError(longRes.status, longText);
  }
  const longJson = parseMetaJson<{ access_token?: string; expires_in?: number }>(
    longText,
    longRes.status
  );
  if (!longJson.access_token) {
    throw new Error("Instagram token exchange did not return a long-lived token.");
  }

  return {
    accessToken: longJson.access_token,
    expiresIn:
      typeof longJson.expires_in === "number" && longJson.expires_in > 0
        ? longJson.expires_in
        : 60 * 24 * 60 * 60,
  };
}

/**
 * Refreshes an active long-lived Instagram token (extends expiry by ~60 days).
 */
export async function refreshLongLivedToken(
  accessToken: string
): Promise<{ accessToken: string; expiresIn: number }> {
  let res: Response;
  if (isUnifiedLoginMode()) {
    const { appId, appSecret } = getInstagramAppCredentials();
    const form = new URLSearchParams({
      grant_type: "fb_exchange_token",
      client_id: appId,
      client_secret: appSecret,
      fb_exchange_token: accessToken,
    });
    res = await fetch(
      `https://graph.facebook.com/${UNIFIED_GRAPH_VERSION}/oauth/access_token`,
      {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: form.toString(),
        signal: AbortSignal.timeout(15_000),
      }
    );
  } else {
    const url = new URL("https://graph.instagram.com/refresh_access_token");
    url.searchParams.set("grant_type", "ig_refresh_token");
    url.searchParams.set("access_token", accessToken);
    res = await fetch(url.toString(), {
      method: "GET",
      signal: AbortSignal.timeout(15_000),
    });
  }
  const text = await res.text();
  if (!res.ok) {
    throw buildMetaApiError(res.status, text);
  }
  const json = parseMetaJson<{ access_token?: string; expires_in?: number }>(
    text,
    res.status
  );
  if (!json.access_token) {
    throw new Error("Instagram token refresh did not return a new access token.");
  }

  return {
    accessToken: json.access_token,
    expiresIn:
      typeof json.expires_in === "number" && json.expires_in > 0
        ? json.expires_in
        : 60 * 24 * 60 * 60,
  };
}

/**
 * Best-effort lookup of the Meta Unified Login app-scoped Facebook User ID
 * (`GET /v27.0/me?fields=id`). Meta passes this ID in `signed_request.user_id`
 * during automated data-deletion callbacks. Never throws.
 */
export async function fetchMetaAppScopedUserId(
  accessToken: string
): Promise<string | null> {
  if (!isUnifiedLoginMode()) return null;
  try {
    const res = await fetch(
      `https://graph.facebook.com/${UNIFIED_GRAPH_VERSION}/me?fields=id`,
      {
        method: "GET",
        headers: { Authorization: `Bearer ${accessToken}` },
        signal: AbortSignal.timeout(10_000),
      }
    );
    if (!res.ok) {
      await res.body?.cancel();
      return null;
    }
    const text = await res.text();
    const json = parseMetaJson<{ id?: string }>(text, res.status);
    const cleaned = String(json.id ?? "").trim();
    return cleaned || null;
  } catch {
    return null;
  }
}

/**
 * Fetches the connected Instagram Professional profile using Authorization Bearer header.
 */
export async function fetchInstagramProfile(accessToken: string): Promise<{
  externalAccountId: string;
  appScopedUserId: string | null;
  handle: string;
  avatarUrl: string | null;
}> {
  if (isUnifiedLoginMode()) {
    const base = `https://graph.facebook.com/${UNIFIED_GRAPH_VERSION}/me/assigned_instagram_accounts`;
    const [appScopedUserId, primaryRes] = await Promise.all([
      fetchMetaAppScopedUserId(accessToken),
      fetch(`${base}?fields=id,username,profile_picture_url`, {
        method: "GET",
        headers: { Authorization: `Bearer ${accessToken}` },
        signal: AbortSignal.timeout(15_000),
      }),
    ]);
    let res = primaryRes;
    if (!res.ok) {
      await res.body?.cancel();
      res = await fetch(`${base}?fields=id,username`, {
        method: "GET",
        headers: { Authorization: `Bearer ${accessToken}` },
        signal: AbortSignal.timeout(15_000),
      });
    }
    const text = await res.text();
    if (!res.ok) {
      throw buildMetaApiError(res.status, text);
    }

    const json = parseMetaJson<{
      data?: Array<{
        id?: string;
        username?: string;
        profile_picture_url?: string;
      }>;
    }>(text, res.status);
    const account = json.data?.[0];
    const externalAccountId = String(account?.id || "").trim();
    if (!externalAccountId) {
      throw new Error(
        "No Instagram Professional account was shared during Unified Login."
      );
    }

    return {
      externalAccountId,
      appScopedUserId,
      handle: (account?.username || externalAccountId).replace(/^@+/, ""),
      avatarUrl: account?.profile_picture_url || null,
    };
  }

  const res = await fetch(
    `https://graph.instagram.com/${GRAPH_VERSION}/me?fields=user_id,id,username,profile_picture_url`,
    {
      method: "GET",
      headers: { Authorization: `Bearer ${accessToken}` },
      signal: AbortSignal.timeout(15_000),
    }
  );
  const text = await res.text();
  if (!res.ok) {
    throw buildMetaApiError(res.status, text);
  }

  const json = parseMetaJson<{
    user_id?: string;
    id?: string;
    username?: string;
    profile_picture_url?: string;
  }>(text, res.status);
  const externalAccountId = String(json.user_id || json.id || "").trim();
  if (!externalAccountId) {
    throw new Error("Instagram profile response is missing user_id/id.");
  }

  return {
    externalAccountId,
    appScopedUserId: String(json.id || json.user_id || "").trim() || null,
    handle: (json.username || externalAccountId).replace(/^@+/, ""),
    avatarUrl: json.profile_picture_url || null,
  };
}

/**
 * Subscribes a connected Instagram Professional account to comment and DM webhooks.
 */
export async function subscribeInstagramAccountWebhooks(params: {
  igAccountId: string;
  accessToken: string;
}): Promise<void> {
  const res = await fetch(
    `${getGraphApiBase()}/${encodeURIComponent(params.igAccountId)}/subscribed_apps?subscribed_fields=messages,comments`,
    {
      method: "POST",
      headers: { Authorization: `Bearer ${params.accessToken}` },
      signal: AbortSignal.timeout(10_000),
    }
  );
  if (!res.ok) {
    const text = await res.text();
    throw buildMetaApiError(res.status, text, res.headers);
  }
}

/**
 * Unsubscribes a disconnected Instagram Professional account from app webhooks.
 */
export async function unsubscribeInstagramAccountWebhooks(params: {
  igAccountId: string;
  accessToken: string;
}): Promise<void> {
  const res = await fetch(
    `${getGraphApiBase()}/${encodeURIComponent(params.igAccountId)}/subscribed_apps`,
    {
      method: "DELETE",
      headers: { Authorization: `Bearer ${params.accessToken}` },
      signal: AbortSignal.timeout(10_000),
    }
  );
  if (!res.ok) {
    const text = await res.text();
    throw buildMetaApiError(res.status, text, res.headers);
  }
}

export async function replyToInstagramComment(params: {
  commentId: string;
  message: string;
  accessToken: string;
}): Promise<{ id: string | null; usage: MetaUsageTelemetry }> {
  const res = await fetch(
    `${getGraphApiBase()}/${encodeURIComponent(params.commentId)}/replies`,
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${params.accessToken}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ message: params.message }),
      signal: AbortSignal.timeout(15_000),
    }
  );
  const text = await res.text();
  const usage = parseMetaUsageHeaders(res.headers);
  if (!res.ok) {
    throw buildMetaApiError(res.status, text, res.headers);
  }
  const json = parseMetaJson<{ id?: string }>(text, res.status);
  return { id: json.id ?? null, usage };
}

export async function sendInstagramPrivateReply(params: {
  igAccountId: string;
  commentId: string;
  text: string;
  accessToken: string;
}): Promise<{ messageId: string | null; usage: MetaUsageTelemetry }> {
  const res = await fetch(
    `${getGraphApiBase()}/${encodeURIComponent(params.igAccountId)}/messages`,
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${params.accessToken}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        recipient: { comment_id: params.commentId },
        message: { text: params.text },
      }),
      signal: AbortSignal.timeout(15_000),
    }
  );
  const text = await res.text();
  const usage = parseMetaUsageHeaders(res.headers);
  if (!res.ok) {
    throw buildMetaApiError(res.status, text, res.headers);
  }
  const json = parseMetaJson<{ message_id?: string; id?: string }>(
    text,
    res.status
  );
  return { messageId: json.message_id ?? json.id ?? null, usage };
}

export async function sendInstagramDirectMessage(params: {
  igAccountId: string;
  recipientId: string;
  text: string;
  accessToken: string;
}): Promise<{ messageId: string | null; usage: MetaUsageTelemetry }> {
  const res = await fetch(
    `${getGraphApiBase()}/${encodeURIComponent(params.igAccountId)}/messages`,
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${params.accessToken}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        recipient: { id: params.recipientId },
        message: { text: params.text },
      }),
      signal: AbortSignal.timeout(15_000),
    }
  );
  const text = await res.text();
  const usage = parseMetaUsageHeaders(res.headers);
  if (!res.ok) {
    throw buildMetaApiError(res.status, text, res.headers);
  }
  const json = parseMetaJson<{ message_id?: string; id?: string }>(
    text,
    res.status
  );
  return { messageId: json.message_id ?? json.id ?? null, usage };
}

export type InstagramTemplateButton =
  | { type: "web_url"; title: string; url: string }
  | { type: "postback"; title: string; payload: string };

function isSafeHttpUrl(raw: string): boolean {
  try {
    const parsed = new URL(raw);
    if (parsed.username || parsed.password) return false;
    return parsed.protocol === "https:" || parsed.protocol === "http:";
  } catch {
    return false;
  }
}

function safeSlice(text: string, maxLen: number): string {
  if (text.length <= maxLen) return text;
  let cut = text.slice(0, maxLen);
  const lastCodeUnit = cut.charCodeAt(cut.length - 1);
  if (lastCodeUnit >= 0xd800 && lastCodeUnit <= 0xdbff) {
    cut = cut.slice(0, -1);
  }
  return cut;
}

function sanitizeTemplateButtons(
  buttons: ReadonlyArray<InstagramTemplateButton>
): InstagramTemplateButton[] {
  const out: InstagramTemplateButton[] = [];
  for (const btn of buttons) {
    if (out.length >= 3) break;
    const title = safeSlice((btn.title ?? "").trim(), 20);
    if (!title) continue;
    if (btn.type === "web_url") {
      const url = (btn.url ?? "").trim();
      if (!isSafeHttpUrl(url)) continue;
      out.push({ type: "web_url", title, url });
    } else {
      const payload = safeSlice((btn.payload ?? "").trim(), 1000);
      if (!payload) continue;
      out.push({ type: "postback", title, payload });
    }
  }
  return out;
}

function buildPlainTextWithButtons(
  text: string,
  buttons: ReadonlyArray<InstagramTemplateButton>
): string {
  const links = buttons
    .filter((b): b is { type: "web_url"; title: string; url: string } => b.type === "web_url")
    .map((b) => `${b.title}: ${b.url}`);
  const combined = links.length === 0 ? text.trim() : `${text.trim()}\n\n${links.join("\n")}`;
  if (combined.length <= 1000) return combined;
  return `${safeSlice(combined, 999)}…`;
}

function isTemplateRejectionError(err: unknown): boolean {
  if (!(err instanceof MetaApiError)) return false;
  if (err.isRetryable) return false;
  if (
    err.classification.tripCircuitBreaker ||
    err.classification.needsReconnect ||
    err.classification.category === "window_closed" ||
    err.classification.category === "already_replied"
  ) {
    return false;
  }
  return err.status === 400;
}

/**
 * Sends an Instagram DM or Private Reply with up to 3 interactive buttons.
 * - For both IGSID (`{ id }`) and Comment Private Reply (`{ comment_id }`):
 *   tries `button` template (when <= 640 chars) → `generic` template → plain text + URLs.
 * Guarantees the recipient always receives the message even if Meta rejects structured templates.
 */
export async function sendInstagramInteractiveMessage(params: {
  igAccountId: string;
  recipient: { id: string } | { comment_id: string };
  text: string;
  buttons: ReadonlyArray<InstagramTemplateButton>;
  fallbackText?: string;
  skipPlainFallback?: boolean;
  deadlineMs?: number;
  accessToken: string;
}): Promise<{
  messageId: string | null;
  usage: MetaUsageTelemetry;
  mode: "button_template" | "generic_template" | "plain_text";
  fallbackReason?: string;
}> {
  const cleanButtons = sanitizeTemplateButtons(params.buttons);
  const plainBody =
    params.fallbackText?.trim()
      ? (params.fallbackText.trim().length <= 1000
          ? params.fallbackText.trim()
          : `${safeSlice(params.fallbackText.trim(), 999)}…`)
      : buildPlainTextWithButtons(params.text, cleanButtons);
  const deadlineMs = params.deadlineMs ?? Date.now() + 24_000;

  const postPayload = async (message: Record<string, unknown>) => {
    const budgetLeft = deadlineMs - Date.now();
    if (budgetLeft < 500) {
      throw new MetaApiError({
        message: "Interactive message deadline exceeded.",
        status: 504,
        isRetryable: true,
        usage: {
          hasHeader: false,
          callCountPct: 0,
          cpuTimePct: 0,
          totalTimePct: 0,
          maxUsagePct: 0,
          estimatedRegainMinutes: 0,
          shouldThrottle: false,
          shouldPause: false,
        },
      });
    }
    const remainingMs = Math.min(12_000, budgetLeft);
    const res = await fetch(
      `${getGraphApiBase()}/${encodeURIComponent(params.igAccountId)}/messages`,
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${params.accessToken}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          recipient: params.recipient,
          message,
        }),
        signal: AbortSignal.timeout(remainingMs),
      }
    );
    const bodyText = await res.text();
    const usage = parseMetaUsageHeaders(res.headers);
    if (!res.ok) {
      throw buildMetaApiError(res.status, bodyText, res.headers);
    }
    const json = parseMetaJson<{ message_id?: string; id?: string }>(
      bodyText,
      res.status
    );
    return { messageId: json.message_id ?? json.id ?? null, usage };
  };

  if (cleanButtons.length === 0) {
    const plain = await postPayload({ text: plainBody });
    return { ...plain, mode: "plain_text" };
  }

  const trimmedText = params.text.trim();
  const genericElement: Record<string, unknown> = {
    title: safeSlice(trimmedText, 80) || "Message",
    buttons: cleanButtons,
  };
  if (trimmedText.length > 80) {
    genericElement.subtitle = safeSlice(trimmedText.slice(80), 80);
  }

  let lastTemplateError: MetaApiError | null = null;

  if (trimmedText.length <= 640) {
    try {
      const btnRes = await postPayload({
        attachment: {
          type: "template",
          payload: {
            template_type: "button",
            text: safeSlice(trimmedText, 640),
            buttons: cleanButtons,
          },
        },
      });
      return { ...btnRes, mode: "button_template" };
    } catch (err) {
      if (!isTemplateRejectionError(err)) throw err;
      lastTemplateError = err instanceof MetaApiError ? err : null;
    }
  }

  try {
    const genRes = await postPayload({
      attachment: {
        type: "template",
        payload: {
          template_type: "generic",
          elements: [genericElement],
        },
      },
    });
    return { ...genRes, mode: "generic_template" };
  } catch (err) {
    if (!isTemplateRejectionError(err)) throw err;
    lastTemplateError = err instanceof MetaApiError ? err : null;
  }

  if (params.skipPlainFallback && lastTemplateError) {
    throw lastTemplateError;
  }

  const fallbackRes = await postPayload({ text: plainBody });
  return {
    ...fallbackRes,
    mode: "plain_text",
    fallbackReason: lastTemplateError?.message?.slice(0, 180) || "template_rejected",
  };
}

/**
 * Checks whether an Instagram-scoped user follows the connected Business/Creator account.
 * Returns `isFollowing: null` when Meta omits the field (HTTP 200 without consent),
 * and surfaces structured `metaError` so auth/policy/rate-limit errors hit compliance handling.
 */
export async function checkInstagramUserFollowsBusiness(params: {
  igScopedUserId: string;
  accessToken: string;
}): Promise<{
  isFollowing: boolean | null;
  username: string | null;
  error?: string;
  metaError?: MetaApiError;
  usage?: MetaUsageTelemetry;
}> {
  const cleanId = params.igScopedUserId.trim();
  if (!/^\d{5,32}$/.test(cleanId)) {
    return { isFollowing: null, username: null, error: "invalid_igsid" };
  }
  try {
    const res = await fetch(
      `${getGraphApiBase()}/${encodeURIComponent(cleanId)}?fields=name,username,is_user_follow_business`,
      {
        method: "GET",
        headers: { Authorization: `Bearer ${params.accessToken}` },
        signal: AbortSignal.timeout(10_000),
      }
    );
    const usage = parseMetaUsageHeaders(res.headers);
    const text = await res.text();
    if (!res.ok) {
      const metaError = buildMetaApiError(res.status, text, res.headers);
      return {
        isFollowing: null,
        username: null,
        error: `Meta HTTP ${res.status}`,
        metaError,
        usage,
      };
    }
    const json = parseMetaJson<{
      username?: string;
      is_user_follow_business?: boolean;
    }>(text, res.status);
    return {
      isFollowing:
        typeof json.is_user_follow_business === "boolean"
          ? json.is_user_follow_business
          : null,
      username: typeof json.username === "string" ? json.username : null,
      usage,
    };
  } catch (err) {
    return {
      isFollowing: null,
      username: null,
      error: err instanceof Error ? err.message.slice(0, 140) : "follow_check_failed",
    };
  }
}

/**
 * Creates an Instagram Reels media container (Step 1 of Reel publishing).
 */
export async function createInstagramReelContainer(params: {
  igAccountId: string;
  videoUrl: string;
  caption: string;
  accessToken: string;
  shareToFeed?: boolean;
  thumbOffsetMs?: number;
  coverUrl?: string;
  audioName?: string;
  collaborators?: string[];
}): Promise<{ containerId: string; usage: MetaUsageTelemetry }> {
  const payload: Record<string, unknown> = {
    media_type: "REELS",
    video_url: params.videoUrl,
    caption: params.caption,
    share_to_feed: params.shareToFeed !== false,
  };

  // Meta rejects sending cover_url and thumb_offset together — cover_url takes precedence.
  const cleanCoverUrl = params.coverUrl?.trim();
  if (cleanCoverUrl && /^https:\/\//i.test(cleanCoverUrl)) {
    payload.cover_url = cleanCoverUrl;
  } else if (
    typeof params.thumbOffsetMs === "number" &&
    Number.isFinite(params.thumbOffsetMs) &&
    params.thumbOffsetMs > 0
  ) {
    payload.thumb_offset = Math.floor(params.thumbOffsetMs);
  }

  const cleanAudio = params.audioName?.trim();
  if (cleanAudio) {
    payload.audio_name = cleanAudio.slice(0, 80);
  }

  if (Array.isArray(params.collaborators) && params.collaborators.length > 0) {
    const seen = new Set<string>();
    const cleanCollabs: string[] = [];
    for (const raw of params.collaborators) {
      const u = raw.replace(/^@+/, "").trim();
      const key = u.toLowerCase();
      if (/^[a-zA-Z0-9._]{1,30}$/.test(u) && !seen.has(key)) {
        seen.add(key);
        cleanCollabs.push(u);
        if (cleanCollabs.length >= 3) break;
      }
    }
    if (cleanCollabs.length > 0) {
      payload.collaborators = cleanCollabs;
    }
  }

  const res = await fetch(
    `${getGraphApiBase()}/${encodeURIComponent(params.igAccountId)}/media`,
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${params.accessToken}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(20_000),
    }
  );
  const text = await res.text();
  const usage = parseMetaUsageHeaders(res.headers);
  if (!res.ok) {
    throw buildMetaApiError(res.status, text, res.headers);
  }
  const json = parseMetaJson<{ id?: string }>(text, res.status);
  if (!json.id) {
    throw new MetaApiError({
      message: "Instagram media container response did not include an id.",
      status: res.status,
      isRetryable: true,
      usage,
    });
  }
  return { containerId: String(json.id), usage };
}

/**
 * Checks Instagram media container transcode status (`FINISHED` | `ERROR` | `IN_PROGRESS` | `EXPIRED`).
 */
export async function getInstagramContainerStatus(params: {
  containerId: string;
  accessToken: string;
}): Promise<{ statusCode: string; status?: string; usage: MetaUsageTelemetry }> {
  const res = await fetch(
    `${getGraphApiBase()}/${encodeURIComponent(params.containerId)}?fields=status_code,status`,
    {
      method: "GET",
      headers: { Authorization: `Bearer ${params.accessToken}` },
      signal: AbortSignal.timeout(15_000),
    }
  );
  const text = await res.text();
  const usage = parseMetaUsageHeaders(res.headers);
  if (!res.ok) {
    throw buildMetaApiError(res.status, text, res.headers);
  }
  const json = parseMetaJson<{ status_code?: string; status?: string }>(
    text,
    res.status
  );
  return {
    statusCode: String(json.status_code || "IN_PROGRESS").toUpperCase(),
    status: json.status,
    usage,
  };
}

/**
 * Publishes a `FINISHED` Instagram Reels media container (Step 2 of Reel publishing).
 */
export async function publishInstagramContainer(params: {
  igAccountId: string;
  containerId: string;
  accessToken: string;
}): Promise<{ mediaId: string; usage: MetaUsageTelemetry }> {
  const res = await fetch(
    `${getGraphApiBase()}/${encodeURIComponent(params.igAccountId)}/media_publish`,
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${params.accessToken}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ creation_id: params.containerId }),
      signal: AbortSignal.timeout(20_000),
    }
  );
  const text = await res.text();
  const usage = parseMetaUsageHeaders(res.headers);
  if (!res.ok) {
    throw buildMetaApiError(res.status, text, res.headers);
  }
  const json = parseMetaJson<{ id?: string }>(text, res.status);
  if (!json.id) {
    throw new MetaApiError({
      message: "Instagram media_publish response did not include an id.",
      status: res.status,
      isRetryable: true,
      usage,
    });
  }
  return { mediaId: String(json.id), usage };
}

export interface InstagramMediaItem {
  id: string;
  caption: string;
  mediaType: "REELS" | "VIDEO" | "IMAGE" | "CAROUSEL_ALBUM" | string;
  mediaUrl: string | null;
  thumbnailUrl: string | null;
  permalink: string | null;
  timestamp: string | null;
  commentsCount: number | null;
  likeCount: number | null;
}

function safeHttpsUrl(raw: unknown, allowedHostSuffixes?: string[]): string | null {
  if (typeof raw !== "string" || !raw.trim()) return null;
  try {
    const parsed = new URL(raw.trim());
    if (parsed.protocol !== "https:") return null;
    if (parsed.username || parsed.password) return null;
    if (allowedHostSuffixes && allowedHostSuffixes.length > 0) {
      const host = parsed.hostname.toLowerCase();
      const allowed = allowedHostSuffixes.some(
        (suffix) => host === suffix || host.endsWith(`.${suffix}`)
      );
      if (!allowed) return null;
    }
    return parsed.toString();
  } catch {
    return null;
  }
}

/**
 * Fetches recent published Instagram media (Reels, Images, Carousels)
 * using the existing `instagram_business_basic` scope.
 * All returned URLs are strictly sanitized to HTTPS without userinfo.
 */
export async function fetchInstagramMedia(params: {
  igAccountId: string;
  accessToken: string;
  limit?: number;
}): Promise<InstagramMediaItem[]> {
  const rawLimit = Number(params.limit);
  const safeLimit = Number.isFinite(rawLimit)
    ? Math.min(Math.max(Math.floor(rawLimit), 1), 24)
    : 18;
  const url = new URL(
    `${getGraphApiBase()}/${encodeURIComponent(params.igAccountId)}/media`
  );
  url.searchParams.set(
    "fields",
    "id,caption,media_type,media_url,thumbnail_url,permalink,timestamp,comments_count,like_count"
  );
  url.searchParams.set("limit", String(safeLimit));

  const res = await fetch(url.toString(), {
    method: "GET",
    headers: { Authorization: `Bearer ${params.accessToken}` },
    signal: AbortSignal.timeout(12_000),
  });
  const text = await res.text();
  if (!res.ok) {
    throw buildMetaApiError(res.status, text, res.headers);
  }

  const json = parseMetaJson<{
    data?: Array<Record<string, unknown>>;
  }>(text, res.status);

  const items = Array.isArray(json.data) ? json.data : [];
  return items
    .map((raw): InstagramMediaItem | null => {
      const id = typeof raw.id === "string" || typeof raw.id === "number"
        ? String(raw.id).trim()
        : "";
      if (!id) return null;
      return {
        id,
        caption: typeof raw.caption === "string" ? raw.caption.slice(0, 600) : "",
        mediaType:
          typeof raw.media_type === "string"
            ? raw.media_type.toUpperCase()
            : "IMAGE",
        mediaUrl: safeHttpsUrl(raw.media_url, ["cdninstagram.com", "fbcdn.net", "instagram.com"]),
        thumbnailUrl: safeHttpsUrl(raw.thumbnail_url, ["cdninstagram.com", "fbcdn.net", "instagram.com"]),
        permalink: safeHttpsUrl(raw.permalink, ["instagram.com"]),
        timestamp: typeof raw.timestamp === "string" ? raw.timestamp : null,
        commentsCount:
          typeof raw.comments_count === "number" && Number.isFinite(raw.comments_count)
            ? raw.comments_count
            : null,
        likeCount:
          typeof raw.like_count === "number" && Number.isFinite(raw.like_count)
            ? raw.like_count
            : null,
      };
    })
    .filter((item): item is InstagramMediaItem => item !== null);
}
