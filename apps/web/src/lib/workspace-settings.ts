import { createSupabaseServerClient } from "@/lib/supabase/server";

export type ByoLlmProvider = "gemini" | "openai" | "anthropic" | null;

export interface WorkspaceCustomization {
  workspaceName: string;
  byoLlmProvider: ByoLlmProvider;
  hasByoLlmKey: boolean;
  webhookUrl: string;
  hasWebhookSecret: boolean;
}

/**
 * Loads non-secret workspace customization fields for Settings UI.
 * Kept outside `app/dashboard/` so encrypted columns are never exposed to client bundles or RSCs.
 */
export async function getWorkspaceCustomization(
  workspaceId: string,
  fallbackName: string
): Promise<WorkspaceCustomization> {
  const supabase = await createSupabaseServerClient();
  const { data } = await supabase
    .from("workspaces")
    .select(
      "name, byo_llm_provider, byo_llm_key_enc, webhook_url, webhook_secret_enc"
    )
    .eq("id", workspaceId)
    .maybeSingle();

  const rawProvider = data?.byo_llm_provider;
  const byoLlmProvider: ByoLlmProvider =
    rawProvider === "gemini" ||
    rawProvider === "openai" ||
    rawProvider === "anthropic"
      ? rawProvider
      : null;

  return {
    workspaceName: data?.name || fallbackName,
    byoLlmProvider,
    hasByoLlmKey: Boolean(data?.byo_llm_key_enc),
    webhookUrl: data?.webhook_url ?? "",
    hasWebhookSecret: Boolean(data?.webhook_secret_enc),
  };
}
