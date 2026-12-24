import crypto from "node:crypto";

const HEX_64_RE = /^[0-9a-f]{64}$/i;

const ALLOWED_RAZORPAY_HOSTS = new Set([
  "rzp.io",
  "pages.razorpay.com",
  "subscriptions.razorpay.com",
]);

export type RazorpayPlanId = "starter" | "pro" | "agency";

export type NormalizedSubscriptionStatus =
  | "pending"
  | "active"
  | "on_hold"
  | "paused"
  | "cancelled"
  | "expired";

/**
 * Verifies Razorpay's `x-razorpay-signature` header using constant-time HMAC-SHA256
 * over the exact raw request body bytes.
 */
export function verifyRazorpayWebhookSignature(params: {
  rawBody: string | Buffer;
  signature: string | null | undefined;
  webhookSecret: string;
}): boolean {
  const secret = params.webhookSecret.trim();
  const provided = (params.signature ?? "").trim();
  if (!secret || !HEX_64_RE.test(provided)) {
    return false;
  }

  const bodyBuf =
    typeof params.rawBody === "string"
      ? Buffer.from(params.rawBody, "utf8")
      : params.rawBody;

  const expectedHex = crypto
    .createHmac("sha256", secret)
    .update(bodyBuf)
    .digest("hex");

  const expectedBuf = Buffer.from(expectedHex, "hex");
  const providedBuf = Buffer.from(provided.toLowerCase(), "hex");
  if (expectedBuf.length !== providedBuf.length) {
    return false;
  }
  return crypto.timingSafeEqual(expectedBuf, providedBuf);
}

/**
 * Strict allowlist validator for Razorpay hosted subscription payment links.
 */
export function isAllowedRazorpayRedirectUrl(rawUrl: string): boolean {
  try {
    const parsed = new URL(rawUrl.trim());
    if (parsed.protocol !== "https:") return false;
    if (parsed.port) return false;
    if (parsed.username || parsed.password) return false;
    return ALLOWED_RAZORPAY_HOSTS.has(parsed.hostname.toLowerCase());
  } catch {
    return false;
  }
}

/**
 * Deterministically maps Razorpay subscription statuses to InboxHog statuses.
 */
export function mapRazorpaySubscriptionStatus(
  raw: string | undefined
): NormalizedSubscriptionStatus {
  const status = (raw ?? "").trim().toLowerCase();
  if (status === "authenticated" || status === "active") return "active";
  if (status === "created") return "pending";
  if (status === "pending" || status === "halted") return "on_hold";
  if (status === "paused") return "paused";
  if (status === "cancelled") return "cancelled";
  if (status === "completed" || status === "expired") return "expired";
  return "pending";
}

/**
 * Authoritatively maps Razorpay plan IDs to InboxHog tiers.
 * Never trusts mutable checkout notes for billing tier entitlement.
 */
export function resolveRazorpayPlanFromPlanId(
  planId: string | undefined,
  envMap: { starter?: string; pro?: string; agency?: string }
): RazorpayPlanId | undefined {
  const id = (planId ?? "").trim();
  if (!id) return undefined;
  if (envMap.starter?.trim() && id === envMap.starter.trim()) return "starter";
  if (envMap.pro?.trim() && id === envMap.pro.trim()) return "pro";
  if (envMap.agency?.trim() && id === envMap.agency.trim()) return "agency";
  return undefined;
}
