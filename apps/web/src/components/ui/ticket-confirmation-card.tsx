"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { motion, useReducedMotion } from "motion/react";
import { Check, Copy, CreditCard, DownloadSimple, X } from "@phosphor-icons/react";
import { Confetti, type ConfettiRef } from "@/components/ui/confetti";
import { cn } from "@/lib/utils";

const EDITORIAL_EASE: [number, number, number, number] = [0.22, 1, 0.36, 1];

export interface TicketConfirmationCardProps {
  receiptId: string;
  amount: string;
  issuedAt: string;
  status: string;
  description: string;
  provider: string;
  billedToName: string;
  billedToEmail?: string;
  taxId?: string;
  address?: string;
  periodEnd?: string | null;
  heading?: string;
  subheading?: string;
  celebrate?: boolean;
  onClose?: () => void;
  primaryActionLabel?: string;
  onPrimaryAction?: () => void;
  compact?: boolean;
  downloadUrl?: string;
  className?: string;
}

function formatLocalDateTime(iso: string | null | undefined): string {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  return new Intl.DateTimeFormat("en-US", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "UTC",
  }).format(d);
}

function formatLocalDate(iso: string | null | undefined): string {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  return new Intl.DateTimeFormat("en-US", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  }).format(d);
}

/** Deterministic vector barcode derived strictly from receiptId characters */
function DeterministicBarcode({ value }: { value: string }) {
  const bars = useMemo(() => {
    const clean = (value || "INBOXHOG").toUpperCase();
    const result: Array<{ x: number; w: number }> = [];
    let x = 2;
    for (let i = 0; i < 42; i++) {
      const code = clean.charCodeAt(i % clean.length);
      const w = ((code + i * 7) % 3) === 0 ? 3 : ((code + i) % 2) === 0 ? 1.5 : 2;
      const gap = ((code + i * 3) % 2) === 0 ? 2 : 3;
      result.push({ x, w });
      x += w + gap;
      if (x > 218) break;
    }
    return { items: result, width: Math.max(x + 2, 180) };
  }, [value]);

  const spacedCode = useMemo(() => {
    const alnum = (value || "IH-00000000").replace(/[^A-Za-z0-9]/g, "").toUpperCase();
    return alnum.slice(0, 14).split("").join(" ");
  }, [value]);

  return (
    <div className="flex flex-col items-center">
      <svg
        viewBox={`0 0 ${bars.width} 38`}
        className="h-10 w-full max-w-[230px]"
        aria-hidden="true"
      >
        {bars.items.map((bar, idx) => (
          <rect
            key={idx}
            x={bar.x}
            y={0}
            width={bar.w}
            height={38}
            rx={0.5}
            fill="#0B0D12"
            opacity={idx % 5 === 0 ? 0.88 : 0.72}
          />
        ))}
      </svg>
      <p className="mt-2 font-mono text-[10px] tracking-[0.22em] text-[#667085] tabular-nums">
        {spacedCode}
      </p>
    </div>
  );
}

/**
 * Perforated digital receipt & payment confirmation ticket card
 * inspired by @ravikatiyar162 on 21st.dev, styled in InboxHog's Monid Cobalt Clean theme.
 */
