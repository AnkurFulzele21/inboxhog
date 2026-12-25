import { NextRequest, NextResponse } from "next/server";
import { authenticateBearerToken } from "@/lib/oauth";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { getDailyStatsForWorkspace } from "@/lib/inbox-actions";
import { enforceRateLimit, rateLimitJsonResponse } from "@/lib/rate-limit";
import { enforceWorkspaceApiQuota } from "@/lib/usage-quotas";

const NO_STORE = { "Cache-Control": "no-store" };

export async function GET(request: NextRequest) {
  const rl = enforceRateLimit(request, "api:v1:stats:daily", {
    windowMs: 60_000,
    maxRequests: 120,
  });
  if (!rl.ok) {
    return rateLimitJsonResponse(rl.retryAfterSec, undefined, undefined, {
      limit: rl.limit,
      resetEpochSec: rl.resetEpochSec,
    });
  }

  const auth = await authenticateBearerToken(request, "stats:read");
  if (!auth.ok) {
    return NextResponse.json(
      { error: auth.error },
      {
        status: auth.status,
        headers: { ...NO_STORE, "WWW-Authenticate": auth.wwwAuthenticate },
      }
    );
  }

  try {
    const admin = createSupabaseAdminClient();
    const quota = await enforceWorkspaceApiQuota(
      admin,
      auth.agent.workspaceId,
      undefined,
      { authMethod: auth.agent.authMethod }
    );
    if (!quota.ok) return quota.response;
    const stats = await getDailyStatsForWorkspace(admin, auth.agent.workspaceId);
    return NextResponse.json(stats, { headers: { ...NO_STORE, ...quota.headers } });
  } catch {
    return NextResponse.json(
      { error: "Failed to compute daily stats." },
      { status: 500, headers: NO_STORE }
    );
  }
}
