import { NextRequest, NextResponse } from "next/server";
import { getActiveWorkspaceContext } from "@/lib/supabase/workspace";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { requireWorkspaceAccessResponse } from "@/lib/usage-quotas";
import { getCanonicalAppUrl } from "@/lib/qstash";
import { isAllowedMutationOrigin } from "@/lib/http-security";
import { enforceRateLimit, rateLimitJsonResponse } from "@/lib/rate-limit";
import { dispatchWorkspaceWebhook } from "@/lib/outbound-webhook";

const NO_STORE = { "Cache-Control": "no-store" };

export async function POST(request: NextRequest) {
  const rl = enforceRateLimit(request, "settings:webhook:test", {
    windowMs: 5 * 60 * 1000,
    maxRequests: 10,
  });
  if (!rl.ok) return rateLimitJsonResponse(rl.retryAfterSec);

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
      { error: "Only workspace owners or admins can send test webhooks." },
      { status: 403, headers: NO_STORE }
    );
  }

  const admin = createSupabaseAdminClient();
  const whAccessErr = await requireWorkspaceAccessResponse(
    admin,
    context.workspaceId,
    "outbound_webhooks",
    context.email
  );
  if (whAccessErr) return whAccessErr;

  const result = await dispatchWorkspaceWebhook(admin, {
    workspaceId: context.workspaceId,
    event: "webhook.test",
    payload: {
      message: "InboxHog test webhook delivery succeeded.",
      workspaceName: context.workspaceName,
    },
  });

  if (result.skipped) {
    return NextResponse.json(
      { error: "Save a public HTTPS Webhook URL first before sending a test." },
      { status: 400, headers: NO_STORE }
    );
  }

  if (!result.dispatched) {
    const rawReason = result.reason ?? "";
    const safeReason =
      rawReason === "private_ip_blocked" ||
      rawReason === "unsafe_webhook_url" ||
      rawReason === "dns_resolution_failed" ||
      rawReason === "redirect_blocked" ||
      rawReason === "timeout" ||
      /^http_\d{3}$/.test(rawReason)
        ? rawReason
        : "delivery_error";
    return NextResponse.json(
      {
        ok: false,
        error: `Test webhook failed (${safeReason}).`,
      },
      { status: 502, headers: NO_STORE }
    );
  }

  return NextResponse.json({ ok: true }, { headers: NO_STORE });
}