export function TicketConfirmationCard({
  receiptId,
  amount,
  issuedAt,
  status,
  description,
  provider,
  billedToName,
  billedToEmail,
  taxId,
  address,
  periodEnd,
  heading = "Thank you!",
  subheading = "Your subscription receipt has been issued",
  celebrate = false,
  onClose,
  primaryActionLabel,
  onPrimaryAction,
  compact = false,
  downloadUrl,
  className,
}: TicketConfirmationCardProps) {
  const prefersReducedMotion = Boolean(useReducedMotion());
  const confettiRef = useRef<ConfettiRef>(null);
  const [copied, setCopied] = useState(false);
  const isDodo = /dodo/i.test(provider);

  useEffect(() => {
    if (!celebrate || prefersReducedMotion) return;
    const t = window.setTimeout(() => {
      confettiRef.current?.fire({
        particleCount: 68,
        spread: 76,
        origin: { x: 0.5, y: 0.42 },
      });
    }, 220);
    return () => window.clearTimeout(t);
  }, [celebrate, prefersReducedMotion]);

  const handleCopy = async () => {
    const lines = [
      `InboxHog Payment Receipt — ${receiptId}`,
      `Status: ${status}`,
      `Plan: ${description}`,
      `Amount: ${amount}`,
      `Date: ${formatLocalDateTime(issuedAt)}`,
      `Provider: ${provider}`,
      `Billed to: ${billedToName}`,
      billedToEmail ? `Email: ${billedToEmail}` : "",
      taxId ? `GST / Tax ID: ${taxId}` : "",
      address ? `Address: ${address.replace(/\n+/g, ", ")}` : "",
      periodEnd ? `Period ends: ${formatLocalDate(periodEnd)}` : "",
      isDodo
        ? "Merchant of Record: Dodo Payments | Product by Buildkar Media (support@inboxhog.com)"
        : "Issued by Buildkar Media | GSTIN 27AILPF1568M1ZU | support@inboxhog.com",
    ].filter(Boolean);
    try {
      await navigator.clipboard.writeText(lines.join("\n"));
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard may be blocked in restricted contexts
    }
  };

  return (
    <>
      {celebrate && <Confetti ref={confettiRef} />}
      <motion.div
        initial={prefersReducedMotion ? false : { opacity: 0, y: 20, scale: 0.96 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: 0.42, ease: EDITORIAL_EASE }}
        className={cn(
          "relative mx-auto w-full max-w-[410px] overflow-visible rounded-[28px] border border-[#E4ECFA] bg-white shadow-[0_28px_70px_-24px_rgba(11,19,43,0.22)] print:max-w-full print:border-[#D0D5DD] print:shadow-none",
          className
        )}
      >
        {onClose && (
          <button
            type="button"
            onClick={onClose}
            aria-label="Close receipt"
            className="absolute right-4 top-4 z-10 flex h-8 w-8 items-center justify-center rounded-full text-[#667085] transition-colors hover:bg-[#F2F4F7] hover:text-[#0B0D12] print:hidden"
          >
            <X className="h-4 w-4" />
          </button>
        )}

        {/* Top Seal & Confirmation Heading */}
        <div className={cn("px-6 text-center", compact ? "pb-5 pt-6" : "pb-6 pt-8")}>
          <motion.div
            initial={prefersReducedMotion ? false : { scale: 0.72, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            transition={{ type: "spring", stiffness: 320, damping: 20, delay: 0.08 }}
            className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-[#EFF6FF] ring-4 ring-[#DBEAFE]/70"
          >
            <svg viewBox="0 0 28 28" fill="none" className="h-7 w-7" aria-hidden="true">
              <circle
                cx="14"
                cy="14"
                r="11.5"
                stroke="#1D4ED8"
                strokeWidth="2"
                strokeOpacity="0.25"
              />
              <motion.path
                d="M9 14.4L12.4 17.8L19.4 10.6"
                stroke="#1D4ED8"
                strokeWidth="2.4"
                strokeLinecap="round"
                strokeLinejoin="round"
                initial={prefersReducedMotion ? { pathLength: 1 } : { pathLength: 0 }}
                animate={{ pathLength: 1 }}
                transition={{ duration: 0.5, delay: 0.22, ease: EDITORIAL_EASE }}
              />
            </svg>
          </motion.div>

          <motion.h2
            initial={prefersReducedMotion ? false : { opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.3, delay: 0.16, ease: EDITORIAL_EASE }}
            className="font-display mt-4 text-2xl font-semibold tracking-[-0.03em] text-[#0B0D12]"
          >
            {heading}
          </motion.h2>
          <motion.p
            initial={prefersReducedMotion ? false : { opacity: 0, y: 4 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.28, delay: 0.22, ease: EDITORIAL_EASE }}
            className="mt-1 text-xs text-[#525866]"
          >
            {subheading}
          </motion.p>
        </div>

        {/* Perforation Divider #1 with Side Notches */}
        <div className="relative flex items-center">
          <span
            aria-hidden="true"
            className="h-7 w-3.5 -ml-[1px] rounded-r-full border-y border-r border-[#E4ECFA] bg-[#0B0D12]/20 print:bg-white"
          />
          <div className="flex-1 border-t border-dashed border-[#D0DBF0]" />
          <span
            aria-hidden="true"
            className="h-7 w-3.5 -mr-[1px] rounded-l-full border-y border-l border-[#E4ECFA] bg-[#0B0D12]/20 print:bg-white"
          />
        </div>

        {/* Metadata Grid */}
        <motion.div
          initial={prefersReducedMotion ? false : { opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.3, delay: 0.26, ease: EDITORIAL_EASE }}
          className="space-y-4 px-6 py-5"
        >
          <div className="grid grid-cols-2 gap-4">
            <div>
              <p className="text-[10px] font-semibold uppercase tracking-[0.1em] text-[#667085]">
                Receipt ID
              </p>
              <p className="mt-1 truncate font-mono text-xs font-semibold text-[#0B0D12] tabular-nums">
                {receiptId}
              </p>
            </div>
            <div className="text-right">
              <p className="text-[10px] font-semibold uppercase tracking-[0.1em] text-[#667085]">
                Amount
              </p>
              <p className="font-display mt-1 text-base font-semibold text-[#0B0D12] tabular-nums">
                {amount}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <p className="text-[10px] font-semibold uppercase tracking-[0.1em] text-[#667085]">
                Date &amp; time
              </p>
              <p
                suppressHydrationWarning
                className="mt-1 text-xs font-medium text-[#0B0D12] tabular-nums"
              >
                {formatLocalDateTime(issuedAt)}
              </p>
            </div>
            <div className="text-right">
              <p className="text-[10px] font-semibold uppercase tracking-[0.1em] text-[#667085]">
                Status
              </p>
              <span className="mt-1 inline-flex items-center gap-1 rounded-full bg-[#EFF6FF] px-2.5 py-0.5 text-[11px] font-semibold capitalize text-[#1D4ED8]">
                <span className="h-1.5 w-1.5 rounded-full bg-[#1D4ED8]" />
                {status}
              </span>
            </div>
          </div>

          {/* Payment Provider & Customer Panel */}
          <div className="rounded-2xl border border-[#EAECEF] bg-[#F8FAFC] p-3.5 text-xs">
            <div className="flex items-center gap-2.5">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-white text-[#1D4ED8] ring-1 ring-[#DBEAFE]">
                <CreditCard className="h-4 w-4" weight="duotone" />
              </span>
              <div className="min-w-0 flex-1">
                <p className="truncate font-semibold text-[#0B0D12]">{provider}</p>
                <p className="truncate text-[11px] text-[#525866]">{description}</p>
              </div>
            </div>

            <div className="mt-3 space-y-1 border-t border-[#EAECEF] pt-2.5 text-[11px] text-[#525866]">
              <div className="flex items-start justify-between gap-2">
                <span className="text-[#667085]">Billed to</span>
                <span className="text-right font-medium text-[#0B0D12]">
                  {billedToName}
                </span>
              </div>
              {billedToEmail && (
                <div className="flex items-start justify-between gap-2">
                  <span className="text-[#667085]">Email</span>
                  <span className="truncate text-right text-[#344054]">
                    {billedToEmail}
                  </span>
                </div>
              )}
              {taxId && (
                <div className="flex items-start justify-between gap-2">
                  <span className="text-[#667085]">GST / Tax ID</span>
                  <span className="font-mono text-right text-[#0B0D12]">{taxId}</span>
                </div>
              )}
              {address && (
                <div className="flex items-start justify-between gap-2">
                  <span className="text-[#667085]">Address</span>
                  <span className="max-w-[65%] whitespace-pre-line text-right text-[#344054]">
                    {address}
                  </span>
                </div>
              )}
              {periodEnd && (
                <div className="flex items-start justify-between gap-2">
                  <span className="text-[#667085]">Period ends</span>
                  <span
                    suppressHydrationWarning
                    className="text-right font-medium text-[#0B0D12] tabular-nums"
                  >
                    {formatLocalDate(periodEnd)}
                  </span>
                </div>
              )}
            </div>

            <p className="mt-2.5 border-t border-[#EAECEF] pt-2 text-[10px] leading-relaxed text-[#667085]">
              {isDodo
                ? "Merchant of Record: Dodo Payments (collects & remits applicable sales tax/VAT/GST). Product & support by Buildkar Media · support@inboxhog.com"
                : "Issued by Buildkar Media · GSTIN 27AILPF1568M1ZU · UDYAM-MH-10-0032909 · support@inboxhog.com"}
            </p>
          </div>
        </motion.div>

        {/* Perforation Divider #2 with Side Notches */}
        <div className="relative flex items-center">
          <span
            aria-hidden="true"
            className="h-7 w-3.5 -ml-[1px] rounded-r-full border-y border-r border-[#E4ECFA] bg-[#0B0D12]/20 print:bg-white"
          />
          <div className="flex-1 border-t border-dashed border-[#D0DBF0]" />
          <span
            aria-hidden="true"
            className="h-7 w-3.5 -mr-[1px] rounded-l-full border-y border-l border-[#E4ECFA] bg-[#0B0D12]/20 print:bg-white"
          />
        </div>

        {/* Barcode Footer & Actions */}
        <motion.div
          initial={prefersReducedMotion ? false : { opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.3, delay: 0.34, ease: EDITORIAL_EASE }}
          className="px-6 pb-6 pt-5"
        >
          <DeterministicBarcode value={receiptId} />

          <div className="mt-5 flex flex-wrap items-center justify-center gap-2 print:hidden">
            <button
              type="button"
              onClick={() => void handleCopy()}
              className="inline-flex h-9 items-center gap-1.5 rounded-full border border-[#E4ECFA] bg-white px-3.5 text-xs font-medium text-[#344054] transition-colors hover:bg-[#F4F8FF] hover:text-[#1D4ED8]"
            >
              {copied ? (
                <>
                  <Check className="h-3.5 w-3.5 text-[#1D4ED8]" weight="bold" />
                  Copied details
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5" />
                  Copy details
                </>
              )}
            </button>

            {downloadUrl && (
              <a
                href={downloadUrl}
                download
                className="inline-flex h-9 items-center gap-1.5 rounded-full border border-[#E4ECFA] bg-white px-3.5 text-xs font-medium text-[#344054] transition-colors hover:bg-[#F4F8FF] hover:text-[#1D4ED8]"
              >
                <DownloadSimple className="h-3.5 w-3.5" />
                Download Invoice PDF
              </a>
            )}

            {primaryActionLabel && onPrimaryAction && (
              <button
                type="button"
                onClick={onPrimaryAction}
                className="inline-flex h-9 items-center gap-1.5 rounded-full bg-[#1D4ED8] px-4 text-xs font-semibold text-white transition-colors hover:bg-[#1E40AF]"
              >
                {primaryActionLabel}
              </button>
            )}
          </div>
        </motion.div>
      </motion.div>
    </>
  );
}
