import { z } from "zod";
import { NextRequest, NextResponse } from "next/server";
import { authenticateBearerToken } from "@/lib/oauth";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { readBoundedJson } from "@/lib/http-security";
import { approveOrReplyInInboxForWorkspace } from "@/lib/inbox-actions";
import { enforceRateLimit, rateLimitJsonResponse } from "@/lib/rate-limit";
import { enforceWorkspaceApiQuota } from "@/lib/usage-quotas";

const UuidSchema = z.string().uuid();
const ReplySchema = z.object({
  approve: z.boolean().optional(),
  text: z.string().trim().min(1).max(1000).optional(),
});

const NO_STORE = { "Cache-Control": "no-store" };

export async function POST(
  request: NextRequest,
  ctx: { params: Promise<{ id: string }> }
) {
  const rl = enforceRateLimit(request, "api:v1:inbox:reply", {
    windowMs: 60_000,
    maxRequests: 120,
  });
  if (!rl.ok) {
    return rateLimitJsonResponse(rl.retryAfterSec, undefined, undefined, {
      limit: rl.limit,
      resetEpochSec: rl.resetEpochSec,
    });
  }

  const auth = await authenticateBearerToken(request, "inbox:write");
  if (!auth.ok) {
    return NextResponse.json(
      { error: auth.error },
      {
        status: auth.status,
        headers: { ...NO_STORE, "WWW-Authenticate": auth.wwwAuthenticate },
      }
    );
  }

  const { id } = await ctx.params;
  if (!UuidSchema.safeParse(id).success) {
    return NextResponse.json(
      { error: "Invalid conversation ID." },
      { status: 400, headers: NO_STORE }
    );
  }

  const body = await readBoundedJson(request, 8_192);
  if (!body.ok) {
    return NextResponse.json(
      { error: body.error },
      { status: body.status, headers: NO_STORE }
    );
  }

  const parsed = ReplySchema.safeParse(body.data);
  if (!parsed.success || (!parsed.data.approve && !parsed.data.text)) {
    return NextResponse.json(
      { error: "Provide approve: true or non-empty text." },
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
  const res = await approveOrReplyInInboxForWorkspace(
    admin,
    auth.agent.workspaceId,
    auth.agent.userId,
    {
      conversationId: id,
      approve: parsed.data.approve,
      text: parsed.data.text,
    }
  );
  if (!res.ok) {
    return NextResponse.json(
      { error: res.error },
      { status: res.status, headers: { ...NO_STORE, ...quota.headers } }
    );
  }

  return NextResponse.json(
    { mode: res.mode, message: res.message },
    { headers: { ...NO_STORE, ...quota.headers } }
  );
}
