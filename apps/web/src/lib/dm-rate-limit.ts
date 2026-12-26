import {
  DEFAULT_DAILY_DM_CAP,
  DEFAULT_HOURLY_DM_CAP,
  HARD_DAILY_DM_CEILING,
  HARD_HOURLY_DM_CEILING,
} from "@inboxhog/shared";
import type { createSupabaseAdminClient } from "@/lib/supabase/admin";

const HOUR_MS = 60 * 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;
const MAX_FALLBACK_KEYS = 5_000;

type AdminClient = ReturnType<typeof createSupabaseAdminClient>;

export type DmBudgetBlockReason =
  | "ok"
  | "hourly_cap"
  | "daily_cap"
  | "circuit_breaker_open"
  | "account_unavailable";

export interface DmBudgetClaimResult {
  claimed: boolean;
  reason: DmBudgetBlockReason;
  hourlyCount: number;
  dailyCount: number;
  hourlyResetAt: string | null;
  dailyResetAt: string | null;
  circuitBreakerUntil: string | null;
}

// Bounded in-memory hourly counter used ONLY before migration 0007 is applied.
const fallbackHourlyMap = new Map<string, { count: number; resetAtMs: number }>();

function readFallbackHourly(accountId: string): {
  count: number;
  resetAtMs: number;
} {
  const now = Date.now();
  const entry = fallbackHourlyMap.get(accountId);
  if (!entry || now - entry.resetAtMs >= HOUR_MS) {
    return { count: 0, resetAtMs: now };
  }
  return entry;
}

function writeFallbackHourly(
  accountId: string,
  count: number,
  resetAtMs: number
): void {
  if (!fallbackHourlyMap.has(accountId) && fallbackHourlyMap.size >= MAX_FALLBACK_KEYS) {
    const oldestKey = fallbackHourlyMap.keys().next().value;
    if (oldestKey !== undefined) fallbackHourlyMap.delete(oldestKey);
  }
  fallbackHourlyMap.set(accountId, { count: Math.max(0, count), resetAtMs });
}

function isMissingRpcOrColumnError(
  err: { code?: string; message?: string } | null | undefined
): boolean {
  if (!err) return false;
  if (
    err.code === "42883" ||
    err.code === "42703" ||
    err.code === "PGRST202" ||
    err.code === "PGRST204" ||
    err.code === "42P01" ||
    err.code === "PGRST205"
  ) {
    return true;
  }
  const msg = (err.message ?? "").toLowerCase();
  return (
    msg.includes("could not find the function") ||
    (msg.includes("does not exist") &&
      (msg.includes("function") || msg.includes("column")))
  );
}

export function getMaxHourlyDms(): number {
  const parsed = Number(process.env.MAX_HOURLY_DMS_PER_ACCOUNT || DEFAULT_HOURLY_DM_CAP);
  if (!Number.isFinite(parsed) || parsed <= 0) return DEFAULT_HOURLY_DM_CAP;
  return Math.min(HARD_HOURLY_DM_CEILING, Math.max(1, Math.floor(parsed)));
}

export function getMaxDailyDms(): number {
  const parsed = Number(process.env.MAX_DAILY_DMS_PER_ACCOUNT || DEFAULT_DAILY_DM_CAP);
  if (!Number.isFinite(parsed) || parsed <= 0) return DEFAULT_DAILY_DM_CAP;
  return Math.min(HARD_DAILY_DM_CEILING, Math.max(1, Math.floor(parsed)));
}

