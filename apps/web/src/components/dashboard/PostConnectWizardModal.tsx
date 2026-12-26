"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import {
  ArrowLeft,
  ArrowRight,
  CalendarBlank,
  ChatCircleDots,
  Check,
  FilmSlate,
  LinkSimple,
  PaperPlaneTilt,
  Robot,
  ShieldCheck,
  X,
} from "@phosphor-icons/react";
import { InboxHogLogo } from "@/components/landing/InboxHogLogo";
import { Confetti, type ConfettiRef } from "@/components/ui/confetti";
import {
  isTopOverlay,
  popOverlay,
  pushOverlay,
} from "@/components/ui/overlay-stack";
import { cn } from "@/lib/utils";
import type { ShellAccount } from "./DashboardShell";

export type PostConnectGoalId = "send-link" | "ai-leads" | "link-and-ai";
export type PostConnectScope = "specific_post" | "any_post" | "next_post";

interface FeedMediaItem {
  id: string;
  caption: string;
  mediaType: string;
  mediaUrl: string | null;
  thumbnailUrl: string | null;
  permalink: string | null;
  timestamp: string | null;
}

const GOAL_CARDS: Array<{
  id: PostConnectGoalId;
  title: string;
  desc: string;
  icon: typeof LinkSimple;
}> = [
  {
    id: "send-link",
    title: "Send them a link",
    desc: "They comment a keyword on your Post or Reel, and your link lands in their DMs.",
    icon: LinkSimple,
  },
  {
    id: "ai-leads",
    title: "Answer questions and get leads",
    desc: "InboxHog AI chats using your approved links and saves their contact details.",
    icon: Robot,
  },
  {
    id: "link-and-ai",
    title: "Send a link, then answer questions",
    desc: "Your link goes out first. InboxHog AI answers any follow-up questions.",
    icon: PaperPlaneTilt,
  },
];

const SCOPE_TABS: Array<{ id: PostConnectScope; label: string }> = [
  { id: "specific_post", label: "Specific Post/Reel" },
  { id: "any_post", label: "Any Post/Reel" },
  { id: "next_post", label: "Next Post/Reel" },
];

const ALLOWED_TRIGGER_PATHS = new Set([
  "/dashboard",
  "/dashboard/accounts",
  "/dashboard/schedule",
]);

const SHORT_DATE_FMT = new Intl.DateTimeFormat(undefined, {
  month: "short",
  day: "numeric",
});

function formatShortDate(raw: string | null): string | null {
  if (!raw) return null;
  const d = new Date(raw);
  return Number.isNaN(d.getTime()) ? null : SHORT_DATE_FMT.format(d);
}

