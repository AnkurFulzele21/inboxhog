"use client";

import { useState } from "react";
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

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(snippet);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  };

  return (
    <div className="rounded-2xl border border-white/10 bg-[#121620] p-6">
      <div className="flex items-center justify-between gap-2">
        <p className="font-mono text-xs uppercase tracking-wider text-[#60A5FA]">
          {label}
        </p>
        <button
          type="button"
          onClick={handleCopy}
          className="inline-flex items-center gap-1 rounded-lg border border-white/15 px-2.5 py-1 text-[0.7rem] text-[#CBD5E1] hover:bg-white/10"
        >
          {copied ? (
            <>
              <Check className="h-3.5 w-3.5 text-emerald-400" weight="bold" />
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
      <pre className="mt-3 overflow-x-auto rounded-xl border border-white/8 bg-[#0B0D12] px-4 py-3 font-mono text-xs text-white">
        {snippet}
      </pre>
      <p className="mt-2.5 text-xs text-[#94A3B8]">{note}</p>
    </div>
  );
}