export function formatDmBudgetBlockReason(
  result: DmBudgetClaimResult,
  maxHourly = getMaxHourlyDms(),
  maxDaily = getMaxDailyDms()
): string {
  switch (result.reason) {
    case "circuit_breaker_open": {
      const until = result.circuitBreakerUntil
        ? new Date(result.circuitBreakerUntil).toISOString().slice(11, 16) + " UTC"
        : "shortly";
      return `Sending paused by Meta anti-ban circuit breaker until ${until}.`;
    }
    case "hourly_cap":
      return `Hourly anti-ban DM cap reached (${maxHourly}/hr). Queued to protect account health.`;
    case "daily_cap":
      return `Daily anti-ban DM cap reached (${maxDaily}/24h).`;
    case "account_unavailable":
      return "Instagram account is inactive or needs reconnection in Dashboard → Accounts.";
    default:
      return "Unable to reserve DM sending budget.";
  }
}

/**
 * Atomic hourly + daily + circuit-breaker DM reservation via migration 0007 RPC.
 * Falls back to bounded in-memory hourly counter + existing CAS daily counter
 * if migration 0007 has not been applied yet.
 */
export async function claimAccountDmBudget(
  admin: AdminClient,
  accountId: string,
  opts?: { maxHourlyDms?: number; maxDailyDms?: number }
): Promise<DmBudgetClaimResult> {
  const maxHourly = Math.min(
    HARD_HOURLY_DM_CEILING,
    Math.max(1, Math.floor(opts?.maxHourlyDms ?? getMaxHourlyDms()))
  );
  const maxDaily = Math.min(
    HARD_DAILY_DM_CEILING,
    Math.max(1, Math.floor(opts?.maxDailyDms ?? getMaxDailyDms()))
  );

  const { data, error } = await admin.rpc("claim_account_dm_budget", {
    p_account_id: accountId,
    p_hourly_limit: maxHourly,
    p_daily_limit: maxDaily,
  });

  if (!error) {
    const row = Array.isArray(data) ? data[0] : data;
    if (!row) {
      throw new Error("Empty response from claim_account_dm_budget RPC.");
    }
    return {
      claimed: Boolean(row.claimed),
      reason: (row.reason as DmBudgetBlockReason) ?? "account_unavailable",
      hourlyCount: Number(row.hourly_count ?? 0),
      dailyCount: Number(row.daily_count ?? 0),
      hourlyResetAt:
        typeof row.hourly_reset_at === "string" ? row.hourly_reset_at : null,
      dailyResetAt:
        typeof row.daily_reset_at === "string" ? row.daily_reset_at : null,
      circuitBreakerUntil:
        typeof row.circuit_breaker_until === "string"
          ? row.circuit_breaker_until
          : null,
    };
  }

  if (!isMissingRpcOrColumnError(error)) {
    throw new Error(`Failed to reserve DM budget: ${error.message}`);
  }

  // Pre-0007 graceful fallback: check bounded in-memory hourly cap + CAS daily cap.
  const hourly = readFallbackHourly(accountId);
  if (hourly.count >= maxHourly) {
    return {
      claimed: false,
      reason: "hourly_cap",
      hourlyCount: hourly.count,
      dailyCount: 0,
      hourlyResetAt: null,
      dailyResetAt: null,
      circuitBreakerUntil: null,
    };
  }

  const daily = await claimDailyDmSlot(admin, accountId, maxDaily);
  if (!daily.claimed) {
    return {
      claimed: false,
      reason: "daily_cap",
      hourlyCount: hourly.count,
      dailyCount: daily.count,
      hourlyResetAt: null,
      dailyResetAt: null,
      circuitBreakerUntil: null,
    };
  }

  writeFallbackHourly(accountId, hourly.count + 1, hourly.resetAtMs);
  return {
    claimed: true,
    reason: "ok",
    hourlyCount: hourly.count + 1,
    dailyCount: daily.count,
    hourlyResetAt: null,
    dailyResetAt: null,
    circuitBreakerUntil: null,
  };
}

/**
 * Refunds a reserved hourly + daily DM slot on permanent delivery failure.
 * Window timestamps prevent cross-window rollover inflation. Never throws.
 */
