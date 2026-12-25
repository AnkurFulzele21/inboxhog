import { z } from "zod";
import { NextRequest, NextResponse } from "next/server";
import { getActiveWorkspaceContext } from "@/lib/supabase/workspace";
import { getCanonicalAppUrl } from "@/lib/qstash";
import { isAllowedMutationOrigin, readBoundedJson } from "@/lib/http-security";
import { enforceRateLimit, rateLimitJsonResponse } from "@/lib/rate-limit";

const NO_STORE = { "Cache-Control": "no-store" };

const AbortCheckoutSchema = z.object({
  provider: z.enum(["razorpay", "dodo_payments"]),
  subscriptionId: z
    .string()
    .regex(/^sub_[A-Za-z0-9]+$/)
    .optional(),
  sessionId: z.string().trim().min(1).max(120).optional(),
  plan: z.enum(["starter", "pro", "agency"]).optional(),
  reason: z.enum(["user_aborted", "payment_failed"]).default("user_aborted"),
});

export async function POST(request: NextRequest) {
  const rl = enforceRateLimit(request, "billing:checkout:abort", {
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
      { error: "Only workspace owners and admins can manage billing." },
      { status: 403, headers: NO_STORE }
    );
  }

  const body = await readBoundedJson(request, 4_096);
  if (!body.ok) {
    return NextResponse.json(
      { error: body.error },
      { status: body.status, headers: NO_STORE }
    );
  }

  const parsed = AbortCheckoutSchema.safeParse(body.data);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid abort payload." },
      { status: 400, headers: NO_STORE }
    );
  }

  const { provider, subscriptionId, sessionId, plan, reason } = parsed.data;
  let cancelledOnGateway = false;
  let gatewayStatus: string | null = null;

  if (provider === "razorpay" && subscriptionId) {
    const keyId = process.env.RAZORPAY_KEY_ID?.trim() ?? "";
    const keySecret = process.env.RAZORPAY_KEY_SECRET?.trim() ?? "";

    if (keyId && keySecret) {
      const basicAuth = Buffer.from(`${keyId}:${keySecret}`, "utf8").toString(
        "base64"
      );

      try {
        const getRes = await fetch(
          `https://api.razorpay.com/v1/subscriptions/${encodeURIComponent(subscriptionId)}`,
          {
            method: "GET",
            headers: {
              Authorization: `Basic ${basicAuth}`,
              "Content-Type": "application/json",
            },
            signal: AbortSignal.timeout(8_000),
          }
        );

        if (getRes.ok) {
          const sub = (await getRes.json().catch(() => ({}))) as {
            status?: string;
            notes?: Record<string, string | undefined>;
          };

          gatewayStatus = (sub.status ?? "").toLowerCase() || null;

          // Strict workspace ownership guard (prevents IDOR) + NEVER cancel paid/active plans.
          if (
            sub.notes?.workspace_id === context.workspaceId &&
            gatewayStatus === "created"
          ) {
            const cancelRes = await fetch(
              `https://api.razorpay.com/v1/subscriptions/${encodeURIComponent(subscriptionId)}/cancel`,
              {
                method: "POST",
                headers: {
                  Authorization: `Basic ${basicAuth}`,
                  "Content-Type": "application/json",
                },
                body: JSON.stringify({ cancel_at_cycle_end: 0 }),
                signal: AbortSignal.timeout(8_000),
              }
            );

            if (cancelRes.ok) {
              cancelledOnGateway = true;
              gatewayStatus = "cancelled";
            }
          }
        }
      } catch {
        // Non-fatal: UI has already unlocked and notified the user safely.
      }
    }
  }

  console.info(
    JSON.stringify({
      event: "billing.checkout.aborted",
      workspaceId: context.workspaceId,
      provider,
      plan: plan ?? null,
      hasSessionId: Boolean(sessionId),
      hasSubscriptionId: Boolean(subscriptionId),
      reason,
      cancelledOnGateway,
      gatewayStatus,
    })
  );

  return NextResponse.json(
    {
      ok: true,
      cancelledOnGateway,
      gatewayStatus,
    },
    { headers: NO_STORE }
  );
}
