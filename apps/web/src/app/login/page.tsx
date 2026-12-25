"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import Script from "next/script";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  ChatCircleDots,
  Eye,
  EyeSlash,
  FilmSlate,
  House,
  Key,
  Robot,
  UserPlus,
  Users,
} from "@phosphor-icons/react";
import { InboxHogLogo } from "@/components/landing/InboxHogLogo";
import { StatusNotice } from "@/components/ui/status-notice";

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
  if (
    !raw ||
    raw.length > 500 ||
    !raw.startsWith("/") ||
    raw.startsWith("//") ||
    raw.includes("\\") ||
    /[\u0000-\u001f]/.test(raw)
  ) {
    return defaultDest;
  }
  try {
    const resolved = new URL(raw, window.location.origin);
    if (resolved.origin !== window.location.origin) return defaultDest;
    return `${resolved.pathname}${resolved.search}${resolved.hash}`;
  } catch {
    return defaultDest;
  }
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
  const turnstileRef = useRef<HTMLDivElement | null>(null);
  const widgetIdRef = useRef<string | null>(null);

  useEffect(() => {
    const sp = new URLSearchParams(window.location.search);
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

      {/* Right Column — Editorial Pitch & Cropped Dashboard Preview */}
      <div className="relative hidden flex-col justify-between overflow-hidden border-l border-[#E4E7EC] bg-gradient-to-b from-[#F4F8FF] via-[#EDF4FF] to-[#E3EEFF] pl-12 pt-12 lg:flex xl:pl-16 xl:pt-14">
        <div className="max-w-md pr-10">
          <h2 className="font-editorial-serif text-[2.5rem] font-normal leading-[1.08] tracking-[-0.02em] text-[#0B0D12] xl:text-[2.85rem]">
            Turn every Reel into closed DM leads
          </h2>
          <p className="mt-3.5 text-sm leading-relaxed text-[#475569]">
            Schedule Reels, auto-DM every comment, and qualify leads with AI — or let your coding agent run everything via CLI &amp; MCP.
          </p>
        </div>

        {/* Cropped Elevated Dashboard Mockup */}
        <div className="relative mt-10 flex-1 overflow-hidden">
          <div className="h-full min-h-[440px] rounded-tl-2xl border-l border-t border-[#D8E2F0] bg-white shadow-[0_24px_64px_rgba(29,78,216,0.08)]">
            <div className="grid h-full grid-cols-[180px_minmax(0,1fr)]">
              <div className="border-r border-[#E4E7EC] bg-[#F8F9FB] p-4">
                <InboxHogLogo size={20} wordmarkClassName="text-sm" />
                <div className="mt-6 space-y-1 text-xs font-medium">
                  {[
                    { label: "Overview", icon: House, active: true },
                    { label: "Automations", icon: FilmSlate, active: false },
                    { label: "Inbox", icon: ChatCircleDots, active: false },
                    { label: "Leads", icon: Users, active: false },
                    { label: "Agent Connect", icon: Robot, active: false },
                    { label: "API keys", icon: Key, active: false },
                  ].map((item) => {
                    const Icon = item.icon;
                    return (
                      <div
                        key={item.label}
                        className={`flex items-center gap-2 rounded-lg px-2.5 py-2 ${
                          item.active
                            ? "bg-[#EFF6FF] text-[#1D4ED8]"
                            : "text-[#525866]"
                        }`}
                      >
                        <Icon
                          className="h-4 w-4 shrink-0"
                          weight={item.active ? "fill" : "regular"}
                        />
                        <span>{item.label}</span>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="p-6">
                <div className="flex items-center gap-2.5">
                  <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#1D4ED8] text-[0.7rem] font-semibold text-white">
                    IH
                  </span>
                  <span className="text-sm font-semibold text-[#0B0D12]">
                    Creator Studio
                  </span>
                </div>

                <div className="mt-5 grid grid-cols-3 gap-4 border-y border-[#EAECF0] py-4">
                  {[
                    { label: "DMs sent", value: "14.2K", delta: "+18%" },
                    { label: "Reply rate", value: "48.6%", delta: "+4.2%" },
                    { label: "Emails captured", value: "1,304", delta: "+12%" },
                  ].map((kpi) => (
                    <div key={kpi.label}>
                      <p className="text-[0.68rem] text-[#667085]">{kpi.label}</p>
                      <p className="mt-1 font-mono text-lg font-semibold text-[#0B0D12] tabular-nums">
                        {kpi.value}
                      </p>
                      <p className="font-mono text-[0.65rem] font-medium text-[#1D4ED8]">
                        {kpi.delta}
                      </p>
                    </div>
                  ))}
                </div>

                <div className="mt-5">
                  <span className="text-xs font-medium text-[#667085]">
                    Captured leads
                  </span>
                  <div className="mt-1 flex items-baseline gap-2">
                    <span className="font-mono text-2xl font-semibold text-[#0B0D12] tabular-nums">
                      15,541
                    </span>
                    <span className="font-mono text-[0.68rem] font-medium text-[#1D4ED8]">
                      +1,304 in 30 days
                    </span>
                  </div>
                  <svg
                    viewBox="0 0 380 86"
                    className="mt-3 h-20 w-full"
                    aria-hidden="true"
                  >
                    <defs>
                      <linearGradient id="leadArea" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="#1D4ED8" stopOpacity="0.18" />
                        <stop offset="100%" stopColor="#1D4ED8" stopOpacity="0" />
                      </linearGradient>
                    </defs>
                    <path
                      d="M0 72 L45 64 L95 60 L145 50 L195 44 L245 36 L295 26 L340 20 L380 12 L380 86 L0 86 Z"
                      fill="url(#leadArea)"
                    />
                    <path
                      d="M0 72 L45 64 L95 60 L145 50 L195 44 L245 36 L295 26 L340 20 L380 12"
                      fill="none"
                      stroke="#1D4ED8"
                      strokeWidth="2.2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </svg>
                </div>

                <div className="mt-4">
                  <div className="flex items-center justify-between border-b border-[#EAECF0] pb-2 text-[0.68rem] font-semibold text-[#667085]">
                    <span>Active Automations</span>
                    <span>DMs · Leads</span>
                  </div>
                  <div className="divide-y divide-[#F2F4F7] text-xs">
                    {[
                      { name: 'Keyword "GUIDE" — Free SaaS Automation', stats: "4,920 · 612", color: "bg-[#1D4ED8]" },
                      { name: 'Keyword "TEMPLATE" — n8n Automation', stats: "2,180 · 348", color: "bg-[#0B0D12]" },
                      { name: 'Keyword "MCP" — Agent Quickstart', stats: "1,405 · 219", color: "bg-[#667085]" },
                    ].map((row) => (
                      <div key={row.name} className="flex items-center justify-between py-2.5">
                        <span className="flex items-center gap-2 truncate pr-3 font-medium text-[#0B0D12]">
                          <span className={`h-2 w-2 shrink-0 rounded-full ${row.color}`} />
                          <span className="truncate">{row.name}</span>
                        </span>
                        <span className="shrink-0 font-mono text-[0.7rem] text-[#525866] tabular-nums">
                          {row.stats}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </div>

          <div className="absolute bottom-6 left-4 flex items-center gap-2.5 rounded-full border border-[#E4E7EC] bg-white px-3.5 py-2 shadow-[0_10px_28px_rgba(16,24,40,0.12)]">
            <span className="flex h-6 w-6 items-center justify-center rounded-full bg-[#EFF6FF] text-[#1D4ED8]">
              <UserPlus className="h-3.5 w-3.5" weight="fill" />
            </span>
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
