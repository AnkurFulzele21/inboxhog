import { z } from "zod";
import { NextRequest, NextResponse } from "next/server";
import { isWorkspaceMediaKey } from "@inboxhog/shared";
import { getActiveWorkspaceContext } from "@/lib/supabase/workspace";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getCanonicalAppUrl, publishQstashJob } from "@/lib/qstash";
import { isAllowedMutationOrigin, readBoundedJson } from "@/lib/http-security";
import { deleteR2Object } from "@/lib/r2";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { reserveMonthlyQuota } from "@/lib/usage-quotas";

const ScheduleReelSchema = z.object({
  socialAccountId: z.string().uuid(),
  playbookId: z.string().uuid().nullable().optional(),
  mediaObjectKey: z.string().trim().min(10).max(300),
  caption: z.string().max(2200).default(""),
  scheduledFor: z.string().datetime({ offset: true }),
});

export async function GET() {
  const { authenticated, context } = await getActiveWorkspaceContext();
  if (!authenticated || !context) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  }

  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("scheduled_posts")
    .select(
      "id, social_account_id, playbook_id, media_object_key, caption, status, scheduled_for, external_media_id, error_message, published_at, created_at"
    )
    .eq("workspace_id", context.workspaceId)
    .order("scheduled_for", { ascending: false })
    .limit(50);

  if (error) {
    return NextResponse.json(
      { error: "Failed to load scheduled Reels." },
      { status: 500 }
    );
  }

  return NextResponse.json({ posts: data ?? [] });
}

export async function POST(request: NextRequest) {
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

  const scheduledTime = new Date(parsed.data.scheduledFor);
  const scheduledMs = scheduledTime.getTime();
  const maxFutureMs = Date.now() + 365 * 24 * 60 * 60 * 1000;
  if (!Number.isFinite(scheduledMs) || scheduledMs > maxFutureMs) {
    return NextResponse.json(
      { error: "scheduledFor must be a valid timestamp within the next 365 days." },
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

  const inserted = await supabase
    .from("scheduled_posts")
    .insert({
      workspace_id: context.workspaceId,
      social_account_id: parsed.data.socialAccountId,
      playbook_id: parsed.data.playbookId ?? null,
      media_object_key: parsed.data.mediaObjectKey,
      caption: parsed.data.caption,
      status: "scheduled",
      scheduled_for: scheduledTime.toISOString(),
    })
    .select(
      "id, social_account_id, playbook_id, media_object_key, caption, status, scheduled_for, created_at"
    )
    .single();

  if (inserted.error || !inserted.data) {
    return NextResponse.json(
      { error: "Failed to schedule Reel." },
      { status: 500 }
    );
  }

  const delaySeconds = Math.max(
    0,
    Math.floor((scheduledMs - Date.now()) / 1000)
  );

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

    await supabase
      .from("scheduled_posts")
      .update({ qstash_message_id: job.messageId })
      .eq("id", inserted.data.id)
      .eq("workspace_id", context.workspaceId);

    await supabase.from("audit_logs").insert({
      workspace_id: context.workspaceId,
      actor_user_id: context.userId,
      action: "reel.scheduled",
      resource_type: "scheduled_post",
      resource_id: inserted.data.id,
      metadata: {
        scheduled_for: inserted.data.scheduled_for,
        qstash_message_id: job.messageId,
      },
    });

    return NextResponse.json(
      { post: { ...inserted.data, qstash_message_id: job.messageId } },
      { status: 201 }
    );
  } catch {
    await supabase
      .from("scheduled_posts")
      .update({
        status: "failed",
        error_message: "Failed to enqueue Reel publishing job with QStash.",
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
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)) {
    return NextResponse.json({ error: "Invalid Reel ID." }, { status: 400 });
  }

  const supabase = await createSupabaseServerClient();
  const deleted = await supabase
    .from("scheduled_posts")
    .delete()
    .eq("id", id)
    .eq("workspace_id", context.workspaceId)
    .in("status", ["scheduled", "draft", "failed"])
    .select("id, media_object_key")
    .maybeSingle();

  if (deleted.error) {
    return NextResponse.json(
      { error: "Failed to cancel scheduled Reel." },
      { status: 500 }
    );
  }
  if (!deleted.data) {
    return NextResponse.json(
      { error: "Scheduled Reel not found or already publishing/published." },
      { status: 404 }
    );
  }

  let mediaDeleted = false;
  if (deleted.data.media_object_key) {
    const delRes = await deleteR2Object(deleted.data.media_object_key);
    mediaDeleted = delRes.ok;
  }

  await supabase.from("audit_logs").insert({
    workspace_id: context.workspaceId,
    actor_user_id: context.userId,
    action: "reel.cancelled",
    resource_type: "scheduled_post",
    resource_id: deleted.data.id,
    metadata: { media_deleted: mediaDeleted },
  });

  return NextResponse.json({ ok: true, mediaDeleted });
}