function FloatingCobaltStage({
  prefersReducedMotion,
}: {
  prefersReducedMotion: boolean;
}) {
  return (
    <div
      aria-hidden="true"
      className="relative hidden overflow-hidden border-l border-[#DBEAFE] bg-[#EFF6FF] md:flex md:items-center md:justify-center"
      style={{
        backgroundImage:
          "radial-gradient(rgba(29, 78, 216, 0.14) 1px, transparent 1px)",
        backgroundSize: "20px 20px",
      }}
    >
      <div className="relative h-64 w-56">
        {/* Top-left floating tile */}
        <motion.div
          animate={prefersReducedMotion ? undefined : { y: [0, -6, 0] }}
          transition={{ duration: 4.2, repeat: Infinity, ease: "easeInOut" }}
          className="absolute left-2 top-3 flex h-12 w-12 items-center justify-center rounded-2xl border border-[#DBEAFE] bg-white text-[#1D4ED8] shadow-[0_10px_24px_-10px_rgba(29,78,216,0.28)]"
        >
          <ChatCircleDots className="h-5.5 w-5.5" weight="duotone" />
        </motion.div>

        {/* Top-right floating tile */}
        <motion.div
          animate={prefersReducedMotion ? undefined : { y: [0, 7, 0] }}
          transition={{
            duration: 4.8,
            delay: 0.4,
            repeat: Infinity,
            ease: "easeInOut",
          }}
          className="absolute right-2 top-0 flex h-13 w-13 items-center justify-center rounded-2xl border border-[#BFDBFE] bg-white text-[#1E40AF] shadow-[0_10px_24px_-10px_rgba(29,78,216,0.26)]"
        >
          <LinkSimple className="h-6 w-6" weight="bold" />
        </motion.div>

        {/* Center hero InboxHog tile */}
        <motion.div
          animate={prefersReducedMotion ? undefined : { y: [0, -4, 0] }}
          transition={{ duration: 3.8, repeat: Infinity, ease: "easeInOut" }}
          className="absolute left-1/2 top-1/2 flex h-20 w-20 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-[24px] border border-[#BFDBFE] bg-white shadow-[0_18px_40px_-14px_rgba(29,78,216,0.38)]"
        >
          <InboxHogLogo size={46} withWordmark={false} />
        </motion.div>

        {/* Mid-right floating tile */}
        <motion.div
          animate={prefersReducedMotion ? undefined : { y: [0, -5, 0] }}
          transition={{
            duration: 4.5,
            delay: 0.7,
            repeat: Infinity,
            ease: "easeInOut",
          }}
          className="absolute bottom-14 right-0 flex h-11 w-11 items-center justify-center rounded-xl border border-[#DBEAFE] bg-white text-[#1D4ED8] shadow-[0_10px_24px_-10px_rgba(29,78,216,0.24)]"
        >
          <PaperPlaneTilt className="h-5 w-5" weight="fill" />
        </motion.div>

        {/* Bottom-left floating tile */}
        <motion.div
          animate={prefersReducedMotion ? undefined : { y: [0, 6, 0] }}
          transition={{
            duration: 5.1,
            delay: 0.2,
            repeat: Infinity,
            ease: "easeInOut",
          }}
          className="absolute bottom-6 left-4 flex h-12 w-12 items-center justify-center rounded-2xl border border-[#DBEAFE] bg-[#1D4ED8] text-white shadow-[0_12px_26px_-10px_rgba(29,78,216,0.45)]"
        >
          <ShieldCheck className="h-6 w-6" weight="fill" />
        </motion.div>

        {/* Bottom-center pill */}
        <motion.div
          animate={prefersReducedMotion ? undefined : { y: [0, -4, 0] }}
          transition={{
            duration: 4.6,
            delay: 0.9,
            repeat: Infinity,
            ease: "easeInOut",
          }}
          className="absolute bottom-0 right-8 flex h-10 w-10 items-center justify-center rounded-xl border border-[#DBEAFE] bg-white text-[#1D4ED8] shadow-[0_8px_18px_-8px_rgba(29,78,216,0.22)]"
        >
          <Robot className="h-5 w-5" weight="duotone" />
        </motion.div>
      </div>
    </div>
  );
}

