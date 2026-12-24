import { DODO_LAUNCH_COUPON, DODO_PLANS } from "@inboxhog/shared";
import { getActiveWorkspaceContext } from "@/lib/supabase/workspace";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { getWorkspacePlanAndUsage, type WorkspaceUsageSnapshot } from "@/lib/usage-quotas";
import { getEnvReadiness } from "@/lib/env";
import { BillingClient } from "@/components/dashboard/BillingClient";

export default async function BillingPage(props: {
  searchParams: Promise<{ checkout?: string }>;
}) {
  const params = await props.searchParams;
  const { context } = await getActiveWorkspaceContext();
  const env = getEnvReadiness();

  let currentPlan = context?.plan ?? "free";
  let currentStatus = "active";
  let currentProvider = "dodo_payments";
  let cancelAtPeriodEnd = false;
  let hasCustomer = false;
  let usage: WorkspaceUsageSnapshot | null = null;

  if (context) {
    const supabase = await createSupabaseServerClient();
    const admin = createSupabaseAdminClient();
    const [subRes, usageSnapshot] = await Promise.all([
      supabase
        .from("subscriptions")
        .select("provider, plan, status, cancel_at_period_end, external_customer_id")
        .eq("workspace_id", context.workspaceId)
        .maybeSingle(),
      getWorkspacePlanAndUsage(admin, context.workspaceId).catch(() => null),
    ]);

    if (subRes.data) {
      currentPlan = subRes.data.plan;
      currentStatus = subRes.data.status;
      currentProvider = subRes.data.provider || "dodo_payments";
      cancelAtPeriodEnd = Boolean(subRes.data.cancel_at_period_end);
      hasCustomer = Boolean(subRes.data.external_customer_id);
    }
    usage = usageSnapshot;
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-semibold tracking-[-0.025em] text-[#0B0D12]">
          Billing
        </h1>
        <p className="mt-1 max-w-2xl text-sm text-[#525866]">
          Flat unlimited-contact plans with hard spend guardrails via Dodo Payments or Razorpay.
        </p>
      </div>

      <BillingClient
        plans={DODO_PLANS}
        launchCoupon={DODO_LAUNCH_COUPON}
        currentPlan={currentPlan}
        currentStatus={currentStatus}
        currentProvider={currentProvider}
        cancelAtPeriodEnd={cancelAtPeriodEnd}
        hasCustomer={hasCustomer}
        isAdmin={context?.role === "owner" || context?.role === "admin"}
        dodoReady={env.dodoPayments.ready}
        razorpayReady={env.razorpay.ready}
        checkoutSuccess={params.checkout === "success"}
        usage={usage}
      />
    </div>
  );
}
