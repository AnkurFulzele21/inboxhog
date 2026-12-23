"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, CheckCircle, EnvelopeSimple, LockKey } from "@phosphor-icons/react";
import { createSupabaseBrowserClient } from "@/lib/supabase/browser";
import { InboxHogLogo } from "@/components/landing/InboxHogLogo";

type AuthMode = "signin" | "signup" | "magic";

function getSafeNextPath(): string {
  if (typeof window === "undefined") return "/dashboard";
  const raw = new URLSearchParams(window.location.search).get("next") ?? "";
  if (
    !raw.startsWith("/") ||
    raw.startsWith("//") ||
    raw.includes("\\") ||
    /[\u0000-\u001f]/.test(raw)
  ) {
    return "/dashboard";
  }
  return raw;
}

export default function LoginPage() {
  const router = useRouter();
  const [mode, setMode] = useState<AuthMode>("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setNotice(null);
    setLoading(true);

    try {
      const supabase = createSupabaseBrowserClient();
      const nextPath = getSafeNextPath();
      const redirectTo = `${window.location.origin}/auth/callback?next=${encodeURIComponent(nextPath)}`;

      if (mode === "magic") {
        const { error: magicErr } = await supabase.auth.signInWithOtp({
          email: email.trim(),
          options: { emailRedirectTo: redirectTo },
        });
        if (magicErr) throw magicErr;
        setNotice("Check your inbox for a one-click sign-in link.");
        return;
      }

      if (mode === "signup") {
        const { data, error: signUpErr } = await supabase.auth.signUp({
          email: email.trim(),
          password,
          options: { emailRedirectTo: redirectTo },
        });
        if (signUpErr) throw signUpErr;
        if (data.session) {
          router.push(nextPath);
          router.refresh();
          return;
        }
        setNotice("Account created! Check your email to confirm and launch your workspace.");
        return;
      }

      const { error: signInErr } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password,
      });
      if (signInErr) throw signInErr;
      router.push(nextPath);
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Authentication failed.");
    } finally {
      setLoading(false);
    }
  };

  const handleGoogle = async () => {
    setError(null);
    setLoading(true);
    try {
      const supabase = createSupabaseBrowserClient();
      const nextPath = getSafeNextPath();
      const { error: oauthErr } = await supabase.auth.signInWithOAuth({
        provider: "google",
        options: {
          redirectTo: `${window.location.origin}/auth/callback?next=${encodeURIComponent(nextPath)}`,
        },
      });
      if (oauthErr) throw oauthErr;
    } catch (err) {
      setError(err instanceof Error ? err.message : "Google sign-in failed.");
      setLoading(false);
    }
  };

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-[#0B0D12] px-4 py-12 text-white">
      <Link href="/" className="mb-8 inline-flex items-center">
        <InboxHogLogo size={30} inverted wordmarkClassName="text-[1.35rem]" />
      </Link>

      <div className="w-full max-w-md rounded-2xl border border-white/10 bg-[#121620] p-7 shadow-[0_24px_70px_rgba(0,0,0,0.45)]">
        <h1 className="font-display text-2xl font-medium tracking-[-0.03em] text-white">
          {mode === "signin"
            ? "Sign in to InboxHog"
            : mode === "signup"
              ? "Create your workspace"
              : "Sign in with Magic Link"}
        </h1>
        <p className="mt-1.5 text-sm text-[#94A3B8]">
          Your Reels, Playbooks, Inbox, and Leads in one isolated workspace.
        </p>

        {/* Mode Tabs */}
        <div className="mt-5 grid grid-cols-3 gap-1 rounded-xl bg-white/5 p-1 text-xs font-medium">
          {(
            [
              { id: "signin", label: "Sign in" },
              { id: "signup", label: "Sign up" },
              { id: "magic", label: "Magic link" },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => {
                setMode(tab.id);
                setError(null);
                setNotice(null);
              }}
              className={`rounded-lg py-2 transition-colors ${
                mode === tab.id
                  ? "bg-[#1D4ED8] text-white"
                  : "text-[#CBD5E1] hover:bg-white/5"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          <div>
            <label htmlFor="auth-email" className="block text-xs font-medium text-[#CBD5E1]">
              Email address
            </label>
            <div className="mt-1.5 flex items-center gap-2 rounded-xl border border-white/10 bg-[#0B0D12] px-3.5 py-2.5 focus-within:border-[#3B82F6]">
              <EnvelopeSimple className="h-4 w-4 shrink-0 text-[#64748B]" />
              <input
                id="auth-email"
                type="email"
                required
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@domain.com"
                className="w-full bg-transparent text-sm text-white placeholder:text-[#64748B] focus:outline-none"
              />
            </div>
          </div>

          {mode !== "magic" && (
            <div>
              <label htmlFor="auth-password" className="block text-xs font-medium text-[#CBD5E1]">
                Password
              </label>
              <div className="mt-1.5 flex items-center gap-2 rounded-xl border border-white/10 bg-[#0B0D12] px-3.5 py-2.5 focus-within:border-[#3B82F6]">
                <LockKey className="h-4 w-4 shrink-0 text-[#64748B]" />
                <input
                  id="auth-password"
                  type="password"
                  required
                  minLength={6}
                  autoComplete={mode === "signup" ? "new-password" : "current-password"}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full bg-transparent text-sm text-white placeholder:text-[#64748B] focus:outline-none"
                />
              </div>
            </div>
          )}

          {error && (
            <p className="rounded-xl border border-red-500/30 bg-red-500/10 px-3.5 py-2.5 text-xs text-red-200">
              {error}
            </p>
          )}

          {notice && (
            <p className="flex items-start gap-2 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-3.5 py-2.5 text-xs text-emerald-200">
              <CheckCircle className="mt-0.5 h-4 w-4 shrink-0" weight="fill" />
              <span>{notice}</span>
            </p>
          )}

          <button
            type="submit"
            disabled={loading}
            className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#1D4ED8] px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-[#1E40AF] disabled:opacity-60"
          >
            <span>
              {loading
                ? "Working..."
                : mode === "signin"
                  ? "Sign in"
                  : mode === "signup"
                    ? "Create account"
                    : "Send magic link"}
            </span>
            <ArrowRight className="h-4 w-4" weight="bold" />
          </button>
        </form>

        <div className="my-5 flex items-center gap-3 text-xs text-[#64748B]">
          <span className="h-px flex-1 bg-white/10" />
          <span>or</span>
          <span className="h-px flex-1 bg-white/10" />
        </div>

        <button
          type="button"
          onClick={handleGoogle}
          disabled={loading}
          className="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-white/12 bg-white/5 px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-white/10 disabled:opacity-60"
        >
          Continue with Google
        </button>

        <p className="mt-5 text-center text-xs text-[#64748B]">
          By continuing you agree to our{" "}
          <Link href="/terms" className="text-[#CBD5E1] underline hover:text-white">
            Terms
          </Link>{" "}
          and{" "}
          <Link href="/privacy" className="text-[#CBD5E1] underline hover:text-white">
            Privacy Policy
          </Link>
          .
        </p>
      </div>
    </div>
  );
}
