import crypto from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { decryptSecret, sha256Hex } from "@inboxhog/shared";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { getCanonicalAppUrl } from "@/lib/qstash";
import {
  getMetaSigningSecrets,
  unsubscribeInstagramAccountWebhooks,
} from "@/lib/meta";
import { enforceRateLimit, rateLimitJsonResponse } from "@/lib/rate-limit";

const MAX_BODY_BYTES = 16_384;
const MAX_SIGNED_REQUEST_LEN = 4_096;

function decodeBase64Url(input: string): Buffer | null {
  if (!/^[A-Za-z0-9\-_]+$/.test(input)) return null;
  const padded = input.replace(/-/g, "+").replace(/_/g, "/");
  return Buffer.from(padded, "base64");
}

function verifySignedRequest(
  signedRequest: string,
  appSecrets: ReadonlyArray<string>
): { user_id?: string; algorithm?: string; issued_at?: number } | null {
  if (!signedRequest || signedRequest.length > MAX_SIGNED_REQUEST_LEN) return null;
  const parts = signedRequest.split(".");
  if (parts.length !== 2) return null;
  const [encodedSig, encodedPayload] = parts;
  if (!encodedSig || !encodedPayload) return null;

  const actualSig = decodeBase64Url(encodedSig);
  const payloadBuf = decodeBase64Url(encodedPayload);
  if (!actualSig || !payloadBuf) return null;

  const matched = appSecrets.some((secret) => {
    const expectedSig = crypto
      .createHmac("sha256", secret)
      .update(encodedPayload, "utf8")
      .digest();
    return (
      actualSig.length === expectedSig.length &&
      crypto.timingSafeEqual(actualSig, expectedSig)
    );
  });
  if (!matched) return null;

  try {
    const parsed = JSON.parse(payloadBuf.toString("utf8")) as unknown;
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      return null;
    }
    const obj = parsed as { user_id?: string; algorithm?: string; issued_at?: number };
    if (
      typeof obj.algorithm !== "string" ||
      obj.algorithm.toUpperCase() !== "HMAC-SHA256"
    ) {
      return null;
    }
    if (obj.issued_at !== undefined) {
      const issuedAt = Number(obj.issued_at);
      const nowSec = Math.floor(Date.now() / 1000);
      if (
        !Number.isFinite(issuedAt) ||
        issuedAt < nowSec - 86_400 ||
        issuedAt > nowSec + 300
      ) {
        return null;
      }
    }
    return obj;
  } catch {
    return null;
  }
}

/**
 * Meta Data Deletion Callback Endpoint (`POST /api/meta/data-deletion`).
 * Verifies Meta's `signed_request` HMAC-SHA256 in constant time, deletes any
 * connected Instagram accounts matching `user_id` (cascading playbooks,
 * scheduled posts, conversations, and messages), logs an audit entry per
 * workspace, and persists a status receipt inside service-role-only
 * `webhook_events` so `/data-deletion?code=` shows live status.
 */
