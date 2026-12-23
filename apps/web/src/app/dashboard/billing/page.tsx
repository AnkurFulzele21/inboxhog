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
    <div>
      <p className="font-mono text-xs uppercase tracking-[0.12em] text-[#60A5FA]">
        Phase 4 · Dodo Payments (Merchant of Record)
      </p>
      <h1 className="font-display mt-2 text-3xl font-medium tracking-[-0.03em] text-white">
        Billing
      </h1>
      <p className="mt-1.5 max-w-2xl text-sm text-[#94A3B8]">
        Flat unlimited-contact plans with Dodo Payments handling global cards, India UPI, and GST/VAT automatically.
      </p>

      <div className="mt-8">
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
    </div>
  );
}
