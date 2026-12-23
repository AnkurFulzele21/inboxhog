import { z } from "zod";
import { NextRequest, NextResponse } from "next/server";
import { verifyDodoWebhookSignature } from "@inboxhog/shared";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { sendOperationalAlertEmail } from "@/lib/email";
import { enforceRateLimit, rateLimitJsonResponse } from "@/lib/rate-limit";

const MAX_BODY_BYTES = 262_144;
const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const ALLOWED_EVENTS = new Set([
  "subscription.active",
  "subscription.renewed",
  "subscription.updated",
  "subscription.on_hold",
  "subscription.paused",
  "subscription.cancelled",
  "subscription.failed",
  "subscription.expired",
]);

const ALLOWED_STATUSES = new Set([
  "active",
  "trialing",
  "on_hold",
  "paused",
  "cancelled",
  "failed",
  "expired",
  "pending",
]);

const DodoPayloadSchema = z.object({
  type: z.string().max(80),
  data: z
    .object({
      subscription_id: z.string().max(120).optional(),
      product_id: z.string().max(120).optional(),
      customer: z
        .object({
          customer_id: z.string().max(120).optional(),
          email: z.string().email().max(254).optional(),
        })
        .optional(),
      status: z.string().max(40).optional(),
      cancel_at_next_billing_date: z.boolean().optional(),
      next_billing_date: z.string().max(64).optional(),
      metadata: z
        .object({
          workspace_id: z.string().optional(),
        })
        .optional(),
    })
    .optional(),
});

/**
 * Authoritatively maps Dodo product IDs (from env) to InboxHog plan tiers.
 * Never trusts mutable checkout metadata for billing tier entitlement.
 */
function resolvePlanFromProductId(
  productId: string | undefined
): "starter" | "pro" | "agency" | undefined {
  if (!productId) return undefined;
  const id = productId.trim();
  if (id && id === process.env.DODO_PRODUCT_STARTER_ID?.trim()) return "starter";
  if (id && id === process.env.DODO_PRODUCT_PRO_ID?.trim()) return "pro";
  if (id && id === process.env.DODO_PRODUCT_AGENCY_ID?.trim()) return "agency";
  return undefined;
}

function parseSafeIsoDate(raw: string | undefined): string | undefined {
  if (!raw) return undefined;
  const ms = Date.parse(raw);
  return Number.isFinite(ms) ? new Date(ms).toISOString() : undefined;
}

