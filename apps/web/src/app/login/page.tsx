"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import Script from "next/script";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  Eye,
  EyeSlash,
} from "@phosphor-icons/react";
import { InboxHogLogo } from "@/components/landing/InboxHogLogo";
import { StatusNotice } from "@/components/ui/status-notice";
import {
  detectOAuthOriginLabel,
  sanitizeAuthNextPath,
} from "@/lib/auth-redirect";

type AuthMode = "signin" | "signup" | "magic" | "verify_otp" | "forgot";

type TurnstileApi = {
  render: (
    container: HTMLElement,
    options: {
      sitekey: string;
      action: string;
      theme?: "light" | "dark" | "auto";
      callback: (token: string) => void;
      "expired-callback"?: () => void;
      "error-callback"?: () => void;
    }
  ) => string;
  reset: (widgetId: string) => void;
  remove?: (widgetId: string) => void;
};

declare global {
  interface Window {
    turnstile?: TurnstileApi;
  }
}

const TURNSTILE_SITE_KEY =
  process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY?.trim() ?? "";

const SAFE_ERROR_MESSAGES: Record<string, string> = {
  auth_callback_failed: "Could not complete sign-in. Please try again.",
  oauth_denied: "Sign-in was cancelled. You can try again anytime.",
  link_expired: "That link has expired or was already used. Request a new one below.",
};

function getSafeNextPath(override?: string | null): string {
  if (typeof window === "undefined") return "/subscribe";
  const sp = new URLSearchParams(window.location.search);
  const rawPlan = (sp.get("plan") ?? "").trim().toLowerCase();
  const rawCycle = (sp.get("cycle") ?? "").trim().toLowerCase();
  const qs = new URLSearchParams();
  if (rawPlan === "starter" || rawPlan === "pro" || rawPlan === "agency") {
    qs.set("plan", rawPlan);
  }
  if (rawCycle === "monthly" || rawCycle === "annually") {
    qs.set("cycle", rawCycle);
  }
  const defaultDest = qs.toString() ? `/subscribe?${qs.toString()}` : "/subscribe";
  const raw =
    override !== undefined ? (override ?? "") : (sp.get("next") ?? "");
  return sanitizeAuthNextPath(raw, window.location.origin, defaultDest);
}

function GoogleGlyph() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true" className="shrink-0">
      <path
        fill="#4285F4"
        d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17z"
      />
      <path
        fill="#34A853"
        d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24z"
      />
      <path
        fill="#FBBC05"
        d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14z"
      />
      <path
        fill="#EA4335"
        d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96z"
      />
    </svg>
  );
}

