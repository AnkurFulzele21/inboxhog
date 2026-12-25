import crypto from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import {
  computeComplianceDelaySeconds,
  parseMetaWebhookPayload,
} from "@inboxhog/shared";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { publishQstashJob } from "@/lib/qstash";
import { getMetaSigningSecrets } from "@/lib/meta";
import { preIngestInboundEvent } from "@/lib/meta-ingest";
import { enforceRateLimit, rateLimitJsonResponse } from "@/lib/rate-limit";
import { logError } from "@/lib/logger";

const MAX_WEBHOOK_BYTES = 1_048_576; // 1 MB hard cap
const MAX_CHALLENGE_LEN = 256;
const WEBHOOK_CONCURRENCY = 8;

interface CachedWebhookAccount {
  id: string;
  workspace_id: string;
  external_account_id: string;
  handle: string;
  meta_usage_pct: number;
}

function serverTimingHeaders(startedAt: number): Record<string, string> {
  const dur = Math.max(0, performance.now() - startedAt).toFixed(1);
  return { "Server-Timing": `total;dur=${dur}` };
}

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
 * Instagram Platform API webhook verification handshake (`GET`).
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
 * atomically deduplicates in Postgres `webhook_events`, pre-ingests inbound
 * events for instant Realtime Inbox delivery, and enqueues Upstash QStash jobs
 * with compliant adaptive human jitter.
 */
export async function POST(request: NextRequest) {
  const startedAt = performance.now();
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
    return NextResponse.json(
      { received: true, accepted: 0, deduplicated: 0 },
      { headers: serverTimingHeaders(startedAt) }
    );
  }

  const admin = createSupabaseAdminClient();
  const accountByIgId = new Map<string, CachedWebhookAccount>();
  const igIds = Array.from(new Set(events.map((e) => e.igAccountId).filter(Boolean)));
  if (igIds.length > 0) {
    try {
      const fullRes = await admin
        .from("social_accounts")
        .select("id, workspace_id, external_account_id, handle, meta_usage_pct")
        .eq("channel", "instagram")
        .eq("is_active", true)
        .in("external_account_id", igIds);

      if (
        fullRes.error &&
        (fullRes.error.code === "42703" || fullRes.error.code === "PGRST204")
      ) {
        const baseRes = await admin
          .from("social_accounts")
          .select("id, workspace_id, external_account_id, handle")
          .eq("channel", "instagram")
          .eq("is_active", true)
          .in("external_account_id", igIds);
        if (!baseRes.error && baseRes.data) {
          for (const row of baseRes.data) {
            accountByIgId.set(row.external_account_id, {
              ...row,
              meta_usage_pct: 0,
            });
          }
        }
      } else if (!fullRes.error && fullRes.data) {
        for (const row of fullRes.data) {
          const pct = Number(row.meta_usage_pct ?? 0);
          accountByIgId.set(row.external_account_id, {
            id: row.id,
            workspace_id: row.workspace_id,
            external_account_id: row.external_account_id,
            handle: row.handle,
            meta_usage_pct: Number.isFinite(pct) && pct > 0 ? pct : 0,
          });
        }
      }
    } catch {
      // Pre-0007 compatibility: worker will look up the account cleanly.
    }
  }

  let accepted = 0;
  let deduplicated = 0;
  let fatalError: NextResponse | null = null;

  for (let i = 0; i < events.length; i += WEBHOOK_CONCURRENCY) {
    const chunk = events.slice(i, i + WEBHOOK_CONCURRENCY);
    const results = await Promise.all(
      chunk.map(async (event): Promise<"accepted" | "deduplicated" | NextResponse> => {
        try {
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
              { status: 500, headers: serverTimingHeaders(startedAt) }
            );
          }

          const insertedRow = insertRes.data?.[0];
          if (!insertedRow) {
            return "deduplicated";
          }

          // Immediately persist inbound message BEFORE QStash enqueue so the creator's
          // Realtime Inbox updates in <400ms with zero worker race condition.
          const acct = accountByIgId.get(event.igAccountId);
          const preRes = acct
            ? await preIngestInboundEvent(admin, { account: acct, event })
            : null;

          const delaySeconds = computeComplianceDelaySeconds({
            eventType: event.eventType,
            metaUsagePct: acct?.meta_usage_pct ?? 0,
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
                preIngested: Boolean(preRes),
              },
              delaySeconds,
              deduplicationId: `ig-${dedupHash}`,
              fallbackOrigin: request.nextUrl.origin,
            });
            return "accepted";
          } catch (err) {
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
              { status: 500, headers: serverTimingHeaders(startedAt) }
            );
          }
        } catch (unexpectedErr) {
          logError("webhook.meta.event_failed", {
            eventType: event.eventType,
            error: unexpectedErr,
          });
          return NextResponse.json(
            { error: "Failed to process webhook event." },
            { status: 500, headers: serverTimingHeaders(startedAt) }
          );
        }
      })
    );

    for (const r of results) {
      if (r === "accepted") accepted += 1;
      else if (r === "deduplicated") deduplicated += 1;
      else if (!fatalError) fatalError = r;
    }
    if (fatalError) {
      return fatalError;
    }
  }

  return NextResponse.json(
    { received: true, accepted, deduplicated },
    { headers: serverTimingHeaders(startedAt) }
  );
}
