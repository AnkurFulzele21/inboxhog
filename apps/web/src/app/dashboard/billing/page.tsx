import { redirect } from "next/navigation";
import { DODO_LAUNCH_COUPON, DODO_PLANS } from "@inboxhog/shared";
import { getActiveWorkspaceContext } from "@/lib/supabase/workspace";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { getWorkspacePlanAndUsage, type WorkspaceUsageSnapshot } from "@/lib/usage-quotas";
import { getEnvReadiness } from "@/lib/env";
import {
  BillingClient,
  type BillingInvoiceDetails,
  type BillingReceiptRecord,
} from "@/components/dashboard/BillingClient";

export default async function BillingPage(props: {
  searchParams: Promise<{ checkout?: string; plan?: string; cycle?: string }>;
}) {
  const params = await props.searchParams;
  const rawPlan = (params.plan ?? "").trim().toLowerCase();
  const selectedPlan: "starter" | "pro" | "agency" | null =
    rawPlan === "starter" || rawPlan === "pro" || rawPlan === "agency"
      ? rawPlan
      : null;
  const rawCycle = (params.cycle ?? "").trim().toLowerCase();
  const initialCycle: "monthly" | "annually" =
    rawCycle === "monthly" ? "monthly" : "annually";

  const { context } = await getActiveWorkspaceContext();
  const env = getEnvReadiness();
  const hasAnnualDodo = Boolean(
    process.env.DODO_PRODUCT_STARTER_ANNUAL_ID?.trim() &&
      process.env.DODO_PRODUCT_PRO_ANNUAL_ID?.trim() &&
      process.env.DODO_PRODUCT_AGENCY_ANNUAL_ID?.trim()
  );
  const hasAnnualRazorpay = Boolean(
    process.env.RAZORPAY_PLAN_STARTER_ANNUAL_ID?.trim() &&
      process.env.RAZORPAY_PLAN_PRO_ANNUAL_ID?.trim() &&
      process.env.RAZORPAY_PLAN_AGENCY_ANNUAL_ID?.trim()
  );

  if (params.checkout === "success" && context) {
    const sb = await createSupabaseServerClient();
    const acctRes = await sb
      .from("social_accounts")
      .select("id", { count: "exact", head: true })
      .eq("workspace_id", context.workspaceId)
      .eq("is_active", true);
    if ((acctRes.count ?? 0) === 0) {
      redirect("/dashboard/onboarding?checkout=success");
    }
  }

  let currentPlan = context?.plan ?? "free";
  let currentStatus = "active";
  let currentProvider = "dodo_payments";
  let cancelAtPeriodEnd = false;
  let hasCustomer = false;
  let externalSubscriptionId: string | null = null;
  let periodEnd: string | null = null;
  let usage: WorkspaceUsageSnapshot | null = null;
  let invoiceDetails: BillingInvoiceDetails = {
    companyName: "",
    taxId: "",
    address: "",
  };
  let receipts: BillingReceiptRecord[] = [];

  const isAdmin = context?.role === "owner" || context?.role === "admin";
  if (context) {
    const supabase = await createSupabaseServerClient();
    const admin = createSupabaseAdminClient();
    const [subRes, wsRes, usageSnapshot] = await Promise.all([
      supabase
        .from("subscriptions")
        .select(
          "provider, plan, status, cancel_at_period_end, external_customer_id, external_subscription_id, current_period_end, updated_at"
        )
        .eq("workspace_id", context.workspaceId)
        .maybeSingle(),
      isAdmin
        ? supabase
            .from("workspaces")
            .select("invoice_details")
            .eq("id", context.workspaceId)
            .maybeSingle()
        : Promise.resolve({ data: null, error: null }),
      getWorkspacePlanAndUsage(admin, context.workspaceId).catch(() => null),
    ]);

    if (subRes.data) {
      currentPlan = subRes.data.plan;
      currentStatus = subRes.data.status;
      currentProvider = subRes.data.provider || "dodo_payments";
      cancelAtPeriodEnd = Boolean(subRes.data.cancel_at_period_end);
      hasCustomer = Boolean(subRes.data.external_customer_id);
      externalSubscriptionId = subRes.data.external_subscription_id ?? null;
      periodEnd = subRes.data.current_period_end ?? null;
    }

    if (
      isAdmin &&
      wsRes.data?.invoice_details &&
      typeof wsRes.data.invoice_details === "object"
    ) {
      const inv = wsRes.data.invoice_details as Record<string, unknown>;
      invoiceDetails = {
        companyName: typeof inv.companyName === "string" ? inv.companyName : "",
        taxId: typeof inv.taxId === "string" ? inv.taxId : "",
        address: typeof inv.address === "string" ? inv.address : "",
      };
    }

    // Only build verifiable receipts from the server-managed subscriptions table (never forgeable audit_logs!).
    // Exclude unpaid no-card trials so they never display a fabricated paid receipt.
    if (
      isAdmin &&
      currentPlan !== "free" &&
      currentProvider !== "inboxhog_trial" &&
      subRes.data
    ) {
      const planDefMap = new Map(DODO_PLANS.map((p) => [p.id, p]));
      const planDef = planDefMap.get(currentPlan as "starter" | "pro" | "agency");
      receipts = [
        {
          id: `sub-${externalSubscriptionId || context.workspaceId}`,
          reference: externalSubscriptionId
            ? `IH-${externalSubscriptionId.slice(-8).toUpperCase()}`
            : `IH-${context.workspaceId.slice(0, 8).toUpperCase()}`,
          description: `InboxHog ${planDef?.name ?? currentPlan} subscription`,
          provider: currentProvider === "razorpay" ? "Razorpay" : "Dodo Payments",
          amountLabel:
            currentProvider === "razorpay"
              ? planDef
                ? `₹${planDef.monthlyPriceInr.toLocaleString("en-IN")}/mo`
                : "Active"
              : planDef
                ? `$${(planDef.monthlyPriceUsd * 0.8).toFixed(2)}/mo`
                : "Active",
          status:
            currentStatus === "active" || currentStatus === "trialing"
              ? "active"
              : currentStatus,
          issuedAt: subRes.data.updated_at || new Date().toISOString(),
          periodEnd,
        },
      ];
    }

    usage = usageSnapshot;
  }

  return (
    <BillingClient
      plans={DODO_PLANS}
      launchCoupon={DODO_LAUNCH_COUPON}
      currentPlan={currentPlan}
      currentStatus={currentStatus}
      currentProvider={currentProvider}
      cancelAtPeriodEnd={cancelAtPeriodEnd}
      hasCustomer={hasCustomer}
      periodEnd={periodEnd}
      isAdmin={context?.role === "owner" || context?.role === "admin"}
      dodoReady={env.dodoPayments.ready}
      razorpayReady={env.razorpay.ready}
      hasAnnualDodo={hasAnnualDodo}
      hasAnnualRazorpay={hasAnnualRazorpay}
      checkoutSuccess={params.checkout === "success"}
      selectedPlan={selectedPlan}
      initialCycle={initialCycle}
      usage={usage}
      customerEmail={context?.email ?? ""}
      workspaceName={context?.workspaceName ?? "My Studio"}
      initialInvoiceDetails={invoiceDetails}
      receipts={receipts}
    />
  );
}
