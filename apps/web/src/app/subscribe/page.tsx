import type { Metadata } from "next";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import {
  DODO_LAUNCH_COUPON,
  DODO_PLANS,
  detectOAuthOriginLabel,
  isNoCardTrialEnabled,
  sanitizeAuthNextPath,
} from "@inboxhog/shared";
import { getActiveWorkspaceContext } from "@/lib/supabase/workspace";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getEnvReadiness } from "@/lib/env";
import { getCanonicalAppUrl } from "@/lib/qstash";
import {
  OAUTH_PENDING_COOKIE_NAME,
  verifyPendingOAuthCookie,
} from "@/lib/oauth-pending";
import { SubscribeGateClient } from "@/components/billing/SubscribeGateClient";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Activate Workspace",
  robots: { index: false, follow: false },
};

export default async function SubscribePage(props: {
  searchParams: Promise<{
    plan?: string;
    cycle?: string;
    reason?: string;
    checkout?: string;
    next?: string;
  }>;
}) {
  const searchParams = await props.searchParams;
  const checkoutSuccess = searchParams.checkout === "success";
  const rawPlan = (searchParams.plan ?? "").trim().toLowerCase();
  const selectedPlan =
    rawPlan === "starter" || rawPlan === "pro" || rawPlan === "agency"
      ? rawPlan
      : null;
  const rawCycle = (searchParams.cycle ?? "").trim().toLowerCase();
  const initialCycle: "monthly" | "annually" =
    rawCycle === "monthly" ? "monthly" : "annually";

  const canonicalOrigin = getCanonicalAppUrl("https://inboxhog.com");
  const sanitizedNext = sanitizeAuthNextPath(
    searchParams.next,
    canonicalOrigin,
    ""
  );
  const cookieStore = await cookies();
  const encryptionKey = process.env.TOKEN_ENCRYPTION_KEY?.trim() ?? "";
  const pendingCookieOAuth = verifyPendingOAuthCookie(
    cookieStore.get(OAUTH_PENDING_COOKIE_NAME)?.value,
    encryptionKey
  );
  const pendingOAuthPath = sanitizedNext.startsWith("/oauth/authorize?")
    ? sanitizedNext
    : pendingCookieOAuth;
  const oauthClientLabel = detectOAuthOriginLabel(pendingOAuthPath);

  const { authenticated, userEmail, context } = await getActiveWorkspaceContext();

  if (!authenticated) {
    const qs = new URLSearchParams();
    if (selectedPlan) qs.set("plan", selectedPlan);
    if (rawCycle === "monthly" || rawCycle === "annually") qs.set("cycle", rawCycle);
    if (pendingOAuthPath) qs.set("next", pendingOAuthPath);
    const nextPath = qs.toString() ? `/subscribe?${qs.toString()}` : "/subscribe";
    redirect(`/login?next=${encodeURIComponent(nextPath)}`);
  }

  if (context?.hasActiveAccess) {
    if (pendingOAuthPath) {
      redirect(pendingOAuthPath);
    }
    if (checkoutSuccess) {
      redirect("/dashboard/onboarding?checkout=success");
    }
    if (selectedPlan) {
      redirect(`/dashboard/billing?plan=${selectedPlan}&cycle=${initialCycle}`);
    }
    const supabase = await createSupabaseServerClient();
    const [acctRes, playbooksRes, wsRes] = await Promise.all([
      supabase
        .from("social_accounts")
        .select("id", { count: "exact", head: true })
        .eq("workspace_id", context.workspaceId)
        .eq("is_active", true),
      supabase
        .from("playbooks")
        .select("id", { count: "exact", head: true })
        .eq("workspace_id", context.workspaceId),
      supabase
        .from("workspaces")
        .select("onboarding_completed")
        .eq("id", context.workspaceId)
        .maybeSingle(),
    ]);
    const accountsCount = acctRes.count ?? 0;
    const playbooksCount = playbooksRes.count ?? 0;
    const onboardingCompleted = Boolean(wsRes.data?.onboarding_completed);
    const cookieOnboarded =
      cookieStore.get("ih_onboarded_ws")?.value === context.workspaceId;
    const shouldOnboard =
      context.role === "owner" &&
      accountsCount === 0 &&
      playbooksCount === 0 &&
      !onboardingCompleted &&
      !cookieOnboarded;
    redirect(shouldOnboard ? "/dashboard/onboarding" : "/dashboard");
  }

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

  return (
    <SubscribeGateClient
      plans={DODO_PLANS}
      launchCoupon={DODO_LAUNCH_COUPON}
      dodoReady={env.dodoPayments.ready}
      razorpayReady={env.razorpay.ready}
      hasAnnualDodo={hasAnnualDodo}
      hasAnnualRazorpay={hasAnnualRazorpay}
      noCardTrialEnabled={isNoCardTrialEnabled()}
      trialUsed={context?.trialUsed ?? false}
      trialExpired={
        context?.subscriptionStatus === "expired" ||
        searchParams.reason === "trial_expired"
      }
      selectedPlan={selectedPlan}
      initialCycle={initialCycle}
      userEmail={context?.email ?? userEmail ?? ""}
      workspaceName={context?.workspaceName ?? "your workspace"}
      isAdmin={!context || context.role === "owner" || context.role === "admin"}
      checkoutSuccess={checkoutSuccess}
      oauthReturnPath={pendingOAuthPath}
      oauthClientLabel={oauthClientLabel}
    />
  );
}
