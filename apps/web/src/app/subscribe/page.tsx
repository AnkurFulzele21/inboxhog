import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { DODO_LAUNCH_COUPON, DODO_PLANS, isNoCardTrialEnabled } from "@inboxhog/shared";
import { getActiveWorkspaceContext } from "@/lib/supabase/workspace";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getEnvReadiness } from "@/lib/env";
import { SubscribeGateClient } from "@/components/billing/SubscribeGateClient";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Activate Workspace",
  robots: { index: false, follow: false },
};

export default async function SubscribePage(props: {
  searchParams: Promise<{ plan?: string; reason?: string }>;
}) {
  const searchParams = await props.searchParams;
  const { authenticated, userEmail, context } = await getActiveWorkspaceContext();

  if (!authenticated) {
    const qs = new URLSearchParams();
    if (searchParams.plan) qs.set("plan", searchParams.plan);
    const nextPath = qs.toString() ? `/subscribe?${qs.toString()}` : "/subscribe";
    redirect(`/login?next=${encodeURIComponent(nextPath)}`);
  }

  if (context?.hasActiveAccess) {
    const supabase = await createSupabaseServerClient();
    const acctRes = await supabase
      .from("social_accounts")
      .select("id", { count: "exact", head: true })
      .eq("workspace_id", context.workspaceId)
      .eq("is_active", true);
    const count = acctRes.count ?? 0;
    redirect(count === 0 ? "/dashboard/onboarding" : "/dashboard");
  }

  const env = getEnvReadiness();
  const rawPlan = (searchParams.plan ?? "").trim().toLowerCase();
  const selectedPlan =
    rawPlan === "starter" || rawPlan === "pro" || rawPlan === "agency"
      ? rawPlan
      : null;

  return (
    <SubscribeGateClient
      plans={DODO_PLANS}
      launchCoupon={DODO_LAUNCH_COUPON}
      dodoReady={env.dodoPayments.ready}
      razorpayReady={env.razorpay.ready}
      noCardTrialEnabled={isNoCardTrialEnabled()}
      trialUsed={context?.trialUsed ?? false}
      trialExpired={
        context?.subscriptionStatus === "expired" ||
        searchParams.reason === "trial_expired"
      }
      selectedPlan={selectedPlan}
      userEmail={context?.email ?? userEmail ?? ""}
      workspaceName={context?.workspaceName ?? "your workspace"}
      isAdmin={!context || context.role === "owner" || context.role === "admin"}
    />
  );
}
