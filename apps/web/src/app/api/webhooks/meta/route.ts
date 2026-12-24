import crypto from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import {
  computeComplianceDelaySeconds,
  parseMetaWebhookPayload,
} from "@inboxhog/shared";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { publishQstashJob } from "@/lib/qstash";
import { getMetaSigningSecrets } from "@/lib/meta";
import { enforceRateLimit, rateLimitJsonResponse } from "@/lib/rate-limit";
import { logError } from "@/lib/logger";

const MAX_WEBHOOK_BYTES = 1_048_576; // 1 MB hard cap
const MAX_CHALLENGE_LEN = 256;

function safeTokenEquals(actual: string, expected: string): boolean {
  const actualDigest = crypto.createHash("sha256").update(actual, "utf8").digest();
  const expectedDigest = crypto.createHash("sha256").update(expected, "utf8").digest();
  return crypto.timingSafeEqual(actualDigest, expectedDigest);
}

function verifyRawSignatureAgainstSecrets(
  rawBuffer: Buffer,
  signatureHeader: string,
  secrets: ReadonlyArray<string>
): boolean {
  const actualBuf = Buffer.from(signatureHeader.toLowerCase(), "utf8");
  return secrets.some((secret) => {
    const expected =
      "sha256=" +
      crypto.createHmac("sha256", secret).update(rawBuffer).digest("hex");
    const expectedBuf = Buffer.from(expected, "utf8");
    return (
      actualBuf.length === expectedBuf.length &&
      crypto.timingSafeEqual(actualBuf, expectedBuf)
    );
  });
}

/**
 * Meta Graph API webhook verification handshake (`GET`).
 * Called once when subscribing your callback URL in the Meta Developer Console.
 */
export async function GET(request: NextRequest) {
  const expectedToken = process.env.META_WEBHOOK_VERIFY_TOKEN?.trim() ?? "";
  if (!expectedToken) {
    return NextResponse.json(
      { error: "META_WEBHOOK_VERIFY_TOKEN is not configured." },
      { status: 503 }
    );
  }

  const params = request.nextUrl.searchParams;
  const mode = params.get("hub.mode") ?? "";
  const token = params.get("hub.verify_token") ?? "";
  const challenge = params.get("hub.challenge") ?? "";

  if (
    mode === "subscribe" &&
    token &&
    challenge.length <= MAX_CHALLENGE_LEN &&
    safeTokenEquals(token, expectedToken)
  ) {
    return new NextResponse(challenge, {
      status: 200,
      headers: {
        "content-type": "text/plain; charset=utf-8",
        "x-content-type-options": "nosniff",
      },
    });
  }

  return NextResponse.json({ error: "Verification failed." }, { status: 403 });
}

/**
 * Phase 2 Meta webhook gate (`POST`).
 * Enforces signature format + 1 MB body cap + raw-byte constant-time HMAC-SHA256,
 * atomically deduplicates in Postgres `webhook_events`, and enqueues
 * Upstash QStash jobs with randomized 3–15s anti-ban human jitter.
 */
