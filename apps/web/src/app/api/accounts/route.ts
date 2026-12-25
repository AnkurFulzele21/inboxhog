import { z } from "zod";
import { NextRequest, NextResponse } from "next/server";
import { getActiveWorkspaceContext } from "@/lib/supabase/workspace";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { getCanonicalAppUrl } from "@/lib/qstash";
import { isAllowedMutationOrigin, readBoundedJson } from "@/lib/http-security";

const NO_STORE = { "Cache-Control": "no-store" };

const AccountPatchSchema = z.object({
  accountId: z.string().uuid(),
  isPinned: z.boolean().optional(),
  isHidden: z.boolean().optional(),
  clearCircuitBreaker: z.boolean().optional(),
});

function isMissingColumnError(
  err: { code?: string; message?: string } | null | undefined
): boolean {
  if (!err) return false;
  if (err.code === "42703" || err.code === "PGRST204") return true;
  const lower = (err.message ?? "").toLowerCase();
  return lower.includes("does not exist") && lower.includes("column");
}

export async function GET() {
  const { authenticated, context } = await getActiveWorkspaceContext();
  if (!authenticated || !context) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 401, headers: NO_STORE });
  }

  const supabase = await createSupabaseServerClient();
  let migrationRequired = false;
  let complianceMigrationRequired = false;
  let rows: Array<{
    id: string;
    channel: string;
    handle: string;
    avatar_url: string | null;
    token_expires_at: string | null;
    daily_dm_count: number;
    hourly_dm_count: number;
    meta_usage_pct: number;
    circuit_breaker_until: string | null;
    circuit_breaker_reason: string | null;
    last_meta_error_code: number | null;
    needs_reconnect: boolean;
    is_active: boolean;
    is_pinned: boolean;
    is_hidden: boolean;
    created_at: string;
  }> = [];

  const fullRes = await supabase
    .from("social_accounts")
    .select(
      "id, channel, handle, avatar_url, token_expires_at, daily_dm_count, hourly_dm_count, meta_usage_pct, circuit_breaker_until, circuit_breaker_reason, last_meta_error_code, needs_reconnect, is_active, is_pinned, is_hidden, created_at"
    )
    .eq("workspace_id", context.workspaceId)
    .order("is_pinned", { ascending: false })
    .order("created_at", { ascending: false });

  if (fullRes.error && isMissingColumnError(fullRes.error)) {
    complianceMigrationRequired = true;
    const wave2Res = await supabase
      .from("social_accounts")
      .select(
        "id, channel, handle, avatar_url, token_expires_at, daily_dm_count, is_active, is_pinned, is_hidden, created_at"
      )
      .eq("workspace_id", context.workspaceId)
      .order("is_pinned", { ascending: false })
      .order("created_at", { ascending: false });

    if (wave2Res.error && isMissingColumnError(wave2Res.error)) {
      migrationRequired = true;
      const baseRes = await supabase
        .from("social_accounts")
        .select(
          "id, channel, handle, avatar_url, token_expires_at, daily_dm_count, is_active, created_at"
        )
        .eq("workspace_id", context.workspaceId)
        .order("created_at", { ascending: false });
      if (baseRes.error) {
        return NextResponse.json(
          { error: "Failed to load accounts." },
          { status: 500, headers: NO_STORE }
        );
      }
      rows = (baseRes.data ?? []).map((r) => ({
        ...r,
        hourly_dm_count: 0,
        meta_usage_pct: 0,
        circuit_breaker_until: null,
        circuit_breaker_reason: null,
        last_meta_error_code: null,
        needs_reconnect: false,
        is_pinned: false,
        is_hidden: false,
      }));
    } else if (wave2Res.error) {
      return NextResponse.json(
        { error: "Failed to load accounts." },
        { status: 500, headers: NO_STORE }
      );
    } else {
      rows = (wave2Res.data ?? []).map((r) => ({
        ...r,
        hourly_dm_count: 0,
        meta_usage_pct: 0,
        circuit_breaker_until: null,
        circuit_breaker_reason: null,
        last_meta_error_code: null,
        needs_reconnect: false,
      }));
    }
  } else if (fullRes.error) {
    return NextResponse.json(
      { error: "Failed to load accounts." },
      { status: 500, headers: NO_STORE }
    );
  } else {
    rows = fullRes.data ?? [];
  }

  const [countEntries, leadRes] = await Promise.all([
    Promise.all(
      rows.map(async (r) => {
        const res = await supabase
          .from("conversations")
          .select("id", { count: "exact", head: true })
          .eq("workspace_id", context.workspaceId)
          .eq("social_account_id", r.id);
        return [r.id, res.count ?? 0] as const;
      })
    ),
    supabase
      .from("leads")
      .select("id", { count: "exact", head: true })
      .eq("workspace_id", context.workspaceId),
  ]);

  const chatCounts: Record<string, number> = Object.fromEntries(countEntries);

  return NextResponse.json(
    {
      accounts: rows.map((r) => ({
        ...r,
        chat_count: chatCounts[r.id] ?? 0,
      })),
      totalLeads: leadRes.count ?? 0,
      role: context.role,
      plan: context.plan,
      migrationRequired,
      complianceMigrationRequired,
    },
    { status: 200, headers: NO_STORE }
  );
}

