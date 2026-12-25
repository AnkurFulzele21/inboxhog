import { z } from "zod";
import { NextRequest, NextResponse } from "next/server";
import { isAllowedRazorpayRedirectUrl } from "@inboxhog/shared";
import { getActiveWorkspaceContext } from "@/lib/supabase/workspace";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getCanonicalAppUrl } from "@/lib/qstash";
import { isAllowedMutationOrigin, readBoundedJson } from "@/lib/http-security";
import {
  enforceRateLimit,
  enforceRateLimitByKey,
  rateLimitJsonResponse,
} from "@/lib/rate-limit";
import { extractDatafastVisitorId } from "@/lib/server-analytics";

const CheckoutSchema = z.object({
  plan: z.enum(["starter", "pro", "agency"]),
  cycle: z.enum(["monthly", "annually"]).default("monthly"),
});

function getRazorpayPlanId(plan: "starter" | "pro" | "agency"): string {
  if (plan === "starter") return process.env.RAZORPAY_PLAN_STARTER_ID?.trim() ?? "";
  if (plan === "pro") return process.env.RAZORPAY_PLAN_PRO_ID?.trim() ?? "";
  return process.env.RAZORPAY_PLAN_AGENCY_ID?.trim() ?? "";
}

function getRazorpayAnnualPlanId(plan: "starter" | "pro" | "agency"): string {
  if (plan === "starter") return process.env.RAZORPAY_PLAN_STARTER_ANNUAL_ID?.trim() ?? "";
  if (plan === "pro") return process.env.RAZORPAY_PLAN_PRO_ANNUAL_ID?.trim() ?? "";
  return process.env.RAZORPAY_PLAN_AGENCY_ANNUAL_ID?.trim() ?? "";
}

export async function POST(request: NextRequest) {
  const rl = enforceRateLimit(request, "billing:razorpay:checkout", {
    windowMs: 5 * 60 * 1000,
    maxRequests: 20,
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

  if (process.env.NODE_ENV === "production" && !process.env.NEXT_PUBLIC_APP_URL?.trim()) {
    return NextResponse.json(
      { error: "NEXT_PUBLIC_APP_URL must be configured in production." },
      { status: 503 }
    );
  }

  const keyId = process.env.RAZORPAY_KEY_ID?.trim() ?? "";
  const keySecret = process.env.RAZORPAY_KEY_SECRET?.trim() ?? "";
  if (!keyId || !keySecret) {
    return NextResponse.json(
      {
        error:
          "Razorpay checkout is not configured yet. Add RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET in your environment.",
      },
      { status: 503 }
    );
  }

  const body = await readBoundedJson(request, 4_096);
  if (!body.ok) {
    return NextResponse.json({ error: body.error }, { status: body.status });
  }

  const parsed = CheckoutSchema.safeParse(body.data);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid plan." }, { status: 400 });
  }

  const annualPlanId = getRazorpayAnnualPlanId(parsed.data.plan);
  const effectiveCycle: "monthly" | "annually" =
    parsed.data.cycle === "annually" && annualPlanId ? "annually" : "monthly";
  const planId =
    effectiveCycle === "annually"
      ? annualPlanId
      : getRazorpayPlanId(parsed.data.plan);
  if (!planId) {
    return NextResponse.json(
      {
        error: `Missing RAZORPAY_PLAN_${parsed.data.plan.toUpperCase()}_ID environment variable.`,
      },
      { status: 503 }
    );
  }

  const wsRl = enforceRateLimitByKey(
    context.workspaceId,
    "billing:razorpay:checkout:ws",
    { windowMs: 5 * 60 * 1000, maxRequests: 10 }
  );
  if (!wsRl.ok) {
    return rateLimitJsonResponse(wsRl.retryAfterSec);
  }

  const supabase = await createSupabaseServerClient();
  const subRes = await supabase
    .from("subscriptions")
    .select("provider, external_subscription_id, status")
    .eq("workspace_id", context.workspaceId)
    .maybeSingle();

  if (subRes.error) {
    return NextResponse.json(
      { error: "Failed to check existing subscription status." },
      { status: 500 }
    );
  }

  const blockedStatuses = new Set(["active", "trialing", "paused", "on_hold", "pending"]);
  const isNoCardTrial = subRes.data?.provider === "inboxhog_trial";
  if (
    !isNoCardTrial &&
    subRes.data?.external_subscription_id &&
    blockedStatuses.has((subRes.data.status ?? "").toLowerCase())
  ) {
    return NextResponse.json(
      {
        error:
          "This workspace already has an active or pending subscription. Manage or cancel your existing plan before starting a new checkout.",
      },
      { status: 409 }
    );
  }

  const datafastVisitorId = extractDatafastVisitorId(request);
  const basicAuth = Buffer.from(`${keyId}:${keySecret}`, "utf8").toString("base64");

  try {
    const res = await fetch("https://api.razorpay.com/v1/subscriptions", {
      method: "POST",
      headers: {
        Authorization: `Basic ${basicAuth}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        plan_id: planId,
        total_count: effectiveCycle === "annually" ? 10 : 120,
        quantity: 1,
        customer_notify: 1,
        expire_by: Math.floor(Date.now() / 1000) + 86_400,
        notes: {
          workspace_id: context.workspaceId,
          user_id: context.userId,
          plan: parsed.data.plan,
          cycle: effectiveCycle,
          ...(datafastVisitorId ? { datafast_visitor_id: datafastVisitorId } : {}),
        },
      }),
      signal: AbortSignal.timeout(15_000),
    });

    const data = (await res.json().catch(() => ({}))) as {
      id?: string;
      short_url?: string;
      error?: { description?: string };
    };

    if (!res.ok || !data.short_url || !data.id) {
      return NextResponse.json(
        {
          error:
            data.error?.description || `Razorpay checkout failed (${res.status}).`,
        },
        { status: 502 }
      );
    }

    if (!isAllowedRazorpayRedirectUrl(data.short_url)) {
      return NextResponse.json(
        { error: "Rejected unexpected Razorpay checkout redirect host." },
        { status: 502 }
      );
    }

    return NextResponse.json({
      checkoutUrl: data.short_url,
      subscriptionId: data.id,
      effectiveCycle,
    });
  } catch {
    return NextResponse.json(
      { error: "Unable to reach Razorpay right now." },
      { status: 502 }
    );
  }
}
