import type { createSupabaseAdminClient } from "@/lib/supabase/admin";

const DAY_MS = 24 * 60 * 60 * 1000;

export function getMaxDailyDms(): number {
  const parsed = Number(process.env.MAX_DAILY_DMS_PER_ACCOUNT || 200);
  return Number.isFinite(parsed) && parsed > 0 ? Math.floor(parsed) : 200;
}

/**
 * Optimistic CAS slot reservation for anti-ban daily DM caps.
 * Prevents concurrent automated/manual sends from exceeding `maxDailyDms`.
 */
export async function claimDailyDmSlot(
  admin: ReturnType<typeof createSupabaseAdminClient>,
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
  admin: ReturnType<typeof createSupabaseAdminClient>,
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
