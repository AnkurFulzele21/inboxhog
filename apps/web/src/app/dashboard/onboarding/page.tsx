import { DODO_PLANS } from "@inboxhog/shared";
import { getActiveWorkspaceContext } from "@/lib/supabase/workspace";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { OnboardingFlowClient } from "@/components/dashboard/OnboardingFlowClient";
import type {
  BillingInvoiceDetails,
  BillingReceiptRecord,
} from "@/components/dashboard/BillingClient";

export default async function OnboardingPage(props: {
  searchParams: Promise<{ meta_connected?: string; meta_error?: string; checkout?: string }>;
}) {
  const searchParams = await props.searchParams;
  const checkoutSuccess = searchParams.checkout === "success";
  const { context } = await getActiveWorkspaceContext();
  let connectedCount = 0;
  let firstHandle: string | null = null;
  let confirmationReceipt: BillingReceiptRecord | null = null;
  let invoiceDetails: BillingInvoiceDetails = {
    companyName: "",
    taxId: "",
    address: "",
  };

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

    if (checkoutSuccess) {
      const [subRes, wsRes] = await Promise.all([
        supabase
          .from("subscriptions")
          .select(
            "provider, plan, status, external_subscription_id, current_period_end, updated_at"
          )
          .eq("workspace_id", context.workspaceId)
          .maybeSingle(),
        supabase
          .from("workspaces")
          .select("invoice_details")
          .eq("id", context.workspaceId)
          .maybeSingle(),
      ]);

      if (wsRes.data?.invoice_details && typeof wsRes.data.invoice_details === "object") {
        const inv = wsRes.data.invoice_details as Record<string, unknown>;
        invoiceDetails = {
          companyName: typeof inv.companyName === "string" ? inv.companyName : "",
          taxId: typeof inv.taxId === "string" ? inv.taxId : "",
          address: typeof inv.address === "string" ? inv.address : "",
        };
      }

      const sub = subRes.data;
      const planId = (sub?.plan || context.plan || "pro") as "starter" | "pro" | "agency";
      const planDef = DODO_PLANS.find((p) => p.id === planId);
      const provider = sub?.provider === "razorpay" ? "razorpay" : "dodo_payments";

      confirmationReceipt = {
        id: `onboard-${sub?.external_subscription_id || context.workspaceId}`,
        reference: sub?.external_subscription_id
          ? `IH-${sub.external_subscription_id.slice(-8).toUpperCase()}`
          : `IH-${context.workspaceId.slice(0, 8).toUpperCase()}`,
        description: `InboxHog ${planDef?.name ?? planId} subscription`,
        provider: provider === "razorpay" ? "Razorpay" : "Dodo Payments",
        amountLabel: planDef
          ? provider === "razorpay"
            ? `₹${planDef.monthlyPriceInr.toLocaleString("en-IN")}/mo`
            : `$${planDef.monthlyPriceUsd}/mo`
          : "Confirmed",
        status:
          sub?.status === "active" || sub?.status === "trialing"
            ? sub.status
            : "confirmed",
        issuedAt: sub?.updated_at || new Date().toISOString(),
        periodEnd: sub?.current_period_end ?? null,
      };
    }
  }

  return (
    <OnboardingFlowClient
      connectedCount={connectedCount}
      firstHandle={firstHandle}
      metaConnected={searchParams.meta_connected === "1"}
      metaError={typeof searchParams.meta_error === "string" ? searchParams.meta_error : null}
      checkoutSuccess={checkoutSuccess}
      confirmationReceipt={confirmationReceipt}
      invoiceDetails={invoiceDetails}
      customerEmail={context?.email ?? ""}
      workspaceName={context?.workspaceName ?? "My Studio"}
      plan={context?.plan ?? "pro"}
    />
  );
}