export async function POST(request: NextRequest) {
  const rl = enforceRateLimit(request, "meta:data-deletion", {
    windowMs: 60_000,
    maxRequests: 60,
  });
  if (!rl.ok) return rateLimitJsonResponse(rl.retryAfterSec);

  const appSecrets = getMetaSigningSecrets();
  if (appSecrets.length === 0) {
    return NextResponse.json(
      { error: "META_APP_SECRET is not configured." },
      { status: 503 }
    );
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

  const rawText = rawBuffer.toString("utf8");
  let signedRequest = "";
  const contentType = request.headers.get("content-type") ?? "";
  try {
    if (contentType.includes("application/x-www-form-urlencoded")) {
      signedRequest = new URLSearchParams(rawText).get("signed_request") ?? "";
    } else if (contentType.includes("multipart/form-data")) {
      const form = await new Response(rawBuffer, {
        headers: { "content-type": contentType },
      }).formData();
      const val = form.get("signed_request");
      signedRequest = typeof val === "string" ? val : "";
    } else {
      const body = JSON.parse(rawText) as { signed_request?: unknown };
      signedRequest = typeof body?.signed_request === "string" ? body.signed_request : "";
    }
  } catch {
    return NextResponse.json({ error: "Malformed request body." }, { status: 400 });
  }

  const parsed = verifySignedRequest(signedRequest, appSecrets);
  if (!parsed) {
    return NextResponse.json({ error: "Invalid signed_request." }, { status: 400 });
  }

  const confirmationCode = `ih_del_${crypto.randomBytes(8).toString("hex")}`;
  const canonicalOrigin = getCanonicalAppUrl(request.nextUrl.origin);
  const statusUrl = `${canonicalOrigin}/data-deletion?code=${confirmationCode}`;
  const metaUserId = parsed.user_id ? String(parsed.user_id).trim() : "";
  const requestHash = sha256Hex(signedRequest);

  try {
    const admin = createSupabaseAdminClient();

    // Replay guard: return the existing confirmation code without re-deleting reconnected accounts.
    const existingReq = await admin
      .from("webhook_events")
      .select("payload")
      .eq("channel", "instagram")
      .eq("external_event_id", `deletion_req:${requestHash}`)
      .maybeSingle();
    if (!existingReq.error && existingReq.data?.payload) {
      const prevCode = (existingReq.data.payload as { confirmation_code?: string })
        .confirmation_code;
      if (typeof prevCode === "string" && prevCode.startsWith("ih_del_")) {
        return NextResponse.json({
          url: `${canonicalOrigin}/data-deletion?code=${prevCode}`,
          confirmation_code: prevCode,
        });
      }
    }

    await admin.from("webhook_events").upsert(
      {
        channel: "instagram",
        external_event_id: `deletion_req:${requestHash}`,
        event_type: "data_deletion_dedupe",
        payload: { confirmation_code: confirmationCode },
        processed_at: new Date().toISOString(),
      },
      { onConflict: "channel,external_event_id", ignoreDuplicates: true }
    );

    let deletedAccounts = 0;

    if (metaUserId) {
      type DeletionMatchRow = {
        id: string;
        workspace_id: string;
        external_account_id: string;
        access_token_enc: string | null;
      };

      const byExternalRes = await admin
        .from("social_accounts")
        .select("id, workspace_id, external_account_id, access_token_enc")
        .eq("channel", "instagram")
        .eq("external_account_id", metaUserId);

      if (byExternalRes.error) {
        return NextResponse.json(
          { error: "Unable to query accounts for deletion." },
          { status: 500 }
        );
      }

      const byAppScopedRes = await admin
        .from("social_accounts")
        .select("id, workspace_id, external_account_id, access_token_enc")
        .eq("channel", "instagram")
        .eq("meta_app_scoped_user_id", metaUserId);

      if (
        byAppScopedRes.error &&
        byAppScopedRes.error.code !== "42703" &&
        byAppScopedRes.error.code !== "PGRST204"
      ) {
        return NextResponse.json(
          { error: "Unable to query accounts for deletion." },
          { status: 500 }
        );
      }

      const matchMap = new Map<string, DeletionMatchRow>();
      for (const row of (byExternalRes.data ?? []) as DeletionMatchRow[]) {
        matchMap.set(row.id, row);
      }
      if (!byAppScopedRes.error && byAppScopedRes.data) {
        for (const row of byAppScopedRes.data as DeletionMatchRow[]) {
          matchMap.set(row.id, row);
        }
      }

      const matches = Array.from(matchMap.values());
      if (matches.length > 0) {
        const encryptionKey = process.env.TOKEN_ENCRYPTION_KEY?.trim() ?? "";
        const canDecrypt = /^[0-9a-f]{64}$/i.test(encryptionKey);
        if (canDecrypt) {
          for (const row of matches) {
            if (!row.access_token_enc) continue;
            try {
              const accessToken = decryptSecret(row.access_token_enc, encryptionKey);
              await unsubscribeInstagramAccountWebhooks({
                igAccountId: row.external_account_id,
                accessToken,
              });
            } catch {
              // Meta frequently revokes tokens before calling data deletion; ignore.
            }
          }
        }

        const matchedIds = matches.map((m) => m.id);
        const delRes = await admin
          .from("social_accounts")
          .delete()
          .in("id", matchedIds);

        if (delRes.error) {
          return NextResponse.json(
            { error: "Unable to delete connected Instagram accounts." },
            { status: 500 }
          );
        }

        deletedAccounts = matches.length;
        for (const row of matches) {
          await admin.from("audit_logs").insert({
            workspace_id: row.workspace_id,
            action: "meta.data_deletion_completed",
            resource_type: "social_account",
            resource_id: row.id,
            metadata: { confirmation_code: confirmationCode },
          });
        }
      }
    }

    const receiptRes = await admin.from("webhook_events").insert({
      channel: "instagram",
      external_event_id: `deletion:${confirmationCode}`,
      event_type: "data_deletion",
      payload: {
        status: "completed",
        deleted_accounts: deletedAccounts,
      },
      processed_at: new Date().toISOString(),
    });

    if (receiptRes.error) {
      return NextResponse.json(
        { error: "Unable to persist deletion confirmation." },
        { status: 500 }
      );
    }
  } catch {
    return NextResponse.json(
      { error: "Unable to complete data deletion request." },
      { status: 500 }
    );
  }

  return NextResponse.json({
    url: statusUrl,
    confirmation_code: confirmationCode,
  });
}
