"use client";

import { useEffect, useRef, useState } from "react";
import { Check, Copy } from "@phosphor-icons/react";

export function CopySnippetCard({
  label,
  snippet,
  note,
}: {
  label: string;
  snippet: string;
  note: string;
}) {
  const [copied, setCopied] = useState(false);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, []);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(snippet);
      setCopied(true);
      if (timerRef.current) clearTimeout(timerRef.current);
      timerRef.current = setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  };

  return (
    <div className="rounded-2xl border border-[#E4E7EC] bg-white p-5 shadow-[0_1px_2px_rgba(16,24,40,0.03)]">
      <div className="flex items-center justify-between gap-2">
        <p className="text-xs font-semibold text-[#0B0D12]">{label}</p>
        <button
          type="button"
          onClick={handleCopy}
          aria-live="polite"
          className="inline-flex items-center gap-1 rounded-lg border border-[#D0D5DD] bg-white px-2.5 py-1 text-[0.7rem] font-medium text-[#344054] hover:bg-[#F2F4F7]"
        >
          {copied ? (
            <>
              <Check className="h-3.5 w-3.5 text-[#1D4ED8]" weight="bold" />
              Copied
            </>
          ) : (
            <>
              <Copy className="h-3.5 w-3.5" />
              Copy
            </>
          )}
        </button>
      </div>
      {/* Keep terminal code block dark #0F1117 for developer clarity */}
      <pre className="mt-3 overflow-x-auto rounded-xl bg-[#0F1117] px-4 py-3 font-mono text-xs text-[#F8FAFC]">
        {snippet}
      </pre>
      <p className="mt-2.5 text-xs leading-relaxed text-[#525866]">{note}</p>
    </div>
  );
}
