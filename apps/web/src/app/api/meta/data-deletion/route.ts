import crypto from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { getCanonicalAppUrl } from "@/lib/qstash";
import { getMetaSigningSecrets } from "@/lib/meta";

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
): { user_id?: string; algorithm?: string } | null {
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
    const obj = parsed as { user_id?: string; algorithm?: string };
    if (obj.algorithm && obj.algorithm.toUpperCase() !== "HMAC-SHA256") {
      return null;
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

  try {
    const admin = createSupabaseAdminClient();
    let deletedAccounts = 0;

    if (metaUserId) {
      const matchesRes = await admin
        .from("social_accounts")
        .select("id, workspace_id")
        .eq("channel", "instagram")
        .eq("external_account_id", metaUserId);

      if (matchesRes.error) {
        return NextResponse.json(
          { error: "Unable to query accounts for deletion." },
          { status: 500 }
        );
      }

      const matches = matchesRes.data ?? [];
      if (matches.length > 0) {
        const delRes = await admin
          .from("social_accounts")
          .delete()
          .eq("channel", "instagram")
          .eq("external_account_id", metaUserId);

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
