"use client";

import { useState } from "react";
import {
  CalendarCheck,
  ChatCircleText,
  EnvelopeSimple,
  GithubLogo,
  X,
} from "@phosphor-icons/react";

const BOOKING_URL =
  process.env.NEXT_PUBLIC_BOOKING_URL?.trim() ||
  "mailto:support@inboxhog.com?subject=15-min%20InboxHog%20Setup%20Call";

export function FounderHelpPill() {
  const [open, setOpen] = useState(false);

  return (
    <div className="fixed bottom-5 right-5 z-40 flex flex-col items-end gap-2.5">
      {open ? (
        <div
          role="dialog"
          aria-label="Need help setting up InboxHog?"
          className="w-[290px] rounded-2xl border border-[#DCE5F7] bg-white p-4 shadow-[0_20px_50px_-16px_rgba(11,13,18,0.2)]"
        >
          <div className="flex items-start justify-between gap-2">
            <div>
              <p className="font-display text-sm font-semibold text-[#0B0D12]">
                Need help setting up?
              </p>
              <p className="mt-0.5 text-xs leading-relaxed text-[#525866]">
                Talk directly with Ankur (founder) — replies same day.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label="Close help card"
              className="rounded-lg p-1 text-[#667085] transition-colors hover:bg-[#F4F8FF] hover:text-[#0B0D12]"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="mt-3.5 space-y-2">
            <a
              href={BOOKING_URL}
              target={BOOKING_URL.startsWith("http") ? "_blank" : undefined}
              rel={BOOKING_URL.startsWith("http") ? "noopener noreferrer" : undefined}
              className="flex items-center gap-2.5 rounded-xl bg-[#1D4ED8] px-3.5 py-2.5 text-xs font-semibold text-white transition-colors hover:bg-[#1E40AF]"
            >
              <CalendarCheck className="h-4 w-4 shrink-0" weight="bold" />
              <span>Book a 15-min setup call</span>
            </a>

            <a
              href="mailto:support@inboxhog.com?subject=Question%20about%20InboxHog"
              className="flex items-center gap-2.5 rounded-xl border border-[#E4E7EC] bg-[#F8FAFC] px-3.5 py-2.5 text-xs font-medium text-[#0B0D12] transition-colors hover:border-[#BFDBFE] hover:bg-[#EFF6FF]"
            >
              <EnvelopeSimple className="h-4 w-4 shrink-0 text-[#1D4ED8]" />
              <span>Ask Ankur (Founder)</span>
            </a>

            <a
              href="https://github.com/AnkurFulzele21/inboxhog/issues"
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-2.5 rounded-xl border border-[#E4E7EC] bg-white px-3.5 py-2.5 text-xs font-medium text-[#344054] transition-colors hover:bg-[#F8FAFC] hover:text-[#0B0D12]"
            >
              <GithubLogo className="h-4 w-4 shrink-0" />
              <span>GitHub Discussions &amp; Issues</span>
            </a>
          </div>
        </div>
      ) : null}

      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-expanded={open}
        className="inline-flex h-11 items-center gap-2 rounded-full border border-[#DCE5F7] bg-white px-4 text-xs font-semibold text-[#0B0D12] shadow-[0_8px_28px_-8px_rgba(1,50,205,0.25)] transition-all hover:border-[#1D4ED8] hover:text-[#1D4ED8] active:scale-[0.98]"
      >
        <ChatCircleText className="h-4 w-4 text-[#1D4ED8]" weight="fill" />
        <span>Setup help</span>
      </button>
    </div>
  );
}
