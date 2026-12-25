"use client";

import { ShieldCheck } from "@phosphor-icons/react";
import { cn } from "@/lib/utils";

const META_PERMISSIONS = [
  {
    scope: "instagram_basic",
    desc: "Read your Instagram Professional handle, account ID, and media list so you can pick Reels to automate.",
  },
  {
    scope: "instagram_manage_comments",
    desc: "Listen for trigger keywords on your Reels and send your rotated public comment replies.",
  },
  {
    scope: "instagram_manage_messages",
    desc: "Deliver Comment-to-DM replies, power your 24-hour Realtime Inbox, and honor STOP opt-outs automatically.",
  },
  {
    scope: "instagram_content_publish",
    desc: "Publish scheduled Reels you upload or approve via Calendar, CLI, or AI agents.",
  },
] as const;

export function MetaPermissionsDisclosure({
  compact = false,
  className,
}: {
  compact?: boolean;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "rounded-2xl border border-[#E4E7EC] bg-[#F8F9FB] text-left",
        compact ? "p-3.5" : "p-5",
        className
      )}
    >
      <div className="flex items-center gap-2">
        <ShieldCheck
          className={cn("shrink-0 text-[#1D4ED8]", compact ? "h-4 w-4" : "h-4.5 w-4.5")}
          weight="fill"
        />
        <p
          className={cn(
            "font-display font-semibold text-[#0B0D12]",
            compact ? "text-xs" : "text-[13px]"
          )}
        >
          Permissions requested during Meta Login
        </p>
      </div>

      <ul className={cn("space-y-2 text-[#475467]", compact ? "mt-2.5 text-[11.5px] leading-snug" : "mt-3 text-xs leading-relaxed")}>
        {META_PERMISSIONS.map((perm) => (
          <li key={perm.scope} className="flex items-start gap-2">
            <span
              aria-hidden="true"
              className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-[#1D4ED8]"
            />
            <span>
              <code className="font-mono text-[11px] font-medium text-[#0B0D12]">
                {perm.scope}
              </code>{" "}
              — {perm.desc}
            </span>
          </li>
        ))}
      </ul>

      <p
        className={cn(
          "border-t border-[#E4E7EC] text-[#667085]",
          compact ? "mt-2.5 pt-2 text-[11px]" : "mt-3.5 pt-3 text-[11.5px]"
        )}
      >
        Tokens are encrypted at rest with AES-256-GCM. Disconnect or revoke access anytime in Settings &rarr; Channels.
      </p>
    </div>
  );
}
