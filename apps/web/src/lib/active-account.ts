import { cookies } from "next/headers";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export const ACTIVE_ACCOUNT_COOKIE = "inboxhog_account_id";

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * Resolves the active Instagram account filter from the user's cookie,
 * strictly verified against RLS-scoped `social_accounts` in their workspace.
 * Returns `null` when showing All accounts.
 */
export async function getSelectedAccountId(
  workspaceId: string
): Promise<string | null> {
  if (!workspaceId) return null;

  let raw = "";
  try {
    const cookieStore = await cookies();
    raw = cookieStore.get(ACTIVE_ACCOUNT_COOKIE)?.value?.trim() ?? "";
  } catch {
    return null;
  }

  if (!raw || raw === "all" || !UUID_RE.test(raw)) {
    return null;
  }

  try {
    const supabase = await createSupabaseServerClient();
    const res = await supabase
      .from("social_accounts")
      .select("id")
      .eq("workspace_id", workspaceId)
      .eq("id", raw)
      .maybeSingle();

    if (res.error || !res.data?.id) {
      return null;
    }
    return res.data.id;
  } catch {
    return null;
  }
}
