import { NextRequest, NextResponse } from "next/server";
import {
  decryptSecret,
  isWorkspaceMediaKey,
  ReelPublishOptionsSchema,
  verifyQstashSignature,
} from "@inboxhog/shared";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { getCanonicalAppUrl, publishQstashJob } from "@/lib/qstash";
import { deleteR2Object, getPublicMediaUrl } from "@/lib/r2";
import { sendOperationalAlertEmail } from "@/lib/email";
import {
  handleMetaComplianceError,
  recordMetaUsageTelemetry,
} from "@/lib/meta-compliance-runtime";
import {
  createInstagramReelContainer,
  getInstagramContainerStatus,
  MetaApiError,
  publishInstagramContainer,
} from "@/lib/meta";

const MAX_WORKER_BYTES = 256_000;
const POLL_DELAYS_SECONDS = [15, 25, 35, 45, 60, 60, 60, 60, 60, 60, 60, 60];

interface PublishReelBody {
  postId?: string;
  stage?: "create" | "poll";
  attempt?: number;
  containerId?: string;
}

async function deleteReelR2Assets(params: {
  workspaceId: string;
  mediaObjectKey: string | null | undefined;
  coverObjectKey: string | null | undefined;
}): Promise<boolean> {
  let mediaDeleted = false;
  if (
    params.mediaObjectKey &&
    isWorkspaceMediaKey(params.mediaObjectKey, params.workspaceId)
  ) {
    const delRes = await deleteR2Object(params.mediaObjectKey);
    mediaDeleted = delRes.ok;
  }
  if (
    params.coverObjectKey &&
    isWorkspaceMediaKey(params.coverObjectKey, params.workspaceId)
  ) {
    await deleteR2Object(params.coverObjectKey).catch(() => undefined);
  }
  return mediaDeleted;
}