export async function POST(request: NextRequest) {
  const rl = enforceRateLimit(request, "webhooks:meta", {
    windowMs: 60_000,
    maxRequests: 300,
  });
  if (!rl.ok) {
    return rateLimitJsonResponse(rl.retryAfterSec);
  }

  const appSecrets = getMetaSigningSecrets();
  if (appSecrets.length === 0) {
    return NextResponse.json(
      { error: "META_APP_SECRET is not configured." },
      { status: 503 }
    );
  }

  const signature = request.headers.get("x-hub-signature-256");
  if (!signature || !/^sha256=[0-9a-f]{64}$/i.test(signature)) {
    return NextResponse.json({ error: "Invalid signature." }, { status: 401 });
  }

  const contentLengthHeader = request.headers.get("content-length");
  if (contentLengthHeader) {
    const contentLength = Number(contentLengthHeader);
    if (!Number.isFinite(contentLength) || contentLength > MAX_WEBHOOK_BYTES) {
      return NextResponse.json({ error: "Payload too large." }, { status: 413 });
    }
  }

  const rawBuffer = Buffer.from(await request.arrayBuffer());
  if (rawBuffer.byteLength > MAX_WEBHOOK_BYTES) {
    return NextResponse.json({ error: "Payload too large." }, { status: 413 });
  }

  if (!verifyRawSignatureAgainstSecrets(rawBuffer, signature, appSecrets)) {
    return NextResponse.json({ error: "Invalid signature." }, { status: 401 });
  }

  let parsedPayload: unknown;
  try {
    parsedPayload = JSON.parse(rawBuffer.toString("utf8"));
  } catch {
    return NextResponse.json({ error: "Malformed JSON payload." }, { status: 400 });
  }

  const events = parseMetaWebhookPayload(parsedPayload);
  if (events.length === 0) {
    return NextResponse.json({ received: true, accepted: 0, deduplicated: 0 });
  }

  const admin = createSupabaseAdminClient();
  const usageByIgId = new Map<string, number>();
  const igIds = Array.from(new Set(events.map((e) => e.igAccountId).filter(Boolean)));
  if (igIds.length > 0) {
    try {
      const usageRes = await admin
        .from("social_accounts")
        .select("external_account_id, meta_usage_pct")
        .eq("channel", "instagram")
        .in("external_account_id", igIds);
      if (!usageRes.error && usageRes.data) {
        for (const row of usageRes.data) {
          const pct = Number(row.meta_usage_pct ?? 0);
          if (Number.isFinite(pct) && pct > 0) {
            usageByIgId.set(row.external_account_id, pct);
          }
        }
      }
    } catch {
      // Pre-0007 compatibility: default to 0% usage.
    }
  }

  let accepted = 0;
  let deduplicated = 0;

  for (const event of events) {
    const insertRes = await admin
      .from("webhook_events")
      .upsert(
        {
          channel: "instagram",
          external_event_id: event.externalEventId,
          event_type: event.eventType,
          payload: event,
        },
        {
          onConflict: "channel,external_event_id",
          ignoreDuplicates: true,
        }
      )
      .select("id");

    if (insertRes.error) {
      logError("webhook.meta.persist_failed", {
        eventType: event.eventType,
        code: insertRes.error.code,
        message: insertRes.error.message,
      });
      return NextResponse.json(
        { error: "Failed to persist webhook event." },
        { status: 500 }
      );
    }

    const insertedRow = insertRes.data?.[0];
    if (!insertedRow) {
      deduplicated += 1;
      continue;
    }

    const delaySeconds = computeComplianceDelaySeconds({
      eventType: event.eventType,
      metaUsagePct: usageByIgId.get(event.igAccountId) ?? 0,
      randomInt: crypto.randomInt,
    });
    const dedupHash = crypto
      .createHash("sha256")
      .update(event.externalEventId, "utf8")
      .digest("hex")
      .slice(0, 32);

    try {
      await publishQstashJob({
        path: "/api/workers/process-event",
        body: {
          webhookEventId: insertedRow.id,
          event,
        },
        delaySeconds,
        deduplicationId: `ig-${dedupHash}`,
        fallbackOrigin: request.nextUrl.origin,
      });
      accepted += 1;
    } catch (err) {
      // Roll back idempotency ledger entry so Meta retry can re-enqueue cleanly.
      logError("webhook.meta.enqueue_failed", {
        eventId: insertedRow.id,
        eventType: event.eventType,
        error: err,
      });
      const rollback = await admin
        .from("webhook_events")
        .delete()
        .eq("id", insertedRow.id);
      if (rollback.error) {
        logError("webhook.meta.rollback_failed", {
          eventId: insertedRow.id,
          message: rollback.error.message,
        });
      }
      return NextResponse.json(
        { error: "Failed to enqueue webhook event." },
        { status: 500 }
      );
    }
  }

  return NextResponse.json({ received: true, accepted, deduplicated });
}
