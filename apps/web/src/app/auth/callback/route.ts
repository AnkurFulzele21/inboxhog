import { NextRequest, NextResponse } from "next/server";
import type { EmailOtpType } from "@supabase/supabase-js";
import { sanitizeAuthNextPath } from "@inboxhog/shared";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getCanonicalAppUrl } from "@/lib/qstash";
import { sendFounderWelcomeEmail } from "@/lib/email";
import {
  OAUTH_PENDING_COOKIE_NAME,
  verifyPendingOAuthCookie,
} from "@/lib/oauth-pending";

const NO_STORE = { "Cache-Control": "no-store" } as const;

const ALLOWED_OTP_TYPES = new Set<EmailOtpType>([
  "email",
  "recovery",
  "signup",
  "magiclink",
  "email_change",
]);

function redirectWithNoStore(url: string): NextResponse {
  const res = NextResponse.redirect(url);
  res.headers.set("Cache-Control", NO_STORE["Cache-Control"]);
  res.headers.set("Referrer-Policy", "no-referrer");
  return res;
}

export async function GET(request: NextRequest) {
  const { searchParams } = request.nextUrl;
  const canonicalOrigin = getCanonicalAppUrl(request.nextUrl.origin);

  const errorCode = searchParams.get("error");
  if (errorCode) {
    const mapped =
      errorCode === "access_denied"
        ? "oauth_denied"
        : errorCode === "otp_expired"
          ? "link_expired"
          : "auth_callback_failed";
    return redirectWithNoStore(`${canonicalOrigin}/login?error=${mapped}`);
  }

  const code = searchParams.get("code");
  const tokenHash = searchParams.get("token_hash");
  const typeParam = searchParams.get("type") as EmailOtpType | null;
  let nextPath = sanitizeAuthNextPath(
    searchParams.get("next"),
    canonicalOrigin,
    "/dashboard"
  );
  if (nextPath === "/dashboard") {
    const encryptionKey = process.env.TOKEN_ENCRYPTION_KEY?.trim() ?? "";
    const pendingOAuth = verifyPendingOAuthCookie(
      request.cookies.get(OAUTH_PENDING_COOKIE_NAME)?.value,
      encryptionKey
    );
    if (pendingOAuth) nextPath = pendingOAuth;
  }

  if (code) {
    try {
      const supabase = await createSupabaseServerClient();
      const { error } = await supabase.auth.exchangeCodeForSession(code);
      if (!error) {
        return redirectWithNoStore(`${canonicalOrigin}${nextPath}`);
      }
      return redirectWithNoStore(`${canonicalOrigin}/login?error=link_expired`);
    } catch {
      return redirectWithNoStore(`${canonicalOrigin}/login?error=auth_callback_failed`);
    }
  }

  if (tokenHash && typeParam && ALLOWED_OTP_TYPES.has(typeParam)) {
    try {
      const supabase = await createSupabaseServerClient();
      const { data, error } = await supabase.auth.verifyOtp({
        token_hash: tokenHash,
        type: typeParam,
      });
      if (!error) {
        if (typeParam === "signup" && data.user?.email) {
          void sendFounderWelcomeEmail({ to: data.user.email, trigger: "signup" });
        }
        const dest = typeParam === "recovery" ? "/auth/reset-password" : nextPath;
        return redirectWithNoStore(`${canonicalOrigin}${dest}`);
      }
      return redirectWithNoStore(`${canonicalOrigin}/login?error=link_expired`);
    } catch {
      return redirectWithNoStore(`${canonicalOrigin}/login?error=auth_callback_failed`);
    }
  }

  return redirectWithNoStore(`${canonicalOrigin}/login?error=auth_callback_failed`);
}
