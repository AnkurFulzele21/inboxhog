import { z } from "zod";
import { NextRequest, NextResponse } from "next/server";
import { authenticateBearerToken } from "@/lib/oauth";
import { presignWorkspaceUpload } from "@/lib/r2";
import { readBoundedJson } from "@/lib/http-security";
import { enforceRateLimit, rateLimitJsonResponse } from "@/lib/rate-limit";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { enforceWorkspaceApiQuota } from "@/lib/usage-quotas";

const PresignSchema = z.object({
  mimeType: z.string().trim().min(1).max(64),
  fileSizeBytes: z.number().int().positive(),
});

const NO_STORE = { "Cache-Control": "no-store" };

export async function POST(request: NextRequest) {
  const rl = enforceRateLimit(request, "api:v1:media:presign", {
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

  const body = await readBoundedJson(request, 8_192);
  if (!body.ok) {
    return NextResponse.json(
      { error: body.error },
      { status: body.status, headers: NO_STORE }
    );
  }

  const parsed = PresignSchema.safeParse(body.data);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Provide mimeType and positive integer fileSizeBytes." },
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

  const result = presignWorkspaceUpload({
    workspaceId: auth.agent.workspaceId,
    mimeType: parsed.data.mimeType,
    fileSizeBytes: parsed.data.fileSizeBytes,
  });

  if (!result.ok) {
    return NextResponse.json(
      { error: result.error },
      { status: result.status, headers: { ...NO_STORE, ...quota.headers } }
    );
  }

  return NextResponse.json(result, { headers: { ...NO_STORE, ...quota.headers } });
}
