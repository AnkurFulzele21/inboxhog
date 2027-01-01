import { z } from "zod";
import { NextRequest, NextResponse } from "next/server";
import {
  MAX_AUTH_NEXT_PATH_LENGTH,
  TRIAL_DURATION_DAYS,
  TRIAL_ONCE_PREFIX,
  isNoCardTrialEnabled,
  sanitizeAuthNextPath,
} from "@inboxhog/shared";
import { getActiveWorkspaceContext } from "@/lib/supabase/workspace";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { getCanonicalAppUrl } from "@/lib/qstash";
import {
  OAUTH_PENDING_COOKIE_NAME,
  verifyPendingOAuthCookie,
} from "@/lib/oauth-pending";
import { isAllowedMutationOrigin, readBoundedJson } from "@/lib/http-security";
import {
  enforceRateLimit,
  enforceRateLimitByKey,
  rateLimitJsonResponse,
} from "@/lib/rate-limit";
import { sendFounderWelcomeEmail } from "@/lib/email";
import {
  extractDatafastVisitorId,
  trackServerRevenueEvent,
} from "@/lib/server-analytics";

const NO_STORE = { "Cache-Control": "no-store" } as const;

const StartTrialSchema = z.object({
  plan: z.enum(["starter", "pro", "agency"]).default("pro"),
  next: z.string().max(MAX_AUTH_NEXT_PATH_LENGTH).optional(),
});

export async function POST(request: NextRequest) {
  const rl = enforceRateLimit(request, "billing:trial:start", {
    windowMs: 10 * 60 * 1000,
    maxRequests: 5,
  });
  if (!rl.ok) {
    return rateLimitJsonResponse(rl.retryAfterSec);
  }

  const canonicalOrigin = getCanonicalAppUrl(request.nextUrl.origin);
  if (!isAllowedMutationOrigin(request, canonicalOrigin)) {
    return NextResponse.json(
      { error: "Cross-origin request denied." },
      { status: 403, headers: NO_STORE }
    );
  }

  const { authenticated, context } = await getActiveWorkspaceContext();
  if (!authenticated || !context) {
    return NextResponse.json(
      { error: "Unauthorized." },
      { status: 401, headers: NO_STORE }
    );
  }

  if (context.role !== "owner" && context.role !== "admin") {
    return NextResponse.json(
      { error: "Only workspace owners or admins can start a free trial." },
      { status: 403, headers: NO_STORE }
    );
  }

  if (!isNoCardTrialEnabled()) {
    return NextResponse.json(
      {
        error:
          "Choose a Starter, Pro, or Agency plan via checkout to start your 7-day trial.",
      },
      { status: 403, headers: NO_STORE }
    );
  }

  const wsRl = enforceRateLimitByKey(
    context.workspaceId,
    "billing:trial:ws",
    { windowMs: 10 * 60 * 1000, maxRequests: 5 }
  );
  if (!wsRl.ok) {
    return rateLimitJsonResponse(wsRl.retryAfterSec);
  }

  const body = await readBoundedJson(request, 2_048);
  if (!body.ok) {
    return NextResponse.json(
      { error: body.error },
      { status: body.status, headers: NO_STORE }
    );
  }

  const parsed = StartTrialSchema.safeParse(body.data);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Choose starter, pro, or agency for your 7-day trial." },
      { status: 400, headers: NO_STORE }
    );
  }

  const encryptionKey = process.env.TOKEN_ENCRYPTION_KEY?.trim() ?? "";
  const bodyNext = sanitizeAuthNextPath(parsed.data.next, canonicalOrigin, "");
  const cookieNext = verifyPendingOAuthCookie(
    request.cookies.get(OAUTH_PENDING_COOKIE_NAME)?.value,
    encryptionKey
  );
  const pendingOAuthPath = bodyNext.startsWith("/oauth/authorize?")
    ? bodyNext
    : cookieNext;
  const trialRedirectTo = pendingOAuthPath || "/dashboard/onboarding";

  if (context.hasActiveAccess) {
    return NextResponse.json(
      {
        error: "This workspace already has active access.",
        redirectTo: trialRedirectTo,
      },
      { status: 409, headers: NO_STORE }
    );
  }

  if (context.trialUsed) {
    return NextResponse.json(
      {
        error:
          "This workspace has already used its 7-day free trial. Subscribe to continue.",
      },
      { status: 403, headers: NO_STORE }
    );
  }

  const admin = createSupabaseAdminClient();
  const existing = await admin
    .from("subscriptions")
    .select("workspace_id, plan, status, provider, external_subscription_id")
    .eq("workspace_id", context.workspaceId)
    .maybeSingle();

  if (existing.error) {
    return NextResponse.json(
      { error: "Could not verify workspace subscription state." },
      { status: 500, headers: NO_STORE }
    );
  }

  const trialEndsAt = new Date(
    Date.now() + TRIAL_DURATION_DAYS * 24 * 60 * 60 * 1000
  ).toISOString();
  const trialExtId = `${TRIAL_ONCE_PREFIX}${context.workspaceId}`;

  if (existing.data) {
    const extId = (existing.data.external_subscription_id ?? "").trim();
    const prevStatus = (existing.data.status ?? "").trim().toLowerCase();
    if (
      extId ||
      existing.data.provider === "inboxhog_trial" ||
      prevStatus === "trialing" ||
      prevStatus === "cancelled" ||
      prevStatus === "expired"
    ) {
      return NextResponse.json(
        {
          error:
            "This workspace has already used its 7-day free trial. Subscribe to continue.",
        },
        { status: 403, headers: NO_STORE }
      );
    }

    // Atomic conditional update so concurrent requests can never grant two trials.
    const updateRes = await admin
      .from("subscriptions")
      .update({
        provider: "inboxhog_trial",
        plan: parsed.data.plan,
        status: "trialing",
        cancel_at_period_end: true,
        current_period_end: trialEndsAt,
        external_subscription_id: trialExtId,
      })
      .eq("workspace_id", context.workspaceId)
      .eq("plan", "free")
      .is("external_subscription_id", null)
      .select("workspace_id")
      .maybeSingle();

    if (updateRes.error) {
      return NextResponse.json(
        { error: "Could not activate your free trial right now." },
        { status: 500, headers: NO_STORE }
      );
    }
    if (!updateRes.data) {
      return NextResponse.json(
        { error: "Free trial was already activated or is no longer eligible." },
        { status: 409, headers: NO_STORE }
      );
    }
  } else {
    const insertRes = await admin.from("subscriptions").insert({
      workspace_id: context.workspaceId,
      provider: "inboxhog_trial",
      plan: parsed.data.plan,
      status: "trialing",
      cancel_at_period_end: true,
      current_period_end: trialEndsAt,
      external_subscription_id: trialExtId,
    });
    if (insertRes.error) {
      return NextResponse.json(
        { error: "Could not activate your free trial right now." },
        { status: 500, headers: NO_STORE }
      );
    }
  }

  const datafastVisitorId = extractDatafastVisitorId(request);
  void trackServerRevenueEvent({
    event: "trial_started",
    workspaceId: context.workspaceId,
    plan: parsed.data.plan,
    provider: "inboxhog_trial",
    datafastVisitorId,
  });
  if (context.email) {
    void sendFounderWelcomeEmail({ to: context.email, trigger: "trial" });
  }

  return NextResponse.json(
    {
      ok: true,
      plan: parsed.data.plan,
      status: "trialing",
      trialEndsAt,
      redirectTo: trialRedirectTo,
    },
    { status: 200, headers: NO_STORE }
  );
}
