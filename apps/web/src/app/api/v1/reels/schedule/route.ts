import { z } from "zod";
import { NextRequest, NextResponse } from "next/server";
import { authenticateBearerToken } from "@/lib/oauth";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { getCanonicalAppUrl } from "@/lib/qstash";
import { readBoundedJson } from "@/lib/http-security";
import { scheduleReelForWorkspace } from "@/lib/inbox-actions";
import { enforceRateLimit, rateLimitJsonResponse } from "@/lib/rate-limit";
import { enforceWorkspaceApiQuota } from "@/lib/usage-quotas";

const ScheduleSchema = z.object({
  socialAccountId: z.string().uuid().optional(),
  playbookId: z.string().uuid().nullable().optional(),
  mediaObjectKey: z.string().trim().min(10).max(300),
  caption: z.string().max(2200).optional(),
  scheduledFor: z.string().datetime({ offset: true }),
});

const NO_STORE = { "Cache-Control": "no-store" };

export async function POST(request: NextRequest) {
  const rl = enforceRateLimit(request, "api:v1:reels:schedule", {
    windowMs: 60_000,
    maxRequests: 120,
  });
  if (!rl.ok) {
    return rateLimitJsonResponse(rl.retryAfterSec, undefined, undefined, {
      limit: rl.limit,
      resetEpochSec: rl.resetEpochSec,
    });
  }

  const auth = await authenticateBearerToken(request, "reels:write");
  if (!auth.ok) {
    return NextResponse.json(
      { error: auth.error },
      {
        status: auth.status,
        headers: { ...NO_STORE, "WWW-Authenticate": auth.wwwAuthenticate },
      }
    );
  }

  const body = await readBoundedJson(request, 16_384);
  if (!body.ok) {
    return NextResponse.json(
      { error: body.error },
      { status: body.status, headers: NO_STORE }
    );
  }

  const parsed = ScheduleSchema.safeParse(body.data);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid schedule payload.", details: parsed.error.flatten() },
      { status: 400, headers: NO_STORE }
    );
  }

  const admin = createSupabaseAdminClient();
  const quota = await enforceWorkspaceApiQuota(
    admin,
    auth.agent.workspaceId,
    undefined,
    { authMethod: auth.agent.authMethod }
  );
  if (!quota.ok) return quota.response;
  const res = await scheduleReelForWorkspace(
    admin,
    auth.agent.workspaceId,
    parsed.data,
    getCanonicalAppUrl(request.nextUrl.origin)
  );
  if (!res.ok) {
    return NextResponse.json(
      { error: res.error },
      { status: res.status, headers: { ...NO_STORE, ...quota.headers } }
    );
  }

  return NextResponse.json(
    { post: res.post },
    { status: 201, headers: { ...NO_STORE, ...quota.headers } }
  );
}
