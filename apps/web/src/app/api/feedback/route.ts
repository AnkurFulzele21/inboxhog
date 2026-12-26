import { z } from "zod";
import { NextRequest, NextResponse } from "next/server";
import { getActiveWorkspaceContext } from "@/lib/supabase/workspace";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { getCanonicalAppUrl } from "@/lib/qstash";
import { isAllowedMutationOrigin, readBoundedJson } from "@/lib/http-security";
import { enforceRateLimit, rateLimitJsonResponse } from "@/lib/rate-limit";
import { sendOperationalAlertEmail } from "@/lib/email";

const NO_STORE = { "Cache-Control": "no-store" };

const FeedbackSchema = z.object({
  category: z.enum(["ask_ankur", "setup", "feature", "bug", "billing"]),
  message: z.string().trim().min(5).max(2000),
  page: z.string().trim().max(200).optional(),
});

function escapeHtml(raw: string): string {
  return raw
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export async function POST(request: NextRequest) {
  const rl = enforceRateLimit(request, "feedback:submit", {
    windowMs: 10 * 60 * 1000,
    maxRequests: 10,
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

  const body = await readBoundedJson(request, 8_192);
  if (!body.ok) {
    return NextResponse.json(
      { error: body.error },
      { status: body.status, headers: NO_STORE }
    );
  }

  const parsed = FeedbackSchema.safeParse(body.data);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Please include at least 5 characters so we can help." },
      { status: 400, headers: NO_STORE }
    );
  }

  const { category, message, page } = parsed.data;
  const safePage = page || "/dashboard";

  // 1. Always persist in audit_logs so zero founder feedback is lost.
  try {
    const admin = createSupabaseAdminClient();
    await admin.from("audit_logs").insert({
      workspace_id: context.workspaceId,
      action: "workspace.feedback_submitted",
      resource_type: "feedback",
      resource_id: context.userId,
      metadata: {
        category,
        page: safePage,
        user_email: context.email,
        workspace_name: context.workspaceName,
        plan: context.plan,
        message: message.slice(0, 1000),
      },
    });
  } catch {
    // Non-blocking fallback
  }

  // 2. Email support@inboxhog.com via Resend if configured.
  const emailRes = await sendOperationalAlertEmail({
    to: "support@inboxhog.com",
    subject: `[InboxHog ${category.toUpperCase()}] from ${context.workspaceName} (${context.plan})`,
    html: `
      <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; color: #0B0D12; line-height: 1.55; max-width: 580px;">
        <p style="font-size: 13px; color: #1D4ED8; font-weight: 600; margin: 0 0 8px;">In-Dashboard Feedback · ${escapeHtml(category)}</p>
        <p style="margin: 0 0 12px; white-space: pre-wrap; font-size: 14px;">${escapeHtml(message)}</p>
        <hr style="border: 0; border-top: 1px solid #E4E7EC; margin: 16px 0;" />
        <p style="font-size: 12px; color: #667085; margin: 0;">
          User: ${escapeHtml(context.email)}<br/>
          Workspace: ${escapeHtml(context.workspaceName)} (${escapeHtml(context.plan)})<br/>
          Page: ${escapeHtml(safePage)}
        </p>
      </div>
    `.trim(),
  });

  // 3. Optional Discord/Slack webhook alert when ERROR_MONITOR_WEBHOOK_URL is configured.
  const webhookUrl = process.env.ERROR_MONITOR_WEBHOOK_URL?.trim() ?? "";
  if (webhookUrl.startsWith("https://")) {
    try {
      await fetch(webhookUrl, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          content: `**InboxHog ${category}** from \`${context.email}\` (${context.plan}) on \`${safePage}\`:\n${message.slice(0, 600)}`,
        }),
        signal: AbortSignal.timeout(4_000),
      });
    } catch {
      // Non-blocking
    }
  }

  return NextResponse.json(
    { ok: true, emailed: emailRes.sent },
    { status: 201, headers: NO_STORE }
  );
}
