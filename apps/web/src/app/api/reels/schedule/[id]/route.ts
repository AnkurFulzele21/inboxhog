import { z } from "zod";
import { NextRequest, NextResponse } from "next/server";
import {
  isWorkspaceMediaKey,
  ReelPublishOptionsSchema,
} from "@inboxhog/shared";
import { getActiveWorkspaceContext } from "@/lib/supabase/workspace";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { requireWorkspaceAccessResponse } from "@/lib/usage-quotas";
import {
  cancelQstashJob,
  getCanonicalAppUrl,
  publishQstashJob,
} from "@/lib/qstash";
import { isAllowedMutationOrigin, readBoundedJson } from "@/lib/http-security";
import { deleteR2Object } from "@/lib/r2";
import { enforceRateLimit, rateLimitJsonResponse } from "@/lib/rate-limit";

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const UpdateReelSchema = z.object({
  caption: z.string().max(2200).optional(),
  playbookId: z.string().uuid().nullable().optional(),
  scheduledFor: z.string().datetime({ offset: true }).optional(),
  publishNow: z.boolean().optional(),
  publishOptions: ReelPublishOptionsSchema.optional(),
});

function isMissingColumnError(err: { code?: string } | null | undefined): boolean {
  return Boolean(err && (err.code === "42703" || err.code === "PGRST204"));
}

function isCoverImageKey(key: string, workspaceId: string): boolean {
  if (!isWorkspaceMediaKey(key, workspaceId)) return false;
  const lower = key.toLowerCase();
  return lower.endsWith(".jpg") || lower.endsWith(".jpeg") || lower.endsWith(".png");
}

