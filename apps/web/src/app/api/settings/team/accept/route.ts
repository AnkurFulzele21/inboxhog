import { z } from "zod";
import { NextRequest, NextResponse } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getCanonicalAppUrl } from "@/lib/qstash";
import { isAllowedMutationOrigin, readBoundedJson } from "@/lib/http-security";
import {
  ACTIVE_WORKSPACE_COOKIE,
  acceptTeamInvitation,
} from "@/lib/team-invite-token";

const NO_STORE = { "Cache-Control": "no-store" };

const AcceptSchema = z.object({
  token: z.string().min(20).max(2048),
});

export async function POST(request: NextRequest) {
  const canonicalOrigin = getCanonicalAppUrl(request.nextUrl.origin);
  if (!isAllowedMutationOrigin(request, canonicalOrigin)) {
    return NextResponse.json(
      { error: "Cross-origin request denied." },
      { status: 403, headers: NO_STORE }
    );
  }

  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user || !user.email) {
    return NextResponse.json(
      { error: "Please sign in first to accept this invitation." },
      { status: 401, headers: NO_STORE }
    );
  }

  const body = await readBoundedJson(request, 4_096);
  if (!body.ok) {
    return NextResponse.json({ error: body.error }, { status: body.status, headers: NO_STORE });
  }

  const parsed = AcceptSchema.safeParse(body.data);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid invitation token." },
      { status: 400, headers: NO_STORE }
    );
  }

  const result = await acceptTeamInvitation({
    token: parsed.data.token,
    userId: user.id,
    userEmail: user.email,
  });

  if (!result.ok) {
    return NextResponse.json(
      {
        error: result.message,
        code: result.error,
        expectedEmail: result.expectedEmail,
      },
      { status: result.status, headers: NO_STORE }
    );
  }

  const response = NextResponse.json(
    {
      ok: true,
      workspaceId: result.workspaceId,
      workspaceName: result.workspaceName,
      role: result.role,
      groupName: result.groupName,
      alreadyMember: Boolean(result.alreadyMember),
    },
    { status: 200, headers: NO_STORE }
  );

  response.cookies.set(ACTIVE_WORKSPACE_COOKIE, result.workspaceId, {
    httpOnly: true,
    sameSite: "lax",
    secure: canonicalOrigin.startsWith("https://"),
    path: "/",
    maxAge: 30 * 24 * 60 * 60,
  });

  return response;
}
