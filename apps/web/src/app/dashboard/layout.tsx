import { redirect } from "next/navigation";
import { getActiveWorkspaceContext } from "@/lib/supabase/workspace";
import { DashboardShell } from "@/components/dashboard/DashboardShell";

export const dynamic = "force-dynamic";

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

  return (
    <DashboardShell
      workspaceName={context?.workspaceName ?? "Pending Setup"}
      userEmail={context?.email ?? userEmail ?? "Signed in"}
      plan={context?.plan ?? "free"}
      schemaMissing={schemaMissing}
    >
      {children}
    </DashboardShell>
  );
}
