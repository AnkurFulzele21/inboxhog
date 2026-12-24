import { DODO_LAUNCH_COUPON, DODO_PLANS } from "@inboxhog/shared";
import { getActiveWorkspaceContext } from "@/lib/supabase/workspace";
import { createSupabaseServerClient } from "@/lib/supabase/server";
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
  let hasCustomer = false;

  if (context) {
    const supabase = await createSupabaseServerClient();
    const { data } = await supabase
      .from("subscriptions")
      .select("plan, status, external_customer_id")
      .eq("workspace_id", context.workspaceId)
      .maybeSingle();

    if (data) {
      currentPlan = data.plan;
      currentStatus = data.status;
      hasCustomer = Boolean(data.external_customer_id);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-semibold tracking-[-0.025em] text-[#0B0D12]">
          Billing
        </h1>
        <p className="mt-1 max-w-2xl text-sm text-[#525866]">
          Flat unlimited-contact plans via Dodo Payments (global cards, India UPI, GST/VAT handled automatically).
        </p>
      </div>

      <BillingClient
        plans={DODO_PLANS}
        launchCoupon={DODO_LAUNCH_COUPON}
        currentPlan={currentPlan}
        currentStatus={currentStatus}
        hasCustomer={hasCustomer}
        isAdmin={context?.role === "owner" || context?.role === "admin"}
        dodoReady={env.dodoPayments.ready}
        checkoutSuccess={params.checkout === "success"}
      />
    </div>
  );
}
