"use client";

import { useState } from "react";
import {
  ArrowLeft,
  Camera,
  ChatCircle,
  DotsThreeVertical,
  Heart,
  Image as ImageIcon,
  Microphone,
  MusicNotes,
  PaperPlaneTilt,
  Phone,
  Play,
  Smiley,
  VideoCamera,
} from "@phosphor-icons/react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { cn } from "@/lib/utils";
import type { StudioFlowStep } from "./SchedulePlaybookStudio";

export interface PreviewLinkItem {
  label: string;
  url: string;
}

function escapeRegExp(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function matchesKeywordExact(
  text: string,
  keywordList: ReadonlyArray<string>
): string | null {
  const normalizedText = text.toLowerCase();
  for (const rawKeyword of keywordList) {
    const keyword = rawKeyword.trim().toLowerCase();
    if (!keyword) continue;
    if (/^[a-z0-9][a-z0-9\s\-_]*[a-z0-9]$|^[a-z0-9]$/i.test(keyword)) {
      const pattern = new RegExp(
        `(?:^|[^a-z0-9])${escapeRegExp(keyword)}(?:$|[^a-z0-9])`,
        "i"
      );
      if (pattern.test(normalizedText)) return rawKeyword.trim();
    } else if (normalizedText.includes(keyword)) {
      return rawKeyword.trim();
    }
  }
  return null;
}

export function InstagramPhonePreview({
  accountHandle,
  triggerType,
  keywords,
  publicReplies,
  openingDm,
  links,
  targetScope = "any_post",
  targetMediaId = "",
  followGateEnabled = false,
  followGateMessage = "",
  followGateVisitLabel = "Visit Profile",
  followGateConfirmLabel = "I'm following",
  followGateNotFollowingMessage = "Looks like you're not following yet! Tap Visit Profile, hit Follow, then tap I'm following to unlock your link.",
  confirmBeforeLink = false,
  confirmButtonLabel = "Send me the guide",
  rewardDmMessage = "",
  flowSteps,
  safetyMode = "draft_approve",
  simInput,
  onSimInputChange,
  defaultView = "dm",
  view: controlledView,
  onViewChange,
  hideSwitcher = false,
  reelImageSrc = "/images/creator-card-1.jpg",
}: {
  accountHandle: string;
  triggerType: "keyword" | "any_comment" | "story_reply" | "dm_inbound";
  keywords: string;
  publicReplies: string;
  openingDm: string;
  links: PreviewLinkItem[];
  targetScope?: "any_post" | "specific_post" | "next_post";
  targetMediaId?: string;
  followGateEnabled?: boolean;
  followGateMessage?: string;
  followGateVisitLabel?: string;
  followGateConfirmLabel?: string;
  followGateNotFollowingMessage?: string;
  confirmBeforeLink?: boolean;
  confirmButtonLabel?: string;
  rewardDmMessage?: string;
  flowSteps?: StudioFlowStep[];
  safetyMode?: "auto_send" | "draft_approve";
  simInput: string;
  onSimInputChange: (val: string) => void;
  defaultView?: "reel" | "comments" | "dm";
  view?: "reel" | "comments" | "dm";
  onViewChange?: (view: "reel" | "comments" | "dm") => void;
  hideSwitcher?: boolean;
  reelImageSrc?: string;
}) {
  const [internalView, setInternalView] = useState<"reel" | "comments" | "dm">(defaultView);
  const view = controlledView ?? internalView;
  const setView = (next: "reel" | "comments" | "dm") => {
    setInternalView(next);
    onViewChange?.(next);
  };
  const [simFollowing, setSimFollowing] = useState(true);
  const prefersReducedMotion = useReducedMotion();
  const hasFlowSteps = Array.isArray(flowSteps) && flowSteps.length > 0;
  const hasFollowGate = hasFlowSteps
    ? flowSteps.some((s) => s.type === "follow_gate")
    : followGateEnabled;

  const replaceVars = (text: string) =>
    text
      .replace(/\{\{\s*handle\s*\}\}/gi, "@maya.builds")
      .replace(/\{\{\s*username\s*\}\}/gi, "maya.builds");

  const cleanHandle = accountHandle.replace(/^@+/, "").trim() || "yourbrand";
  const keywordList = keywords
    .split(",")
    .map((k) => k.trim())
    .filter(Boolean);
  const firstPublicReply =
    publicReplies
      .split("\n")
      .map((r) => r.trim())
      .filter(Boolean)[0] || "";

  const testText = simInput.trim();
  const matchedKeyword = testText ? matchesKeywordExact(testText, keywordList) : null;
  const didMatch =
    triggerType === "any_comment" ||
    triggerType === "story_reply" ||
    triggerType === "dm_inbound"
      ? testText.length > 0 && (keywordList.length === 0 || Boolean(matchedKeyword))
      : Boolean(matchedKeyword);

  const renderedDm = (openingDm || "Hey {{handle}}, here is the link you asked for.")
    .replace(/\{\{\s*handle\s*\}\}/gi, "@maya.builds")
    .replace(/\{\{\s*username\s*\}\}/gi, "maya.builds");

  const validLinks = links.filter((l) => l.label.trim() && l.url.trim());
  const scopeTag =
    targetScope === "specific_post" && targetMediaId
      ? `Reel · ${targetMediaId.slice(-5)}`
      : targetScope === "specific_post"
        ? "Specific Reel"
        : "Any Reel";

  return (
    <div className="flex flex-col items-center">
      {/* Minimal View Switcher */}
      {!hideSwitcher && (
        <div
          role="tablist"
          aria-label="Instagram preview screen"
          className="mb-3.5 inline-flex rounded-full border border-[#EAECEF] bg-[#F5F6F8] p-0.5 text-xs font-medium"
        >
          {(
            [
              { key: "reel", label: "Reel" },
              { key: "comments", label: "Comments" },
              { key: "dm", label: "DM" },
            ] as const
          ).map((item) => (
            <button
              key={item.key}
              type="button"
              role="tab"
              aria-selected={view === item.key}
              onClick={() => setView(item.key)}
              className={cn(
                "rounded-full px-3.5 py-1 transition-all",
                view === item.key
                  ? "bg-white text-[#0B0D12] shadow-[0_1px_2px_rgba(11,13,18,0.08)]"
                  : "text-[#667085] hover:text-[#0B0D12]"
              )}
            >
              {item.label}
            </button>
          ))}
        </div>
      )}

      {/* Authentic Slim Hardware Bezel */}
      <div className="relative w-[282px] overflow-hidden rounded-[40px] border-[7px] border-[#111318] bg-[#111318] shadow-[0_24px_60px_rgba(11,13,18,0.16)]">
        {/* Screen */}
        <div className="relative h-[510px] w-full overflow-hidden rounded-[33px] bg-white">
          {/* Dynamic Island */}
          <div
            aria-hidden="true"
            className={cn(
              "pointer-events-none absolute left-1/2 top-2.5 z-30 h-[22px] w-[78px] -translate-x-1/2 rounded-full bg-[#0B0D12]"
            )}
          />

          <AnimatePresence mode="wait" initial={false}>
            {/* SCREEN 1: AUTHENTIC INSTAGRAM REEL */}
            {view === "reel" && (
              <motion.div
                key="reel"
                initial={prefersReducedMotion ? false : { opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={prefersReducedMotion ? undefined : { opacity: 0 }}
                transition={{ duration: 0.18 }}
                className="relative h-full w-full bg-[#0B0D12]"
              >
                <img
                  src={reelImageSrc}
                  alt="Instagram Reel preview"
                  className="h-full w-full object-cover"
                />
                {/* Scrims for authentic IG legibility */}
                <div className="pointer-events-none absolute inset-x-0 top-0 h-20 bg-gradient-to-b from-black/45 to-transparent" />
                <div className="pointer-events-none absolute inset-x-0 bottom-0 h-44 bg-gradient-to-t from-black/75 via-black/30 to-transparent" />

                {/* Top status + Reels title */}
                <div className="absolute inset-x-0 top-0 z-20 flex items-center justify-between px-5 pt-2.5 text-[11px] font-semibold text-white">
                  <span>9:41</span>
                  <span className="text-[11px]">5G</span>
                </div>
                <div className="absolute inset-x-0 top-10 z-20 flex items-center justify-between px-4 text-white">
                  <span className="font-display text-[17px] font-semibold tracking-[-0.02em]">
                    Reels
                  </span>
                  <Camera className="h-5 w-5" weight="regular" />
                </div>

                {/* Right IG Vertical Action Rail */}
                <div className="absolute bottom-20 right-3 z-20 flex flex-col items-center gap-4 text-white">
                  <div className="flex flex-col items-center gap-1">
                    <Heart className="h-6 w-6" weight="regular" />
                    <span className="text-[10px] font-medium">1,428</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setView("comments")}
                    className="flex flex-col items-center gap-1"
                    aria-label="Open comments preview"
                  >
                    <ChatCircle className="h-6 w-6" weight="regular" />
                    <span className="text-[10px] font-medium">214</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setView("dm")}
                    className="flex flex-col items-center gap-1"
                    aria-label="Open DM preview"
                  >
                    <PaperPlaneTilt className="h-6 w-6" weight="regular" />
                    <span className="text-[10px] font-medium">86</span>
                  </button>
                  <DotsThreeVertical className="h-5 w-5" weight="bold" />
                </div>

                {/* Bottom Caption & Audio */}
                <div className="absolute inset-x-0 bottom-5 z-20 px-4 pr-14 text-white">
                  <div className="flex items-center gap-2">
                    <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-white text-[10px] font-bold text-[#0B0D12]">
                      {cleanHandle.slice(0, 2).toUpperCase()}
                    </span>
                    <span className="truncate text-[12px] font-semibold">
                      {cleanHandle}
                    </span>
                    <span className="rounded-md border border-white/60 px-2 py-0.5 text-[10px] font-semibold">
                      Follow
                    </span>
                  </div>
                  <p className="mt-2 line-clamp-2 text-[11.5px] leading-snug text-white/95">
                    {triggerType === "keyword" && keywordList[0]
                      ? `Comment "${keywordList[0]}" and I will DM you the full setup.`
                      : "Reply to this Reel for the direct link."}
                  </p>
                  <p className="mt-2 flex items-center gap-1.5 text-[10.5px] text-white/80">
                    <MusicNotes className="h-3 w-3" weight="fill" />
                    Original audio · {cleanHandle}
                  </p>
                </div>

                {/* Home bar */}
                <div className="absolute bottom-1.5 left-1/2 h-1 w-28 -translate-x-1/2 rounded-full bg-white/80" />
              </motion.div>
            )}

            {/* SCREEN 2: AUTHENTIC INSTAGRAM COMMENTS SHEET */}
            {view === "comments" && (
              <motion.div
                key="comments"
                initial={prefersReducedMotion ? false : { opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={prefersReducedMotion ? undefined : { opacity: 0 }}
                transition={{ duration: 0.18 }}
                className="relative flex h-full w-full flex-col bg-[#0B0D12]"
              >
                <div className="relative h-[30%] w-full overflow-hidden">
                  <img
                    src={reelImageSrc}
                    alt="Reel backdrop"
                    className="h-full w-full object-cover opacity-65"
                  />
                  <div className="absolute inset-x-0 top-0 flex items-center justify-between px-5 pt-2.5 text-[11px] font-semibold text-white">
                    <span>9:41</span>
                    <span>5G</span>
                  </div>
                </div>

                {/* Bottom Sheet */}
                <div className="relative -mt-4 flex flex-1 flex-col overflow-hidden rounded-t-[20px] bg-white">
                  <div className="mx-auto mt-2.5 h-1 w-9 rounded-full bg-[#D0D5DD]" />
                  <div className="border-b border-[#EFEFEF] py-2.5 text-center text-[13px] font-semibold text-[#0B0D12]">
                    Comments
                  </div>

                  <div className="flex-1 space-y-4 overflow-y-auto px-4 py-4">
                    {/* User Comment */}
                    <div className="flex items-start gap-2.5">
                      <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#F2F4F7] text-[10px] font-semibold text-[#344054]">
                        MB
                      </span>
                      <div className="min-w-0 flex-1 text-[12px]">
                        <p className="text-[#0B0D12]">
                          <span className="font-semibold">maya.builds</span>{" "}
                          <span className="text-[#8A94A6]">now</span>
                        </p>
                        <p className="mt-0.5 text-[#0B0D12]">
                          {testText || "Send me the guide!"}
                        </p>
                        <p className="mt-1 text-[10.5px] font-medium text-[#8A94A6]">
                          Reply
                        </p>
                      </div>
                      <Heart className="mt-1 h-3.5 w-3.5 shrink-0 text-[#8A94A6]" />
                    </div>

                    {/* Automated Public Reply */}
                    {didMatch ? (
                      firstPublicReply ? (
                        <div className="ml-9 flex items-start gap-2.5">
                          <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#0B0D12] text-[9px] font-bold text-white">
                            {cleanHandle.slice(0, 2).toUpperCase()}
                          </span>
                          <div className="min-w-0 flex-1 text-[12px]">
                            <p className="text-[#0B0D12]">
                              <span className="font-semibold">{cleanHandle}</span>{" "}
                              <span className="text-[10px] text-[#1D4ED8]">
                                · Auto reply
                              </span>
                            </p>
                            <p className="mt-0.5 text-[#0B0D12]">
                              {firstPublicReply}
                            </p>
                            <p className="mt-1 text-[10.5px] text-[#8A94A6]">
                              Matched {matchedKeyword ? `"${matchedKeyword}"` : triggerType.replace("_", " ")}
                            </p>
                          </div>
                        </div>
                      ) : (
                        <div className="rounded-xl border border-[#EAECEF] bg-[#F8F9FA] px-3 py-2.5 text-[11px] text-[#525866]">
                          Public comment reply is turned off — follower gets a DM directly.
                        </div>
                      )
                    ) : (
                      <div className="rounded-xl border border-[#EAECEF] bg-[#F8F9FA] px-3 py-2.5 text-[11px] text-[#525866]">
                        No trigger match for this comment. Try{" "}
                        <span className="font-semibold text-[#0B0D12]">
                          {keywordList[0] || "any text"}
                        </span>
                        .
                      </div>
                    )}
                  </div>

                  {/* Fake IG Comment Bar */}
                  <div className="border-t border-[#EFEFEF] px-3.5 pb-4 pt-2.5">
                    <div className="flex items-center gap-2 rounded-full border border-[#EAECEF] px-3 py-1.5 text-[11.5px] text-[#8A94A6]">
                      <span className="flex h-5 w-5 items-center justify-center rounded-full bg-[#F2F4F7] text-[8px] font-semibold text-[#344054]">
                        MB
                      </span>
                      <span className="flex-1">Add a comment for {cleanHandle}…</span>
                      <Smiley className="h-4 w-4 text-[#525866]" />
                    </div>
                  </div>
                </div>
                <div className="absolute bottom-1.5 left-1/2 h-1 w-28 -translate-x-1/2 rounded-full bg-[#0B0D12]/20" />
              </motion.div>
            )}

            {/* SCREEN 3: AUTHENTIC INSTAGRAM DIRECT */}
            {view === "dm" && (
              <motion.div
                key="dm"
                initial={prefersReducedMotion ? false : { opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={prefersReducedMotion ? undefined : { opacity: 0 }}
                transition={{ duration: 0.18 }}
                className="flex h-full w-full flex-col bg-white"
              >
                {/* Status Bar */}
                <div className="flex items-center justify-between px-5 pt-2.5 text-[11px] font-semibold text-[#0B0D12]">
                  <span>9:41</span>
                  <span>5G</span>
                </div>

                {/* IG Direct Header */}
                <div className="mt-2 flex items-center justify-between border-b border-[#EFEFEF] px-3.5 pb-2.5">
                  <div className="flex items-center gap-2.5">
                    <ArrowLeft className="h-4 w-4 text-[#0B0D12]" />
                    <span className="flex h-7 w-7 items-center justify-center rounded-full bg-[#0B0D12] text-[9px] font-bold text-white">
                      {cleanHandle.slice(0, 2).toUpperCase()}
                    </span>
                    <div>
                      <p className="text-[12.5px] font-semibold leading-tight text-[#0B0D12]">
                        {cleanHandle}
                      </p>
                      <p className="text-[10px] text-[#8A94A6]">{scopeTag}</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-3 text-[#0B0D12]">
                    <Phone className="h-4 w-4" />
                    <VideoCamera className="h-4 w-4" />
                  </div>
                </div>

                {/* Messages Area */}
                <div className="flex-1 space-y-2.5 overflow-y-auto px-3.5 py-4">
                  <p className="text-center text-[10px] text-[#8A94A6]">Today 9:41 AM</p>

                  {hasFlowSteps ? (
                    (() => {
                      const nodes: React.ReactNode[] = [];
                      let stoppedAtNotFollowing = false;

                      if (triggerType === "keyword" || triggerType === "any_comment") {
                        nodes.push(
                          <p
                            key="private-reply-meta"
                            className="px-2 pb-1 text-center text-[10px] leading-snug text-[#667085]"
                          >
                            <span className="font-semibold text-[#0B0D12]">{cleanHandle}</span>{" "}
                            messaged you about a comment you made on their post
                          </p>
                        );
                      } else {
                        nodes.push(
                          <div key="incoming-dm" className="flex items-end gap-1.5">
                            <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#F2F4F7] text-[8px] font-semibold text-[#344054]">
                              MB
                            </span>
                            <div className="max-w-[78%] rounded-[18px] rounded-bl-[5px] bg-[#EFEFEF] px-3.5 py-2 text-[12px] leading-snug text-[#0B0D12]">
                              {testText || "Send it please"}
                            </div>
                          </div>
                        );
                      }

                      for (let i = 0; i < flowSteps.length; i++) {
                        const step = flowSteps[i];
                        if (step.type === "button_prompt") {
                          const label = step.buttonLabel.trim() || "Send me the access";
                          nodes.push(
                            <div
                              key={step.id}
                              className="mr-auto max-w-[88%] overflow-hidden rounded-[18px] rounded-bl-[5px] border border-[#EAECEF] bg-[#F8F9FA] text-[11.5px] text-[#0B0D12]"
                            >
                              <p className="whitespace-pre-wrap break-words px-3.5 py-2.5 leading-snug">
                                {replaceVars(step.message || "Tap below to get access.")}
                              </p>
                              <div className="border-t border-[#EAECEF] bg-white py-2 text-center font-semibold text-[#1D4ED8]">
                                {label}
                              </div>
                            </div>
                          );
                          if (i < flowSteps.length - 1) {
                            nodes.push(
                              <div
                                key={`${step.id}-tap`}
                                className="ml-auto max-w-[78%] rounded-[18px] rounded-br-[5px] bg-[#1D4ED8] px-3 py-1.5 text-[11px] font-medium text-white"
                              >
                                {label}
                              </div>
                            );
                          }
                        } else if (step.type === "follow_gate") {
                          const visitLbl = step.visitLabel.trim() || "Visit Profile";
                          const confirmLbl = step.confirmLabel.trim() || "I'm following";
                          if (!simFollowing) {
                            nodes.push(
                              <div
                                key={step.id}
                                className="mr-auto max-w-[88%] overflow-hidden rounded-[18px] rounded-bl-[5px] border border-[#EAECEF] bg-[#F8F9FA] text-[11.5px] text-[#0B0D12]"
                              >
                                <p className="whitespace-pre-wrap break-words px-3.5 py-2.5 leading-snug">
                                  {replaceVars(
                                    step.message ||
                                      "Looks like you haven't followed me yet. Visit my profile and tap Follow."
                                  )}
                                </p>
                                <div className="divide-y divide-[#EAECEF] border-t border-[#EAECEF] bg-white text-center font-semibold text-[#1D4ED8]">
                                  <div className="py-2">{visitLbl}</div>
                                  <div className="py-2">{confirmLbl}</div>
                                </div>
                              </div>
                            );
                            nodes.push(
                              <div
                                key={`${step.id}-tap-no`}
                                className="ml-auto max-w-[78%] rounded-[18px] rounded-br-[5px] bg-[#1D4ED8] px-3 py-1.5 text-[11px] font-medium text-white"
                              >
                                {confirmLbl}
                              </div>
                            );
                            nodes.push(
                              <div
                                key={`${step.id}-retry`}
                                className="mr-auto max-w-[88%] overflow-hidden rounded-[18px] rounded-bl-[5px] border border-[#EAECEF] bg-[#F8F9FA] text-[11.5px] text-[#0B0D12]"
                              >
                                <p className="whitespace-pre-wrap break-words px-3.5 py-2.5 leading-snug">
                                  {replaceVars(
                                    step.notFollowingMessage ||
                                      "Still not following yet — hit Follow and tap again."
                                  )}
                                </p>
                                <div className="divide-y divide-[#EAECEF] border-t border-[#EAECEF] bg-white text-center font-semibold text-[#1D4ED8]">
                                  <div className="py-2">{visitLbl}</div>
                                  <div className="py-2">{confirmLbl}</div>
                                </div>
                              </div>
                            );
                            stoppedAtNotFollowing = true;
                            break;
                          }
                          nodes.push(
                            <div
                              key={step.id}
                              className="mr-auto max-w-[88%] rounded-[14px] border border-[#EAECEF] bg-[#F8F9FA] px-3 py-1.5 text-[10.5px] text-[#525866]"
                            >
                              Follow check passed — skipping straight to next step
                            </div>
                          );
                        } else if (step.type === "link_delivery") {
                          const stepBtns = step.buttons
                            .filter((b) => b.label.trim())
                            .slice(0, 3);
                          nodes.push(
                            <div
                              key={step.id}
                              className="mr-auto max-w-[88%] overflow-hidden rounded-[18px] rounded-bl-[5px] bg-[#1D4ED8] text-[11.5px] text-white"
                            >
                              <p className="whitespace-pre-wrap break-words px-3.5 py-2.5 leading-snug">
                                {replaceVars(step.message || "Here is your link!")}
                              </p>
                              {stepBtns.length > 0 && (
                                <div className="divide-y divide-white/20 border-t border-white/20 text-center font-semibold text-white">
                                  {stepBtns.map((lnk, idx) => (
                                    <div key={`${lnk.label}-${idx}`} className="py-2">
                                      {lnk.label}
                                    </div>
                                  ))}
                                </div>
                              )}
                            </div>
                          );
                        } else {
                          const optBtn = step.buttonLabel?.trim();
                          nodes.push(
                            <div
                              key={step.id}
                              className="mr-auto max-w-[88%] overflow-hidden rounded-[18px] rounded-bl-[5px] border border-[#EAECEF] bg-[#F8F9FA] text-[11.5px] text-[#0B0D12]"
                            >
                              <p className="whitespace-pre-wrap break-words px-3.5 py-2.5 leading-snug">
                                {replaceVars(step.message || "Drop your email below!")}
                              </p>
                              {optBtn && (
                                <div className="border-t border-[#EAECEF] bg-white py-2 text-center font-semibold text-[#1D4ED8]">
                                  {optBtn}
                                </div>
                              )}
                            </div>
                          );
                        }
                      }

                      if (!stoppedAtNotFollowing) {
                        nodes.push(
                          <p
                            key="ai-handoff-note"
                            className="pt-1 text-center text-[10px] text-[#8A94A6]"
                          >
                            AI Closer takes over next
                          </p>
                        );
                      }

                      return nodes;
                    })()
                  ) : (
                    <>
                      {/* Incoming Follower Bubble */}
                      <div className="flex items-end gap-1.5">
                        <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#F2F4F7] text-[8px] font-semibold text-[#344054]">
                          MB
                        </span>
                        <div className="max-w-[78%] rounded-[18px] rounded-bl-[5px] bg-[#EFEFEF] px-3.5 py-2 text-[12px] leading-snug text-[#0B0D12]">
                          {testText || "Send it please"}
                        </div>
                      </div>

                      {/* Interactive Follow-Gate Flow Preview */}
                      {followGateEnabled ? (
                        <>
                          <div className="ml-auto max-w-[88%] overflow-hidden rounded-[18px] rounded-br-[5px] border border-[#EAECEF] bg-[#F8F9FA] text-[12px] text-[#0B0D12]">
                            <p className="px-3.5 py-2.5 leading-snug">
                              {followGateMessage.trim() ||
                                "Tap Follow on our profile to unlock your link."}
                            </p>
                            <div className="divide-y divide-[#EAECEF] border-t border-[#EAECEF] bg-white text-center text-[11.5px] font-semibold text-[#1D4ED8]">
                              <div className="py-2">{followGateVisitLabel || "Visit Profile"}</div>
                              <div className="py-2">{followGateConfirmLabel || "I'm following"}</div>
                            </div>
                          </div>

                          <div className="flex items-end gap-1.5">
                            <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#F2F4F7] text-[8px] font-semibold text-[#344054]">
                              MB
                            </span>
                            <div className="max-w-[78%] rounded-[18px] rounded-bl-[5px] bg-[#EFEFEF] px-3 py-1.5 text-[11.5px] text-[#0B0D12]">
                              {followGateConfirmLabel || "I'm following"}
                            </div>
                          </div>

                          {simFollowing ? (
                            <div className="ml-auto max-w-[88%] overflow-hidden rounded-[18px] rounded-br-[5px] bg-[#1D4ED8] text-[12px] text-white">
                              <p className="whitespace-pre-wrap break-words px-3.5 py-2.5 leading-relaxed">
                                {replaceVars(rewardDmMessage.trim() || renderedDm)}
                              </p>
                              {validLinks.length > 0 && (
                                <div className="divide-y divide-white/20 border-t border-white/20 text-center text-[11.5px] font-semibold text-white">
                                  {validLinks.slice(0, 3).map((lnk, idx) => (
                                    <div key={`${lnk.label}-${idx}`} className="py-2">
                                      {lnk.label}
                                    </div>
                                  ))}
                                </div>
                              )}
                            </div>
                          ) : (
                            <div className="ml-auto max-w-[88%] overflow-hidden rounded-[18px] rounded-br-[5px] border border-[#EAECEF] bg-[#F8F9FA] text-[11.5px] text-[#0B0D12]">
                              <p className="px-3.5 py-2.5 leading-snug">
                                {followGateNotFollowingMessage}
                              </p>
                              <div className="divide-y divide-[#EAECEF] border-t border-[#EAECEF] bg-white text-center font-semibold text-[#1D4ED8]">
                                <div className="py-2">{followGateVisitLabel || "Visit Profile"}</div>
                                <div className="py-2">{followGateConfirmLabel || "I'm following"}</div>
                              </div>
                            </div>
                          )}
                        </>
                      ) : confirmBeforeLink ? (
                        <>
                          <div className="ml-auto max-w-[88%] overflow-hidden rounded-[18px] rounded-br-[5px] bg-[#1D4ED8] text-[12px] text-white">
                            <p className="whitespace-pre-wrap break-words px-3.5 py-2.5 leading-relaxed">
                              {renderedDm}
                            </p>
                            <div className="border-t border-white/20 py-2 text-center text-[11.5px] font-semibold">
                              {confirmButtonLabel || "Send me the guide"}
                            </div>
                          </div>
                          {validLinks.length > 0 && (
                            <div className="ml-auto max-w-[86%] overflow-hidden rounded-[18px] rounded-br-[5px] border border-[#EAECEF] bg-[#F8F9FA] text-[11.5px] text-[#0B0D12]">
                              <div className="divide-y divide-[#EAECEF] text-center font-semibold text-[#1D4ED8]">
                                {validLinks.slice(0, 3).map((lnk, idx) => (
                                  <div key={`${lnk.label}-${idx}`} className="py-2">
                                    {lnk.label}
                                  </div>
                                ))}
                              </div>
                            </div>
                          )}
                        </>
                      ) : (
                        <div className="ml-auto max-w-[88%] overflow-hidden rounded-[18px] rounded-br-[5px] bg-[#1D4ED8] text-[12px] leading-relaxed text-white">
                          <p className="whitespace-pre-wrap break-words px-3.5 py-2.5">
                            {renderedDm}
                          </p>
                          {validLinks.length > 0 && (
                            <div className="divide-y divide-white/20 border-t border-white/20 text-center text-[11.5px] font-semibold text-white">
                              {validLinks.slice(0, 3).map((lnk, idx) => (
                                <div key={`${lnk.label}-${idx}`} className="py-2">
                                  {lnk.label}
                                </div>
                              ))}
                            </div>
                          )}
                        </div>
                      )}
                    </>
                  )}

                  <p className="text-right text-[10px] text-[#8A94A6]">
                    {safetyMode === "auto_send" ? "Sent" : "Held in Drafts"}
                  </p>
                </div>

                {/* Authentic IG Direct Composer Bar */}
                <div className="px-3 pb-4 pt-2">
                  <div className="flex items-center gap-2 rounded-full bg-[#F2F4F7] py-1.5 pl-1.5 pr-3 text-[#525866]">
                    <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#1D4ED8] text-white">
                      <Camera className="h-3.5 w-3.5" weight="fill" />
                    </span>
                    <span className="flex-1 text-[11.5px] text-[#8A94A6]">
                      Message…
                    </span>
                    <Microphone className="h-4 w-4" />
                    <ImageIcon className="h-4 w-4" />
                  </div>
                </div>
                <div className="mx-auto mb-1.5 h-1 w-28 rounded-full bg-[#0B0D12]/15" />
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>

      {/* Compact Interactive Test Input */}
      <div className="mt-4 w-full max-w-[290px] space-y-2">
        {hasFollowGate && view === "dm" && (
          <div className="grid grid-cols-2 rounded-full border border-[#EAECEF] bg-white p-0.5 text-[11px] font-medium">
            <button
              type="button"
              aria-pressed={simFollowing}
              onClick={() => setSimFollowing(true)}
              className={cn(
                "rounded-full py-1 transition-colors",
                simFollowing ? "bg-[#1D4ED8] text-white" : "text-[#667085]"
              )}
            >
              Following
            </button>
            <button
              type="button"
              aria-pressed={!simFollowing}
              onClick={() => setSimFollowing(false)}
              className={cn(
                "rounded-full py-1 transition-colors",
                !simFollowing ? "bg-[#0B0D12] text-white" : "text-[#667085]"
              )}
            >
              Not following
            </button>
          </div>
        )}
        <div className="flex items-center gap-2 rounded-full border border-[#EAECEF] bg-white px-3 py-1.5 focus-within:border-[#1D4ED8]">
          <Play className="h-3.5 w-3.5 shrink-0 text-[#1D4ED8]" weight="fill" />
          <input
            type="text"
            aria-label="Test follower comment"
            value={simInput}
            onChange={(e) => onSimInputChange(e.target.value)}
            placeholder={keywordList[0] ? `Try "${keywordList[0]}"…` : "Test a comment…"}
            className="min-w-0 flex-1 bg-transparent text-base text-[#0B0D12] placeholder:text-[#8A94A6] focus:outline-none sm:text-xs"
          />
        </div>
        {keywordList.length > 0 && (
          <div className="flex flex-wrap justify-center gap-1">
            {keywordList.slice(0, 4).map((kw) => (
              <button
                key={kw}
                type="button"
                onClick={() => onSimInputChange(kw)}
                className="rounded-full border border-[#EAECEF] bg-[#F8F9FA] px-2.5 py-0.5 text-[11px] font-medium text-[#525866] transition-colors hover:border-[#1D4ED8] hover:text-[#1D4ED8]"
              >
                {kw}
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
