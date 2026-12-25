import { z } from "zod";
import { NextRequest, NextResponse } from "next/server";
import { DODO_LAUNCH_COUPON } from "@inboxhog/shared";
import { getActiveWorkspaceContext } from "@/lib/supabase/workspace";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getCanonicalAppUrl } from "@/lib/qstash";
import { isAllowedMutationOrigin, readBoundedJson } from "@/lib/http-security";
import { isAllowedDodoRedirectUrl } from "@/lib/dodo-url";
import {
  enforceRateLimit,
  enforceRateLimitByKey,
  rateLimitJsonResponse,
} from "@/lib/rate-limit";
import { extractDatafastVisitorId } from "@/lib/server-analytics";

const CheckoutSchema = z.object({
  plan: z.enum(["starter", "pro", "agency"]),
  cycle: z.enum(["monthly", "annually"]).default("monthly"),
  applyLaunchCoupon: z.boolean().default(false),
});

const BLOCKED_SUBSCRIPTION_STATUSES = new Set([
  "active",
  "trialing",
  "paused",
  "on_hold",
  "pending",
]);

function getDodoBaseUrl(): string {
  const env = process.env.DODO_PAYMENTS_ENVIRONMENT?.trim().toLowerCase();
  return env === "live_mode" || env === "live"
    ? "https://live.dodopayments.com"
    : "https://test.dodopayments.com";
}

function getDodoProductId(plan: "starter" | "pro" | "agency"): string {
  if (plan === "starter") return process.env.DODO_PRODUCT_STARTER_ID?.trim() ?? "";
  if (plan === "pro") return process.env.DODO_PRODUCT_PRO_ID?.trim() ?? "";
  return process.env.DODO_PRODUCT_AGENCY_ID?.trim() ?? "";
}

function getDodoAnnualProductId(plan: "starter" | "pro" | "agency"): string {
  if (plan === "starter") return process.env.DODO_PRODUCT_STARTER_ANNUAL_ID?.trim() ?? "";
  if (plan === "pro") return process.env.DODO_PRODUCT_PRO_ANNUAL_ID?.trim() ?? "";
  return process.env.DODO_PRODUCT_AGENCY_ANNUAL_ID?.trim() ?? "";
}

export async function POST(request: NextRequest) {
  const rl = enforceRateLimit(request, "billing:dodo:checkout", {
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

  const emailCheck = z.string().email().safeParse(context.email);
  if (!emailCheck.success) {
    return NextResponse.json(
      { error: "A valid workspace account email is required for checkout." },
      { status: 400 }
    );
  }

  const apiKey = process.env.DODO_PAYMENTS_API_KEY?.trim() ?? "";
  if (!apiKey) {
    return NextResponse.json(
      {
        error:
          "Dodo Payments checkout is not configured yet. Add DODO_PAYMENTS_API_KEY and product IDs in your environment.",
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

  const annualProductId = getDodoAnnualProductId(parsed.data.plan);
  const effectiveCycle: "monthly" | "annually" =
    parsed.data.cycle === "annually" && annualProductId ? "annually" : "monthly";
  const productId =
    effectiveCycle === "annually"
      ? annualProductId
      : getDodoProductId(parsed.data.plan);
  if (!productId) {
    return NextResponse.json(
      {
        error: `Missing DODO_PRODUCT_${parsed.data.plan.toUpperCase()}_ID environment variable.`,
      },
      { status: 503 }
    );
  }

  const wsRl = enforceRateLimitByKey(
    context.workspaceId,
    "billing:dodo:checkout:ws",
    { windowMs: 5 * 60 * 1000, maxRequests: 10 }
  );
  if (!wsRl.ok) {
    return rateLimitJsonResponse(wsRl.retryAfterSec);
  }

  const supabase = await createSupabaseServerClient();
  const [subRes, acctRes] = await Promise.all([
    supabase
      .from("subscriptions")
      .select("provider, external_customer_id, external_subscription_id, status")
      .eq("workspace_id", context.workspaceId)
      .maybeSingle(),
    supabase
      .from("social_accounts")
      .select("id", { count: "exact", head: true })
      .eq("workspace_id", context.workspaceId)
      .eq("is_active", true),
  ]);
  const needsOnboarding = (acctRes.count ?? 0) === 0 || !context.hasActiveAccess;

  if (subRes.error) {
    return NextResponse.json(
      { error: "Failed to check existing subscription status." },
      { status: 500 }
    );
  }

  const isNoCardTrial = subRes.data?.provider === "inboxhog_trial";
  if (
    !isNoCardTrial &&
    subRes.data?.external_subscription_id &&
    BLOCKED_SUBSCRIPTION_STATUSES.has((subRes.data.status ?? "").toLowerCase())
  ) {
    return NextResponse.json(
      {
        error:
          "This workspace already has an active or pending subscription. Use Manage Billing Portal to change plans.",
      },
      { status: 409 }
    );
  }

  const datafastVisitorId = extractDatafastVisitorId(request);

  try {
    const requestCheckout = async (withCoupon: boolean) => {
      const response = await fetch(`${getDodoBaseUrl()}/checkouts`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${apiKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          product_cart: [{ product_id: productId, quantity: 1 }],
          customer: subRes.data?.external_customer_id
            ? { customer_id: subRes.data.external_customer_id }
            : { email: emailCheck.data },
          ...(withCoupon ? { discount_code: DODO_LAUNCH_COUPON } : {}),
          return_url: !context.hasActiveAccess
            ? `${canonicalOrigin}/subscribe?checkout=success`
            : needsOnboarding
              ? `${canonicalOrigin}/dashboard/onboarding?checkout=success`
              : `${canonicalOrigin}/dashboard/billing?checkout=success`,
          metadata: {
            workspace_id: context.workspaceId,
            user_id: context.userId,
            cycle: effectiveCycle,
            ...(datafastVisitorId ? { datafast_visitor_id: datafastVisitorId } : {}),
          },
        }),
        signal: AbortSignal.timeout(15_000),
      });

      const payload = (await response.json().catch(() => ({}))) as {
        checkout_url?: string;
        session_id?: string;
        message?: string;
      };

      return { res: response, data: payload };
    };

    let couponApplied = parsed.data.applyLaunchCoupon && effectiveCycle === "monthly";
    let { res, data } = await requestCheckout(couponApplied);

    if (
      couponApplied &&
      !res.ok &&
      (res.status === 400 || res.status === 404) &&
      /discount|coupon/i.test(data.message ?? "")
    ) {
      couponApplied = false;
      ({ res, data } = await requestCheckout(false));
    }

    if (!res.ok || !data.checkout_url) {
      return NextResponse.json(
        { error: data.message || `Dodo checkout failed (${res.status}).` },
        { status: 502 }
      );
    }

    if (!isAllowedDodoRedirectUrl(data.checkout_url)) {
      return NextResponse.json(
        { error: "Rejected unexpected checkout redirect host." },
        { status: 502 }
      );
    }

    return NextResponse.json({
      checkoutUrl: data.checkout_url,
      sessionId: data.session_id ?? null,
      couponApplied,
      effectiveCycle,
    });
  } catch {
    return NextResponse.json(
      { error: "Unable to reach Dodo Payments right now." },
      { status: 502 }
    );
  }
}
