"use client";

import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import {
  ArrowRight,
  CaretDown,
  InstagramLogo,
  ShieldCheck,
  X,
} from "@phosphor-icons/react";
import { InboxHogLogo } from "@/components/landing/InboxHogLogo";
import { AnimatedBeam } from "@/components/ui/animated-beam";
import {
  isTopOverlay,
  popOverlay,
  pushOverlay,
} from "@/components/ui/overlay-stack";
import { MetaPermissionsDisclosure } from "./MetaPermissionsDisclosure";

export function InstagramConnectModal({
  open,
  onClose,
  returnTo = "/dashboard",
  handleToReconnect = null,
}: {
  open: boolean;
  onClose: () => void;
  returnTo?: string;
  handleToReconnect?: string | null;
}) {
  const prefersReducedMotion = Boolean(useReducedMotion());
  const [openingMode, setOpeningMode] = useState<"default" | "switch" | null>(
    null
  );
  const overlayIdRef = useRef(Symbol("ig-connect-modal"));
  const bridgeRef = useRef<HTMLDivElement>(null);
  const leftRef = useRef<HTMLDivElement>(null);
  const rightRef = useRef<HTMLDivElement>(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    if (!open) {
      setOpeningMode(null);
      return;
    }
    const id = overlayIdRef.current;
    pushOverlay(id);
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && isTopOverlay(id)) {
        onCloseRef.current();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      popOverlay(id);
    };
  }, [open]);

  const safeReturnTo = encodeURIComponent(
    returnTo.startsWith("/dashboard") ? returnTo : "/dashboard"
  );
  const connectHref = `/api/auth/meta/connect?returnTo=${safeReturnTo}`;
  const switchHref = `/api/auth/meta/connect?returnTo=${safeReturnTo}&switchAccount=1`;
  const cleanReconnectHandle = handleToReconnect?.replace(/^@+/, "").trim() || null;

  return (
    <AnimatePresence>
      {open && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="ig-connect-modal-title"
          className="fixed inset-0 z-[80] flex items-center justify-center p-4"
        >
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: prefersReducedMotion ? 0 : 0.18 }}
            onClick={onClose}
            className="fixed inset-0 bg-[#0B0D12]/35 backdrop-blur-[3px]"
          />

          <motion.div
            initial={
              prefersReducedMotion
                ? { opacity: 0 }
                : { opacity: 0, scale: 0.96, y: 10 }
            }
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={
              prefersReducedMotion
                ? { opacity: 0 }
                : { opacity: 0, scale: 0.97, y: 8 }
            }
            transition={{ duration: 0.2, ease: [0.23, 1, 0.32, 1] }}
            className="relative z-10 w-full max-w-[440px] overflow-hidden rounded-[24px] border border-[#E4E7EC] bg-white shadow-[0_24px_64px_-20px_rgba(11,13,18,0.28)]"
          >
            {/* Close Button */}
            <button
              type="button"
              onClick={onClose}
              aria-label="Close connect dialog"
              className="absolute right-3.5 top-3.5 z-20 flex h-8 w-8 items-center justify-center rounded-full bg-white/85 text-[#475467] ring-1 ring-[#E4E7EC] transition-colors hover:bg-white hover:text-[#0B0D12] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1D4ED8]"
            >
              <X className="h-4 w-4" weight="bold" />
            </button>

            {/* Soft Cobalt Header Band with Bridge Animation */}
            <div
              className="relative border-b border-[#DBEAFE]/80 bg-gradient-to-b from-[#EFF6FF] to-[#F8FAFC] px-6 py-7"
              style={{
                backgroundImage:
                  "radial-gradient(rgba(29, 78, 216, 0.1) 1px, transparent 1px), linear-gradient(to bottom, #EFF6FF, #F8FAFC)",
                backgroundSize: "18px 18px, 100% 100%",
              }}
            >
              <div
                ref={bridgeRef}
                className="relative mx-auto flex max-w-[240px] items-center justify-between"
              >
                <div
                  ref={leftRef}
                  className="relative z-10 flex h-14 w-14 items-center justify-center rounded-2xl border border-[#DBEAFE] bg-white shadow-[0_8px_22px_-8px_rgba(29,78,216,0.25)]"
                >
                  <InboxHogLogo size={32} withWordmark={false} />
                </div>

                <div
                  ref={rightRef}
                  className="relative z-10 flex h-14 w-14 items-center justify-center overflow-hidden rounded-2xl border border-[#E4E7EC] bg-white shadow-[0_8px_22px_-8px_rgba(11,13,18,0.16)]"
                >
                  <img
                    src="/logos/instagram.webp"
                    alt="Instagram"
                    className="h-full w-full object-cover"
                  />
                </div>

                <AnimatedBeam
                  containerRef={bridgeRef}
                  fromRef={leftRef}
                  toRef={rightRef}
                  curvature={0}
                  duration={2.2}
                  repeatDelay={0.35}
                  pathColor="#BFDBFE"
                  pathOpacity={0.55}
                  gradientStartColor="#93C5FD"
                  gradientStopColor="#1D4ED8"
                />
              </div>
            </div>

            {/* Body */}
            <div className="space-y-4 p-6 text-center">
              <div>
                <h2
                  id="ig-connect-modal-title"
                  className="font-display text-xl font-semibold tracking-[-0.025em] text-[#0B0D12]"
                >
                  {cleanReconnectHandle
                    ? `Reconnect @${cleanReconnectHandle}`
                    : "Connect your Instagram account"}
                </h2>
                <p className="mt-1.5 text-[13px] leading-relaxed text-[#525866]">
                  Automate comment-to-DM replies, schedule Reels, and capture leads.
                </p>
              </div>

              {cleanReconnectHandle && (
                <div className="flex items-center justify-between rounded-xl border border-[#E4E7EC] bg-[#F8FAFC] px-3.5 py-2.5 text-left">
                  <div className="flex min-w-0 items-center gap-2.5">
                    <img
                      src="/logos/instagram.webp"
                      alt="Instagram"
                      className="h-7 w-7 shrink-0 rounded-lg object-cover"
                    />
                    <span className="truncate text-xs font-semibold text-[#0B0D12]">
                      @{cleanReconnectHandle}
                    </span>
                  </div>
                  <span className="shrink-0 rounded-full bg-[#EFF6FF] px-2.5 py-0.5 text-[10.5px] font-semibold text-[#1D4ED8]">
                    Needs link
                  </span>
                </div>
              )}

              {/* Primary 1-Click Connect */}
              <div className="space-y-2.5 pt-1">
                <a
                  href={connectHref}
                  onClick={() => setOpeningMode("default")}
                  aria-busy={openingMode === "default"}
                  className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-full bg-[#1D4ED8] px-5 text-sm font-semibold text-white shadow-[0_8px_22px_rgba(29,78,216,0.22)] transition-all duration-150 hover:bg-[#1E40AF] active:scale-[0.985] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1D4ED8]"
                >
                  {openingMode === "default" ? (
                    <>
                      <span
                        aria-hidden="true"
                        className="h-4 w-4 rounded-full border-2 border-white/40 border-t-white animate-spin motion-reduce:animate-none"
                      />
                      <span>Opening Meta…</span>
                    </>
                  ) : (
                    <>
                      <InstagramLogo className="h-4.5 w-4.5" weight="fill" />
                      <span>
                        {cleanReconnectHandle
                          ? "Reconnect Instagram"
                          : "Connect Instagram"}
                      </span>
                      <ArrowRight className="h-4 w-4" weight="bold" />
                    </>
                  )}
                </a>

                <a
                  href={switchHref}
                  onClick={() => setOpeningMode("switch")}
                  className="inline-flex items-center justify-center gap-1.5 text-xs font-medium text-[#1D4ED8] transition-colors hover:text-[#1E40AF] hover:underline"
                >
                  {openingMode === "switch" ? (
                    <span>Opening account chooser…</span>
                  ) : (
                    <span>Use a different Instagram or Meta login</span>
                  )}
                </a>
              </div>

              {/* Collapsible 4-Permission Pre-OAuth Disclosure */}
              <details className="group rounded-2xl border border-[#E4E7EC] bg-[#F8FAFC] text-left">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-2 px-3.5 py-2.5 text-xs font-medium text-[#344054] transition-colors hover:text-[#0B0D12] [&::-webkit-details-marker]:hidden">
                  <span className="flex items-center gap-2">
                    <ShieldCheck
                      className="h-4 w-4 shrink-0 text-[#1D4ED8]"
                      weight="fill"
                    />
                    <span>What InboxHog can access (4 permissions)</span>
                  </span>
                  <CaretDown
                    className="h-3.5 w-3.5 shrink-0 text-[#667085] transition-transform duration-150 group-open:rotate-180"
                    weight="bold"
                  />
                </summary>
                <div className="border-t border-[#E4E7EC] p-2.5">
                  <MetaPermissionsDisclosure compact className="border-0 bg-transparent p-1" />
                </div>
              </details>

              <button
                type="button"
                onClick={onClose}
                className="text-xs font-medium text-[#667085] transition-colors hover:text-[#0B0D12]"
              >
                Do this later
              </button>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
