"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowSquareOut,
  ArrowsClockwise,
  Check,
  Copy,
  Lightning,
} from "@phosphor-icons/react";
import { DialogModal } from "@/components/ui/dialog-modal";
import { notifyDashboard } from "./DashboardNotifications";
import { cn } from "@/lib/utils";

export function TestAutomationModal({
  open,
  onClose,
  primaryHandle,
  playbookName,
  keyword,
}: {
  open: boolean;
  onClose: () => void;
  primaryHandle: string | null;
  playbookName: string | null;
  keyword: string | null;
}) {
  const router = useRouter();
  const [copied, setCopied] = useState(false);
  const [checking, setChecking] = useState(false);

  const cleanHandle = primaryHandle?.replace(/^@+/, "").trim() || "";
  const testKeyword = keyword?.trim() || "GUIDE";

  const copyKeyword = async () => {
    try {
      await navigator.clipboard.writeText(testKeyword);
      setCopied(true);
      notifyDashboard({ message: `Copied "${testKeyword}" — comment it on your Reel!`, tone: "success" });
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      notifyDashboard({ message: "Copy failed — copy the keyword manually.", tone: "error" });
    }
  };

  const handleCheck = () => {
    setChecking(true);
    router.refresh();
    window.setTimeout(() => {
      setChecking(false);
      notifyDashboard({
        message: "Refreshed live metrics. Open Inbox to inspect incoming DM threads.",
        tone: "info",
      });
    }, 650);
  };

  return (
    <DialogModal
      open={open}
      onClose={onClose}
      title="Test my automation in 5 seconds"
      subtitle="Comment your trigger keyword on any Reel to watch InboxHog reply and open a live DM thread."
      maxWidthClass="max-w-lg"
    >
      {!playbookName ? (
        <div className="space-y-4 py-2 text-center">
          <span className="mx-auto flex h-11 w-11 items-center justify-center rounded-2xl bg-[#EFF6FF] text-[#1D4ED8]">
            <Lightning className="h-5 w-5" weight="fill" />
          </span>
          <div>
            <p className="font-display text-sm font-semibold text-[#0B0D12]">
              No active automation yet
            </p>
            <p className="mt-1 text-xs leading-relaxed text-[#525866]">
              Publish one Comment-to-DM automation first, then come back to test it live.
            </p>
          </div>
          <Link
            href="/dashboard/schedule"
            onClick={onClose}
            className="inline-flex h-9 items-center rounded-full bg-[#1D4ED8] px-5 text-xs font-semibold text-white hover:bg-[#1E40AF]"
          >
            Create an automation →
          </Link>
        </div>
      ) : (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[#DBEAFE] bg-[#EFF6FF] px-4 py-3 text-xs">
            <div className="min-w-0">
              <p className="text-[11px] font-medium text-[#475467]">Active automation</p>
              <p className="truncate font-semibold text-[#0B0D12]">{playbookName}</p>
            </div>
            <button
              type="button"
              onClick={() => void copyKeyword()}
              className={cn(
                "inline-flex h-8 shrink-0 items-center gap-1.5 rounded-full border px-3 text-[11px] font-semibold transition-all active:scale-[0.96]",
                copied
                  ? "border-[#1D4ED8] bg-[#1D4ED8] text-white"
                  : "border-[#BFDBFE] bg-white text-[#1D4ED8] hover:bg-[#F8FAFC]"
              )}
            >
              {copied ? <Check className="h-3.5 w-3.5" weight="bold" /> : <Copy className="h-3.5 w-3.5" />}
              {copied ? `Copied ${testKeyword}` : `Copy "${testKeyword}"`}
            </button>
          </div>

          <ol className="space-y-3 text-xs text-[#344054]">
            <li className="flex items-start gap-3">
              <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#EFF6FF] font-semibold text-[#1D4ED8] tabular-nums">
                1
              </span>
              <div className="pt-0.5">
                <p className="font-semibold text-[#0B0D12]">Open your Instagram Reel</p>
                <p className="mt-0.5 text-[#525866]">
                  Open any Reel on{" "}
                  <strong className="text-[#0B0D12]">
                    {cleanHandle ? `@${cleanHandle}` : "your connected account"}
                  </strong>{" "}
                  (comment from a secondary account or ask a friend for a clean end-to-end test).
                </p>
                {cleanHandle && (
                  <a
                    href={`https://instagram.com/${encodeURIComponent(cleanHandle)}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="mt-1.5 inline-flex items-center gap-1 text-[11px] font-semibold text-[#1D4ED8] hover:underline"
                  >
                    Open @{cleanHandle} on Instagram
                    <ArrowSquareOut className="h-3 w-3" />
                  </a>
                )}
              </div>
            </li>

            <li className="flex items-start gap-3">
              <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#EFF6FF] font-semibold text-[#1D4ED8] tabular-nums">
                2
              </span>
              <div className="pt-0.5">
                <p className="font-semibold text-[#0B0D12]">
                  Comment &ldquo;{testKeyword}&rdquo;
                </p>
                <p className="mt-0.5 text-[#525866]">
                  InboxHog receives Meta&apos;s live webhook and triggers your reply within ~3–5 seconds.
                </p>
              </div>
            </li>

            <li className="flex items-start gap-3">
              <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#EFF6FF] font-semibold text-[#1D4ED8] tabular-nums">
                3
              </span>
              <div className="pt-0.5">
                <p className="font-semibold text-[#0B0D12]">Watch the DM land live</p>
                <p className="mt-0.5 text-[#525866]">
                  Refresh your metrics below or open Inbox to see the thread appear in real time.
                </p>
              </div>
            </li>
          </ol>

          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#F2F4F7] pt-3">
            <button
              type="button"
              disabled={checking}
              onClick={handleCheck}
              className="inline-flex h-9 items-center gap-1.5 rounded-full border border-[#E4E7EC] bg-white px-4 text-xs font-medium text-[#344054] transition-colors hover:bg-[#F8F9FB] disabled:opacity-50"
            >
              <ArrowsClockwise className={cn("h-3.5 w-3.5", checking && "animate-spin")} />
              {checking ? "Checking…" : "Check live delivery"}
            </button>
            <Link
              href="/dashboard/inbox"
              onClick={onClose}
              className="inline-flex h-9 items-center rounded-full bg-[#1D4ED8] px-4.5 text-xs font-semibold text-white transition-colors hover:bg-[#1E40AF]"
            >
              Open Inbox →
            </Link>
          </div>
        </div>
      )}
    </DialogModal>
  );
}
