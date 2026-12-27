import { z } from "zod";
import { NextRequest, NextResponse } from "next/server";
import {
  MAX_AUTH_NEXT_PATH_LENGTH,
  sanitizeAuthNextPath,
} from "@inboxhog/shared";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { getCanonicalAppUrl } from "@/lib/qstash";
import { isAllowedMutationOrigin, readBoundedJson } from "@/lib/http-security";
import { verifyTurnstileServer } from "@/lib/turnstile";
import {
  isResendConfigured,
  sendFounderWelcomeEmail,
  sendPasswordResetEmail,
  sendVerifyEmail,
} from "@/lib/email";
import { setPendingOAuthCookie } from "@/lib/oauth-pending";
import {
  enforceRateLimit,
  enforceRateLimitByKey,
  getClientIp,
  rateLimitJsonResponse,
} from "@/lib/rate-limit";

const NO_STORE = { "Cache-Control": "no-store" } as const;

const EmailAuthSchema = z.object({
  mode: z.enum(["signin", "signup", "forgot"]),
  email: z.string().trim().email().max(254),
  password: z.string().min(6).max(200).optional(),
  next: z.string().max(MAX_AUTH_NEXT_PATH_LENGTH).optional(),
  turnstileToken: z.string().max(2048).optional(),
});

export async function POST(request: NextRequest) {
  const ipRl = enforceRateLimit(request, "auth:email:ip", {
    windowMs: 10 * 60 * 1000,
    maxRequests: 25,
  });
  if (!ipRl.ok) {
    return rateLimitJsonResponse(ipRl.retryAfterSec);
  }

  const canonicalOrigin = getCanonicalAppUrl(request.nextUrl.origin);
  if (!isAllowedMutationOrigin(request, canonicalOrigin)) {
    return NextResponse.json(
      { error: "Cross-origin request denied." },
      { status: 403, headers: NO_STORE }
    );
  }

  const body = await readBoundedJson(request, 8_192);
  if (!body.ok) {
    return NextResponse.json(
      { error: body.error },
      { status: body.status, headers: NO_STORE }
    );
  }

  const parsed = EmailAuthSchema.safeParse(body.data);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Please check your email and password." },
      { status: 400, headers: NO_STORE }
    );
  }

  const { mode, email, password, next, turnstileToken } = parsed.data;
  const emailRl = enforceRateLimitByKey(
    email.toLowerCase(),
    "auth:email:addr",
    { windowMs: 10 * 60 * 1000, maxRequests: 10 }
  );
  if (!emailRl.ok) {
    return rateLimitJsonResponse(emailRl.retryAfterSec);
  }
  if ((mode === "signin" || mode === "signup") && !password) {
    return NextResponse.json(
      { error: "Password is required." },
      { status: 400, headers: NO_STORE }
    );
  }
  if (mode === "signup" && password && password.length < 8) {
    return NextResponse.json(
      { error: "Password must be at least 8 characters." },
      { status: 400, headers: NO_STORE }
    );
  }

  const clientIp = getClientIp(request);
  const turnstileCheck = await verifyTurnstileServer({
    token: turnstileToken ?? "",
    expectedAction: "auth",
    remoteIp: clientIp === "unknown" ? undefined : clientIp,
    canonicalOrigin,
  });

  if (!turnstileCheck.ok) {
    return NextResponse.json(
      { error: "Human verification failed. Please retry." },
      { status: 403, headers: NO_STORE }
    );
  }

  const nextPath = sanitizeAuthNextPath(next, canonicalOrigin, "/dashboard");
  const secureCookie = canonicalOrigin.startsWith("https://");
  const maybeAttachPending = (res: NextResponse) => {
    if (nextPath.startsWith("/oauth/authorize?")) {
      setPendingOAuthCookie(res, nextPath, secureCookie);
    }
    return res;
  };
  const redirectTo = `${canonicalOrigin}/auth/callback?next=${encodeURIComponent(nextPath)}`;
  const supabase = await createSupabaseServerClient();

  if (mode === "forgot") {
    const admin = createSupabaseAdminClient();
    const { data, error } = await admin.auth.admin.generateLink({
      type: "recovery",
      email,
    });
    if (error?.status === 429) {
      return NextResponse.json(
        { error: "Too many reset requests. Please wait a minute and try again." },
        { status: 429, headers: NO_STORE }
      );
    }
    const hashedToken = data?.properties?.hashed_token;
    if (!error && hashedToken) {
      const resetUrl = `${canonicalOrigin}/auth/callback?token_hash=${encodeURIComponent(hashedToken)}&type=recovery`;
      const mailRes = await sendPasswordResetEmail({ to: email, resetUrl });
      if (!mailRes.sent) {
        const resetRedirect = `${canonicalOrigin}/auth/callback?next=/auth/reset-password`;
        await supabase.auth.resetPasswordForEmail(email, {
          redirectTo: resetRedirect,
        });
      }
    }
    // Always return success on non-429 to prevent email enumeration.
    return NextResponse.json(
      { ok: true, mode: "forgot" },
      { status: 200, headers: NO_STORE }
    );
  }

  if (mode === "signup") {
    if (isResendConfigured()) {
      const admin = createSupabaseAdminClient();
      const { data, error } = await admin.auth.admin.generateLink({
        type: "signup",
        email,
        password: password!,
      });
      if (error) {
        const status = error.status === 429 ? 429 : 400;
        return NextResponse.json(
          {
            error:
              error.status === 429
                ? "Too many signup attempts. Please wait a minute and try again."
                : "Could not create account. Try signing in instead.",
          },
          { status, headers: NO_STORE }
        );
      }
      const hashedToken = data?.properties?.hashed_token;
      if (hashedToken) {
        const verifyUrl = `${canonicalOrigin}/auth/callback?token_hash=${encodeURIComponent(hashedToken)}&type=signup&next=${encodeURIComponent(nextPath)}`;
        const mailRes = await sendVerifyEmail({ to: email, verifyUrl });
        if (!mailRes.sent) {
          await supabase.auth.resend({
            type: "signup",
            email,
            options: { emailRedirectTo: redirectTo },
          });
        }
      }
      return maybeAttachPending(
        NextResponse.json(
          { ok: true, mode: "signup", hasSession: false, nextPath },
          { status: 200, headers: NO_STORE }
        )
      );
    }

    const { data, error } = await supabase.auth.signUp({
      email,
      password: password!,
      options: { emailRedirectTo: redirectTo },
    });
    if (error) {
      const status = error.status === 429 ? 429 : 400;
      return NextResponse.json(
        {
          error:
            error.status === 429
              ? "Too many signup attempts. Please wait a minute and try again."
              : "Could not create account. Try signing in instead.",
        },
        { status, headers: NO_STORE }
      );
    }
    void sendFounderWelcomeEmail({ to: email, trigger: "signup" });
    return maybeAttachPending(
      NextResponse.json(
        { ok: true, mode: "signup", hasSession: Boolean(data.session), nextPath },
        { status: 200, headers: NO_STORE }
      )
    );
  }

  const { error } = await supabase.auth.signInWithPassword({
    email,
    password: password!,
  });
  if (error) {
    const status = error.status === 429 ? 429 : 401;
    return NextResponse.json(
      {
        error:
          error.status === 429
            ? "Too many sign-in attempts. Please wait a minute and try again."
            : "Invalid email or password.",
      },
      { status, headers: NO_STORE }
    );
  }

  return maybeAttachPending(
    NextResponse.json(
      { ok: true, mode: "signin", hasSession: true, nextPath },
      { status: 200, headers: NO_STORE }
    )
  );
}
