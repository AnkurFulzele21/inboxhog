import { z } from "zod";
import { NextRequest, NextResponse } from "next/server";
import { encryptSecret, isSafeOutboundWebhookUrl } from "@inboxhog/shared";
import { getActiveWorkspaceContext } from "@/lib/supabase/workspace";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getCanonicalAppUrl } from "@/lib/qstash";
import { isAllowedMutationOrigin, readBoundedJson } from "@/lib/http-security";
import { enforceRateLimit, rateLimitJsonResponse } from "@/lib/rate-limit";

const NO_STORE = { "Cache-Control": "no-store" };

const WorkspaceSettingsSchema = z.object({
  workspaceName: z.string().trim().min(1).max(100).optional(),
  byoLlmProvider: z.enum(["gemini", "openai", "anthropic"]).nullable().optional(),
  byoLlmKey: z.string().trim().max(512).optional(),
  clearByoLlmKey: z.boolean().optional(),
  webhookUrl: z.string().trim().max(500).optional(),
  webhookSecret: z.string().trim().max(512).optional(),
  clearWebhookSecret: z.boolean().optional(),
});

export async function PATCH(request: NextRequest) {
  const rl = enforceRateLimit(request, "settings:workspace:patch", {
    windowMs: 5 * 60 * 1000,
    maxRequests: 30,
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
      { error: "Only workspace owners or admins can update settings." },
      { status: 403, headers: NO_STORE }
    );
  }

  const body = await readBoundedJson(request, 16_384);
  if (!body.ok) {
    return NextResponse.json(
      { error: body.error },
      { status: body.status, headers: NO_STORE }
    );
  }

  const parsed = WorkspaceSettingsSchema.safeParse(body.data);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid settings payload." },
      { status: 400, headers: NO_STORE }
    );
  }

  const payload = parsed.data;
  const updateData: Record<string, unknown> = {};

  if (payload.workspaceName !== undefined) {
    updateData.name = payload.workspaceName;
  }

  if (payload.byoLlmProvider !== undefined) {
    updateData.byo_llm_provider = payload.byoLlmProvider;
  }

  const needsEncryption =
    Boolean(payload.byoLlmKey) || Boolean(payload.webhookSecret);
  const encryptionKey = process.env.TOKEN_ENCRYPTION_KEY?.trim() ?? "";
  if (needsEncryption && !/^[0-9a-f]{64}$/i.test(encryptionKey)) {
    return NextResponse.json(
      { error: "TOKEN_ENCRYPTION_KEY is not configured on the server." },
      { status: 503, headers: NO_STORE }
    );
  }

  if (payload.clearByoLlmKey) {
    updateData.byo_llm_key_enc = null;
    updateData.byo_llm_provider = null;
  } else if (payload.byoLlmKey && payload.byoLlmKey.length > 0) {
    updateData.byo_llm_key_enc = encryptSecret(payload.byoLlmKey, encryptionKey);
  }

  if (payload.webhookUrl !== undefined) {
    const cleaned = payload.webhookUrl.trim();
    if (!cleaned) {
      updateData.webhook_url = null;
    } else if (!isSafeOutboundWebhookUrl(cleaned)) {
      return NextResponse.json(
        {
          error:
            "Webhook URL must be a public HTTPS URL (localhost and private IPs are blocked).",
        },
        { status: 400, headers: NO_STORE }
      );
    } else {
      updateData.webhook_url = cleaned;
    }
  }

  if (payload.clearWebhookSecret) {
    updateData.webhook_secret_enc = null;
  } else if (payload.webhookSecret && payload.webhookSecret.length > 0) {
    updateData.webhook_secret_enc = encryptSecret(
      payload.webhookSecret,
      encryptionKey
    );
  }

  if (Object.keys(updateData).length === 0) {
    return NextResponse.json(
      { error: "No settings fields provided to update." },
      { status: 400, headers: NO_STORE }
    );
  }

  const supabase = await createSupabaseServerClient();
  const upd = await supabase
    .from("workspaces")
    .update(updateData)
    .eq("id", context.workspaceId)
    .select(
      "name, byo_llm_provider, byo_llm_key_enc, webhook_url, webhook_secret_enc"
    )
    .single();

  if (upd.error || !upd.data) {
    return NextResponse.json(
      { error: "Failed to save workspace settings." },
      { status: 500, headers: NO_STORE }
    );
  }

  const auditRes = await supabase.from("audit_logs").insert({
    workspace_id: context.workspaceId,
    actor_user_id: context.userId,
    action: "workspace.settings_updated",
    resource_type: "workspace",
    resource_id: context.workspaceId,
    metadata: {
      updatedFields: Object.keys(updateData).map((k) =>
        k.endsWith("_enc") ? k.replace(/_enc$/, "_updated") : k
      ),
    },
  });
  if (auditRes.error) {
    console.error("[workspace-settings] audit log error:", auditRes.error.message);
  }

  return NextResponse.json(
    {
      ok: true,
      settings: {
        workspaceName: upd.data.name,
        byoLlmProvider: upd.data.byo_llm_provider ?? null,
        hasByoLlmKey: Boolean(upd.data.byo_llm_key_enc),
        webhookUrl: upd.data.webhook_url ?? "",
        hasWebhookSecret: Boolean(upd.data.webhook_secret_enc),
      },
    },
    { headers: NO_STORE }
  );
}
