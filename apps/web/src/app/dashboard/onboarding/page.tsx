import { getActiveWorkspaceContext } from "@/lib/supabase/workspace";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { OnboardingFlowClient } from "@/components/dashboard/OnboardingFlowClient";

export default async function OnboardingPage(props: {
  searchParams: Promise<{ meta_connected?: string; meta_error?: string; checkout?: string }>;
}) {
  const searchParams = await props.searchParams;
  const { context } = await getActiveWorkspaceContext();
  let connectedCount = 0;
  let firstHandle: string | null = null;

  if (context) {
    const supabase = await createSupabaseServerClient();
    const res = await supabase
      .from("social_accounts")
      .select("handle")
      .eq("workspace_id", context.workspaceId)
      .eq("is_active", true)
      .order("created_at", { ascending: false });

    connectedCount = res.data?.length ?? 0;
    firstHandle = res.data?.[0]?.handle ?? null;
  }

  return (
    <OnboardingFlowClient
      connectedCount={connectedCount}
      firstHandle={firstHandle}
      metaConnected={searchParams.meta_connected === "1"}
      metaError={typeof searchParams.meta_error === "string" ? searchParams.meta_error : null}
      checkoutSuccess={searchParams.checkout === "success"}
    />
  );
}
