"use client";

import {
  CaretDown,
  ChatCircleText,
  FilmSlate,
  PaperPlaneTilt,
  ShieldCheck,
  UserCircle,
} from "@phosphor-icons/react";
import { cn } from "@/lib/utils";

const META_PERMISSIONS = [
  {
    title: "Read your profile & Reels",
    desc: "Shows your Instagram handle and lets you choose which posts to automate.",
    scope: "instagram_basic",
    icon: UserCircle,
  },
  {
    title: "Reply to post comments",
    desc: "Sends your chosen public reply whenever viewers comment a keyword.",
    scope: "instagram_manage_comments",
    icon: ChatCircleText,
  },
  {
    title: "Send & manage Direct Messages",
    desc: "Delivers requested links in DMs, powers your Inbox, and honors STOP opt-outs.",
    scope: "instagram_manage_messages",
    icon: PaperPlaneTilt,
  },
  {
    title: "Publish scheduled Reels",
    desc: "Publishes vertical Reels you schedule on your InboxHog calendar.",
    scope: "instagram_content_publish",
    icon: FilmSlate,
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
        <span
          className={cn(
            "flex shrink-0 items-center justify-center rounded-lg bg-[#EFF6FF] text-[#1D4ED8]",
            compact ? "h-6 w-6" : "h-7 w-7"
          )}
        >
          <ShieldCheck
            className={compact ? "h-3.5 w-3.5" : "h-4 w-4"}
            weight="fill"
          />
        </span>
        <p
          className={cn(
            "font-display font-semibold text-[#0B0D12]",
            compact ? "text-xs" : "text-[13.5px]"
          )}
        >
          What InboxHog can do once connected
        </p>
      </div>

      <ul
        className={cn(
          compact ? "mt-2.5 grid gap-2 sm:grid-cols-2" : "mt-4 space-y-3"
        )}
      >
        {META_PERMISSIONS.map((perm) => {
          const Icon = perm.icon;
          return (
            <li key={perm.scope} className="flex items-start gap-2.5">
              <span
                aria-hidden="true"
                className={cn(
                  "flex shrink-0 items-center justify-center rounded-lg border border-[#E4E7EC] bg-white text-[#1D4ED8]",
                  compact ? "mt-0.5 h-6 w-6" : "mt-0.5 h-7 w-7"
                )}
              >
                <Icon className={compact ? "h-3.5 w-3.5" : "h-4 w-4"} weight="duotone" />
              </span>
              <div className="min-w-0">
                <p
                  className={cn(
                    "font-display font-semibold text-[#0B0D12]",
                    compact ? "text-[11.5px] leading-snug" : "text-[12.5px] leading-snug"
                  )}
                >
                  {perm.title}
                </p>
                <p
                  className={cn(
                    "text-[#525866]",
                    compact ? "mt-0.5 text-[11px] leading-snug" : "mt-0.5 text-xs leading-relaxed"
                  )}
                >
                  {perm.desc}
                </p>
              </div>
            </li>
          );
        })}
      </ul>

      <div
        className={cn(
          "border-t border-[#E4E7EC] text-[#667085]",
          compact ? "mt-3 pt-2.5 text-[11px]" : "mt-4 pt-3 text-[11.5px]"
        )}
      >
        <p>
          Built on the Instagram Platform API &middot; Disconnect anytime in one click.
        </p>
        <details className="group mt-1.5">
          <summary className="inline-flex cursor-pointer list-none items-center gap-1 font-medium text-[#475467] transition-colors hover:text-[#1D4ED8] [&::-webkit-details-marker]:hidden">
            <span>View technical API permissions (4)</span>
            <CaretDown
              className="h-3 w-3 transition-transform duration-150 group-open:rotate-180"
              weight="bold"
            />
          </summary>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {META_PERMISSIONS.map((perm) => (
              <code
                key={perm.scope}
                className="rounded-md border border-[#E4E7EC] bg-white px-2 py-0.5 font-mono text-[10.5px] font-medium text-[#344054]"
              >
                {perm.scope}
              </code>
            ))}
          </div>
        </details>
      </div>
    </div>
  );
}