export function PostConnectWizardModal({
  accounts,
}: {
  accounts: ShellAccount[];
}) {
  const router = useRouter();
  const prefersReducedMotion = Boolean(useReducedMotion());
  const confettiRef = useRef<ConfettiRef>(null);
  const overlayIdRef = useRef(Symbol("post-connect-wizard"));

  const [open, setOpen] = useState(false);
  const [step, setStep] = useState<1 | 2>(1);
  const [goal, setGoal] = useState<PostConnectGoalId>("send-link");
  const [scope, setScope] = useState<PostConnectScope>("specific_post");
  const [expandedGrid, setExpandedGrid] = useState(false);
  const [mediaItems, setMediaItems] = useState<FeedMediaItem[]>([]);
  const [loadingMedia, setLoadingMedia] = useState(false);
  const [mediaWarning, setMediaWarning] = useState<string | null>(null);
  const [selectedMediaId, setSelectedMediaId] = useState<string>("");
  const [fetchedForAccountId, setFetchedForAccountId] = useState<string | null>(
    null
  );

  const primaryAccount = accounts[0] ?? null;
  const cleanHandle =
    primaryAccount?.handle?.replace(/^@+/, "").trim() || "instagram";

  // Detect ?meta_connected=1 on eligible dashboard routes and open wizard once
  useEffect(() => {
    if (typeof window === "undefined") return;
    if (!ALLOWED_TRIGGER_PATHS.has(window.location.pathname)) return;
    const params = new URLSearchParams(window.location.search);
    if (params.get("meta_connected") !== "1" || accounts.length === 0) return;

    params.delete("meta_connected");
    const cleanQs = params.toString();
    const cleanUrl = `${window.location.pathname}${cleanQs ? `?${cleanQs}` : ""}${window.location.hash}`;
    window.history.replaceState(null, "", cleanUrl);

    setStep(1);
    setExpandedGrid(false);
    setOpen(true);

    if (!prefersReducedMotion) {
      const t = window.setTimeout(() => {
        confettiRef.current?.fire({
          particleCount: 55,
          spread: 65,
          startVelocity: 18,
          origin: { x: 0.5, y: 0.38 },
        });
      }, 160);
      return () => window.clearTimeout(t);
    }
  }, [accounts.length, prefersReducedMotion]);

  // Register overlay for Escape key handling
  useEffect(() => {
    if (!open) return;
    const id = overlayIdRef.current;
    pushOverlay(id);
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && isTopOverlay(id)) {
        if (expandedGrid) {
          setExpandedGrid(false);
        } else {
          setOpen(false);
        }
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      popOverlay(id);
    };
  }, [open, expandedGrid]);

  // Fetch real Instagram Reels/Posts when entering Step 2
  useEffect(() => {
    if (
      !open ||
      step !== 2 ||
      scope !== "specific_post" ||
      !primaryAccount?.id ||
      fetchedForAccountId === primaryAccount.id
    ) {
      return;
    }

    let cancelled = false;
    setLoadingMedia(true);
    setMediaWarning(null);
    fetch(
      `/api/instagram/media?accountId=${encodeURIComponent(primaryAccount.id)}`
    )
      .then((res) => res.json())
      .then(
        (json: { media?: FeedMediaItem[]; warning?: string }) => {
          if (cancelled) return;
          const items = Array.isArray(json.media) ? json.media : [];
          setMediaItems(items);
          setFetchedForAccountId(primaryAccount.id);
          if (json.warning) setMediaWarning(json.warning);
          if (items.length > 0 && !selectedMediaId) {
            setSelectedMediaId(items[0].id);
          }
        }
      )
      .catch(() => {
        if (cancelled) return;
        setMediaWarning("Could not load your Instagram Reels right now.");
      })
      .finally(() => {
        if (!cancelled) setLoadingMedia(false);
      });

    return () => {
      cancelled = true;
    };
  }, [open, step, scope, primaryAccount?.id, fetchedForAccountId, selectedMediaId]);

  const navigateToBuilder = (override?: {
    scope?: PostConnectScope;
    mediaId?: string;
    label?: string;
  }) => {
    if (!primaryAccount) {
      setOpen(false);
      router.push("/dashboard/schedule");
      return;
    }
    const finalScope = override?.scope ?? scope;
    const finalMediaId =
      finalScope === "specific_post"
        ? override?.mediaId ?? selectedMediaId
        : "";
    const picked = mediaItems.find((m) => m.id === finalMediaId);
    const shortLabel =
      override?.label ??
      (picked?.caption?.trim().slice(0, 32) || "Selected Reel");

    const qs = new URLSearchParams({
      newAutomation: "1",
      goal,
      scope: finalScope,
      accountId: primaryAccount.id,
    });
    if (finalScope === "specific_post" && finalMediaId) {
      qs.set("mediaId", finalMediaId);
      qs.set("label", shortLabel);
    }

    setOpen(false);
    setExpandedGrid(false);
    router.push(`/dashboard/schedule?${qs.toString()}`);
  };

  const compactItems = mediaItems.slice(0, 6);
  const canLaunchStep2 =
    scope !== "specific_post" || Boolean(selectedMediaId);

  return (
    <>
      <Confetti ref={confettiRef} />
      <AnimatePresence>
        {open && (
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Set up your first Instagram automation"
            className="fixed inset-0 z-[85] flex items-center justify-center overflow-y-auto p-4"
          >
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: prefersReducedMotion ? 0 : 0.18 }}
              onClick={() => setOpen(false)}
              className="fixed inset-0 bg-[#0B0D12]/35 backdrop-blur-[3px]"
            />

            <motion.div
              key={`${step}-${expandedGrid ? "all" : "compact"}`}
              initial={
                prefersReducedMotion
                  ? { opacity: 0 }
                  : { opacity: 0, scale: 0.97, y: 10 }
              }
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={
                prefersReducedMotion
                  ? { opacity: 0 }
                  : { opacity: 0, scale: 0.97, y: 8 }
              }
              transition={{ duration: 0.2, ease: [0.23, 1, 0.32, 1] }}
              className={cn(
                "relative z-10 my-auto w-full overflow-hidden rounded-[24px] border border-[#E4E7EC] bg-white shadow-[0_24px_64px_-20px_rgba(11,13,18,0.28)]",
                step === 1
                  ? "max-w-[780px]"
                  : expandedGrid
                    ? "max-w-[820px]"
                    : "max-w-[540px]"
              )}
            >
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Close setup wizard"
                className="absolute right-4 top-4 z-20 flex h-8 w-8 items-center justify-center rounded-full bg-white/90 text-[#475467] ring-1 ring-[#E4E7EC] transition-colors hover:bg-white hover:text-[#0B0D12] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1D4ED8]"
              >
                <X className="h-4 w-4" weight="bold" />
              </button>

              {step === 1 && (
                <div className="grid md:grid-cols-[minmax(0,1.25fr)_minmax(0,0.85fr)]">
                  <div className="space-y-5 p-6 sm:p-7">
                    <div>
                      <span className="inline-flex items-center gap-1.5 rounded-full border border-[#BFDBFE] bg-[#EFF6FF] px-3 py-1 text-xs font-semibold text-[#1D4ED8]">
                        <Check className="h-3.5 w-3.5" weight="bold" />@{cleanHandle}{" "}
                        is connected
                      </span>
                      <h2 className="font-display mt-3.5 text-xl font-semibold leading-snug tracking-[-0.025em] text-[#0B0D12]">
                        What should happen when people comment or message you?
                      </h2>
                    </div>

                    <div className="space-y-2.5" role="radiogroup" aria-label="Choose your automation goal">
                      {GOAL_CARDS.map((card) => {
                        const Icon = card.icon;
                        const active = goal === card.id;
                        return (
                          <button
                            key={card.id}
                            type="button"
                            role="radio"
                            aria-checked={active}
                            onClick={() => setGoal(card.id)}
                            className={cn(
                              "flex w-full items-center gap-3.5 rounded-2xl border p-3.5 text-left transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1D4ED8] active:scale-[0.99]",
                              active
                                ? "border-[#1D4ED8] bg-[#EFF6FF]/60"
                                : "border-[#E4E7EC] bg-white hover:border-[#BFDBFE] hover:bg-[#F8FAFC]"
                            )}
                          >
                            <span
                              className={cn(
                                "flex h-10 w-10 shrink-0 items-center justify-center rounded-xl transition-colors",
                                active
                                  ? "bg-[#1D4ED8] text-white"
                                  : "bg-[#F2F4F7] text-[#1D4ED8]"
                              )}
                            >
                              <Icon
                                className="h-5 w-5"
                                weight={active ? "fill" : "duotone"}
                              />
                            </span>
                            <div className="min-w-0 flex-1">
                              <p className="font-display text-sm font-semibold text-[#0B0D12]">
                                {card.title}
                              </p>
                              <p className="mt-0.5 text-xs leading-relaxed text-[#525866]">
                                {card.desc}
                              </p>
                            </div>
                            <span
                              aria-hidden="true"
                              className={cn(
                                "flex h-5 w-5 shrink-0 items-center justify-center rounded-full border-2 transition-colors",
                                active
                                  ? "border-[#1D4ED8] bg-[#1D4ED8] text-white"
                                  : "border-[#D0D5DD] bg-white"
                              )}
                            >
                              {active && <Check className="h-3 w-3" weight="bold" />}
                            </span>
                          </button>
                        );
                      })}
                    </div>

                    <div className="flex items-center justify-between pt-1">
                      <button
                        type="button"
                        onClick={() => setOpen(false)}
                        className="text-xs font-medium text-[#667085] transition-colors hover:text-[#0B0D12]"
                      >
                        Skip
                      </button>
                      <button
                        type="button"
                        onClick={() => setStep(2)}
                        className="inline-flex h-10 items-center gap-2 rounded-full bg-[#1D4ED8] px-6 text-sm font-semibold text-white shadow-[0_8px_22px_rgba(29,78,216,0.22)] transition-all duration-150 hover:bg-[#1E40AF] active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1D4ED8]"
                      >
                        <span>Continue</span>
                        <ArrowRight className="h-4 w-4" weight="bold" />
                      </button>
                    </div>
                  </div>

                  <FloatingCobaltStage prefersReducedMotion={prefersReducedMotion} />
                </div>
              )}

              {step === 2 && !expandedGrid && (
                <div className="space-y-4 p-6">
                  <div className="flex flex-col items-center text-center">
                    <div className="flex items-center gap-2 rounded-full border border-[#E4E7EC] bg-[#F8FAFC] px-3 py-1">
                      <img
                        src="/logos/instagram.webp"
                        alt="Instagram"
                        className="h-4.5 w-4.5 rounded-[4px] object-cover"
                      />
                      <span className="text-xs font-semibold text-[#0B0D12]">
                        @{cleanHandle}
                      </span>
                    </div>
                    <h2 className="font-display mt-3 text-lg font-semibold tracking-[-0.02em] text-[#0B0D12]">
                      When someone comments on your Post or Reel
                    </h2>
                  </div>

                  {/* Segmented Scope Tabs */}
                  <div
                    role="tablist"
                    aria-label="Trigger post scope"
                    className="grid grid-cols-3 gap-1 rounded-xl border border-[#E4E7EC] bg-[#F8FAFC] p-1"
                  >
                    {SCOPE_TABS.map((tab) => {
                      const active = scope === tab.id;
                      return (
                        <button
                          key={tab.id}
                          type="button"
                          role="tab"
                          aria-selected={active}
                          onClick={() => setScope(tab.id)}
                          className={cn(
                            "rounded-lg px-2 py-2 text-[11.5px] font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#1D4ED8]",
                            active
                              ? "bg-white text-[#1D4ED8] shadow-[0_1px_3px_rgba(11,13,18,0.08)]"
                              : "text-[#525866] hover:text-[#0B0D12]"
                          )}
                        >
                          {tab.label}
                        </button>
                      );
                    })}
                  </div>

                  {scope === "specific_post" ? (
                    <div className="space-y-3">
                      {loadingMedia ? (
                        <div className="grid grid-cols-3 gap-2.5">
                          {Array.from({ length: 6 }).map((_, idx) => (
                            <div
                              key={idx}
                              className="aspect-[4/5] animate-pulse rounded-xl bg-[#EAECEF]"
                            />
                          ))}
                        </div>
                      ) : compactItems.length > 0 ? (
                        <>
                          <div className="grid grid-cols-3 gap-2.5">
                            {compactItems.map((item) => {
                              const imgSrc = item.thumbnailUrl || item.mediaUrl;
                              const selected = selectedMediaId === item.id;
                              return (
                                <button
                                  key={item.id}
                                  type="button"
                                  onClick={() => setSelectedMediaId(item.id)}
                                  title={item.caption || "Instagram post"}
                                  className={cn(
                                    "group relative aspect-[4/5] overflow-hidden rounded-xl border bg-[#F2F4F7] text-left transition-all focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1D4ED8]",
                                    selected
                                      ? "border-[#1D4ED8] ring-2 ring-[#1D4ED8]"
                                      : "border-[#E4E7EC] hover:border-[#93C5FD]"
                                  )}
                                >
                                  {imgSrc ? (
                                    <img
                                      src={imgSrc}
                                      alt={item.caption || "Instagram Reel"}
                                      className="h-full w-full object-cover"
                                    />
                                  ) : (
                                    <div className="flex h-full w-full items-center justify-center text-[#98A2B3]">
                                      <FilmSlate className="h-6 w-6" />
                                    </div>
                                  )}
                                  <div className="pointer-events-none absolute inset-x-0 bottom-0 bg-gradient-to-t from-[#0B0D12]/70 via-[#0B0D12]/25 to-transparent p-2">
                                    <p className="line-clamp-1 text-[10px] font-medium text-white">
                                      {item.caption || "Untitled post"}
                                    </p>
                                  </div>
                                  {selected && (
                                    <span className="absolute right-1.5 top-1.5 flex h-5 w-5 items-center justify-center rounded-full bg-[#1D4ED8] text-white shadow-sm">
                                      <Check className="h-3 w-3" weight="bold" />
                                    </span>
                                  )}
                                </button>
                              );
                            })}
                          </div>
                          {mediaItems.length > 6 && (
                            <div className="text-center">
                              <button
                                type="button"
                                onClick={() => setExpandedGrid(true)}
                                className="text-xs font-semibold text-[#1D4ED8] hover:underline"
                              >
                                View all posts/reels ({mediaItems.length})
                              </button>
                            </div>
                          )}
                        </>
                      ) : (
                        <div className="rounded-2xl border border-dashed border-[#D0D5DD] bg-[#F8FAFC] px-5 py-7 text-center">
                          <FilmSlate className="mx-auto h-7 w-7 text-[#667085]" />
                          <p className="mt-2 text-xs font-semibold text-[#0B0D12]">
                            {mediaWarning || "No Reels or Posts found yet"}
                          </p>
                          <p className="mt-1 text-[11.5px] text-[#525866]">
                            Switch to{" "}
                            <button
                              type="button"
                              onClick={() => setScope("any_post")}
                              className="font-semibold text-[#1D4ED8] hover:underline"
                            >
                              Any Post/Reel
                            </button>{" "}
                            or{" "}
                            <button
                              type="button"
                              onClick={() => setScope("next_post")}
                              className="font-semibold text-[#1D4ED8] hover:underline"
                            >
                              Next Post/Reel
                            </button>{" "}
                            to go live right away.
                          </p>
                        </div>
                      )}
                    </div>
                  ) : (
                    <div className="flex items-start gap-3.5 rounded-2xl border border-[#DBEAFE] bg-[#EFF6FF]/65 p-5">
                      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white text-[#1D4ED8] ring-1 ring-[#BFDBFE]">
                        {scope === "any_post" ? (
                          <FilmSlate className="h-5 w-5" weight="duotone" />
                        ) : (
                          <CalendarBlank className="h-5 w-5" weight="duotone" />
                        )}
                      </span>
                      <div>
                        <p className="font-display text-sm font-semibold text-[#0B0D12]">
                          {scope === "any_post"
                            ? "Triggers on every Post & Reel"
                            : "Triggers on your very next Post or Reel"}
                        </p>
                        <p className="mt-1 text-xs leading-relaxed text-[#475467]">
                          {scope === "any_post"
                            ? "Whenever someone comments your keyword on any existing or new Reel on @" +
                              cleanHandle +
                              ", InboxHog replies and sends your DM automatically."
                            : "Publish your next Reel from Instagram or InboxHog Calendar and this automation attaches automatically."}
                        </p>
                      </div>
                    </div>
                  )}

                  <div className="flex items-center justify-between border-t border-[#F2F4F7] pt-4">
                    <span className="text-xs font-medium text-[#667085] tabular-nums">
                      Step 2 of 2
                    </span>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setStep(1)}
                        className="inline-flex h-9 items-center gap-1.5 rounded-full border border-[#E4E7EC] bg-white px-4 text-xs font-medium text-[#475467] transition-colors hover:bg-[#F8FAFC] hover:text-[#0B0D12]"
                      >
                        <ArrowLeft className="h-3.5 w-3.5" />
                        Back
                      </button>
                      <button
                        type="button"
                        disabled={!canLaunchStep2}
                        onClick={() => navigateToBuilder()}
                        className="inline-flex h-9 items-center gap-1.5 rounded-full bg-[#1D4ED8] px-5 text-xs font-semibold text-white transition-all hover:bg-[#1E40AF] active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50"
                      >
                        <span>Setup automation</span>
                        <ArrowRight className="h-3.5 w-3.5" weight="bold" />
                      </button>
                    </div>
                  </div>
                </div>
              )}

              {step === 2 && expandedGrid && (
                <div className="space-y-4 p-6">
                  <div className="flex items-center justify-between pr-8">
                    <div className="flex items-center gap-2.5">
                      <button
                        type="button"
                        onClick={() => setExpandedGrid(false)}
                        className="inline-flex h-8 items-center gap-1 rounded-full border border-[#E4E7EC] bg-white px-3 text-xs font-medium text-[#475467] hover:bg-[#F8FAFC] hover:text-[#0B0D12]"
                      >
                        <ArrowLeft className="h-3.5 w-3.5" />
                        Back
                      </button>
                      <h2 className="font-display text-lg font-semibold text-[#0B0D12]">
                        All your posts &amp; reels
                      </h2>
                    </div>
                  </div>

                  <div className="grid max-h-[62vh] grid-cols-2 gap-3 overflow-y-auto pr-1 sm:grid-cols-3 md:grid-cols-4">
                    {mediaItems.map((item) => {
                      const imgSrc = item.thumbnailUrl || item.mediaUrl;
                      const dateLabel = formatShortDate(item.timestamp);
                      return (
                        <div
                          key={item.id}
                          className="flex flex-col overflow-hidden rounded-2xl border border-[#E4E7EC] bg-white"
                        >
                          <div className="relative aspect-[4/5] bg-[#F2F4F7]">
                            {imgSrc ? (
                              <img
                                src={imgSrc}
                                alt={item.caption || "Instagram Reel"}
                                className="h-full w-full object-cover"
                              />
                            ) : (
                              <div className="flex h-full w-full items-center justify-center text-[#98A2B3]">
                                <FilmSlate className="h-6 w-6" />
                              </div>
                            )}
                          </div>
                          <div className="flex flex-1 flex-col justify-between p-2.5">
                            <div>
                              <p className="line-clamp-2 text-[11.5px] font-medium leading-snug text-[#0B0D12]">
                                {item.caption || "Untitled post"}
                              </p>
                              {dateLabel && (
                                <p className="mt-1 text-[10.5px] text-[#667085]">
                                  Posted {dateLabel}
                                </p>
                              )}
                            </div>
                            <button
                              type="button"
                              onClick={() =>
                                navigateToBuilder({
                                  scope: "specific_post",
                                  mediaId: item.id,
                                  label:
                                    item.caption?.trim().slice(0, 32) ||
                                    "Selected Reel",
                                })
                              }
                              className="mt-2.5 inline-flex h-8 w-full items-center justify-center rounded-lg bg-[#EFF6FF] text-[11px] font-semibold text-[#1D4ED8] transition-colors hover:bg-[#1D4ED8] hover:text-white"
                            >
                              Setup automation
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </>
  );
}
