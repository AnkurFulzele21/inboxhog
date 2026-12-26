import { z } from "zod";
import { NextRequest, NextResponse } from "next/server";
import { getActiveWorkspaceContext } from "@/lib/supabase/workspace";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getCanonicalAppUrl } from "@/lib/qstash";
import { isAllowedMutationOrigin, readBoundedJson } from "@/lib/http-security";
import { ACTIVE_ACCOUNT_COOKIE } from "@/lib/active-account";

const NO_STORE = { "Cache-Control": "no-store" };

const ActiveAccountSchema = z.object({
  accountId: z.union([z.literal("all"), z.string().uuid()]),
});

export async function POST(request: NextRequest) {
  const canonicalOrigin = getCanonicalAppUrl(request.nextUrl.origin);
  if (!isAllowedMutationOrigin(request, canonicalOrigin)) {
    return NextResponse.json(
      { error: "Cross-origin request denied." },
      { status: 403, headers: NO_STORE }
    );
  }

  const { authenticated, context } = await getActiveWorkspaceContext();
  if (!authenticated || !context) {
    return NextResponse.json(
      { error: "Unauthorized." },
      { status: 401, headers: NO_STORE }
    );
  }

  const body = await readBoundedJson(request, 2_048);
  if (!body.ok) {
    return NextResponse.json(
      { error: body.error },
      { status: body.status, headers: NO_STORE }
    );
  }

  const parsed = ActiveAccountSchema.safeParse(body.data);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid account selection." },
      { status: 400, headers: NO_STORE }
    );
  }

  const { accountId } = parsed.data;
  if (accountId !== "all") {
    const supabase = await createSupabaseServerClient();
    const res = await supabase
      .from("social_accounts")
      .select("id")
      .eq("workspace_id", context.workspaceId)
      .eq("id", accountId)
      .maybeSingle();

    if (res.error || !res.data) {
      return NextResponse.json(
        { error: "Account not found in this workspace." },
        { status: 404, headers: NO_STORE }
      );
    }
  }

  const response = NextResponse.json(
    { ok: true, accountId },
    { status: 200, headers: NO_STORE }
  );

  const isSecure = canonicalOrigin.startsWith("https://");
  if (accountId === "all") {
    response.cookies.set(ACTIVE_ACCOUNT_COOKIE, "", {
      httpOnly: true,
      sameSite: "lax",
      secure: isSecure,
      path: "/",
      maxAge: 0,
    });
  } else {
    response.cookies.set(ACTIVE_ACCOUNT_COOKIE, accountId, {
      httpOnly: true,
      sameSite: "lax",
      secure: isSecure,
      path: "/",
      maxAge: 30 * 24 * 60 * 60,
    });
  }

  return response;
}
