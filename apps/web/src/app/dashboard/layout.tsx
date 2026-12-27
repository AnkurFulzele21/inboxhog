import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getActiveWorkspaceContext } from "@/lib/supabase/workspace";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getSelectedAccountId } from "@/lib/active-account";
import { DashboardShell, type ShellAccount } from "@/components/dashboard/DashboardShell";
import { RuntimeSupabaseConfig } from "@/components/RuntimeSupabaseConfig";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  robots: { index: false, follow: false },
};

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const { authenticated, userEmail, context, schemaMissing } =
    await getActiveWorkspaceContext();

  if (!authenticated) {
    redirect("/login");
  }

  if (context && !context.hasActiveAccess) {
    const reason =
      context.subscriptionStatus === "expired" ? "?reason=trial_expired" : "";
    redirect(`/subscribe${reason}`);
  }

  let accounts: ShellAccount[] = [];
  let selectedAccountId: string | null = null;
  if (context) {
    const supabase = await createSupabaseServerClient();
    const [fullRes, selId] = await Promise.all([
      supabase
        .from("social_accounts")
        .select("id, handle, is_active, is_pinned, is_hidden")
        .eq("workspace_id", context.workspaceId)
        .order("is_pinned", { ascending: false })
        .order("created_at", { ascending: false })
        .limit(50),
      getSelectedAccountId(context.workspaceId),
    ]);

    selectedAccountId = selId;
    if (fullRes.error) {
      const baseRes = await supabase
        .from("social_accounts")
        .select("id, handle, is_active")
        .eq("workspace_id", context.workspaceId)
        .order("created_at", { ascending: false })
        .limit(50);
      accounts = (baseRes.data ?? []) as ShellAccount[];
    } else {
      accounts = ((fullRes.data ?? []) as Array<ShellAccount & { is_hidden?: boolean }>).filter(
        (a) => !a.is_hidden
      );
    }
    if (selectedAccountId && !accounts.some((a) => a.id === selectedAccountId)) {
      selectedAccountId = null;
    }
  }

  // Bracket access prevents Webpack from inlining build-time placeholders in GHCR images.
  const runtimeSupabaseUrl = process.env["NEXT_PUBLIC_SUPABASE_URL"] ?? "";
  const runtimeSupabaseAnonKey = process.env["NEXT_PUBLIC_SUPABASE_ANON_KEY"] ?? "";

  return (
    <>
      <RuntimeSupabaseConfig
        url={runtimeSupabaseUrl}
        anonKey={runtimeSupabaseAnonKey}
      />
      <DashboardShell
        workspaceName={context?.workspaceName ?? "Pending Setup"}
        userEmail={context?.email ?? userEmail ?? "Signed in"}
        userFullName={context?.userFullName ?? null}
        userAvatarUrl={context?.userAvatarUrl ?? null}
        plan={context?.isTrialing ? `${context.plan}_trial` : (context?.plan ?? "free")}
        accounts={accounts}
        initialSelectedAccountId={selectedAccountId}
        schemaMissing={schemaMissing}
      >
        {children}
      </DashboardShell>
    </>
  );
}