export async function PATCH(request: NextRequest) {
  const canonicalOrigin = getCanonicalAppUrl(request.nextUrl.origin);
  if (!isAllowedMutationOrigin(request, canonicalOrigin)) {
    return NextResponse.json(
      { error: "Cross-origin request denied." },
      { status: 403, headers: NO_STORE }
    );
  }

  const { authenticated, context } = await getActiveWorkspaceContext();
  if (!authenticated || !context) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 401, headers: NO_STORE });
  }
  if (context.role !== "owner" && context.role !== "admin") {
    return NextResponse.json(
      { error: "Only workspace owners and admins can manage accounts." },
      { status: 403, headers: NO_STORE }
    );
  }

  const body = await readBoundedJson(request, 4_096);
  if (!body.ok) {
    return NextResponse.json({ error: body.error }, { status: body.status, headers: NO_STORE });
  }
  const parsed = AccountPatchSchema.safeParse(body.data);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid account update payload." },
      { status: 400, headers: NO_STORE }
    );
  }

  const updatePayload: Record<string, boolean | null> = {};
  if (parsed.data.isPinned !== undefined) updatePayload.is_pinned = parsed.data.isPinned;
  if (parsed.data.isHidden !== undefined) updatePayload.is_hidden = parsed.data.isHidden;
  if (parsed.data.clearCircuitBreaker === true) {
    updatePayload.circuit_breaker_until = null;
    updatePayload.circuit_breaker_reason = null;
  }
  if (Object.keys(updatePayload).length === 0) {
    return NextResponse.json(
      { error: "No updatable fields provided." },
      { status: 400, headers: NO_STORE }
    );
  }

  const admin = createSupabaseAdminClient();
  const selectCols = parsed.data.clearCircuitBreaker
    ? "id, circuit_breaker_until, circuit_breaker_reason"
    : "id, is_pinned, is_hidden";
  const updated = await admin
    .from("social_accounts")
    .update(updatePayload)
    .eq("id", parsed.data.accountId)
    .eq("workspace_id", context.workspaceId)
    .select(selectCols)
    .maybeSingle();

  if (updated.error) {
    if (isMissingColumnError(updated.error)) {
      return NextResponse.json(
        {
          error: parsed.data.clearCircuitBreaker
            ? "Safety pause controls are temporarily unavailable. Please try again shortly."
            : "Account preferences are temporarily unavailable. Please try again shortly.",
          migrationRequired: true,
        },
        { status: 409, headers: NO_STORE }
      );
    }
    return NextResponse.json(
      { error: "Failed to update account." },
      { status: 500, headers: NO_STORE }
    );
  }

  if (!updated.data) {
    return NextResponse.json(
      { error: "Account not found." },
      { status: 404, headers: NO_STORE }
    );
  }

  if (parsed.data.clearCircuitBreaker === true) {
    const auditRes = await admin.from("audit_logs").insert({
      workspace_id: context.workspaceId,
      actor_user_id: context.userId,
      action: "account.circuit_breaker_cleared",
      resource_type: "social_account",
      resource_id: parsed.data.accountId,
    });
    if (auditRes.error) {
      console.error("[accounts] audit log failed:", auditRes.error.message);
    }
  }

  return NextResponse.json({ account: updated.data }, { status: 200, headers: NO_STORE });
}
