"use client";

import React, { createContext, useContext, useEffect, useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { List, X } from "@phosphor-icons/react";
import { cn } from "@/lib/utils";

export interface SidebarLinkItem {
  label: string;
  href: string;
  icon: React.ReactNode;
}

interface SidebarContextValue {
  open: boolean;
  setOpen: React.Dispatch<React.SetStateAction<boolean>>;
  mobileOpen: boolean;
  setMobileOpen: React.Dispatch<React.SetStateAction<boolean>>;
  animate: boolean;
}

const SidebarContext = createContext<SidebarContextValue | undefined>(undefined);

export function useSidebar(): SidebarContextValue {
  const ctx = useContext(SidebarContext);
  if (!ctx) {
    throw new Error("useSidebar must be used within a SidebarProvider.");
  }
  return ctx;
}

export function SidebarProvider({
  children,
  open: openProp,
  setOpen: setOpenProp,
  mobileOpen: mobileOpenProp,
  setMobileOpen: setMobileOpenProp,
  animate = true,
}: {
  children: React.ReactNode;
  open?: boolean;
  setOpen?: React.Dispatch<React.SetStateAction<boolean>>;
  mobileOpen?: boolean;
  setMobileOpen?: React.Dispatch<React.SetStateAction<boolean>>;
  animate?: boolean;
}) {
  const [openState, setOpenState] = useState(false);
  const [mobileOpenState, setMobileOpenState] = useState(false);

  const open = openProp !== undefined ? openProp : openState;
  const setOpen = setOpenProp !== undefined ? setOpenProp : setOpenState;
  const mobileOpen =
    mobileOpenProp !== undefined ? mobileOpenProp : mobileOpenState;
  const setMobileOpen =
    setMobileOpenProp !== undefined ? setMobileOpenProp : setMobileOpenState;

  return (
    <SidebarContext.Provider
      value={{ open, setOpen, mobileOpen, setMobileOpen, animate }}
    >
      {children}
    </SidebarContext.Provider>
  );
}

export function Sidebar({
  children,
  open,
  setOpen,
  mobileOpen,
  setMobileOpen,
  animate = true,
}: {
  children: React.ReactNode;
  open?: boolean;
  setOpen?: React.Dispatch<React.SetStateAction<boolean>>;
  mobileOpen?: boolean;
  setMobileOpen?: React.Dispatch<React.SetStateAction<boolean>>;
  animate?: boolean;
}) {
  return (
    <SidebarProvider
      open={open}
      setOpen={setOpen}
      mobileOpen={mobileOpen}
      setMobileOpen={setMobileOpen}
      animate={animate}
    >
      {children}
    </SidebarProvider>
  );
}

export function SidebarBody({
  className,
  children,
  mobileHeaderBrand,
  mobilePageTitle,
  mobileHeaderRight,
}: {
  className?: string;
  children: React.ReactNode;
  mobileHeaderBrand?: React.ReactNode;
  mobilePageTitle?: string;
  mobileHeaderRight?: React.ReactNode;
}) {
  return (
    <>
      <DesktopSidebar className={className}>{children}</DesktopSidebar>
      <MobileSidebar
        className={className}
        mobileHeaderBrand={mobileHeaderBrand}
        mobilePageTitle={mobilePageTitle}
        mobileHeaderRight={mobileHeaderRight}
      >
        {children}
      </MobileSidebar>
    </>
  );
}

export function DesktopSidebar({
  className,
  children,
}: {
  className?: string;
  children: React.ReactNode;
}) {
  const { open, setOpen, animate } = useSidebar();
  const prefersReducedMotion = useReducedMotion();

  return (
    <motion.aside
      aria-label="Sidebar"
      className={cn(
        "sticky top-0 hidden h-full shrink-0 flex-col justify-between overflow-hidden bg-white px-3 py-4 lg:flex lg:rounded-[22px] lg:border lg:border-[#E4E7EC]/90 lg:shadow-[0_8px_28px_-14px_rgba(11,13,18,0.1)]",
        className
      )}
      initial={false}
      animate={{
        width: animate ? (open ? 256 : 68) : 256,
      }}
      transition={
        prefersReducedMotion
          ? { duration: 0 }
          : { duration: 0.24, ease: [0.22, 1, 0.36, 1] }
      }
      onMouseEnter={() => setOpen(true)}
      onMouseLeave={() => setOpen(false)}
      onFocus={() => setOpen(true)}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
          setOpen(false);
        }
      }}
    >
      {children}
    </motion.aside>
  );
}

