"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  CheckCircle,
  Eye,
  EyeSlash,
  WarningCircle,
} from "@phosphor-icons/react";
import { createSupabaseBrowserClient } from "@/lib/supabase/browser";
import { InboxHogLogo } from "@/components/landing/InboxHogLogo";

export default function ResetPasswordPage() {
  const router = useRouter();
  const [checking, setChecking] = useState(true);
  const [hasSession, setHasSession] = useState(false);
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [showPw, setShowPw] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const redirectTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (redirectTimerRef.current) clearTimeout(redirectTimerRef.current);
    };
  }, []);

  useEffect(() => {
    let active = true;
    const supabase = createSupabaseBrowserClient();
    supabase.auth
      .getUser()
      .then(({ data }) => {
        if (!active) return;
        setHasSession(Boolean(data.user));
      })
      .catch(() => {
        if (!active) return;
        setHasSession(false);
      })
      .finally(() => {
        if (active) setChecking(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (password.length < 8) {
      setError("Password must be at least 8 characters.");
      return;
    }
    if (password !== confirm) {
      setError("Passwords do not match.");
      return;
    }
    setSaving(true);
    try {
      const res = await fetch("/api/auth/reset-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        error?: string;
      };
      if (!res.ok || !data.ok) {
        throw new Error(data.error || "Could not update password.");
      }
      setDone(true);
      redirectTimerRef.current = setTimeout(() => {
        router.push("/dashboard");
        router.refresh();
      }, 1200);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not update password.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="flex min-h-screen flex-col justify-between bg-white px-6 py-7 text-[#0B0D12] sm:px-10">
      <div>
        <Link
          href="/"
          className="inline-flex items-center rounded-lg focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#1D4ED8]"
        >
          <InboxHogLogo size={26} wordmarkClassName="text-[1.15rem]" />
        </Link>
      </div>

      <main className="mx-auto w-full max-w-[380px] py-12">
        <h1 className="font-editorial-serif text-center text-[2.25rem] font-normal leading-[1.1] tracking-[-0.02em] text-[#0B0D12]">
          Set a new password
        </h1>
        <p className="mt-2.5 text-center text-sm text-[#525866]">
          Choose a strong password (at least 8 characters) for your InboxHog workspace.
        </p>

        {checking ? (
          <div className="mt-8 rounded-2xl border border-[#E4E7EC] bg-[#FAFAFB] px-4 py-6 text-center text-xs text-[#667085]">
            Verifying your reset session…
          </div>
        ) : !hasSession ? (
          <div className="mt-8 space-y-4 rounded-2xl border border-[#E4E7EC] bg-[#FAFAFB] p-5 text-center">
            <p className="text-sm font-medium text-[#0B0D12]">
              Reset link expired or missing
            </p>
            <p className="text-xs text-[#525866]">
              Request a fresh password reset email and open it in this browser.
            </p>
            <Link
              href="/login?mode=forgot"
              className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-xl bg-[#1D4ED8] px-4 text-sm font-semibold text-white hover:bg-[#1E40AF]"
            >
              Request new reset link
              <ArrowRight className="h-4 w-4" weight="bold" />
            </Link>
          </div>
        ) : done ? (
          <div
            role="status"
            className="mt-8 flex items-start gap-2.5 rounded-2xl border border-[#DBEAFE] bg-[#EFF6FF] p-4 text-sm text-[#1E40AF]"
          >
            <CheckCircle
              className="mt-0.5 h-5 w-5 shrink-0 text-[#1D4ED8]"
              weight="fill"
            />
            <span>Password updated. Redirecting to your dashboard…</span>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="mt-7 space-y-3.5">
            <div>
              <label
                htmlFor="new-password"
                className="mb-1.5 block text-xs font-medium text-[#344054]"
              >
                New password
              </label>
              <div className="relative">
                <input
                  id="new-password"
                  type={showPw ? "text" : "password"}
                  required
                  minLength={8}
                  maxLength={200}
                  autoComplete="new-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="At least 8 characters"
                  className="h-11 w-full rounded-xl border border-[#D0D5DD] bg-[#F8F9FB] px-3.5 pr-10 text-base text-[#0B0D12] placeholder:text-[#667085] focus:border-[#1D4ED8] focus:bg-white focus:outline-none sm:text-sm"
                />
                <button
                  type="button"
                  aria-label={showPw ? "Hide password" : "Show password"}
                  aria-pressed={showPw}
                  onClick={() => setShowPw((v) => !v)}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-lg p-1 text-[#667085] hover:text-[#0B0D12] focus-visible:outline-2 focus-visible:outline-[#1D4ED8]"
                >
                  {showPw ? <EyeSlash className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>

            <div>
              <label
                htmlFor="confirm-password"
                className="mb-1.5 block text-xs font-medium text-[#344054]"
              >
                Confirm password
              </label>
              <input
                id="confirm-password"
                type={showPw ? "text" : "password"}
                required
                minLength={8}
                maxLength={200}
                autoComplete="new-password"
                value={confirm}
                onChange={(e) => setConfirm(e.target.value)}
                placeholder="Re-enter your password"
                className="h-11 w-full rounded-xl border border-[#D0D5DD] bg-[#F8F9FB] px-3.5 text-base text-[#0B0D12] placeholder:text-[#667085] focus:border-[#1D4ED8] focus:bg-white focus:outline-none sm:text-sm"
              />
            </div>

            {error ? (
              <div
                role="alert"
                className="flex items-start gap-2 rounded-xl border border-[#FEE4E2] bg-[#FEF3F2] px-3.5 py-2.5 text-xs text-[#B42318]"
              >
                <WarningCircle
                  className="mt-0.5 h-4 w-4 shrink-0 text-[#B42318]"
                  weight="fill"
                />
                <span>{error}</span>
              </div>
            ) : null}

            <button
              type="submit"
              disabled={saving}
              className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-[#1D4ED8] px-4 text-sm font-semibold text-white shadow-[0_6px_18px_rgba(29,78,216,0.22)] transition-colors hover:bg-[#1E40AF] disabled:opacity-60"
            >
              <span>{saving ? "Saving…" : "Update password"}</span>
              <ArrowRight className="h-4 w-4" weight="bold" />
            </button>
          </form>
        )}
      </main>

      <p className="text-center text-xs text-[#667085]">
        <Link href="/login" className="hover:text-[#0B0D12] hover:underline">
          Back to sign in
        </Link>
      </p>
    </div>
  );
}
