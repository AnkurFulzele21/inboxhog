import { NextRequest, NextResponse } from "next/server";
import { getActiveWorkspaceContext } from "@/lib/supabase/workspace";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { getCanonicalAppUrl } from "@/lib/qstash";
import { isAllowedMutationOrigin } from "@/lib/http-security";
import { enforceRateLimit, rateLimitJsonResponse } from "@/lib/rate-limit";

export async function POST(request: NextRequest) {
  const rl = enforceRateLimit(request, "billing:razorpay:cancel", {
    windowMs: 5 * 60 * 1000,
    maxRequests: 10,
  });
  if (!rl.ok) {
    return rateLimitJsonResponse(rl.retryAfterSec);
  }

  const canonicalOrigin = getCanonicalAppUrl(request.nextUrl.origin);
  if (!isAllowedMutationOrigin(request, canonicalOrigin)) {
    return NextResponse.json(
      { error: "Cross-origin request denied." },
      { status: 403 }
    );
  }

  const { authenticated, context } = await getActiveWorkspaceContext();
  if (!authenticated || !context) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  }
  if (context.role !== "owner" && context.role !== "admin") {
    return NextResponse.json(
      { error: "Only workspace owners and admins can manage billing." },
      { status: 403 }
    );
  }

  const keyId = process.env.RAZORPAY_KEY_ID?.trim() ?? "";
  const keySecret = process.env.RAZORPAY_KEY_SECRET?.trim() ?? "";
  if (!keyId || !keySecret) {
    return NextResponse.json(
      { error: "Razorpay keys are not configured." },
      { status: 503 }
    );
  }

  const admin = createSupabaseAdminClient();
  const subRes = await admin
    .from("subscriptions")
    .select("provider, external_subscription_id, status, cancel_at_period_end")
    .eq("workspace_id", context.workspaceId)
    .maybeSingle();

  if (subRes.error) {
    return NextResponse.json(
      { error: "Failed to load subscription." },
      { status: 500 }
    );
  }

  if (
    !subRes.data ||
    subRes.data.provider !== "razorpay" ||
    !subRes.data.external_subscription_id
  ) {
    return NextResponse.json(
      { error: "No active Razorpay subscription found for this workspace." },
      { status: 404 }
    );
  }

  if (subRes.data.cancel_at_period_end || subRes.data.status === "cancelled") {
    return NextResponse.json({ ok: true, alreadyScheduled: true });
  }

  const subId = encodeURIComponent(subRes.data.external_subscription_id);
  const basicAuth = Buffer.from(`${keyId}:${keySecret}`, "utf8").toString("base64");

  try {
    const res = await fetch(
      `https://api.razorpay.com/v1/subscriptions/${subId}/cancel`,
      {
        method: "POST",
        headers: {
          Authorization: `Basic ${basicAuth}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ cancel_at_cycle_end: 1 }),
        signal: AbortSignal.timeout(15_000),
      }
    );

    const data = (await res.json().catch(() => ({}))) as {
      error?: { description?: string };
    };
    if (!res.ok) {
      return NextResponse.json(
        {
          error:
            data.error?.description || `Razorpay cancel failed (${res.status}).`,
        },
        { status: 502 }
      );
    }

    const upd = await admin
      .from("subscriptions")
      .update({ cancel_at_period_end: true })
      .eq("workspace_id", context.workspaceId)
      .eq("external_subscription_id", subRes.data.external_subscription_id);

    if (upd.error) {
      console.error("[razorpay-cancel] DB update failed:", upd.error.message);
    }

    await admin.from("audit_logs").insert({
      workspace_id: context.workspaceId,
      actor_user_id: context.userId,
      action: "billing.razorpay_cancel_scheduled",
      resource_type: "subscription",
      resource_id: subRes.data.external_subscription_id,
      metadata: { cancel_at_cycle_end: true },
    });

    return NextResponse.json({ ok: true, cancelAtPeriodEnd: true });
  } catch {
    return NextResponse.json(
      { error: "Unable to reach Razorpay right now." },
      { status: 502 }
    );
  }
}
