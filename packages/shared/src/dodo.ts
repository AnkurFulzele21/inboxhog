import crypto from "node:crypto";

export interface DodoPlanDefinition {
  id: "starter" | "pro" | "agency";
  name: string;
  monthlyPriceUsd: number;
  discountedLaunchUsd: number;
  monthlyPriceInr: number;
  annualMonthlyInr: number;
  trialDays: number;
  igAccountLimit: string;
  summary: string;
  features: string[];
}

export const DODO_LAUNCH_COUPON = "VIBE20";

export const DODO_PLANS: ReadonlyArray<DodoPlanDefinition> = [
  {
    id: "starter",
    name: "Starter",
    monthlyPriceUsd: 29,
    discountedLaunchUsd: 23,
    monthlyPriceInr: 2499,
    annualMonthlyInr: 1999,
    trialDays: 7,
    igAccountLimit: "1 IG account",
    summary: "Solo creators & indie builders automating Instagram with AI agents.",
    features: [
      "5,000 automated DMs/mo & unlimited contacts",
      "Visual Reel scheduler (300 Reels/mo) & custom DM flows",
      "AI DM Closer (250 replies/mo included)",
      "Claude & ChatGPT Remote MCP + npx inboxhog CLI",
    ],
  },
  {
    id: "pro",
    name: "Pro",
    monthlyPriceUsd: 79,
    discountedLaunchUsd: 63,
    monthlyPriceInr: 6499,
    annualMonthlyInr: 5199,
    trialDays: 7,
    igAccountLimit: "5 IG accounts",
    summary: "Growing brands scaling DMs, AI replies & workflow automations.",
    features: [
      "Everything in Starter (5 IG accounts · 50,000 DMs/mo)",
      "AI DM Closer (2,500 replies/mo included)",
      "REST API keys + n8n, Make & Zapier webhooks",
      "150,000 agent & API calls/mo (120 req/min)",
    ],
  },
  {
    id: "agency",
    name: "Agency",
    monthlyPriceUsd: 199,
    discountedLaunchUsd: 159,
    monthlyPriceInr: 16499,
    annualMonthlyInr: 13199,
    trialDays: 7,
    igAccountLimit: "25 IG accounts",
    summary: "Studios managing creator portfolios, client agents & BYO AI keys.",
    features: [
      "Everything in Pro (25 IG accounts · 200,000 DMs/mo)",
      "AI DM Closer (10,000 replies/mo included)",
      "Bring your own AI key (OpenAI / Claude / Gemini)",
      "Team roles, audit logs & priority onboarding",
    ],
  },
];

export interface DodoVerifyInput {
  rawBody: string;
  webhookId: string | null;
  webhookTimestamp: string | null;
  webhookSignature: string | null;
  secret: string;
  nowSeconds?: number;
  toleranceSeconds?: number;
}

export interface DodoVerifyResult {
  ok: boolean;
  reason?: string;
}

function decodeStandardWebhookSecret(secret: string): Buffer | null {
  const trimmed = secret.trim();
  if (!trimmed) return null;
  const raw = trimmed.startsWith("whsec_") ? trimmed.slice(6) : trimmed;
  try {
    const buf = Buffer.from(raw, "base64");
    return buf.length > 0 ? buf : null;
  } catch {
    return null;
  }
}

/**
 * Verifies Dodo Payments webhooks following the Standard Webhooks spec:
 * HMAC-SHA256 over `${webhookId}.${webhookTimestamp}.${rawBody}` using the
 * base64-decoded `whsec_` secret, with replay window and constant-time compare.
 */
export function verifyDodoWebhookSignature(
  input: DodoVerifyInput
): DodoVerifyResult {
  const id = input.webhookId?.trim() ?? "";
  const tsRaw = input.webhookTimestamp?.trim() ?? "";
  const sigHeader = input.webhookSignature?.trim() ?? "";

  if (!id || !tsRaw || !sigHeader) {
    return { ok: false, reason: "missing_headers" };
  }

  if (!/^\d+$/.test(tsRaw)) {
    return { ok: false, reason: "invalid_timestamp" };
  }

  const ts = Number(tsRaw);
  const now = input.nowSeconds ?? Math.floor(Date.now() / 1000);
  const tolerance = input.toleranceSeconds ?? 300;
  if (Math.abs(now - ts) > tolerance) {
    return { ok: false, reason: "timestamp_out_of_tolerance" };
  }

  const key = decodeStandardWebhookSecret(input.secret);
  if (!key) {
    return { ok: false, reason: "invalid_secret" };
  }

  const signedContent = `${id}.${tsRaw}.${input.rawBody}`;
  const expectedSigB64 = crypto
    .createHmac("sha256", key)
    .update(signedContent, "utf8")
    .digest("base64");
  const expectedBuf = Buffer.from(expectedSigB64, "utf8");

  const candidates = sigHeader.split(/\s+/).filter(Boolean);
  for (const part of candidates) {
    const commaIdx = part.indexOf(",");
    if (commaIdx === -1) continue;
    const version = part.slice(0, commaIdx);
    const sigVal = part.slice(commaIdx + 1);
    if (version !== "v1" || !sigVal) continue;

    const actualBuf = Buffer.from(sigVal, "utf8");
    if (
      actualBuf.length === expectedBuf.length &&
      crypto.timingSafeEqual(actualBuf, expectedBuf)
    ) {
      return { ok: true };
    }
  }

  return { ok: false, reason: "signature_mismatch" };
}