export async function releaseAccountDmBudget(
  admin: AdminClient,
  accountId: string,
  window?: { hourlyResetAt?: string | null; dailyResetAt?: string | null }
): Promise<void> {
  try {
    const { error } = await admin.rpc("release_account_dm_budget", {
      p_account_id: accountId,
      p_hourly_reset_at: window?.hourlyResetAt ?? null,
      p_daily_reset_at: window?.dailyResetAt ?? null,
    });
    if (!error) return;
    if (!isMissingRpcOrColumnError(error)) {
      console.error("[dm-rate-limit] release RPC failed:", error.message);
      return;
    }
    const hourly = readFallbackHourly(accountId);
    if (hourly.count > 0) {
      writeFallbackHourly(accountId, hourly.count - 1, hourly.resetAtMs);
    }
    await releaseDailyDmSlot(admin, accountId);
  } catch (err) {
    console.error(
      "[dm-rate-limit] failed to release account budget:",
      err instanceof Error ? err.message : "unknown"
    );
  }
}

/**
 * Optimistic CAS slot reservation for anti-ban daily DM caps (legacy / pre-0007 fallback).
 */
export async function claimDailyDmSlot(
  admin: AdminClient,
  accountId: string,
  maxDailyDms = getMaxDailyDms()
): Promise<{ claimed: boolean; count: number }> {
  for (let attempt = 0; attempt < 6; attempt++) {
    const { data: row, error } = await admin
      .from("social_accounts")
      .select("daily_dm_count, daily_dm_reset_at")
      .eq("id", accountId)
      .single();

    if (error || !row) {
      throw new Error("Failed to read daily DM counter.");
    }

    const resetAtMs = row.daily_dm_reset_at
      ? new Date(row.daily_dm_reset_at).getTime()
      : 0;
    const windowExpired = !resetAtMs || Date.now() - resetAtMs > DAY_MS;
    const currentCount = windowExpired ? 0 : (row.daily_dm_count ?? 0);

    if (currentCount >= maxDailyDms) {
      return { claimed: false, count: currentCount };
    }

    const nextCount = currentCount + 1;
    const nextResetAt = windowExpired
      ? new Date().toISOString()
      : row.daily_dm_reset_at;

    const upd = await admin
      .from("social_accounts")
      .update({
        daily_dm_count: nextCount,
        daily_dm_reset_at: nextResetAt,
      })
      .eq("id", accountId)
      .eq("daily_dm_count", row.daily_dm_count)
      .eq("daily_dm_reset_at", row.daily_dm_reset_at)
      .select("daily_dm_count");

    if (upd.error) {
      throw new Error("Failed to reserve daily DM slot.");
    }
    if (upd.data && upd.data.length === 1) {
      return { claimed: true, count: upd.data[0].daily_dm_count };
    }
  }

  throw new Error("Contention while reserving daily DM slot; retry.");
}

/**
 * Best-effort CAS decrement to refund a reserved daily DM slot when Meta
 * delivery permanently fails (clamped at >= 0, never throws).
 */
export async function releaseDailyDmSlot(
  admin: AdminClient,
  accountId: string
): Promise<void> {
  try {
    for (let attempt = 0; attempt < 6; attempt++) {
      const { data: row, error } = await admin
        .from("social_accounts")
        .select("daily_dm_count, daily_dm_reset_at")
        .eq("id", accountId)
        .single();

      if (error || !row) return;
      const current = row.daily_dm_count ?? 0;
      if (current <= 0) return;

      const upd = await admin
        .from("social_accounts")
        .update({ daily_dm_count: current - 1 })
        .eq("id", accountId)
        .eq("daily_dm_count", current)
        .eq("daily_dm_reset_at", row.daily_dm_reset_at)
        .select("daily_dm_count");

      if (upd.error) return;
      if (upd.data && upd.data.length === 1) return;
    }
  } catch (err) {
    console.error(
      "[dm-rate-limit] failed to release slot:",
      err instanceof Error ? err.message : "unknown"
    );
  }
}
