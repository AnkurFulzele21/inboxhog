import { z } from "zod";
import { NextRequest, NextResponse } from "next/server";
import { authenticateBearerToken } from "@/lib/oauth";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { listInboxForWorkspace } from "@/lib/inbox-actions";
import { enforceRateLimit, rateLimitJsonResponse } from "@/lib/rate-limit";
import { enforceWorkspaceApiQuota } from "@/lib/usage-quotas";

const UuidSchema = z.string().uuid();

const NO_STORE = { "Cache-Control": "no-store" };

export async function GET(request: NextRequest) {
  const rl = enforceRateLimit(request, "api:v1:inbox", {
    windowMs: 60_000,
    maxRequests: 120,
  });
  if (!rl.ok) {
    return rateLimitJsonResponse(rl.retryAfterSec, undefined, undefined, {
      limit: rl.limit,
      resetEpochSec: rl.resetEpochSec,
    });
  }

  const auth = await authenticateBearerToken(request, "inbox:read");
  if (!auth.ok) {
    return NextResponse.json(
      { error: auth.error },
      {
        status: auth.status,
        headers: { ...NO_STORE, "WWW-Authenticate": auth.wwwAuthenticate },
      }
    );
  }

  const status = request.nextUrl.searchParams.get("status") ?? "all";
  const conversationId = request.nextUrl.searchParams.get("conversationId") ?? "";
  if (conversationId && !UuidSchema.safeParse(conversationId).success) {
    return NextResponse.json(
      { error: "Invalid conversationId." },
      { status: 400, headers: NO_STORE }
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
    const data = await listInboxForWorkspace(admin, auth.agent.workspaceId, {
      status,
      conversationId: conversationId || undefined,
    });
    return NextResponse.json(data, { headers: { ...NO_STORE, ...quota.headers } });
  } catch {
    return NextResponse.json(
      { error: "Failed to load inbox." },
      { status: 500, headers: NO_STORE }
    );
  }
}
