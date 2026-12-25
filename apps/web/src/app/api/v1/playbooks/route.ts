import { z } from "zod";
import { NextRequest, NextResponse } from "next/server";
import {
  ApprovedLinkSchema,
  SafetyModeSchema,
  TriggerTypeSchema,
} from "@inboxhog/shared";
import { authenticateBearerToken } from "@/lib/oauth";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { readBoundedJson } from "@/lib/http-security";
import {
  createOrUpdatePlaybookForWorkspace,
  listPlaybooksForWorkspace,
} from "@/lib/inbox-actions";
import { enforceRateLimit, rateLimitJsonResponse } from "@/lib/rate-limit";
import { enforceWorkspaceApiQuota } from "@/lib/usage-quotas";

const UpsertPlaybookSchema = z.object({
  id: z.string().uuid().optional(),
  socialAccountId: z.string().uuid().optional(),
  name: z.string().trim().min(2).max(100).optional(),
  triggerType: TriggerTypeSchema.optional(),
  triggerKeywords: z.array(z.string().trim().min(1).max(40)).max(25).optional(),
  publicReplyTemplates: z.array(z.string().trim().min(1).max(200)).max(10).optional(),
  openingDmTemplate: z.string().trim().min(1).max(900).optional(),
  aiCloserGoal: z.string().trim().min(5).max(1000).optional(),
  approvedLinks: z.array(ApprovedLinkSchema).max(10).optional(),
  safetyMode: SafetyModeSchema.optional(),
});

const NO_STORE = { "Cache-Control": "no-store" };

export async function GET(request: NextRequest) {
  const rl = enforceRateLimit(request, "api:v1:playbooks:read", {
    windowMs: 60_000,
    maxRequests: 120,
  });
  if (!rl.ok) {
    return rateLimitJsonResponse(rl.retryAfterSec, undefined, undefined, {
      limit: rl.limit,
      resetEpochSec: rl.resetEpochSec,
    });
  }

  const auth = await authenticateBearerToken(request, [
    "playbooks:write",
    "inbox:read",
  ]);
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
    const playbooks = await listPlaybooksForWorkspace(
      admin,
      auth.agent.workspaceId
    );
    return NextResponse.json(
      { playbooks },
      { headers: { ...NO_STORE, ...quota.headers } }
    );
  } catch {
    return NextResponse.json(
      { error: "Failed to load playbooks." },
      { status: 500, headers: NO_STORE }
    );
  }
}

export async function POST(request: NextRequest) {
  const rl = enforceRateLimit(request, "api:v1:playbooks:write", {
    windowMs: 60_000,
    maxRequests: 120,
  });
  if (!rl.ok) {
    return rateLimitJsonResponse(rl.retryAfterSec, undefined, undefined, {
      limit: rl.limit,
      resetEpochSec: rl.resetEpochSec,
    });
  }

  const auth = await authenticateBearerToken(request, "playbooks:write");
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

  const parsed = UpsertPlaybookSchema.safeParse(body.data);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid playbook payload.", details: parsed.error.flatten() },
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
  const res = await createOrUpdatePlaybookForWorkspace(
    admin,
    auth.agent.workspaceId,
    parsed.data
  );
  if (!res.ok) {
    return NextResponse.json(
      { error: res.error },
      { status: res.status, headers: { ...NO_STORE, ...quota.headers } }
    );
  }

  return NextResponse.json(
    { playbook: res.playbook },
    { status: res.created ? 201 : 200, headers: { ...NO_STORE, ...quota.headers } }
  );
}