export async function PATCH(
  request: NextRequest,
  routeCtx: { params: Promise<{ id: string }> }
) {
  const rl = enforceRateLimit(request, "reels:schedule:update", {
    windowMs: 5 * 60 * 1000,
    maxRequests: 30,
  });
  if (!rl.ok) {
    return rateLimitJsonResponse(rl.retryAfterSec);
  }

  const canonicalOrigin = getCanonicalAppUrl(request.nextUrl.origin);
  if (!isAllowedMutationOrigin(request, canonicalOrigin)) {
    return NextResponse.json(
      { error: "Cross-origin request denied." },
      { status: 403 }
    );
  }

  const { authenticated, context } = await getActiveWorkspaceContext();
  if (!authenticated || !context) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  }

  const accessError = await requireWorkspaceAccessResponse(
    createSupabaseAdminClient(),
    context.workspaceId,
    "reel_scheduler",
    context.email
  );
  if (accessError) {
    return accessError;
  }

  const { id } = await routeCtx.params;
  if (!UUID_RE.test(id)) {
    return NextResponse.json({ error: "Invalid Reel ID." }, { status: 400 });
  }

  const body = await readBoundedJson(request, 16_384);
  if (!body.ok) {
    return NextResponse.json({ error: body.error }, { status: body.status });
  }

  const parsed = UpdateReelSchema.safeParse(body.data);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid update payload.", details: parsed.error.flatten() },
      { status: 400 }
    );
  }

  const supabase = await createSupabaseServerClient();
  let existingRes = await supabase
    .from("scheduled_posts")
    .select(
      "id, social_account_id, playbook_id, media_object_key, cover_object_key, publish_options, caption, status, scheduled_for, qstash_message_id"
    )
    .eq("id", id)
    .eq("workspace_id", context.workspaceId)
    .maybeSingle();

  if (isMissingColumnError(existingRes.error)) {
    const baseRes = await supabase
      .from("scheduled_posts")
      .select(
        "id, social_account_id, playbook_id, media_object_key, caption, status, scheduled_for, qstash_message_id"
      )
      .eq("id", id)
      .eq("workspace_id", context.workspaceId)
      .maybeSingle();
    existingRes = baseRes as typeof existingRes;
  }

  if (existingRes.error) {
    return NextResponse.json({ error: "Failed to load Reel." }, { status: 500 });
  }
  const existing = existingRes.data;
  if (!existing) {
    return NextResponse.json({ error: "Reel not found." }, { status: 404 });
  }

  if (
    existing.status !== "scheduled" &&
    existing.status !== "draft" &&
    existing.status !== "failed"
  ) {
    return NextResponse.json(
      { error: "Only scheduled, draft, or failed Reels can be edited or rescheduled." },
      { status: 409 }
    );
  }

  if (parsed.data.playbookId) {
    const pb = await supabase
      .from("playbooks")
      .select("id")
      .eq("id", parsed.data.playbookId)
      .eq("workspace_id", context.workspaceId)
      .eq("social_account_id", existing.social_account_id)
      .maybeSingle();
    if (pb.error || !pb.data) {
      return NextResponse.json(
        { error: "Playbook not found for this Instagram account." },
        { status: 404 }
      );
    }
  }

  const nextCoverKey =
    parsed.data.publishOptions !== undefined
      ? (parsed.data.publishOptions.coverObjectKey ?? null)
      : (existing.cover_object_key ?? null);

  if (nextCoverKey && !isCoverImageKey(nextCoverKey, context.workspaceId)) {
    return NextResponse.json(
      { error: "Custom cover image must be a workspace JPG or PNG upload." },
      { status: 400 }
    );
  }

  const nowMs = Date.now();
  const isPublishNow = Boolean(parsed.data.publishNow);
  const nextScheduledIso = isPublishNow
    ? new Date(nowMs).toISOString()
    : parsed.data.scheduledFor
      ? new Date(parsed.data.scheduledFor).toISOString()
      : existing.scheduled_for;

  const nextScheduledMs = Date.parse(nextScheduledIso);
  const maxFutureMs = nowMs + 365 * 24 * 60 * 60 * 1000;
  if (!Number.isFinite(nextScheduledMs) || nextScheduledMs > maxFutureMs) {
    return NextResponse.json(
      { error: "scheduledFor must be within the next 365 days." },
      { status: 400 }
    );
  }
  if (
    (isPublishNow || parsed.data.scheduledFor !== undefined || existing.status === "failed") &&
    !isPublishNow &&
    nextScheduledMs < nowMs - 60_000
  ) {
    return NextResponse.json(
      { error: "Cannot schedule a Reel in the past. Pick a future time or choose Post Now." },
      { status: 400 }
    );
  }

  const timeChanged =
    isPublishNow ||
    (parsed.data.scheduledFor !== undefined &&
      Date.parse(nextScheduledIso) !== Date.parse(existing.scheduled_for)) ||
    existing.status === "failed";

  // Publish the replacement QStash job FIRST so a QStash failure never orphans a working job.
  let nextQstashMessageId = existing.qstash_message_id ?? null;
  let newlyEnqueuedMessageId: string | null = null;
  if (timeChanged) {
    // Use a tiny 2s delay on Publish Now so the DB qstash_message_id update commits first.
    const delaySeconds = isPublishNow
      ? 2
      : Math.max(0, Math.floor((nextScheduledMs - Date.now()) / 1000));
    try {
      const job = await publishQstashJob({
        path: "/api/workers/publish-reel",
        body: { postId: existing.id, stage: "create", attempt: 0 },
        delaySeconds,
        deduplicationId: `reel-${existing.id}-create-${Date.now()}`,
        fallbackOrigin: request.nextUrl.origin,
      });
      nextQstashMessageId = job.messageId;
      newlyEnqueuedMessageId = job.messageId;
    } catch {
      return NextResponse.json(
        { error: "Failed to reschedule Reel publishing job." },
        { status: 502 }
      );
    }
  }

  const baseUpdate: Record<string, unknown> = {
    ...(parsed.data.caption !== undefined ? { caption: parsed.data.caption } : {}),
    ...(parsed.data.playbookId !== undefined ? { playbook_id: parsed.data.playbookId } : {}),
    scheduled_for: nextScheduledIso,
    status: "scheduled",
    error_message: null,
    container_id: null,
    qstash_message_id: nextQstashMessageId,
  };

  let migrationRequired = false;
  let updated = await supabase
    .from("scheduled_posts")
    .update({
      ...baseUpdate,
      ...(parsed.data.publishOptions !== undefined
        ? {
            publish_options: parsed.data.publishOptions,
            cover_object_key: nextCoverKey,
          }
        : {}),
    })
    .eq("id", existing.id)
    .eq("workspace_id", context.workspaceId)
    .in("status", ["scheduled", "draft", "failed"])
    .select(
      "id, social_account_id, playbook_id, media_object_key, cover_object_key, publish_options, caption, status, scheduled_for, external_media_id, error_message, created_at"
    )
    .maybeSingle();

  if (isMissingColumnError(updated.error)) {
    migrationRequired = true;
    const fallback = await supabase
      .from("scheduled_posts")
      .update(baseUpdate)
      .eq("id", existing.id)
      .eq("workspace_id", context.workspaceId)
      .in("status", ["scheduled", "draft", "failed"])
      .select(
        "id, social_account_id, playbook_id, media_object_key, caption, status, scheduled_for, external_media_id, error_message, created_at"
      )
      .maybeSingle();
    updated = fallback as typeof updated;
  }

  if (updated.error) {
    if (newlyEnqueuedMessageId) {
      await cancelQstashJob(newlyEnqueuedMessageId);
    }
    return NextResponse.json(
      { error: "Failed to save Reel updates." },
      { status: 500 }
    );
  }
  if (!updated.data) {
    if (newlyEnqueuedMessageId) {
      await cancelQstashJob(newlyEnqueuedMessageId);
    }
    return NextResponse.json(
      { error: "This Reel started publishing and can no longer be edited." },
      { status: 409 }
    );
  }

  // Cancel old QStash job ONLY after the new job + DB update both succeeded.
  if (
    newlyEnqueuedMessageId &&
    existing.qstash_message_id &&
    existing.qstash_message_id !== newlyEnqueuedMessageId
  ) {
    await cancelQstashJob(existing.qstash_message_id);
  }

  if (
    existing.cover_object_key &&
    existing.cover_object_key !== nextCoverKey &&
    isWorkspaceMediaKey(existing.cover_object_key, context.workspaceId)
  ) {
    await deleteR2Object(existing.cover_object_key).catch(() => undefined);
  }

  await supabase.from("audit_logs").insert({
    workspace_id: context.workspaceId,
    actor_user_id: context.userId,
    action: isPublishNow ? "reel.publish_now" : "reel.updated",
    resource_type: "scheduled_post",
    resource_id: existing.id,
    metadata: {
      scheduled_for: nextScheduledIso,
      rescheduled: timeChanged,
    },
  });

  return NextResponse.json({
    post: updated.data,
    ...(migrationRequired ? { migrationRequired: true } : {}),
  });
}
