import crypto from "node:crypto";
import { z } from "zod";
import { NextRequest, NextResponse } from "next/server";
import {
  mapRazorpaySubscriptionStatus,
  resolveRazorpayPlanFromPlanId,
  verifyRazorpayWebhookSignature,
} from "@inboxhog/shared";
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
  "subscription.authenticated",
  "subscription.activated",
  "subscription.charged",
  "subscription.pending",
  "subscription.halted",
  "subscription.cancelled",
  "subscription.paused",
  "subscription.resumed",
  "subscription.completed",
]);

const PROTECTED_EXISTING_STATUSES = new Set([
  "active",
  "trialing",
  "paused",
  "on_hold",
  "pending",
]);

const RazorpayPayloadSchema = z.object({
  event: z.string().max(80),
  created_at: z.number().optional(),
  payload: z
    .object({
      subscription: z
        .object({
          entity: z
            .object({
              id: z.string().max(120),
              plan_id: z.string().max(120).optional(),
              customer_id: z.string().max(120).nullable().optional(),
              status: z.string().max(40).optional(),
              current_end: z.number().nullable().optional(),
              ended_at: z.number().nullable().optional(),
              charge_at: z.number().nullable().optional(),
              notes: z.record(z.string(), z.unknown()).optional(),
            })
            .optional(),
        })
        .optional(),
      payment: z
        .object({
          entity: z
            .object({
              email: z.string().email().max(254).optional(),
            })
            .optional(),
        })
        .optional(),
    })
    .optional(),
});