export async function POST(request: NextRequest) {
  const rl = enforceRateLimit(request, "webhooks:dodo", {
    windowMs: 60_000,
    maxRequests: 120,
  });
  if (!rl.ok) {
    return rateLimitJsonResponse(rl.retryAfterSec);
  }

  const secret = process.env.DODO_PAYMENTS_WEBHOOK_KEY?.trim() ?? "";
  if (!secret) {
    return NextResponse.json(
      { error: "DODO_PAYMENTS_WEBHOOK_KEY is not configured." },
      { status: 503 }
    );
  }

  const contentLengthHeader = request.headers.get("content-length");
  if (contentLengthHeader) {
    const len = Number(contentLengthHeader);
    if (!Number.isFinite(len) || len > MAX_BODY_BYTES) {
      return NextResponse.json({ error: "Payload too large." }, { status: 413 });
    }
  }

  const rawBuffer = Buffer.from(await request.arrayBuffer());
  if (rawBuffer.byteLength > MAX_BODY_BYTES) {
    return NextResponse.json({ error: "Payload too large." }, { status: 413 });
  }
  const rawBody = rawBuffer.toString("utf8");

  const webhookId = request.headers.get("webhook-id");
  const verified = verifyDodoWebhookSignature({
    rawBody,
    webhookId,
    webhookTimestamp: request.headers.get("webhook-timestamp"),
    webhookSignature: request.headers.get("webhook-signature"),
    secret,
  });

  if (!verified.ok || !webhookId) {
    return NextResponse.json({ error: "Invalid webhook signature." }, { status: 401 });
  }

  let rawJson: unknown;
  try {
    rawJson = JSON.parse(rawBody);
  } catch {
    return NextResponse.json({ error: "Malformed JSON." }, { status: 400 });
  }

  const parsed = DodoPayloadSchema.safeParse(rawJson);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid webhook schema." }, { status: 400 });
  }

  const eventType = parsed.data.type;
  if (!ALLOWED_EVENTS.has(eventType)) {
    return NextResponse.json({ received: true, ignored: "event_type_not_subscribed" });
  }

  const admin = createSupabaseAdminClient();
  const dedupe = await admin
    .from("webhook_events")
    .upsert(
      {
        channel: "instagram",
        external_event_id: `dodo:${webhookId}`,
        event_type: eventType,
        payload: parsed.data,
      },
      { onConflict: "channel,external_event_id", ignoreDuplicates: true }
    )
    .select("id");

  if (dedupe.error) {
    return NextResponse.json(
      { error: "Failed to persist webhook idempotency record." },
      { status: 500 }
    );
  }
  if (!dedupe.data || dedupe.data.length === 0) {
    return NextResponse.json({ received: true, deduplicated: true });
  }

  const insertedEventId = dedupe.data[0].id;
  const workspaceId = parsed.data.data?.metadata?.workspace_id?.trim() ?? "";
  let synced = false;

  try {
    if (workspaceId && UUID_RE.test(workspaceId)) {
      const nextPlan = resolvePlanFromProductId(parsed.data.data?.product_id);
      const rawStatus = parsed.data.data?.status?.trim().toLowerCase();
      const nextStatus =
        rawStatus && ALLOWED_STATUSES.has(rawStatus) ? rawStatus : undefined;
      const customerId = parsed.data.data?.customer?.customer_id?.trim() || undefined;
      const subId = parsed.data.data?.subscription_id?.trim() || undefined;
      const cancelAtPeriodEnd = parsed.data.data?.cancel_at_next_billing_date;
      const currentPeriodEnd = parseSafeIsoDate(parsed.data.data?.next_billing_date);

      const updateFields: Record<string, unknown> = {
        provider: "dodo_payments",
        ...(nextPlan ? { plan: nextPlan } : {}),
        ...(nextStatus ? { status: nextStatus } : {}),
        ...(customerId ? { external_customer_id: customerId } : {}),
        ...(subId ? { external_subscription_id: subId } : {}),
        ...(cancelAtPeriodEnd !== undefined
          ? { cancel_at_period_end: cancelAtPeriodEnd }
          : {}),
        ...(currentPeriodEnd ? { current_period_end: currentPeriodEnd } : {}),
      };

      const syncRes = await admin
        .from("subscriptions")
        .update(updateFields)
        .eq("workspace_id", workspaceId)
        .select("workspace_id")
        .maybeSingle();

      if (syncRes.error) {
        throw new Error(syncRes.error.message);
      }
      synced = Boolean(syncRes.data);
    }

    await admin
      .from("webhook_events")
      .update({ processed_at: new Date().toISOString() })
      .eq("id", insertedEventId);
  } catch {
    await admin.from("webhook_events").delete().eq("id", insertedEventId);
    return NextResponse.json(
      { error: "Failed to sync Dodo subscription state." },
      { status: 500 }
    );
  }

  // Best-effort audit log & welcome email outside idempotency rollback boundary.
  if (synced) {
    await admin.from("audit_logs").insert({
      workspace_id: workspaceId,
      action: "billing.subscription_synced",
      resource_type: "subscription",
      resource_id: parsed.data.data?.subscription_id ?? workspaceId,
      metadata: {
        event_type: eventType,
        plan: resolvePlanFromProductId(parsed.data.data?.product_id) ?? null,
      },
    });

    const customerEmail = parsed.data.data?.customer?.email;
    if (eventType === "subscription.active" && customerEmail) {
      await sendOperationalAlertEmail({
        to: customerEmail,
        subject: "Welcome to InboxHog Cloud!",
        html: "<p>Your InboxHog subscription is now active. Head to <strong>Dashboard → Schedule + Playbook</strong> to schedule your next Reel and connect an AI Closer.</p>",
      });
    }
  }

  return NextResponse.json({ received: true, synced });
}
