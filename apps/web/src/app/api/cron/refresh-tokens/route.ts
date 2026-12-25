import crypto from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { decryptSecret, encryptSecret, verifyQstashSignature } from "@inboxhog/shared";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { getCanonicalAppUrl } from "@/lib/qstash";
import { refreshLongLivedToken } from "@/lib/meta";
import { handleMetaComplianceError } from "@/lib/meta-compliance-runtime";
import { sendOperationalAlertEmail } from "@/lib/email";

const MAX_BODY_BYTES = 16_384;
const REFRESH_WINDOW_DAYS = 14;
const BATCH_LIMIT = 100;

function safeTokenEquals(actual: string, expected: string): boolean {
  const a = crypto.createHash("sha256").update(actual, "utf8").digest();
  const b = crypto.createHash("sha256").update(expected, "utf8").digest();
  return crypto.timingSafeEqual(a, b);
}

export async function POST(request: NextRequest) {
  const cronSecret = process.env.CRON_SECRET?.trim() ?? "";
  const qstashCurrent = process.env.QSTASH_CURRENT_SIGNING_KEY?.trim() ?? "";
  const qstashNext = process.env.QSTASH_NEXT_SIGNING_KEY?.trim() ?? "";
  const encryptionKey = process.env.TOKEN_ENCRYPTION_KEY?.trim() ?? "";

  if (!cronSecret && !qstashCurrent) {
    return NextResponse.json(
      { error: "Cron auth (CRON_SECRET or QStash signing key) is not configured." },
      { status: 503 }
    );
  }
  if (!/^[0-9a-f]{64}$/i.test(encryptionKey)) {
    return NextResponse.json(
      { error: "TOKEN_ENCRYPTION_KEY is not configured." },
      { status: 503 }
    );
  }

  // Check Bearer CRON_SECRET before reading request body.
  const authHeader = request.headers.get("authorization") ?? "";
  let authorized = false;
  if (cronSecret && authHeader.startsWith("Bearer ")) {
    const bearer = authHeader.slice(7).trim();
    if (bearer && safeTokenEquals(bearer, cronSecret)) {
      authorized = true;
    }
  }

  if (!authorized) {
    const qstashSig = request.headers.get("upstash-signature");
    if (!qstashCurrent || !qstashSig) {
      return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
    }

    const contentLengthHeader = request.headers.get("content-length");
    if (contentLengthHeader) {
      const contentLength = Number(contentLengthHeader);
      if (!Number.isFinite(contentLength) || contentLength > MAX_BODY_BYTES) {
        return NextResponse.json({ error: "Payload too large." }, { status: 413 });
      }
    }

    const rawBuffer = Buffer.from(await request.arrayBuffer());
    if (rawBuffer.byteLength > MAX_BODY_BYTES) {
      return NextResponse.json({ error: "Payload too large." }, { status: 413 });
    }

    const expectedUrl = `${getCanonicalAppUrl(request.nextUrl.origin)}/api/cron/refresh-tokens`;
    const verified = verifyQstashSignature({
      signature: qstashSig,
      rawBody: rawBuffer.toString("utf8"),
      expectedUrl,
      currentSigningKey: qstashCurrent,
      nextSigningKey: qstashNext || undefined,
    });
    if (!verified.ok) {
      return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
    }
  }

  const admin = createSupabaseAdminClient();
  const nowIso = new Date().toISOString();
  const cutoffIso = new Date(
    Date.now() + REFRESH_WINDOW_DAYS * 24 * 60 * 60 * 1000
  ).toISOString();

  // Only refresh active tokens not yet flagged needs_reconnect, oldest first to prevent starvation.
  let queryRes = await admin
    .from("social_accounts")
    .select("id, workspace_id, handle, access_token_enc, token_expires_at")
    .eq("channel", "instagram")
    .eq("is_active", true)
    .eq("needs_reconnect", false)
    .gt("token_expires_at", nowIso)
    .lt("token_expires_at", cutoffIso)
    .order("token_expires_at", { ascending: true })
    .limit(BATCH_LIMIT);

  if (
    queryRes.error &&
    (queryRes.error.code === "42703" || queryRes.error.code === "PGRST204")
  ) {
    queryRes = await admin
      .from("social_accounts")
      .select("id, workspace_id, handle, access_token_enc, token_expires_at")
      .eq("channel", "instagram")
      .eq("is_active", true)
      .gt("token_expires_at", nowIso)
      .lt("token_expires_at", cutoffIso)
      .order("token_expires_at", { ascending: true })
      .limit(BATCH_LIMIT);
  }

  const { data: accounts, error } = queryRes;

  if (error) {
    return NextResponse.json(
      { error: "Failed to query expiring accounts." },
      { status: 500 }
    );
  }

  let refreshed = 0;
  let failed = 0;
  let expiredFlagged = 0;

  const alertOwnerOnceDaily = async (acct: {
    id: string;
    workspace_id: string;
    handle: string;
  }) => {
    const dayBucket = new Date().toISOString().slice(0, 10);
    const alertKey = `token_alert:${acct.id}:${dayBucket}`;
    const alertDedup = await admin
      .from("webhook_events")
      .upsert(
        {
          channel: "instagram",
          external_event_id: alertKey,
          event_type: "token_alert",
          payload: { account_id: acct.id },
          processed_at: new Date().toISOString(),
        },
        { onConflict: "channel,external_event_id", ignoreDuplicates: true }
      )
      .select("id");

    if (alertDedup.data && alertDedup.data.length > 0) {
      const ownerRow = await admin
        .from("workspace_members")
        .select("user_id")
        .eq("workspace_id", acct.workspace_id)
        .eq("role", "owner")
        .limit(1)
        .maybeSingle();

      if (ownerRow.data?.user_id) {
        const ownerUser = await admin.auth.admin.getUserById(ownerRow.data.user_id);
        const ownerEmail = ownerUser.data?.user?.email;
        if (ownerEmail) {
          const safeHandle = acct.handle.replace(/[\r\n&<>"']/g, "");
          await sendOperationalAlertEmail({
            to: ownerEmail,
            subject: `InboxHog: Reconnect @${safeHandle} on Instagram`,
            html: `<p>Your Instagram token for <strong>@${safeHandle}</strong> expired or could not be refreshed automatically.</p><p>Please reconnect your account in <strong>Dashboard → Settings</strong> so Reel publishing and DM automation keep running.</p>`,
          });
        }
      }
    }
  };

  for (const acct of accounts ?? []) {
    try {
      const currentToken = decryptSecret(acct.access_token_enc, encryptionKey);
      const next = await refreshLongLivedToken(currentToken);
      const nextExpiresAt = new Date(Date.now() + next.expiresIn * 1000).toISOString();
      const nextEnc = encryptSecret(next.accessToken, encryptionKey);

      // Optimistic concurrency guard: do not overwrite if user reconnected mid-flight.
      let upd = await admin
        .from("social_accounts")
        .update({
          access_token_enc: nextEnc,
          token_expires_at: nextExpiresAt,
          needs_reconnect: false,
          last_meta_error_code: null,
        })
        .eq("id", acct.id)
        .eq("access_token_enc", acct.access_token_enc)
        .select("id");

      if (upd.error && (upd.error.code === "42703" || upd.error.code === "PGRST204")) {
        upd = await admin
          .from("social_accounts")
          .update({
            access_token_enc: nextEnc,
            token_expires_at: nextExpiresAt,
          })
          .eq("id", acct.id)
          .eq("access_token_enc", acct.access_token_enc)
          .select("id");
      }

      if (upd.error) {
        throw new Error("Database update failed");
      }
      if (!upd.data || upd.data.length === 0) {
        continue;
      }

      await admin.from("audit_logs").insert({
        workspace_id: acct.workspace_id,
        action: "social_account.token_refreshed",
        resource_type: "social_account",
        resource_id: acct.id,
        metadata: {
          handle: acct.handle,
          token_expires_at: nextExpiresAt,
        },
      });
      refreshed += 1;
    } catch (err) {
      failed += 1;
      const reason =
        err instanceof Error ? err.message.slice(0, 200) : "Unknown refresh error";

      await handleMetaComplianceError(admin, {
        workspaceId: acct.workspace_id,
        accountId: acct.id,
        handle: acct.handle,
        error: err,
      });
      // Also flag needs_reconnect explicitly on decrypt failures.
      if (/decrypt/i.test(reason)) {
        await admin
          .from("social_accounts")
          .update({ needs_reconnect: true })
          .eq("id", acct.id)
          .eq("workspace_id", acct.workspace_id);
      }

      await admin.from("audit_logs").insert({
        workspace_id: acct.workspace_id,
        action: "social_account.token_refresh_failed",
        resource_type: "social_account",
        resource_id: acct.id,
        metadata: {
          handle: acct.handle,
          error: reason,
        },
      });

      await alertOwnerOnceDaily(acct);
    }
  }

  // Bounded sweep for already-expired active tokens that were never flagged needs_reconnect.
  const expiredRes = await admin
    .from("social_accounts")
    .select("id, workspace_id, handle")
    .eq("channel", "instagram")
    .eq("is_active", true)
    .eq("needs_reconnect", false)
    .lte("token_expires_at", nowIso)
    .order("token_expires_at", { ascending: true })
    .limit(50);

  if (!expiredRes.error && expiredRes.data) {
    for (const acct of expiredRes.data) {
      await admin
        .from("social_accounts")
        .update({ needs_reconnect: true })
        .eq("id", acct.id)
        .eq("workspace_id", acct.workspace_id);
      await admin.from("audit_logs").insert({
        workspace_id: acct.workspace_id,
        action: "social_account.token_expired",
        resource_type: "social_account",
        resource_id: acct.id,
        metadata: { handle: acct.handle },
      });
      await alertOwnerOnceDaily(acct);
      expiredFlagged += 1;
    }
  }

  return NextResponse.json({
    scanned: (accounts ?? []).length,
    refreshed,
    failed,
    expiredFlagged,
  });
}