export default function LoginPage() {
  const router = useRouter();
  const [mode, setMode] = useState<AuthMode>("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [otpCode, setOtpCode] = useState("");
  const [showPw, setShowPw] = useState(false);
  const [resendCooldown, setResendCooldown] = useState(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [turnstileToken, setTurnstileToken] = useState("");
  const [oauthOriginLabel, setOauthOriginLabel] = useState<string | null>(null);
  const turnstileRef = useRef<HTMLDivElement | null>(null);
  const widgetIdRef = useRef<string | null>(null);

  useEffect(() => {
    const sp = new URLSearchParams(window.location.search);
    setOauthOriginLabel(detectOAuthOriginLabel(sp.get("next")));
    const m = sp.get("mode");
    if (m === "signup" || m === "signin" || m === "magic" || m === "forgot") {
      setMode(m);
    }
    const errParam = sp.get("error");
    if (errParam && Object.hasOwn(SAFE_ERROR_MESSAGES, errParam)) {
      setError(SAFE_ERROR_MESSAGES[errParam]);
    }
    // Clean up ugly OAuth error fragments like `#error=access_denied&sb=` from address bar.
    if (window.location.hash && window.location.hash.includes("error=")) {
      window.history.replaceState(
        null,
        "",
        `${window.location.pathname}${window.location.search}`
      );
    }
  }, []);

  useEffect(() => {
    if (resendCooldown <= 0) return;
    const t = setTimeout(() => setResendCooldown((c) => c - 1), 1000);
    return () => clearTimeout(t);
  }, [resendCooldown]);

  const renderTurnstile = useCallback(() => {
    if (
      !TURNSTILE_SITE_KEY ||
      !turnstileRef.current ||
      widgetIdRef.current !== null ||
      !window.turnstile
    ) {
      return;
    }
    widgetIdRef.current = window.turnstile.render(turnstileRef.current, {
      sitekey: TURNSTILE_SITE_KEY,
      action: "auth",
      theme: "light",
      callback: (token: string) => setTurnstileToken(token),
      "expired-callback": () => setTurnstileToken(""),
      "error-callback": () => setTurnstileToken(""),
    });
  }, []);

  useEffect(() => {
    renderTurnstile();
    return () => {
      if (widgetIdRef.current !== null && window.turnstile?.remove) {
        window.turnstile.remove(widgetIdRef.current);
      }
      widgetIdRef.current = null;
    };
  }, [renderTurnstile]);

  const resetTurnstile = () => {
    if (widgetIdRef.current !== null && window.turnstile) {
      window.turnstile.reset(widgetIdRef.current);
      setTurnstileToken("");
    }
  };

  const switchMode = (next: AuthMode) => {
    setMode(next);
    setError(null);
    setNotice(null);
    setConfirmPassword("");
    if (next !== "verify_otp") setOtpCode("");
  };

  const submitAuth = async (submitMode: AuthMode) => {
    setError(null);
    setNotice(null);

    if (submitMode === "signup") {
      if (password.length < 8) {
        setError("Password must be at least 8 characters.");
        return;
      }
      if (password !== confirmPassword) {
        setError("Passwords do not match.");
        return;
      }
    }

    if (TURNSTILE_SITE_KEY && !turnstileToken) {
      setError("Please complete the human verification check first.");
      return;
    }

    setLoading(true);
    try {
      const nextPath = getSafeNextPath();
      const res = await fetch("/api/auth/email", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode: submitMode,
          email: email.trim(),
          ...(submitMode === "signin" || submitMode === "signup"
            ? { password }
            : {}),
          ...(submitMode === "verify_otp" ? { otpCode: otpCode.trim() } : {}),
          next: nextPath,
          turnstileToken,
        }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        hasSession?: boolean;
        nextPath?: string;
        error?: string;
      };
      if (!res.ok || !data.ok) {
        throw new Error(data.error || "Authentication failed.");
      }

      if (submitMode === "magic") {
        setMode("verify_otp");
        setResendCooldown(60);
        setNotice("We sent a sign-in link and code to your email. Enter the code below or click the link.");
        return;
      }

      if (submitMode === "forgot") {
        setNotice("If an account exists for that email, a password reset link is on its way.");
        return;
      }

      if (submitMode === "signup") {
        if (data.hasSession) {
          const safeDest = data.nextPath ? getSafeNextPath(data.nextPath) : nextPath;
          router.push(safeDest);
          router.refresh();
          return;
        }
        setNotice("Account created! Check your email to confirm and launch your workspace.");
        return;
      }

      const safeDest = data.nextPath ? getSafeNextPath(data.nextPath) : nextPath;
      router.push(safeDest);
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Authentication failed.");
    } finally {
      resetTurnstile();
      setLoading(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void submitAuth(mode);
  };

  const handleGoogle = () => {
    setError(null);
    setNotice(null);
    setLoading(true);
    const nextPath = getSafeNextPath();
    window.location.href = `/api/auth/google/start?next=${encodeURIComponent(nextPath)}`;
  };

  const isSignInTab = mode === "signin" || mode === "magic" || mode === "verify_otp";

  const heading =
    mode === "signup"
      ? "Create your account"
      : mode === "forgot"
        ? "Reset your password"
        : mode === "verify_otp"
          ? "Check your inbox"
          : "Log in to InboxHog";

  const submitLabel =
    loading
      ? "Working…"
      : mode === "signup"
        ? "Create account"
        : mode === "forgot"
          ? "Send reset link"
          : mode === "magic"
            ? "Send login code & link"
            : mode === "verify_otp"
              ? "Verify code & sign in"
              : "Sign in";

  return (
    <div className="grid min-h-screen grid-cols-1 bg-white text-[#0B0D12] lg:grid-cols-[minmax(0,1fr)_minmax(0,1.08fr)]">
      {TURNSTILE_SITE_KEY ? (
        <Script
          src="https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit"
          strategy="afterInteractive"
          onReady={renderTurnstile}
          onError={() =>
            setError(
              "Human verification widget failed to load. Disable content blockers and refresh."
            )
          }
        />
      ) : null}

      {/* Left Column — Clean Auth Form */}
      <div className="flex min-h-screen flex-col justify-between px-6 py-7 sm:px-10">
        <div>
          <Link
            href="/"
            className="inline-flex items-center rounded-lg focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#1D4ED8]"
          >
            <InboxHogLogo size={26} wordmarkClassName="text-[1.15rem]" />
          </Link>
        </div>

        <div className="mx-auto w-full max-w-[380px] py-10">
          {oauthOriginLabel ? (
            <div className="mb-4 text-center">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-[#BFDBFE] bg-[#EFF6FF] px-3 py-1 text-xs font-semibold text-[#1D4ED8]">
                Connecting {oauthOriginLabel}
              </span>
              <p className="mt-1.5 text-xs text-[#667085]">
                Sign in and you&apos;ll go right back to finish connecting.
              </p>
            </div>
          ) : null}
          <h1 className="font-editorial-serif text-center text-[2.35rem] font-normal leading-[1.1] tracking-[-0.02em] text-[#0B0D12]">
            {heading}
          </h1>

          {/* Top Sign In / Create Account Toggle */}
          {mode !== "forgot" ? (
            <div
              role="tablist"
              aria-label="Authentication mode"
              className="mt-6 grid grid-cols-2 rounded-xl border border-[#E4E7EC] bg-[#F5F6F8] p-1 text-xs font-semibold"
            >
              <button
                type="button"
                role="tab"
                aria-selected={isSignInTab}
                onClick={() => switchMode("signin")}
                className={`rounded-lg py-2 transition-all ${
                  isSignInTab
                    ? "bg-white text-[#0B0D12] shadow-[0_1px_2px_rgba(11,13,18,0.08)]"
                    : "text-[#667085] hover:text-[#0B0D12]"
                }`}
              >
                Sign in
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={mode === "signup"}
                onClick={() => switchMode("signup")}
                className={`rounded-lg py-2 transition-all ${
                  mode === "signup"
                    ? "bg-white text-[#0B0D12] shadow-[0_1px_2px_rgba(11,13,18,0.08)]"
                    : "text-[#667085] hover:text-[#0B0D12]"
                }`}
              >
                Create account
              </button>
            </div>
          ) : null}

          {/* Primary Google Button */}
          {mode !== "forgot" && mode !== "verify_otp" ? (
            <>
              <button
                type="button"
                onClick={handleGoogle}
                disabled={loading}
                className="mt-5 inline-flex h-11 w-full items-center justify-center gap-2.5 rounded-xl border border-[#D0D5DD] bg-white px-4 text-sm font-medium text-[#0B0D12] shadow-[0_1px_2px_rgba(16,24,40,0.04)] transition-colors hover:bg-[#F8F9FB] disabled:opacity-60"
              >
                <GoogleGlyph />
                <span>Continue with Google</span>
              </button>

              <div className="my-5 flex items-center gap-3 text-xs text-[#667085]">
                <span className="h-px flex-1 bg-[#E4E7EC]" />
                <span>or</span>
                <span className="h-px flex-1 bg-[#E4E7EC]" />
              </div>
            </>
          ) : null}

          {/* Sign-in Method Switch (Password vs Email Code) */}
          {mode === "signin" || mode === "magic" ? (
            <div className="mb-3.5 flex items-center justify-center gap-4 text-xs">
              <button
                type="button"
                aria-pressed={mode === "signin"}
                onClick={() => switchMode("signin")}
                className={`pb-0.5 font-medium transition-colors ${
                  mode === "signin"
                    ? "border-b-2 border-[#1D4ED8] text-[#0B0D12]"
                    : "text-[#667085] hover:text-[#0B0D12]"
                }`}
              >
                Password
              </button>
              <button
                type="button"
                aria-pressed={mode === "magic"}
                onClick={() => switchMode("magic")}
                className={`pb-0.5 font-medium transition-colors ${
                  mode === "magic"
                    ? "border-b-2 border-[#1D4ED8] text-[#0B0D12]"
                    : "text-[#667085] hover:text-[#0B0D12]"
                }`}
              >
                Email code / link
              </button>
            </div>
          ) : null}

          <form onSubmit={handleSubmit} className="mt-3 space-y-3">
            <div>
              <label htmlFor="auth-email" className="sr-only">
                Email address
              </label>
              <input
                id="auth-email"
                type="email"
                required
                autoComplete="email"
                readOnly={mode === "verify_otp"}
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="Work email"
                className="h-11 w-full rounded-xl border border-[#D0D5DD] bg-[#F8F9FB] px-3.5 text-base text-[#0B0D12] placeholder:text-[#667085] transition-colors read-only:opacity-75 focus:border-[#1D4ED8] focus:bg-white focus:outline-none sm:text-sm"
              />
            </div>

            {mode === "signin" || mode === "signup" ? (
              <div>
                <div className="relative">
                  <label htmlFor="auth-password" className="sr-only">
                    Password
                  </label>
                  <input
                    id="auth-password"
                    type={showPw ? "text" : "password"}
                    required
                    minLength={mode === "signup" ? 8 : 6}
                    maxLength={200}
                    autoComplete={
                      mode === "signup" ? "new-password" : "current-password"
                    }
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder={
                      mode === "signup"
                        ? "Password (min 8 characters)"
                        : "Password"
                    }
                    className="h-11 w-full rounded-xl border border-[#D0D5DD] bg-[#F8F9FB] px-3.5 pr-10 text-base text-[#0B0D12] placeholder:text-[#667085] transition-colors focus:border-[#1D4ED8] focus:bg-white focus:outline-none sm:text-sm"
                  />
                  <button
                    type="button"
                    aria-label={showPw ? "Hide password" : "Show password"}
                    aria-pressed={showPw}
                    onClick={() => setShowPw((v) => !v)}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-lg p-1 text-[#667085] hover:text-[#0B0D12] focus-visible:outline-2 focus-visible:outline-[#1D4ED8]"
                  >
                    {showPw ? (
                      <EyeSlash className="h-4 w-4" />
                    ) : (
                      <Eye className="h-4 w-4" />
                    )}
                  </button>
                </div>

                {mode === "signin" ? (
                  <div className="mt-1.5 flex justify-end">
                    <button
                      type="button"
                      onClick={() => switchMode("forgot")}
                      className="text-xs font-medium text-[#1D4ED8] hover:underline"
                    >
                      Forgot password?
                    </button>
                  </div>
                ) : null}
              </div>
            ) : null}

            {mode === "signup" ? (
              <div>
                <label htmlFor="auth-confirm-password" className="sr-only">
                  Confirm password
                </label>
                <input
                  id="auth-confirm-password"
                  type={showPw ? "text" : "password"}
                  required
                  minLength={8}
                  maxLength={200}
                  autoComplete="new-password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Confirm password"
                  className="h-11 w-full rounded-xl border border-[#D0D5DD] bg-[#F8F9FB] px-3.5 text-base text-[#0B0D12] placeholder:text-[#667085] transition-colors focus:border-[#1D4ED8] focus:bg-white focus:outline-none sm:text-sm"
                />
              </div>
            ) : null}

            {mode === "verify_otp" ? (
              <div>
                <label
                  htmlFor="auth-otp-code"
                  className="mb-1.5 block text-xs font-medium text-[#344054]"
                >
                  Verification code (6–8 digits)
                </label>
                <input
                  id="auth-otp-code"
                  type="text"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  pattern="\d{6,8}"
                  required
                  maxLength={8}
                  value={otpCode}
                  onChange={(e) =>
                    setOtpCode(e.target.value.replace(/\D/g, "").slice(0, 8))
                  }
                  placeholder="123456"
                  className="h-11 w-full rounded-xl border border-[#D0D5DD] bg-[#F8F9FB] px-3.5 text-center font-mono text-base tracking-[0.25em] text-[#0B0D12] placeholder:text-[#98A2B3] focus:border-[#1D4ED8] focus:bg-white focus:outline-none"
                />
              </div>
            ) : null}

            {error ? (
              <StatusNotice
                tone="error"
                message={error}
                onDismiss={() => setError(null)}
              />
            ) : null}

            {notice ? (
              <StatusNotice
                tone="success"
                message={notice}
                onDismiss={() => setNotice(null)}
              />
            ) : null}

            {TURNSTILE_SITE_KEY ? (
              <div className="flex justify-center pt-1">
                <div ref={turnstileRef} />
              </div>
            ) : null}

            <button
              type="submit"
              disabled={
                loading || (Boolean(TURNSTILE_SITE_KEY) && !turnstileToken)
              }
              className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-[#1D4ED8] px-4 text-sm font-semibold text-white shadow-[0_6px_18px_rgba(29,78,216,0.22)] transition-colors hover:bg-[#1E40AF] active:scale-[0.99] disabled:opacity-60"
            >
              <span>{submitLabel}</span>
              <ArrowRight className="h-4 w-4" weight="bold" />
            </button>
          </form>

          {/* Secondary Links */}
          <div className="mt-5 flex flex-wrap items-center justify-center gap-x-4 gap-y-2 text-xs text-[#667085]">
            {mode === "verify_otp" ? (
              <>
                <button
                  type="button"
                  disabled={loading || resendCooldown > 0}
                  onClick={() => void submitAuth("magic")}
                  className="font-medium text-[#1D4ED8] hover:underline disabled:text-[#98A2B3] disabled:no-underline"
                >
                  {resendCooldown > 0
                    ? `Resend code in ${resendCooldown}s`
                    : "Resend code"}
                </button>
                <span aria-hidden="true" className="text-[#D0D5DD]">
                  ·
                </span>
                <button
                  type="button"
                  onClick={() => switchMode("magic")}
                  className="hover:text-[#0B0D12] hover:underline"
                >
                  Use another email
                </button>
              </>
            ) : mode === "forgot" ? (
              <button
                type="button"
                onClick={() => switchMode("signin")}
                className="font-medium text-[#1D4ED8] hover:underline"
              >
                ← Back to sign in
              </button>
            ) : null}
          </div>
        </div>

        {/* Footer Legal Links */}
        <p className="text-center text-xs text-[#667085]">
          By continuing you agree to our{" "}
          <Link href="/terms" className="underline hover:text-[#0B0D12]">
            Terms
          </Link>{" "}
          and{" "}
          <Link href="/privacy" className="underline hover:text-[#0B0D12]">
            Privacy Policy
          </Link>
          .
        </p>
      </div>

      {/* Right Column — Editorial Pitch & Uplifted Real Dashboard Preview */}
      <div className="relative hidden flex-col justify-between overflow-hidden border-l border-[#E4E7EC] bg-gradient-to-b from-[#F4F8FF] via-[#EDF4FF] to-[#E3EEFF] pl-12 pt-12 lg:flex xl:pl-16 xl:pt-14">
        <div className="max-w-md pr-10">
          <h2 className="font-editorial-serif text-[2.5rem] font-normal leading-[1.08] tracking-[-0.02em] text-[#0B0D12] xl:text-[2.85rem]">
            Turn every Reel into closed DM leads
          </h2>
          <p className="mt-3.5 text-sm leading-relaxed text-[#475569]">
            Schedule Reels, automate Comment-to-DM flows, and capture leads around the clock — from Web Studio or your AI agent.
          </p>
        </div>

        {/* Uplifted Real Dashboard Window matching reference curve & drop shadow */}
        <div className="relative mt-8 flex-1">
          <div className="-mr-28 h-full min-h-[470px] overflow-hidden rounded-tl-[26px] border-l border-t border-white/95 bg-white ring-1 ring-[#0B132B]/[0.08] shadow-[-24px_28px_72px_-16px_rgba(11,19,43,0.24),-6px_12px_28px_-10px_rgba(29,78,216,0.16)] xl:-mr-36">
            <img
              src="/images/screens/home-hd.webp"
              alt="InboxHog live dashboard overview"
              className="h-full w-full select-none object-cover object-left-top"
            />
          </div>

          <div className="absolute bottom-6 left-4 flex items-center gap-2.5 rounded-full border border-[#E4E7EC] bg-white px-3.5 py-2 shadow-[0_12px_32px_rgba(11,19,43,0.16)]">
            <img
              src="/logos/instagram.webp"
              alt="Instagram"
              className="h-5 w-5 shrink-0 rounded-md object-cover"
            />
            <span className="text-xs font-medium text-[#0B0D12]">
              New hot lead captured
            </span>
            <span className="font-mono text-[0.68rem] text-[#667085]">just now</span>
          </div>
        </div>
      </div>
    </div>
  );
}
