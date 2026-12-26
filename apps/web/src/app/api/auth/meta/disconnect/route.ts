import { z } from "zod";
import { NextRequest, NextResponse } from "next/server";
import { decryptSecret } from "@inboxhog/shared";
import { getActiveWorkspaceContext } from "@/lib/supabase/workspace";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { getCanonicalAppUrl } from "@/lib/qstash";
import { unsubscribeInstagramAccountWebhooks } from "@/lib/meta";
import { logWarn } from "@/lib/logger";

const MAX_BODY_BYTES = 4_096;

const DisconnectSchema = z.object({
  accountId: z.string().uuid(),
});

function isAllowedOrigin(request: NextRequest, canonicalOrigin: string): boolean {
  const originHeader = request.headers.get("origin");
  if (originHeader) {
    return originHeader === canonicalOrigin || originHeader === request.nextUrl.origin;
  }
  const referer = request.headers.get("referer");
  if (referer) {
    try {
      const refOrigin = new URL(referer).origin;
      return refOrigin === canonicalOrigin || refOrigin === request.nextUrl.origin;
    } catch {
      return false;
    }
  }
  // Require explicit Origin or Referer on cookie-authenticated mutations.
  return false;
}

export async function POST(request: NextRequest) {
  const canonicalOrigin = getCanonicalAppUrl(request.nextUrl.origin);
  const contentType = request.headers.get("content-type") ?? "";
  const expectsJson = contentType.includes("application/json");

  if (!isAllowedOrigin(request, canonicalOrigin)) {
    return NextResponse.json({ error: "Cross-origin request denied." }, { status: 403 });
  }

  const contentLengthHeader = request.headers.get("content-length");
  if (contentLengthHeader) {
    const contentLength = Number(contentLengthHeader);
    if (!Number.isFinite(contentLength) || contentLength > MAX_BODY_BYTES) {
      return NextResponse.json({ error: "Payload too large." }, { status: 413 });
    }
  }

  const { authenticated, context } = await getActiveWorkspaceContext();
  if (!authenticated || !context) {
    if (expectsJson) {
      return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
    }
    return NextResponse.redirect(
      new URL("/login?next=/dashboard/settings", canonicalOrigin),
      { status: 303 }
    );
  }

  if (context.role !== "owner" && context.role !== "admin") {
    if (expectsJson) {
      return NextResponse.json({ error: "Forbidden." }, { status: 403 });
    }
    return NextResponse.redirect(
      new URL("/dashboard/settings?meta_error=forbidden", canonicalOrigin),
      { status: 303 }
    );
  }

  const rawBuffer = Buffer.from(await request.arrayBuffer());
  if (rawBuffer.byteLength > MAX_BODY_BYTES) {
    return NextResponse.json({ error: "Payload too large." }, { status: 413 });
  }
  const rawText = rawBuffer.toString("utf8");

  let accountId = "";
  try {
    if (expectsJson) {
      const body = JSON.parse(rawText) as { accountId?: unknown };
      accountId = typeof body?.accountId === "string" ? body.accountId : "";
    } else if (contentType.includes("application/x-www-form-urlencoded")) {
      accountId = new URLSearchParams(rawText).get("accountId") ?? "";
    } else {
      throw new Error("Unsupported content type");
    }
  } catch {
    if (expectsJson) {
      return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
    }
    return NextResponse.redirect(
      new URL("/dashboard/settings?meta_error=invalid_account", canonicalOrigin),
      { status: 303 }
    );
  }

  const parsed = DisconnectSchema.safeParse({ accountId });
  if (!parsed.success) {
    if (expectsJson) {
      return NextResponse.json({ error: "Invalid accountId." }, { status: 400 });
    }
    return NextResponse.redirect(
      new URL("/dashboard/settings?meta_error=invalid_account", canonicalOrigin),
      { status: 303 }
    );
  }

  const admin = createSupabaseAdminClient();
  const existingRes = await admin
    .from("social_accounts")
    .select("id, handle, external_account_id, access_token_enc")
    .eq("id", parsed.data.accountId)
    .eq("workspace_id", context.workspaceId)
    .maybeSingle();

  if (existingRes.error || !existingRes.data) {
    if (expectsJson) {
      return NextResponse.json({ error: "Account not found." }, { status: 404 });
    }
    return NextResponse.redirect(
      new URL("/dashboard/settings?meta_error=invalid_account", canonicalOrigin),
      { status: 303 }
    );
  }

  let webhooksUnsubscribed = false;
  const encryptionKey = process.env.TOKEN_ENCRYPTION_KEY?.trim() ?? "";
  if (
    existingRes.data.access_token_enc &&
    /^[0-9a-f]{64}$/i.test(encryptionKey)
  ) {
    try {
      const accessToken = decryptSecret(
        existingRes.data.access_token_enc,
        encryptionKey
      );
      await unsubscribeInstagramAccountWebhooks({
        igAccountId: existingRes.data.external_account_id,
        accessToken,
      });
      webhooksUnsubscribed = true;
    } catch (err) {
      logWarn("meta.webhook_unsubscribe_failed", {
        workspaceId: context.workspaceId,
        accountId: existingRes.data.id,
        err,
      });
    }
  }

  const { data: deleted, error } = await admin
    .from("social_accounts")
    .delete()
    .eq("id", parsed.data.accountId)
    .eq("workspace_id", context.workspaceId)
    .select("id, handle")
    .maybeSingle();

  if (error) {
    if (expectsJson) {
      return NextResponse.json(
        { error: "Failed to disconnect account." },
        { status: 500 }
      );
    }
    return NextResponse.redirect(
      new URL("/dashboard/settings?meta_error=disconnect_failed", canonicalOrigin),
      { status: 303 }
    );
  }

  if (!deleted) {
    if (expectsJson) {
      return NextResponse.json({ error: "Account not found." }, { status: 404 });
    }
    return NextResponse.redirect(
      new URL("/dashboard/settings?meta_error=invalid_account", canonicalOrigin),
      { status: 303 }
    );
  }

  const auditRes = await admin.from("audit_logs").insert({
    workspace_id: context.workspaceId,
    actor_user_id: context.userId,
    action: "social_account.disconnected",
    resource_type: "social_account",
    resource_id: deleted.id,
    metadata: {
      channel: "instagram",
      handle: deleted.handle,
      webhooks_unsubscribed: webhooksUnsubscribed,
    },
  });
  if (auditRes.error) {
    logWarn("meta.disconnect_audit_failed", {
      workspaceId: context.workspaceId,
      accountId: deleted.id,
      err: auditRes.error,
    });
  }

  if (expectsJson) {
    return NextResponse.json({ ok: true, disconnectedId: deleted.id });
  }
  return NextResponse.redirect(
    new URL("/dashboard/settings?meta_disconnected=1", canonicalOrigin),
    { status: 303 }
  );
}