export function MobileSidebar({
  className,
  children,
  mobileHeaderBrand,
  mobilePageTitle,
  mobileHeaderRight,
}: {
  className?: string;
  children: React.ReactNode;
  mobileHeaderBrand?: React.ReactNode;
  mobilePageTitle?: string;
  mobileHeaderRight?: React.ReactNode;
}) {
  const { mobileOpen, setMobileOpen } = useSidebar();
  const prefersReducedMotion = useReducedMotion();

  useEffect(() => {
    if (!mobileOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setMobileOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [mobileOpen, setMobileOpen]);

  return (
    <>
      <header className="flex h-14 w-full shrink-0 items-center justify-between gap-3 border-b border-[#E4E7EC] bg-white/95 px-3.5 backdrop-blur-md lg:hidden">
        <div className="flex min-w-0 items-center gap-2.5">
          <button
            type="button"
            onClick={() => setMobileOpen(true)}
            aria-label="Open navigation"
            aria-expanded={mobileOpen}
            className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[#E4E7EC] bg-white text-[#344054] transition-colors active:scale-95 hover:bg-[#F2F4F7]"
          >
            <List className="h-4.5 w-4.5" weight="bold" />
          </button>
          {mobilePageTitle ? (
            <span className="font-display truncate text-[0.98rem] font-semibold tracking-[-0.02em] text-[#0B0D12]">
              {mobilePageTitle}
            </span>
          ) : (
            (mobileHeaderBrand ?? null)
          )}
        </div>
        <div className="flex shrink-0 items-center gap-2">
          {mobileHeaderRight ?? (mobilePageTitle ? null : <span className="w-9" aria-hidden="true" />)}
        </div>
      </header>

      <AnimatePresence>
        {mobileOpen ? (
          <div
            className="fixed inset-0 z-50 flex lg:hidden"
            role="dialog"
            aria-modal="true"
            aria-label="Dashboard navigation"
          >
            <motion.div
              aria-hidden="true"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={prefersReducedMotion ? { duration: 0 } : { duration: 0.22 }}
              className="fixed inset-0 bg-[#0B0D12]/35 backdrop-blur-[4px]"
              onClick={() => setMobileOpen(false)}
            />
            <motion.aside
              initial={{ x: "-100%" }}
              animate={{ x: 0 }}
              exit={{ x: "-100%" }}
              drag={prefersReducedMotion ? false : "x"}
              dragDirectionLock
              dragConstraints={{ left: -280, right: 0 }}
              dragElastic={0.08}
              onDragEnd={(_, info) => {
                if (info.offset.x < -70 || info.velocity.x < -400) {
                  setMobileOpen(false);
                }
              }}
              transition={
                prefersReducedMotion
                  ? { duration: 0 }
                  : { type: "spring", stiffness: 360, damping: 34, mass: 0.85 }
              }
              className={cn(
                "relative z-10 flex h-full w-[280px] max-w-[84vw] flex-col justify-between rounded-r-[24px] border-r border-[#E4E7EC] bg-white px-3.5 pt-4 pb-[max(1rem,env(safe-area-inset-bottom))] shadow-[0_24px_64px_rgba(11,13,18,0.22)]",
                className
              )}
            >
              <button
                type="button"
                onClick={() => setMobileOpen(false)}
                aria-label="Close navigation"
                className="absolute right-3 top-4 z-20 inline-flex h-8 w-8 items-center justify-center rounded-lg text-[#525866] hover:bg-white/80 hover:text-[#0B0D12]"
              >
                <X className="h-4 w-4" weight="bold" />
              </button>
              {children}
            </motion.aside>
          </div>
        ) : null}
      </AnimatePresence>
    </>
  );
}

export function SidebarLink({
  link,
  active = false,
  className,
  onClick,
}: {
  link: SidebarLinkItem;
  active?: boolean;
  className?: string;
  onClick?: React.MouseEventHandler<HTMLAnchorElement>;
}) {
  const { open, mobileOpen, animate } = useSidebar();
  const prefersReducedMotion = useReducedMotion();
  const expanded = !animate || open || mobileOpen;

  return (
    <Link
      href={link.href}
      prefetch={true}
      aria-current={active ? "page" : undefined}
      title={expanded ? undefined : link.label}
      onClick={onClick}
      className={cn(
        "group/sidebar flex h-9.5 items-center gap-2.5 overflow-hidden rounded-xl px-2.5 text-[0.875rem] font-medium transition-all duration-150 active:scale-[0.98]",
        active
          ? "bg-[#EFF6FF] text-[#1D4ED8] shadow-[inset_0_0_0_1px_rgba(29,78,216,0.12)]"
          : "text-[#344054] hover:bg-[#F5F7FA] hover:text-[#0B0D12]",
        className
      )}
    >
      <span className="flex h-5 w-5 shrink-0 items-center justify-center">
        {link.icon}
      </span>
      <motion.span
        initial={false}
        animate={{
          opacity: expanded ? 1 : 0,
          width: expanded ? "auto" : 0,
        }}
        transition={
          prefersReducedMotion ? { duration: 0 } : { duration: 0.18, ease: "easeOut" }
        }
        className={cn(
          "inline-block overflow-hidden whitespace-nowrap transition-transform duration-150 group-hover/sidebar:translate-x-0.5",
          !expanded && "pointer-events-none"
        )}
      >
        {link.label}
      </motion.span>
    </Link>
  );
}
