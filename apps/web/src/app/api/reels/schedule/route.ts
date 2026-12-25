import { z } from "zod";
import { NextRequest, NextResponse } from "next/server";
import {
  isWorkspaceMediaKey,
  ReelPublishOptionsSchema,
} from "@inboxhog/shared";
import { getActiveWorkspaceContext } from "@/lib/supabase/workspace";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import {
  cancelQstashJob,
  getCanonicalAppUrl,
  publishQstashJob,
} from "@/lib/qstash";
import { isAllowedMutationOrigin, readBoundedJson } from "@/lib/http-security";
import { deleteR2Object } from "@/lib/r2";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import {
  requireWorkspaceAccessResponse,
  reserveMonthlyQuota,
} from "@/lib/usage-quotas";
import { enforceRateLimit, rateLimitJsonResponse } from "@/lib/rate-limit";

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const STUCK_PUBLISHING_MS = 10 * 60 * 1000;

const ScheduleReelSchema = z.object({
  socialAccountId: z.string().uuid(),
  playbookId: z.string().uuid().nullable().optional(),
  mediaObjectKey: z.string().trim().min(10).max(300),
  caption: z.string().max(2200).default(""),
  scheduledFor: z.string().datetime({ offset: true }),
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

export async function GET() {
  const { authenticated, context } = await getActiveWorkspaceContext();
  if (!authenticated || !context) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  }

  const supabase = await createSupabaseServerClient();
  const fullRes = await supabase
    .from("scheduled_posts")
    .select(
      "id, social_account_id, playbook_id, media_object_key, cover_object_key, publish_options, caption, status, scheduled_for, external_media_id, error_message, published_at, created_at"
    )
    .eq("workspace_id", context.workspaceId)
    .order("scheduled_for", { ascending: false })
    .limit(100);

  if (isMissingColumnError(fullRes.error)) {
    const baseRes = await supabase
      .from("scheduled_posts")
      .select(
        "id, social_account_id, playbook_id, media_object_key, caption, status, scheduled_for, external_media_id, error_message, published_at, created_at"
      )
      .eq("workspace_id", context.workspaceId)
      .order("scheduled_for", { ascending: false })
      .limit(100);

    if (baseRes.error) {
      return NextResponse.json(
        { error: "Failed to load scheduled Reels." },
        { status: 500 }
      );
    }
    return NextResponse.json({ posts: baseRes.data ?? [] });
  }

  if (fullRes.error) {
    return NextResponse.json(
      { error: "Failed to load scheduled Reels." },
      { status: 500 }
    );
  }

  return NextResponse.json({ posts: fullRes.data ?? [] });
}

export async function POST(request: NextRequest) {
  const rl = enforceRateLimit(request, "reels:schedule:create", {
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

  const entitlementErr = await requireWorkspaceAccessResponse(
    createSupabaseAdminClient(),
    context.workspaceId,
    "reel_scheduler",
    context.email
  );
  if (entitlementErr) return entitlementErr;

  const body = await readBoundedJson(request, 16_384);
  if (!body.ok) {
    return NextResponse.json({ error: body.error }, { status: body.status });
  }

  const parsed = ScheduleReelSchema.safeParse(body.data);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid schedule payload.", details: parsed.error.flatten() },
      { status: 400 }
    );
  }

  if (
    !isWorkspaceMediaKey(parsed.data.mediaObjectKey, context.workspaceId) ||
    !parsed.data.mediaObjectKey.toLowerCase().endsWith(".mp4")
  ) {
    return NextResponse.json(
      { error: "Scheduled Reels require a valid workspace MP4 mediaObjectKey." },
      { status: 400 }
    );
  }

  const coverObjectKey = parsed.data.publishOptions?.coverObjectKey ?? null;
  if (coverObjectKey && !isCoverImageKey(coverObjectKey, context.workspaceId)) {
    return NextResponse.json(
      { error: "Custom cover image must be a workspace JPG or PNG upload." },
      { status: 400 }
    );
  }

  const nowMs = Date.now();
  const isPublishNow = Boolean(parsed.data.publishNow);
  const scheduledTime = isPublishNow
    ? new Date(nowMs)
    : new Date(parsed.data.scheduledFor);
  const scheduledMs = scheduledTime.getTime();
  const maxFutureMs = nowMs + 365 * 24 * 60 * 60 * 1000;

  if (!Number.isFinite(scheduledMs) || scheduledMs > maxFutureMs) {
    return NextResponse.json(
      { error: "scheduledFor must be a valid timestamp within the next 365 days." },
      { status: 400 }
    );
  }
  if (!isPublishNow && scheduledMs < nowMs - 60_000) {
    return NextResponse.json(
      {
        error:
          "Cannot schedule a Reel in the past. Pick a future time or choose Post Now.",
      },
      { status: 400 }
    );
  }

  const supabase = await createSupabaseServerClient();

  const acct = await supabase
    .from("social_accounts")
    .select("id")
    .eq("id", parsed.data.socialAccountId)
    .eq("workspace_id", context.workspaceId)
    .eq("is_active", true)
    .maybeSingle();

  if (acct.error || !acct.data) {
    return NextResponse.json(
      { error: "Active Instagram account not found in this workspace." },
      { status: 404 }
    );
  }

  if (parsed.data.playbookId) {
    const pb = await supabase
      .from("playbooks")
      .select("id")
      .eq("id", parsed.data.playbookId)
      .eq("workspace_id", context.workspaceId)
      .eq("social_account_id", parsed.data.socialAccountId)
      .maybeSingle();

    if (pb.error || !pb.data) {
      return NextResponse.json(
        { error: "Playbook not found for this Instagram account." },
        { status: 404 }
      );
    }
  }

  const admin = createSupabaseAdminClient();
  const reelQuota = await reserveMonthlyQuota(admin, {
    workspaceId: context.workspaceId,
    metric: "reels_scheduled",
  });
  if (!reelQuota.allowed) {
    return NextResponse.json(
      {
        error: `Monthly scheduled Reel limit reached (${reelQuota.limit}/mo on ${reelQuota.plan}). Upgrade in Billing for higher limits.`,
      },
      { status: 429 }
    );
  }

  const baseInsert = {
    workspace_id: context.workspaceId,
    social_account_id: parsed.data.socialAccountId,
    playbook_id: parsed.data.playbookId ?? null,
    media_object_key: parsed.data.mediaObjectKey,
    caption: parsed.data.caption,
    status: "scheduled",
    scheduled_for: scheduledTime.toISOString(),
  };

  let migrationRequired = false;
  let inserted = await supabase
    .from("scheduled_posts")
    .insert({
      ...baseInsert,
      publish_options: parsed.data.publishOptions ?? {},
      cover_object_key: coverObjectKey,
    })
    .select(
      "id, social_account_id, playbook_id, media_object_key, cover_object_key, publish_options, caption, status, scheduled_for, external_media_id, error_message, created_at"
    )
    .single();

  if (isMissingColumnError(inserted.error)) {
    migrationRequired = true;
    const fallback = await supabase
      .from("scheduled_posts")
      .insert(baseInsert)
      .select(
        "id, social_account_id, playbook_id, media_object_key, caption, status, scheduled_for, external_media_id, error_message, created_at"
      )
      .single();
    inserted = fallback as typeof inserted;
  }

  if (inserted.error || !inserted.data) {
    return NextResponse.json(
      { error: "Failed to schedule Reel." },
      { status: 500 }
    );
  }

  const delaySeconds = isPublishNow
    ? 0
    : Math.max(0, Math.floor((scheduledMs - Date.now()) / 1000));

  try {
    const job = await publishQstashJob({
      path: "/api/workers/publish-reel",
      body: {
        postId: inserted.data.id,
        stage: "create",
        attempt: 0,
      },
      delaySeconds,
      deduplicationId: `reel-${inserted.data.id}-create`,
      fallbackOrigin: request.nextUrl.origin,
    });

    const updMsgRes = await supabase
      .from("scheduled_posts")
      .update({ qstash_message_id: job.messageId })
      .eq("id", inserted.data.id)
      .eq("workspace_id", context.workspaceId);
    if (updMsgRes.error) {
      console.error("[reels/schedule] failed to store qstash_message_id:", updMsgRes.error.message);
    }

    await supabase.from("audit_logs").insert({
      workspace_id: context.workspaceId,
      actor_user_id: context.userId,
      action: "reel.scheduled",
      resource_type: "scheduled_post",
      resource_id: inserted.data.id,
      metadata: {
        scheduled_for: inserted.data.scheduled_for,
        publish_now: isPublishNow,
        qstash_message_id: job.messageId,
      },
    });

    return NextResponse.json(
      {
        post: { ...inserted.data, qstash_message_id: job.messageId },
        ...(migrationRequired ? { migrationRequired: true } : {}),
      },
      { status: 201 }
    );
  } catch {
    await supabase
      .from("scheduled_posts")
      .update({
        status: "failed",
        error_message: "Failed to schedule Reel publishing. Please retry.",
      })
      .eq("id", inserted.data.id)
      .eq("workspace_id", context.workspaceId);

    return NextResponse.json(
      { error: "Failed to schedule Reel publishing job." },
      { status: 502 }
    );
  }
}

export async function DELETE(request: NextRequest) {
  const rl = enforceRateLimit(request, "reels:schedule:delete", {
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

  const id = request.nextUrl.searchParams.get("id")?.trim() ?? "";
  if (!UUID_RE.test(id)) {
    return NextResponse.json({ error: "Invalid Reel ID." }, { status: 400 });
  }

  const supabase = await createSupabaseServerClient();
  let existingRes = await supabase
    .from("scheduled_posts")
    .select("id, status, media_object_key, cover_object_key, qstash_message_id, updated_at")
    .eq("id", id)
    .eq("workspace_id", context.workspaceId)
    .maybeSingle();

  if (isMissingColumnError(existingRes.error)) {
    const baseRes = await supabase
      .from("scheduled_posts")
      .select("id, status, media_object_key, qstash_message_id, updated_at")
      .eq("id", id)
      .eq("workspace_id", context.workspaceId)
      .maybeSingle();
    existingRes = baseRes as typeof existingRes;
  }

  if (existingRes.error) {
    return NextResponse.json(
      { error: "Failed to look up Reel." },
      { status: 500 }
    );
  }

  const existing = existingRes.data;
  if (!existing) {
    return NextResponse.json({ error: "Reel not found." }, { status: 404 });
  }

  let isStuckPublishing = false;
  if (existing.status === "publishing") {
    const updatedMs = existing.updated_at ? Date.parse(existing.updated_at) : 0;
    isStuckPublishing =
      !Number.isFinite(updatedMs) || Date.now() - updatedMs > STUCK_PUBLISHING_MS;
    if (!isStuckPublishing) {
      return NextResponse.json(
        { error: "This Reel is currently publishing to Instagram. Wait a few minutes before deleting." },
        { status: 409 }
      );
    }
  }

  let qstashCancelled = false;
  if (
    existing.qstash_message_id &&
    (existing.status === "scheduled" || existing.status === "draft")
  ) {
    qstashCancelled = await cancelQstashJob(existing.qstash_message_id);
  }

  let delQuery = supabase
    .from("scheduled_posts")
    .delete()
    .eq("id", id)
    .eq("workspace_id", context.workspaceId);
  if (!isStuckPublishing) {
    delQuery = delQuery.neq("status", "publishing");
  }
  const deleted = await delQuery.select("id").maybeSingle();

  if (deleted.error) {
    return NextResponse.json(
      { error: "Failed to delete Reel." },
      { status: 500 }
    );
  }
  if (!deleted.data) {
    return NextResponse.json(
      { error: "Reel is currently publishing or already deleted." },
      { status: 409 }
    );
  }

  let mediaDeleted = false;
  if (
    existing.media_object_key &&
    isWorkspaceMediaKey(existing.media_object_key, context.workspaceId)
  ) {
    const delRes = await deleteR2Object(existing.media_object_key);
    mediaDeleted = delRes.ok;
  }
  if (
    existing.cover_object_key &&
    isWorkspaceMediaKey(existing.cover_object_key, context.workspaceId)
  ) {
    await deleteR2Object(existing.cover_object_key).catch(() => undefined);
  }

  await supabase.from("audit_logs").insert({
    workspace_id: context.workspaceId,
    actor_user_id: context.userId,
    action: "reel.deleted",
    resource_type: "scheduled_post",
    resource_id: existing.id,
    metadata: {
      previous_status: existing.status,
      qstash_cancelled: qstashCancelled,
      media_deleted: mediaDeleted,
    },
  });

  return NextResponse.json({ ok: true, qstashCancelled, mediaDeleted });
}
