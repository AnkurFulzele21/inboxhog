import { NextRequest, NextResponse } from "next/server";
import { leadsToCsv, type LeadIntent } from "@inboxhog/shared";
import { authenticateBearerToken } from "@/lib/oauth";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { listLeadsForWorkspace } from "@/lib/inbox-actions";
import { enforceRateLimit, rateLimitJsonResponse } from "@/lib/rate-limit";
import { enforceWorkspaceApiQuota } from "@/lib/usage-quotas";

const VALID_INTENTS = new Set<string>(["hot", "warm", "cold"]);

const NO_STORE = { "Cache-Control": "no-store" };

export async function GET(request: NextRequest) {
  const rl = enforceRateLimit(request, "api:v1:leads", {
    windowMs: 60_000,
    maxRequests: 120,
  });
  if (!rl.ok) {
    return rateLimitJsonResponse(rl.retryAfterSec, undefined, undefined, {
      limit: rl.limit,
      resetEpochSec: rl.resetEpochSec,
    });
  }

  const auth = await authenticateBearerToken(request, "leads:read");
  if (!auth.ok) {
    return NextResponse.json(
      { error: auth.error },
      {
        status: auth.status,
        headers: { ...NO_STORE, "WWW-Authenticate": auth.wwwAuthenticate },
      }
    );
  }

  const rawIntent = request.nextUrl.searchParams.get("intent")?.trim().toLowerCase() ?? "";
  const intent = VALID_INTENTS.has(rawIntent) ? (rawIntent as LeadIntent) : undefined;
  const search = request.nextUrl.searchParams.get("search") ?? "";
  const format = request.nextUrl.searchParams.get("format")?.trim().toLowerCase() ?? "json";

  try {
    const admin = createSupabaseAdminClient();
    const quota = await enforceWorkspaceApiQuota(
      admin,
      auth.agent.workspaceId,
      undefined,
      { authMethod: auth.agent.authMethod }
    );
    if (!quota.ok) return quota.response;
    const leads = await listLeadsForWorkspace(admin, auth.agent.workspaceId, {
      intent,
      search,
    });

    if (format === "csv") {
      return new NextResponse(leadsToCsv(leads), {
        status: 200,
        headers: {
          ...NO_STORE,
          ...quota.headers,
          "Content-Type": "text/csv; charset=utf-8",
          "Content-Disposition": 'attachment; filename="inboxhog-leads.csv"',
          "X-Content-Type-Options": "nosniff",
        },
      });
    }

    return NextResponse.json({ leads }, { headers: { ...NO_STORE, ...quota.headers } });
  } catch {
    return NextResponse.json(
      { error: "Failed to export leads." },
      { status: 500, headers: NO_STORE }
    );
  }
}
