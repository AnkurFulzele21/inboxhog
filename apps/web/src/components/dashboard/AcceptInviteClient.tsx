"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, CheckCircle, WarningCircle } from "@phosphor-icons/react";

export function AcceptInviteClient({
  token,
  workspaceName,
}: {
  token: string;
  workspaceName: string;
}) {
  const router = useRouter();
  const [joining, setJoining] = useState(false);
  const [joined, setJoined] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleJoin = async () => {
    setError(null);
    setJoining(true);
    try {
      const res = await fetch("/api/settings/team/accept", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token }),
      });
      const json = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) {
        throw new Error(json.error || "Could not join workspace.");
      }
      setJoined(true);
      router.push("/dashboard");
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not join workspace.");
      setJoining(false);
    }
  };

  return (
    <div className="space-y-3">
      {error && (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-xl border border-[#FECDCA] bg-[#FEF3F2] px-3.5 py-2.5 text-left text-xs text-[#B42318]"
        >
          <WarningCircle className="mt-0.5 h-4 w-4 shrink-0" weight="fill" />
          <span>{error}</span>
        </div>
      )}

      {joined ? (
        <div className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-full bg-[#EFF6FF] px-5 text-sm font-semibold text-[#1D4ED8]">
          <CheckCircle className="h-4.5 w-4.5" weight="fill" />
          Joined {workspaceName} · Redirecting…
        </div>
      ) : (
        <button
          type="button"
          disabled={joining}
          onClick={() => void handleJoin()}
          className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-full bg-[#1D4ED8] px-5 text-sm font-semibold text-white shadow-[0_10px_24px_-8px_rgba(29,78,216,0.45)] transition-all duration-150 hover:bg-[#1E40AF] active:scale-[0.98] disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1D4ED8]"
        >
          <span>{joining ? "Joining workspace…" : `Join ${workspaceName}`}</span>
          {!joining && <ArrowRight className="h-4 w-4" weight="bold" />}
        </button>
      )}
    </div>
  );
}
