import { z } from "zod";
import { NextRequest, NextResponse } from "next/server";
import { verifyDodoWebhookSignature } from "@inboxhog/shared";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { sendOperationalAlertEmail } from "@/lib/email";
import {
  sanitizeDatafastVisitorId,
  trackServerRevenueEvent,
} from "@/lib/server-analytics";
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

const PROTECTED_EXISTING_STATUSES = new Set([
  "active",
  "trialing",
  "paused",
  "on_hold",
  "pending",
]);

interface ExistingSubRow {
  workspace_id: string;
  provider: string | null;
  plan: string | null;
  status: string | null;
  external_subscription_id: string | null;
  updated_at: string | null;
  last_provider_event_at?: string | null;
}

function isMissingEventOrderingCol(
  err: { code?: string; message?: string } | null | undefined
): boolean {
  return (
    err?.code === "42703" ||
    err?.code === "PGRST204" ||
    /last_provider_event_at/i.test(err?.message ?? "")
  );
}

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
          datafast_visitor_id: z.string().max(128).optional(),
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
  if (!id) return undefined;
  if (
    id === process.env.DODO_PRODUCT_STARTER_ID?.trim() ||
    id === process.env.DODO_PRODUCT_STARTER_ANNUAL_ID?.trim()
  ) {
    return "starter";
  }
  if (
    id === process.env.DODO_PRODUCT_PRO_ID?.trim() ||
    id === process.env.DODO_PRODUCT_PRO_ANNUAL_ID?.trim()
  ) {
    return "pro";
  }
  if (
    id === process.env.DODO_PRODUCT_AGENCY_ID?.trim() ||
    id === process.env.DODO_PRODUCT_AGENCY_ANNUAL_ID?.trim()
  ) {
    return "agency";
  }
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
  const webhookTimestamp = request.headers.get("webhook-timestamp");
  const verified = verifyDodoWebhookSignature({
    rawBody,
    webhookId,
    webhookTimestamp,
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
  const subId = parsed.data.data?.subscription_id?.trim() || undefined;
  const resolvedPlan = resolvePlanFromProductId(parsed.data.data?.product_id);
  const rawStatus = parsed.data.data?.status?.trim().toLowerCase();
  const nextStatus =
    rawStatus && ALLOWED_STATUSES.has(rawStatus) ? rawStatus : undefined;
  const customerId = parsed.data.data?.customer?.customer_id?.trim() || undefined;
  const cancelAtPeriodEnd = parsed.data.data?.cancel_at_next_billing_date;
  const currentPeriodEnd = parseSafeIsoDate(parsed.data.data?.next_billing_date);
  const tsSeconds =
    webhookTimestamp && /^\d+$/.test(webhookTimestamp.trim())
      ? Number(webhookTimestamp.trim())
      : null;
  const eventCreatedMs =
    tsSeconds !== null && Number.isFinite(tsSeconds) && tsSeconds > 0
      ? tsSeconds * 1000
      : null;
  const eventIso =
    eventCreatedMs !== null
      ? new Date(eventCreatedMs).toISOString()
      : new Date().toISOString();

  let workspaceId = "";
  let synced = false;
  let effectivePlan: "free" | "starter" | "pro" | "agency" | undefined;
  let ignoredReason: string | undefined;

  try {
    let hasEventOrderingCol = true;
    let existingRow: ExistingSubRow | null = null;

    // 1. Prefer existing Dodo binding so mutable metadata can never hijack an existing sub.
    if (subId) {
      let existingBySubRes = await admin
        .from("subscriptions")
        .select(
          "workspace_id, provider, plan, status, external_subscription_id, updated_at, last_provider_event_at"
        )
        .eq("provider", "dodo_payments")
        .eq("external_subscription_id", subId)
        .limit(1)
        .maybeSingle();

      if (
        existingBySubRes.error &&
        isMissingEventOrderingCol(existingBySubRes.error)
      ) {
        hasEventOrderingCol = false;
        existingBySubRes = await admin
          .from("subscriptions")
          .select(
            "workspace_id, provider, plan, status, external_subscription_id, updated_at"
          )
          .eq("provider", "dodo_payments")
          .eq("external_subscription_id", subId)
          .limit(1)
          .maybeSingle();
      }

      if (existingBySubRes.error) {
        throw new Error(existingBySubRes.error.message);
      }
      existingRow = existingBySubRes.data as ExistingSubRow | null;
    }

    if (existingRow?.workspace_id) {
      workspaceId = existingRow.workspace_id;
    } else {
      const rawMetaWorkspaceId =
        parsed.data.data?.metadata?.workspace_id?.trim() ?? "";
      if (rawMetaWorkspaceId && UUID_RE.test(rawMetaWorkspaceId)) {
        workspaceId = rawMetaWorkspaceId;
        const wsSelect = hasEventOrderingCol
          ? "workspace_id, provider, plan, status, external_subscription_id, updated_at, last_provider_event_at"
          : "workspace_id, provider, plan, status, external_subscription_id, updated_at";
        let existingWsRes = await admin
          .from("subscriptions")
          .select(wsSelect)
          .eq("workspace_id", workspaceId)
          .maybeSingle();
        if (
          hasEventOrderingCol &&
          existingWsRes.error &&
          isMissingEventOrderingCol(existingWsRes.error)
        ) {
          hasEventOrderingCol = false;
          existingWsRes = await admin
            .from("subscriptions")
            .select(
              "workspace_id, provider, plan, status, external_subscription_id, updated_at"
            )
            .eq("workspace_id", workspaceId)
            .maybeSingle();
        }
        if (existingWsRes.error) {
          throw new Error(existingWsRes.error.message);
        }
        existingRow = existingWsRes.data as ExistingSubRow | null;

        // Refuse to overwrite an active/pending paid subscription bound to another ID or provider.
        // No-card InboxHog trials ("inboxhog_trial") are allowed to upgrade cleanly to Dodo.
        if (
          existingRow?.provider !== "inboxhog_trial" &&
          existingRow?.external_subscription_id &&
          existingRow.external_subscription_id !== subId &&
          PROTECTED_EXISTING_STATUSES.has((existingRow.status ?? "").toLowerCase())
        ) {
          ignoredReason = "existing_active_subscription";
          console.warn(
            `[dodo-webhook] ignored cross-sub overwrite provider=${existingRow.provider} status=${existingRow.status}`
          );
          workspaceId = "";
        }
      }
    }

    // 2. Drop stale out-of-order events delivered after a newer provider event.
    const storedTimestamp =
      existingRow?.last_provider_event_at ?? existingRow?.updated_at ?? null;
    if (
      workspaceId &&
      subId &&
      existingRow?.external_subscription_id === subId &&
      storedTimestamp &&
      eventCreatedMs !== null
    ) {
      const storedMs = Date.parse(storedTimestamp);
      if (Number.isFinite(storedMs) && eventCreatedMs < storedMs - 5_000) {
        ignoredReason = "stale_event";
        workspaceId = "";
      }
    }

    if (workspaceId) {
      effectivePlan =
        resolvedPlan ??
        (existingRow?.plan as "free" | "starter" | "pro" | "agency" | undefined);

      if (!effectivePlan || effectivePlan === "free") {
        if (!resolvedPlan) {
          console.warn(
            `[dodo-webhook] unmapped product_id=${String(parsed.data.data?.product_id ?? "missing").slice(0, 64)} event=${eventType}`
          );
        }
        ignoredReason = "unmapped_product_id";
      } else {
        const resolvedCancelAtPeriodEnd =
          cancelAtPeriodEnd !== undefined
            ? cancelAtPeriodEnd
            : existingRow?.provider === "inboxhog_trial" ||
                eventType === "subscription.active" ||
                eventType === "subscription.renewed"
              ? false
              : undefined;
        const baseUpsert: Record<string, unknown> = {
          workspace_id: workspaceId,
          provider: "dodo_payments",
          plan: effectivePlan,
          ...(nextStatus ? { status: nextStatus } : {}),
          ...(customerId ? { external_customer_id: customerId } : {}),
          ...(subId ? { external_subscription_id: subId } : {}),
          ...(resolvedCancelAtPeriodEnd !== undefined
            ? { cancel_at_period_end: resolvedCancelAtPeriodEnd }
            : {}),
          ...(currentPeriodEnd ? { current_period_end: currentPeriodEnd } : {}),
        };

        let subUpsert = await admin
          .from("subscriptions")
          .upsert(
            hasEventOrderingCol
              ? { ...baseUpsert, last_provider_event_at: eventIso }
              : baseUpsert,
            { onConflict: "workspace_id" }
          )
          .select("workspace_id")
          .single();

        if (
          hasEventOrderingCol &&
          subUpsert.error &&
          isMissingEventOrderingCol(subUpsert.error)
        ) {
          hasEventOrderingCol = false;
          subUpsert = await admin
            .from("subscriptions")
            .upsert(baseUpsert, { onConflict: "workspace_id" })
            .select("workspace_id")
            .single();
        }

        if (subUpsert.error) {
          if (subUpsert.error.code === "23503") {
            ignoredReason = "workspace_not_found";
          } else {
            throw new Error(subUpsert.error.message);
          }
        } else {
          synced = true;
        }
      }
    }

    const markRes = await admin
      .from("webhook_events")
      .update({ processed_at: new Date().toISOString() })
      .eq("id", insertedEventId);
    if (markRes.error) {
      console.error("[dodo-webhook] failed to mark processed:", markRes.error.message);
    }
  } catch {
    await admin.from("webhook_events").delete().eq("id", insertedEventId);
    return NextResponse.json(
      { error: "Failed to sync Dodo subscription state." },
      { status: 500 }
    );
  }

  // Best-effort audit log & welcome email outside idempotency rollback boundary.
  if (synced && workspaceId) {
    const auditRes = await admin.from("audit_logs").insert({
      workspace_id: workspaceId,
      action: "billing.subscription_synced",
      resource_type: "subscription",
      resource_id: subId ?? workspaceId,
      metadata: {
        provider: "dodo_payments",
        event_type: eventType,
        plan: effectivePlan ?? null,
        status: nextStatus ?? null,
      },
    });
    if (auditRes.error) {
      console.error("[dodo-webhook] audit log failed:", auditRes.error.message);
    }

    if (eventType === "subscription.active") {
      void trackServerRevenueEvent({
        event: "subscription_paid",
        workspaceId,
        plan: effectivePlan ?? undefined,
        provider: "dodo_payments",
        currency: "USD",
        datafastVisitorId: sanitizeDatafastVisitorId(
          parsed.data.data?.metadata?.datafast_visitor_id
        ),
      });
    }

    const customerEmail = parsed.data.data?.customer?.email;
    if (eventType === "subscription.active" && customerEmail) {
      await sendOperationalAlertEmail({
        to: customerEmail,
        subject: "Welcome to InboxHog Cloud!",
        html: "<p>Your InboxHog subscription is now active. Head to <strong>Dashboard → Automations Studio</strong> to schedule your next Reel and connect an AI Closer.</p>",
      });
    }
  }

  return NextResponse.json({
    received: true,
    synced,
    ...(ignoredReason ? { ignored: ignoredReason } : {}),
  });
}