async function markPostFailed(
  admin: ReturnType<typeof createSupabaseAdminClient>,
  params: { postId: string; workspaceId: string; message: string }
) {
  const res = await admin
    .from("scheduled_posts")
    .update({ status: "failed", error_message: params.message.slice(0, 400) })
    .eq("id", params.postId)
    .neq("status", "published")
    .select("id");

  if (!res.data || res.data.length === 0) {
    return;
  }

  await admin.from("audit_logs").insert({
    workspace_id: params.workspaceId,
    action: "reel.publish_failed",
    resource_type: "scheduled_post",
    resource_id: params.postId,
    metadata: { error: params.message.slice(0, 200) },
  });

  const ownerRow = await admin
    .from("workspace_members")
    .select("user_id")
    .eq("workspace_id", params.workspaceId)
    .eq("role", "owner")
    .limit(1)
    .maybeSingle();

  if (ownerRow.data?.user_id) {
    const ownerUser = await admin.auth.admin.getUserById(ownerRow.data.user_id);
    const email = ownerUser.data?.user?.email;
    if (email) {
      const safeMsg = params.message.replace(/[\r\n&<>"']/g, " ").slice(0, 200);
      await sendOperationalAlertEmail({
        to: email,
        subject: "InboxHog: Scheduled Reel failed to publish",
        html: `<p>Your scheduled Instagram Reel could not be published.</p><p><strong>Reason:</strong> ${safeMsg}</p><p>Check <strong>Dashboard → Schedule + Playbook</strong> to retry.</p>`,
      });
    }
  }
}

export async function POST(request: NextRequest) {
  const currentSigningKey = process.env.QSTASH_CURRENT_SIGNING_KEY?.trim() ?? "";
  const nextSigningKey = process.env.QSTASH_NEXT_SIGNING_KEY?.trim() ?? "";
  const encryptionKey = process.env.TOKEN_ENCRYPTION_KEY?.trim() ?? "";

  if (!currentSigningKey || !/^[0-9a-f]{64}$/i.test(encryptionKey)) {
    return NextResponse.json(
      { error: "Worker keys are not configured." },
      { status: 503 }
    );
  }

  const contentLengthHeader = request.headers.get("content-length");
  if (contentLengthHeader) {
    const len = Number(contentLengthHeader);
    if (!Number.isFinite(len) || len > MAX_WORKER_BYTES) {
      return NextResponse.json({ error: "Payload too large." }, { status: 413 });
    }
  }

  const rawBuffer = Buffer.from(await request.arrayBuffer());
  if (rawBuffer.byteLength > MAX_WORKER_BYTES) {
    return NextResponse.json({ error: "Payload too large." }, { status: 413 });
  }

  const rawBody = rawBuffer.toString("utf8");
  const expectedUrl = `${getCanonicalAppUrl(request.nextUrl.origin)}/api/workers/publish-reel`;
  const verified = verifyQstashSignature({
    signature: request.headers.get("upstash-signature"),
    rawBody,
    expectedUrl,
    currentSigningKey,
    nextSigningKey: nextSigningKey || undefined,
  });

  if (!verified.ok) {
    return NextResponse.json(
      { error: "Invalid QStash signature." },
      { status: 401 }
    );
  }

  let body: PublishReelBody;
  try {
    body = JSON.parse(rawBody) as PublishReelBody;
  } catch {
    return NextResponse.json({ error: "Malformed JSON." }, { status: 400 });
  }

  const postId = typeof body.postId === "string" ? body.postId.trim() : "";
  if (body.stage !== "create" && body.stage !== "poll") {
    return NextResponse.json({ error: "Invalid stage." }, { status: 400 });
  }
  const stage = body.stage;
  const attempt =
    typeof body.attempt === "number" && Number.isInteger(body.attempt) && body.attempt >= 0
      ? body.attempt
      : 0;

  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(postId)) {
    return NextResponse.json({ error: "Invalid postId." }, { status: 400 });
  }

const PUBLISH_LOCK_PREFIX = "__publishing_meta__:";
const PUBLISH_LOCK_TTL_MS = 120_000;

function isExpiredPublishLock(errorMessage: string | null | undefined): boolean {
  if (!errorMessage) return false;
  if (!errorMessage.startsWith(PUBLISH_LOCK_PREFIX)) return false;
  const ts = Number(errorMessage.slice(PUBLISH_LOCK_PREFIX.length));
  return Number.isFinite(ts) && Date.now() - ts > PUBLISH_LOCK_TTL_MS;
}

async function retryDbWrite<T extends { error: { message?: string } | null }>(
  fn: () => PromiseLike<T>,
  attempts = 3
): Promise<T> {
  let last = await fn();
  for (let i = 1; i < attempts && last.error; i += 1) {
    await new Promise((resolve) => setTimeout(resolve, 250 * i));
    last = await fn();
  }
  return last;
}

  const admin = createSupabaseAdminClient();
  const fullPostRes = await admin
    .from("scheduled_posts")
    .select(
      "id, workspace_id, social_account_id, media_object_key, cover_object_key, publish_options, qstash_message_id, caption, status, container_id, external_media_id, error_message, updated_at"
    )
    .eq("id", postId)
    .maybeSingle();

  let post: {
    id: string;
    workspace_id: string;
    social_account_id: string;
    media_object_key: string;
    cover_object_key?: string | null;
    publish_options?: unknown;
    qstash_message_id?: string | null;
    caption: string | null;
    status: string;
    container_id: string | null;
    external_media_id: string | null;
    error_message?: string | null;
    updated_at?: string | null;
  } | null = null;

  if (
    fullPostRes.error &&
    (fullPostRes.error.code === "42703" || fullPostRes.error.code === "PGRST204")
  ) {
    const basePostRes = await admin
      .from("scheduled_posts")
      .select(
        "id, workspace_id, social_account_id, media_object_key, qstash_message_id, caption, status, container_id, external_media_id, error_message"
      )
      .eq("id", postId)
      .maybeSingle();
    if (basePostRes.error) {
      return NextResponse.json({ error: "Database error." }, { status: 500 });
    }
    post = basePostRes.data;
  } else if (fullPostRes.error) {
    return NextResponse.json({ error: "Database error." }, { status: 500 });
  } else {
    post = fullPostRes.data;
  }

  if (!post || post.status === "published" || post.status === "failed") {
    return NextResponse.json({ ok: true, action: "noop" });
  }

  const expectedContainerId =
    typeof body.containerId === "string" && body.containerId.trim()
      ? body.containerId.trim()
      : null;

  // Guard against stale QStash jobs firing after a user rescheduled/edited this Reel.
  const incomingQstashMsgId = request.headers.get("upstash-message-id")?.trim();
  if (
    stage === "create" &&
    incomingQstashMsgId &&
    post.qstash_message_id &&
    incomingQstashMsgId !== post.qstash_message_id
  ) {
    const updatedMs = post.updated_at ? Date.parse(post.updated_at) : NaN;
    if (
      post.status === "scheduled" &&
      Number.isFinite(updatedMs) &&
      Date.now() - updatedMs < 6_000
    ) {
      return NextResponse.json(
        { error: "Reschedule commit still settling; retrying." },
        { status: 409, headers: { "Retry-After": "3" } }
      );
    }
    return NextResponse.json({ ok: true, action: "stale_rescheduled_job" });
  }
  if (
    stage === "poll" &&
    expectedContainerId &&
    post.container_id &&
    post.container_id !== expectedContainerId
  ) {
    return NextResponse.json({ ok: true, action: "stale_poll_job" });
  }

  const parsedOpts = ReelPublishOptionsSchema.safeParse(post.publish_options ?? {});
  const opts = parsedOpts.success ? parsedOpts.data : undefined;
  const coverKey = post.cover_object_key ?? opts?.coverObjectKey ?? null;

  const acctRes = await admin
    .from("social_accounts")
    .select("id, external_account_id, handle, access_token_enc, is_active, needs_reconnect, circuit_breaker_until")
    .eq("id", post.social_account_id)
    .eq("workspace_id", post.workspace_id)
    .maybeSingle();

  let acctData: {
    id: string;
    external_account_id: string;
    handle: string;
    access_token_enc: string;
    is_active: boolean;
    needs_reconnect?: boolean;
    circuit_breaker_until?: string | null;
  } | null = null;

  if (
    acctRes.error &&
    (acctRes.error.code === "42703" || acctRes.error.code === "PGRST204")
  ) {
    const baseAcct = await admin
      .from("social_accounts")
      .select("id, external_account_id, handle, access_token_enc, is_active")
      .eq("id", post.social_account_id)
      .eq("workspace_id", post.workspace_id)
      .maybeSingle();
    if (baseAcct.error) {
      return NextResponse.json({ error: "Database error." }, { status: 500 });
    }
    acctData = baseAcct.data;
  } else if (acctRes.error) {
    return NextResponse.json({ error: "Database error." }, { status: 500 });
  } else {
    acctData = acctRes.data;
  }

  if (!acctData || !acctData.is_active) {
    await markPostFailed(admin, {
      postId: post.id,
      workspaceId: post.workspace_id,
      message: "Connected Instagram account is inactive or missing.",
    });
    return NextResponse.json({ ok: true, action: "account_inactive" });
  }
  if (acctData.needs_reconnect) {
    await markPostFailed(admin, {
      postId: post.id,
      workspaceId: post.workspace_id,
      message: "Instagram token expired or revoked. Reconnect in Dashboard → Accounts.",
    });
    return NextResponse.json({ ok: true, action: "needs_reconnect" });
  }
  const breakerUntilMs = acctData.circuit_breaker_until
    ? new Date(acctData.circuit_breaker_until).getTime()
    : 0;
  if (Number.isFinite(breakerUntilMs) && breakerUntilMs > Date.now()) {
    const retryDelaySec = Math.min(
      3600,
      Math.max(60, Math.ceil((breakerUntilMs - Date.now()) / 1000))
    );
    const cbJob = await publishQstashJob({
      path: "/api/workers/publish-reel",
      body: {
        postId: post.id,
        stage,
        attempt,
        ...(expectedContainerId ? { containerId: expectedContainerId } : {}),
      },
      delaySeconds: retryDelaySec,
      deduplicationId: `reel-${post.id}-cb-${Math.floor(Date.now() / 60_000)}`,
      fallbackOrigin: getCanonicalAppUrl(request.nextUrl.origin),
    });
    if (stage === "create") {
      await admin
        .from("scheduled_posts")
        .update({ qstash_message_id: cbJob.messageId })
        .eq("id", post.id)
        .eq("workspace_id", post.workspace_id);
    }
    return NextResponse.json({ ok: true, action: "delayed_by_circuit_breaker" });
  }

  let accessToken: string;
  try {
    accessToken = decryptSecret(acctData.access_token_enc, encryptionKey);
  } catch {
    await markPostFailed(admin, {
      postId: post.id,
      workspaceId: post.workspace_id,
      message: "Unable to decrypt Instagram token. Please reconnect account.",
    });
    return NextResponse.json({ ok: true, action: "token_decrypt_failed" });
  }

  try {
    // ── Stage 1: Atomically claim post and create Meta Reels container ────────
    if (stage === "create" && !post.container_id) {
      const claim = await admin
        .from("scheduled_posts")
        .update({ status: "publishing" })
        .eq("id", post.id)
        .in("status", ["scheduled", "draft"])
        .select("id");

      if (claim.error) {
        return NextResponse.json({ error: "Claim failed." }, { status: 500 });
      }
      if (!claim.data || claim.data.length === 0) {
        return NextResponse.json({ ok: true, action: "already_claimed" });
      }

      const videoUrl = getPublicMediaUrl(post.media_object_key);
      if (!videoUrl) {
        await markPostFailed(admin, {
          postId: post.id,
          workspaceId: post.workspace_id,
          message: "R2_PUBLIC_URL is not configured or media object key is invalid.",
        });
        return NextResponse.json({ ok: true, action: "missing_media_url" });
      }

      const coverUrl =
        coverKey && isWorkspaceMediaKey(coverKey, post.workspace_id)
          ? (getPublicMediaUrl(coverKey) ?? undefined)
          : undefined;

      let containerId: string;
      try {
        const created = await createInstagramReelContainer({
          igAccountId: acctData.external_account_id,
          videoUrl,
          caption: post.caption ?? "",
          accessToken,
          shareToFeed: opts?.shareToFeed,
          thumbOffsetMs: opts?.thumbOffsetMs,
          coverUrl,
          audioName: opts?.audioName,
          collaborators: opts?.collaborators,
        });
        await recordMetaUsageTelemetry(admin, {
          accountId: acctData.id,
          workspaceId: post.workspace_id,
          usage: created.usage,
        });
        containerId = created.containerId;
      } catch (createErr) {
        // Release claim on retryable Meta error so QStash retry can re-attempt Stage 1.
        if (createErr instanceof MetaApiError && createErr.isRetryable) {
          await admin
            .from("scheduled_posts")
            .update({ status: "scheduled" })
            .eq("id", post.id)
            .eq("status", "publishing")
            .is("container_id", null);
        }
        throw createErr;
      }

      const saveContainer = await retryDbWrite(() =>
        admin
          .from("scheduled_posts")
          .update({ container_id: containerId })
          .eq("id", post.id)
          .eq("workspace_id", post.workspace_id)
      );

      if (saveContainer.error) {
        console.error(
          "[publish-reel] saveContainer failed after retries; proceeding with poll backfill:",
          saveContainer.error.message
        );
      }

      try {
        await publishQstashJob({
          path: "/api/workers/publish-reel",
          body: { postId: post.id, stage: "poll", attempt: 0, containerId },
          delaySeconds: POLL_DELAYS_SECONDS[0],
          deduplicationId: `reel-${post.id}-${containerId}-poll-0`,
          fallbackOrigin: getCanonicalAppUrl(request.nextUrl.origin),
        });
      } catch {
        return NextResponse.json(
          { error: "Failed to enqueue poll job; retrying." },
          { status: 500 }
        );
      }

      return NextResponse.json({ ok: true, action: "container_created", containerId });
    }

    // ── Stage 2: Poll container status and publish when FINISHED ──────────────
    const containerId = post.container_id ?? expectedContainerId;
    if (!containerId) {
      if (post.status === "scheduled" || post.status === "draft") {
        return NextResponse.json({ ok: true, action: "stale_poll_job" });
      }
      await markPostFailed(admin, {
        postId: post.id,
        workspaceId: post.workspace_id,
        message: "Missing Instagram container ID during polling.",
      });
      return NextResponse.json({ ok: true, action: "missing_container" });
    }
    if (!post.container_id && expectedContainerId) {
      await retryDbWrite(() =>
        admin
          .from("scheduled_posts")
          .update({ container_id: expectedContainerId })
          .eq("id", post.id)
          .eq("workspace_id", post.workspace_id)
          .is("container_id", null)
      );
    }

    const status = await getInstagramContainerStatus({
      containerId,
      accessToken,
    });
    await recordMetaUsageTelemetry(admin, {
      accountId: acctData.id,
      workspaceId: post.workspace_id,
      usage: status.usage,
    });

    if (status.statusCode === "PUBLISHED") {
      await admin
        .from("scheduled_posts")
        .update({
          status: "published",
          published_at: new Date().toISOString(),
          error_message: null,
        })
        .eq("id", post.id);
      const mediaDeleted = await deleteReelR2Assets({
        workspaceId: post.workspace_id,
        mediaObjectKey: post.media_object_key,
        coverObjectKey: coverKey,
      });
      return NextResponse.json({
        ok: true,
        action: "already_published",
        mediaDeleted,
      });
    }

    if (status.statusCode === "FINISHED") {
      // Atomic publish claim with 120s TTL prevents concurrent Meta media_publish
      // calls AND avoids permanent lockups on container restarts.
      const lockValue = `${PUBLISH_LOCK_PREFIX}${Date.now()}`;
      const canReclaimExpired = isExpiredPublishLock(post.error_message);
      const claimQuery = admin
        .from("scheduled_posts")
        .update({ error_message: lockValue })
        .eq("id", post.id)
        .eq("workspace_id", post.workspace_id)
        .eq("status", "publishing")
        .is("external_media_id", null);
      const publishClaim = await (canReclaimExpired
        ? claimQuery.eq("error_message", post.error_message as string)
        : claimQuery.is("error_message", null)
      ).select("id");

      if (publishClaim.error) {
        return NextResponse.json(
          { error: "Failed to claim publish lock; retrying." },
          { status: 500 }
        );
      }
      if (!publishClaim.data || publishClaim.data.length === 0) {
        return NextResponse.json({ ok: true, action: "publish_already_claimed" });
      }

      let published: { mediaId: string };
      try {
        const pubRes = await publishInstagramContainer({
          igAccountId: acctData.external_account_id,
          containerId,
          accessToken,
        });
        await recordMetaUsageTelemetry(admin, {
          accountId: acctData.id,
          workspaceId: post.workspace_id,
          usage: pubRes.usage,
        });
        published = pubRes;
      } catch (pubErr) {
        if (pubErr instanceof MetaApiError && pubErr.isRetryable) {
          await admin
            .from("scheduled_posts")
            .update({ error_message: null })
            .eq("id", post.id)
            .eq("workspace_id", post.workspace_id)
            .eq("status", "publishing")
            .eq("error_message", lockValue);
        }
        throw pubErr;
      }

      const pubUpd = await retryDbWrite(() =>
        admin
          .from("scheduled_posts")
          .update({
            status: "published",
            external_media_id: published.mediaId,
            published_at: new Date().toISOString(),
            error_message: null,
          })
          .eq("id", post.id)
          .eq("workspace_id", post.workspace_id)
          .is("external_media_id", null)
      );

      if (pubUpd.error) {
        return NextResponse.json(
          { error: "Published on Meta but DB update failed; retrying." },
          { status: 500 }
        );
      }

      const mediaDeleted = await deleteReelR2Assets({
        workspaceId: post.workspace_id,
        mediaObjectKey: post.media_object_key,
        coverObjectKey: coverKey,
      });

      await admin.from("audit_logs").insert({
        workspace_id: post.workspace_id,
        action: "reel.published",
        resource_type: "scheduled_post",
        resource_id: post.id,
        metadata: {
          external_media_id: published.mediaId,
          media_deleted: mediaDeleted,
        },
      });

      return NextResponse.json({
        ok: true,
        action: "published",
        externalMediaId: published.mediaId,
        mediaDeleted,
      });
    }

    if (status.statusCode === "ERROR" || status.statusCode === "EXPIRED") {
      await markPostFailed(admin, {
        postId: post.id,
        workspaceId: post.workspace_id,
        message: `Instagram transcode ${status.statusCode}: ${status.status || "no details"}`,
      });
      return NextResponse.json({ ok: true, action: "transcode_failed" });
    }

    const nextAttempt = attempt + 1;
    if (nextAttempt >= POLL_DELAYS_SECONDS.length) {
      await markPostFailed(admin, {
        postId: post.id,
        workspaceId: post.workspace_id,
        message: "Timed out waiting for Instagram to finish processing the Reel.",
      });
      return NextResponse.json({ ok: true, action: "poll_timeout" });
    }

    try {
      await publishQstashJob({
        path: "/api/workers/publish-reel",
        body: { postId: post.id, stage: "poll", attempt: nextAttempt, containerId },
        delaySeconds: POLL_DELAYS_SECONDS[nextAttempt],
        deduplicationId: `reel-${post.id}-${containerId}-poll-${nextAttempt}`,
        fallbackOrigin: getCanonicalAppUrl(request.nextUrl.origin),
      });
    } catch {
      return NextResponse.json(
        { error: "Failed to enqueue next poll job; retrying." },
        { status: 500 }
      );
    }

    return NextResponse.json({ ok: true, action: "re_polled", nextAttempt });
  } catch (err) {
    await handleMetaComplianceError(admin, {
      workspaceId: post.workspace_id,
      accountId: acctData.id,
      handle: acctData.handle,
      error: err,
    });
    if (err instanceof MetaApiError && err.isRetryable) {
      return NextResponse.json(
        { error: "Retryable Meta API error." },
        { status: 500 }
      );
    }

    await markPostFailed(admin, {
      postId: post.id,
      workspaceId: post.workspace_id,
      message: err instanceof Error ? err.message : "Reel publishing failed.",
    });
    return NextResponse.json({ ok: true, action: "failed_permanent" });
  }
}