function toIsoFromUnixSeconds(value: number | null | undefined): string | undefined {
  if (typeof value !== "number" || !Number.isFinite(value) || value <= 0) {
    return undefined;
  }
  return new Date(value * 1000).toISOString();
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

interface ExistingSubRow {
  workspace_id: string;
  provider: string | null;
  plan: string | null;
  status: string | null;
  external_subscription_id: string | null;
  updated_at: string | null;
  last_provider_event_at?: string | null;
}

function resolveAnyRazorpayPlan(
  planId: string | undefined
): "starter" | "pro" | "agency" | undefined {
  const monthly = resolveRazorpayPlanFromPlanId(planId, {
    starter: process.env.RAZORPAY_PLAN_STARTER_ID,
    pro: process.env.RAZORPAY_PLAN_PRO_ID,
    agency: process.env.RAZORPAY_PLAN_AGENCY_ID,
  });
  if (monthly) return monthly;
  return resolveRazorpayPlanFromPlanId(planId, {
    starter: process.env.RAZORPAY_PLAN_STARTER_ANNUAL_ID,
    pro: process.env.RAZORPAY_PLAN_PRO_ANNUAL_ID,
    agency: process.env.RAZORPAY_PLAN_AGENCY_ANNUAL_ID,
  });
}

export async function POST(request: NextRequest) {
  const rl = enforceRateLimit(request, "webhooks:razorpay", {
    windowMs: 60_000,
    maxRequests: 120,
  });
  if (!rl.ok) {
    return rateLimitJsonResponse(rl.retryAfterSec);
  }

  const secret = process.env.RAZORPAY_WEBHOOK_SECRET?.trim() ?? "";
  if (!secret) {
    return NextResponse.json(
      { error: "RAZORPAY_WEBHOOK_SECRET is not configured." },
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

  // Verify HMAC directly over raw bytes before UTF-8 decoding.
  const signature = request.headers.get("x-razorpay-signature");
  if (
    !verifyRazorpayWebhookSignature({
      rawBody: rawBuffer,
      signature,
      webhookSecret: secret,
    })
  ) {
    return NextResponse.json({ error: "Invalid webhook signature." }, { status: 401 });
  }

  const rawBody = rawBuffer.toString("utf8");
  let rawJson: unknown;
  try {
    rawJson = JSON.parse(rawBody);
  } catch {
    return NextResponse.json({ error: "Malformed JSON." }, { status: 400 });
  }

  const parsed = RazorpayPayloadSchema.safeParse(rawJson);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid webhook schema." }, { status: 400 });
  }

  const eventType = parsed.data.event;
  if (!ALLOWED_EVENTS.has(eventType)) {
    return NextResponse.json({ received: true, ignored: "event_type_not_subscribed" });
  }

  const entity = parsed.data.payload?.subscription?.entity;
  if (!entity?.id) {
    return NextResponse.json({ error: "Missing subscription entity." }, { status: 400 });
  }

  const rawEventId =
    request.headers.get("x-razorpay-event-id")?.trim() ||
    crypto.createHash("sha256").update(rawBuffer).digest("hex");

  const admin = createSupabaseAdminClient();
  const dedupe = await admin
    .from("webhook_events")
    .upsert(
      {
        channel: "instagram",
        external_event_id: `razorpay:${rawEventId}`,
        event_type: eventType,
        payload: {
          event: eventType,
          subscription_id: entity.id,
          plan_id: entity.plan_id ?? null,
          status: entity.status ?? null,
        },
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
  let workspaceId = "";
  let synced = false;
  let effectivePlan: "free" | "starter" | "pro" | "agency" | undefined;
  let ignoredReason: string | undefined;

  const resolvedPlan = resolveAnyRazorpayPlan(entity.plan_id);
  const nextStatus = mapRazorpaySubscriptionStatus(entity.status);
  const eventCreatedMs =
    typeof parsed.data.created_at === "number" && Number.isFinite(parsed.data.created_at)
      ? parsed.data.created_at * 1000
      : null;
  const eventIso =
    eventCreatedMs !== null
      ? new Date(eventCreatedMs).toISOString()
      : new Date().toISOString();

  try {
    let hasEventOrderingCol = true;
    // 1. Prefer existing Razorpay binding so mutable notes can never hijack an existing sub.
    let existingBySubRes = await admin
      .from("subscriptions")
      .select(
        "workspace_id, provider, plan, status, external_subscription_id, updated_at, last_provider_event_at"
      )
      .eq("provider", "razorpay")
      .eq("external_subscription_id", entity.id)
      .limit(1)
      .maybeSingle();

    if (existingBySubRes.error && isMissingEventOrderingCol(existingBySubRes.error)) {
      hasEventOrderingCol = false;
      existingBySubRes = await admin
        .from("subscriptions")
        .select("workspace_id, provider, plan, status, external_subscription_id, updated_at")
        .eq("provider", "razorpay")
        .eq("external_subscription_id", entity.id)
        .limit(1)
        .maybeSingle();
    }

    if (existingBySubRes.error) {
      throw new Error(existingBySubRes.error.message);
    }

    let existingRow = existingBySubRes.data as ExistingSubRow | null;
    if (existingRow?.workspace_id) {
      workspaceId = existingRow.workspace_id;
    } else {
      const rawNoteWorkspaceId =
        typeof entity.notes?.workspace_id === "string"
          ? entity.notes.workspace_id.trim()
          : "";
      if (rawNoteWorkspaceId && UUID_RE.test(rawNoteWorkspaceId)) {
        workspaceId = rawNoteWorkspaceId;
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
            .select("workspace_id, provider, plan, status, external_subscription_id, updated_at")
            .eq("workspace_id", workspaceId)
            .maybeSingle();
        }
        if (existingWsRes.error) {
          throw new Error(existingWsRes.error.message);
        }
        existingRow = existingWsRes.data as ExistingSubRow | null;

        // Refuse to overwrite an active/pending paid subscription bound to another ID or provider.
        // No-card InboxHog trials ("inboxhog_trial") are allowed to upgrade cleanly to Razorpay.
        if (
          existingRow?.provider !== "inboxhog_trial" &&
          existingRow?.external_subscription_id &&
          existingRow.external_subscription_id !== entity.id &&
          PROTECTED_EXISTING_STATUSES.has((existingRow.status ?? "").toLowerCase())
        ) {
          ignoredReason = "existing_active_subscription";
          console.warn(
            `[razorpay-webhook] ignored cross-sub overwrite provider=${existingRow.provider} status=${existingRow.status}`
          );
          workspaceId = "";
        }
      }
    }

    // 2. Drop stale out-of-order events delivered after a newer update.
    const storedTimestamp =
      existingRow?.last_provider_event_at ?? existingRow?.updated_at ?? null;
    if (
      workspaceId &&
      existingRow?.external_subscription_id === entity.id &&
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
      const currentPeriodEnd = toIsoFromUnixSeconds(
        entity.current_end ?? entity.charge_at ?? entity.ended_at
      );

      effectivePlan =
        resolvedPlan ??
        (existingRow?.plan as "free" | "starter" | "pro" | "agency" | undefined);

      if (!effectivePlan || effectivePlan === "free") {
        if (!resolvedPlan) {
          console.warn(
            `[razorpay-webhook] unmapped plan_id=${String(entity.plan_id ?? "missing").slice(0, 64)} event=${eventType}`
          );
        }
        ignoredReason = "unmapped_plan_id";
      } else {
        // `public.subscriptions` is the single source of truth for workspace plan & quotas.
        const baseUpsert: Record<string, unknown> = {
          workspace_id: workspaceId,
          provider: "razorpay",
          external_subscription_id: entity.id,
          ...(entity.customer_id
            ? { external_customer_id: entity.customer_id }
            : {}),
          plan: effectivePlan,
          status: nextStatus,
          cancel_at_period_end: nextStatus === "cancelled",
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
      console.error("[razorpay-webhook] failed to mark processed:", markRes.error.message);
    }
  } catch {
    await admin.from("webhook_events").delete().eq("id", insertedEventId);
    return NextResponse.json(
      { error: "Failed to sync Razorpay subscription state." },
      { status: 500 }
    );
  }

  if (synced && workspaceId) {
    const auditRes = await admin.from("audit_logs").insert({
      workspace_id: workspaceId,
      action: "billing.subscription_synced",
      resource_type: "subscription",
      resource_id: entity.id,
      metadata: {
        provider: "razorpay",
        event_type: eventType,
        plan: effectivePlan ?? null,
        status: nextStatus,
      },
    });
    if (auditRes.error) {
      console.error("[razorpay-webhook] audit log failed:", auditRes.error.message);
    }

    if (eventType === "subscription.activated") {
      void trackServerRevenueEvent({
        event: "subscription_paid",
        workspaceId,
        plan: effectivePlan ?? undefined,
        provider: "razorpay",
        currency: "INR",
        datafastVisitorId: sanitizeDatafastVisitorId(
          entity.notes?.datafast_visitor_id
        ),
      });
    }

    const customerEmail = parsed.data.payload?.payment?.entity?.email;
    if (eventType === "subscription.activated" && customerEmail) {
      await sendOperationalAlertEmail({
        to: customerEmail,
        subject: "Welcome to InboxHog Cloud!",
        html: "<p>Your InboxHog subscription via Razorpay is now active. Head to <strong>Dashboard → Automations Studio</strong> to schedule your next Reel and connect an AI Closer.</p>",
      });
    }
  }

  return NextResponse.json({
    received: true,
    synced,
    ...(ignoredReason ? { ignored: ignoredReason } : {}),
  });
}
