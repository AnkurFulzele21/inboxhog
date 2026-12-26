import { z } from "zod";
import { NextRequest, NextResponse } from "next/server";
import {
  MAX_AUTH_NEXT_PATH_LENGTH,
  sanitizeAuthNextPath,
} from "@inboxhog/shared";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getCanonicalAppUrl } from "@/lib/qstash";
import { isAllowedMutationOrigin, readBoundedJson } from "@/lib/http-security";
import { verifyTurnstileServer } from "@/lib/turnstile";
import { sendFounderWelcomeEmail } from "@/lib/email";
import { setPendingOAuthCookie } from "@/lib/oauth-pending";
import {
  enforceRateLimit,
  enforceRateLimitByKey,
  getClientIp,
  rateLimitJsonResponse,
} from "@/lib/rate-limit";

const NO_STORE = { "Cache-Control": "no-store" } as const;

const EmailAuthSchema = z.object({
  mode: z.enum(["signin", "signup", "magic", "verify_otp", "forgot"]),
  email: z.string().trim().email().max(254),
  password: z.string().min(6).max(200).optional(),
  otpCode: z
    .string()
    .trim()
    .regex(/^\d{6,8}$/, "Enter the 6–8 digit code from your email.")
    .optional(),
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
      { error: "Please check your email, password, or verification code." },
      { status: 400, headers: NO_STORE }
    );
  }

  const { mode, email, password, otpCode, next, turnstileToken } = parsed.data;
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
  if (mode === "verify_otp" && !otpCode) {
    return NextResponse.json(
      { error: "Enter the verification code sent to your email." },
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

  if (mode === "magic") {
    const { error } = await supabase.auth.signInWithOtp({
      email,
      options: { emailRedirectTo: redirectTo },
    });
    if (error) {
      const status = error.status === 429 ? 429 : 400;
      return NextResponse.json(
        {
          error:
            error.status === 429
              ? "Too many requests. Please wait a minute before trying again."
              : "Could not send login email. Please try again shortly.",
        },
        { status, headers: NO_STORE }
      );
    }
    return maybeAttachPending(
      NextResponse.json(
        { ok: true, mode: "magic", nextPath },
        { status: 200, headers: NO_STORE }
      )
    );
  }

  if (mode === "verify_otp") {
    const { error } = await supabase.auth.verifyOtp({
      email,
      token: otpCode!,
      type: "email",
    });
    if (error) {
      const status = error.status === 429 ? 429 : 401;
      return NextResponse.json(
        { error: "Invalid or expired code. Request a new code and try again." },
        { status, headers: NO_STORE }
      );
    }
    return maybeAttachPending(
      NextResponse.json(
        { ok: true, mode: "verify_otp", hasSession: true, nextPath },
        { status: 200, headers: NO_STORE }
      )
    );
  }

  if (mode === "forgot") {
    const resetRedirect = `${canonicalOrigin}/auth/callback?next=/auth/reset-password`;
    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: resetRedirect,
    });
    if (error?.status === 429) {
      return NextResponse.json(
        { error: "Too many reset requests. Please wait a minute and try again." },
        { status: 429, headers: NO_STORE }
      );
    }
    // Always return success on non-429 to prevent email enumeration.
    return NextResponse.json(
      { ok: true, mode: "forgot" },
      { status: 200, headers: NO_STORE }
    );
  }

  if (mode === "signup") {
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
              : "Could not create account. Try signing in or using a login code.",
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
