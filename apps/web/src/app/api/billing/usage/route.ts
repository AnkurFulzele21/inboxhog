import { NextResponse } from "next/server";
import { getActiveWorkspaceContext } from "@/lib/supabase/workspace";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { getWorkspacePlanAndUsage } from "@/lib/usage-quotas";

const NO_STORE = { "Cache-Control": "no-store" } as const;

export async function GET() {
  const { authenticated, context } = await getActiveWorkspaceContext();
  if (!authenticated || !context) {
    return NextResponse.json(
      { error: "Unauthorized." },
      { status: 401, headers: NO_STORE }
    );
  }

  try {
    const admin = createSupabaseAdminClient();
    const usage = await getWorkspacePlanAndUsage(admin, context.workspaceId);
    return NextResponse.json(
      { ...usage, hasActiveAccess: context.hasActiveAccess },
      { status: 200, headers: NO_STORE }
    );
  } catch {
    return NextResponse.json(
      { error: "Failed to load usage metrics." },
      { status: 500, headers: NO_STORE }
    );
  }
}
