import { z } from "zod";
import { NextRequest, NextResponse } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getCanonicalAppUrl } from "@/lib/qstash";
import { isAllowedMutationOrigin, readBoundedJson } from "@/lib/http-security";
import { enforceRateLimit, rateLimitJsonResponse } from "@/lib/rate-limit";

const NO_STORE = { "Cache-Control": "no-store" } as const;

const ResetPasswordSchema = z.object({
  password: z.string().min(8).max(200),
});

export async function POST(request: NextRequest) {
  const rl = enforceRateLimit(request, "auth:reset-password", {
    windowMs: 10 * 60 * 1000,
    maxRequests: 10,
  });
  if (!rl.ok) return rateLimitJsonResponse(rl.retryAfterSec);

  const canonicalOrigin = getCanonicalAppUrl(request.nextUrl.origin);
  if (!isAllowedMutationOrigin(request, canonicalOrigin)) {
    return NextResponse.json(
      { error: "Cross-origin request denied." },
      { status: 403, headers: NO_STORE }
    );
  }

  const body = await readBoundedJson(request, 4_096);
  if (!body.ok) {
    return NextResponse.json(
      { error: body.error },
      { status: body.status, headers: NO_STORE }
    );
  }

  const parsed = ResetPasswordSchema.safeParse(body.data);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Password must be at least 8 characters." },
      { status: 400, headers: NO_STORE }
    );
  }

  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();

  if (userError || !user) {
    return NextResponse.json(
      { error: "Your reset link has expired. Request a new password reset email." },
      { status: 401, headers: NO_STORE }
    );
  }

  const { error } = await supabase.auth.updateUser({
    password: parsed.data.password,
  });
  if (error) {
    const status = error.status === 429 ? 429 : 400;
    const msg =
      error.status === 429
        ? "Too many requests. Please wait a minute and try again."
        : error.code === "same_password"
          ? "Please choose a different password from your current one."
          : "Could not update password. Please choose a stronger password.";
    return NextResponse.json({ error: msg }, { status, headers: NO_STORE });
  }

  // Revoke other active sessions/refresh tokens after password reset.
  await supabase.auth.signOut({ scope: "others" }).catch(() => {});

  return NextResponse.json({ ok: true }, { status: 200, headers: NO_STORE });
}
