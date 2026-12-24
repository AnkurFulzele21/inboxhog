"use client";

import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import {
  ChatCircleDots,
  ChatTeardropText,
  CaretDown,
  Lightning,
  PaperPlaneTilt,
  Plus,
  Trash,
  X,
} from "@phosphor-icons/react";
import { ToggleSwitch } from "@/components/ui/toggle-switch";
import { isTopOverlay, popOverlay, pushOverlay } from "@/components/ui/overlay-stack";
import { InstagramPhonePreview } from "./InstagramPhonePreview";
import { cn } from "@/lib/utils";
import type {
  ApprovedLink,
  StudioAccount,
  StudioFolder,
  StudioPlaybook,
} from "./SchedulePlaybookStudio";

const EDITORIAL_EASE: [number, number, number, number] = [0.22, 1, 0.36, 1];

export interface WorkflowRecipe {
  id: string;
  title: string;
  triggerType: StudioPlaybook["trigger_type"];
  keywords: string;
  publicReplies: string;
  openingDm: string;
  goal: string;
  linkLabel: string;
  linkUrl: string;
}

const RECIPES: WorkflowRecipe[] = [
  {
    id: "lead-magnet",
    title: "Lead magnet drop",
    triggerType: "keyword",
    keywords: "GUIDE, FREE",
    publicReplies: "Sent the guide to your DMs.\nCheck your inbox — dropped the link.",
    openingDm: "Hey {{handle}}, here is the guide you asked for. Reply with your email for future updates.",
    goal: "Deliver the approved guide link, answer quick questions, and capture their email politely.",
    linkLabel: "Free Guide",
    linkUrl: "https://inboxhog.com",
  },
  {
    id: "waitlist",
    title: "Waitlist collector",
    triggerType: "keyword",
    keywords: "WAITLIST, EARLY",
    publicReplies: "Sent your early-access invite.\nCheck your DMs.",
    openingDm: "Hey {{handle}}, what email should I reserve your spot under?",
    goal: "Capture the user's email for early access and ask what they are building.",
    linkLabel: "Early Access",
    linkUrl: "https://inboxhog.com",
  },
  {
    id: "book-call",
    title: "Book a call",
    triggerType: "keyword",
    keywords: "CALL, AUDIT",
    publicReplies: "Sent booking details.\nCheck your DMs.",
    openingDm: "Hey {{handle}}, what is the biggest bottleneck you are hitting right now?",
    goal: "Qualify briefly and share only the approved booking link when intent is strong.",
    linkLabel: "Book a Call",
    linkUrl: "https://inboxhog.com/pricing",
  },
  {
    id: "link-drop",
    title: "Product link drop",
    triggerType: "keyword",
    keywords: "LINK, SHOP",
    publicReplies: "Dropped the link in your DMs.\nSent it over.",
    openingDm: "Hey {{handle}}, here is the exact link from the Reel.",
    goal: "Share the approved product link and answer simple product questions.",
    linkLabel: "View Link",
    linkUrl: "https://inboxhog.com",
  },
  {
    id: "faq-concierge",
    title: "DM FAQ closer",
    triggerType: "dm_inbound",
    keywords: "",
    publicReplies: "Thanks for reaching out.",
    openingDm: "Hey {{handle}}, happy to help with pricing or setup. What are you looking for?",
    goal: "Answer pricing and onboarding questions clearly using approved links only.",
    linkLabel: "Compare Plans",
    linkUrl: "https://inboxhog.com/compare",
  },
];

const TRIGGER_OPTIONS: Array<{
  id: StudioPlaybook["trigger_type"];
  label: string;
  icon: typeof Lightning;
}> = [
  { id: "keyword", label: "Keyword", icon: Lightning },
  { id: "any_comment", label: "Any comment", icon: ChatCircleDots },
  { id: "story_reply", label: "Story reply", icon: ChatTeardropText },
  { id: "dm_inbound", label: "Inbound DM", icon: PaperPlaneTilt },
];

export function AutomationStudioOverlay({
  open,
  onClose,
  accounts,
  folders,
  editingPlaybook,
  prefillMedia,
  onSaved,
}: {
  open: boolean;
  onClose: () => void;
  accounts: StudioAccount[];
  folders: StudioFolder[];
  editingPlaybook: StudioPlaybook | null;
  prefillMedia?: { accountId: string; label: string; mediaId: string } | null;
  onSaved: (
    playbook: StudioPlaybook,
    meta: { isEdit: boolean; migrationRequired?: boolean }
  ) => void;
}) {
  const prefersReducedMotion = useReducedMotion();

  const [name, setName] = useState("");
  const [accountId, setAccountId] = useState(accounts[0]?.id ?? "");
  const [folderId, setFolderId] = useState("");
  const [triggerType, setTriggerType] =
    useState<StudioPlaybook["trigger_type"]>("keyword");
  const [keywords, setKeywords] = useState("GUIDE");
  const [targetScope, setTargetScope] = useState<
    "any_post" | "specific_post" | "next_post"
  >("any_post");
  const [targetMediaId, setTargetMediaId] = useState("");
  const [publicReplyOn, setPublicReplyOn] = useState(true);
  const [publicReplies, setPublicReplies] = useState(
    "Sent it to your DMs.\nCheck your inbox."
  );
  const [openingDm, setOpeningDm] = useState(
    "Hey {{handle}}, here is the link you asked for."
  );
  const [links, setLinks] = useState<ApprovedLink[]>([
    { label: "Free Guide", url: "https://inboxhog.com" },
  ]);
  const [followGateOn, setFollowGateOn] = useState(false);
  const [followGateMsg, setFollowGateMsg] = useState(
    "Tap Follow on our profile so we can send your link."
  );
  const [followGateVisitLabel, setFollowGateVisitLabel] = useState("Visit Profile");
  const [followGateConfirmLabel, setFollowGateConfirmLabel] = useState("I'm following");
  const [followGateNotFollowingMsg, setFollowGateNotFollowingMsg] = useState(
    "Looks like you're not following yet! Tap Visit Profile, hit Follow, then tap I'm following to unlock your link."
  );
  const [confirmBeforeLink, setConfirmBeforeLink] = useState(false);
  const [confirmButtonLabel, setConfirmButtonLabel] = useState("Send me the guide");
  const [rewardDmMsg, setRewardDmMsg] = useState("");
  const [aiGoal, setAiGoal] = useState(
    "Answer quick questions, share approved links only, and ask for their email."
  );
  const [safetyMode, setSafetyMode] = useState<"draft_approve" | "auto_send">(
    "auto_send"
  );
  const [recipesOpen, setRecipesOpen] = useState(false);
  const [simInput, setSimInput] = useState("GUIDE please");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const accountsRef = useRef(accounts);
  accountsRef.current = accounts;
  const overlayIdRef = useRef(Symbol("automation-studio"));
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    if (!open) return;
    setError(null);
    setRecipesOpen(false);
    if (editingPlaybook) {
      setName(editingPlaybook.name);
      setAccountId(editingPlaybook.social_account_id);
      setFolderId(editingPlaybook.folder_id ?? "");
      setTriggerType(editingPlaybook.trigger_type);
      setKeywords(editingPlaybook.trigger_keywords.join(", "));
      setTargetScope(editingPlaybook.target_scope ?? "any_post");
      setTargetMediaId(editingPlaybook.target_media_id ?? "");
      const replies = editingPlaybook.public_reply_templates ?? [];
      setPublicReplyOn(replies.length > 0);
      setPublicReplies(replies.join("\n") || "Sent it to your DMs.");
      setOpeningDm(editingPlaybook.opening_dm_template);
      setLinks(
        editingPlaybook.approved_links.length > 0
          ? editingPlaybook.approved_links
          : [{ label: "", url: "" }]
      );
      setFollowGateOn(Boolean(editingPlaybook.follow_gate_enabled));
      setFollowGateMsg(
        editingPlaybook.follow_gate_message ||
          "Tap Follow on our profile so we can send your link."
      );
      const fc = editingPlaybook.flow_config ?? {};
      setFollowGateVisitLabel(fc.followGateVisitLabel || "Visit Profile");
      setFollowGateConfirmLabel(fc.followGateConfirmLabel || "I'm following");
      setFollowGateNotFollowingMsg(
        fc.followGateNotFollowingMessage ||
          "Looks like you're not following yet! Tap Visit Profile, hit Follow, then tap I'm following to unlock your link."
      );
      setConfirmBeforeLink(Boolean(fc.confirmBeforeLink));
      setConfirmButtonLabel(fc.confirmButtonLabel || "Send me the guide");
      setRewardDmMsg(fc.rewardDmMessage || "");
      setAiGoal(editingPlaybook.ai_closer_goal);
      setSafetyMode(editingPlaybook.safety_mode);
      setSimInput(editingPlaybook.trigger_keywords[0] || "GUIDE");
    } else if (prefillMedia) {
      setName(`${prefillMedia.label} funnel`);
      setAccountId(prefillMedia.accountId);
      setFolderId("");
      setTriggerType("keyword");
      setKeywords("LINK");
      setTargetScope("specific_post");
      setTargetMediaId(prefillMedia.mediaId);
      setPublicReplyOn(true);
      setPublicReplies("Sent it to your DMs.\nCheck your inbox.");
      setOpeningDm("Hey {{handle}}, here is the link from that Reel.");
      setLinks([{ label: "Open Link", url: "https://inboxhog.com" }]);
      setFollowGateOn(false);
      setFollowGateMsg("Tap Follow on our profile so we can send your link.");
      setFollowGateVisitLabel("Visit Profile");
      setFollowGateConfirmLabel("I'm following");
      setFollowGateNotFollowingMsg(
        "Looks like you're not following yet! Tap Visit Profile, hit Follow, then tap I'm following to unlock your link."
      );
      setConfirmBeforeLink(false);
      setConfirmButtonLabel("Send me the guide");
      setRewardDmMsg("");
      setAiGoal("Share only the approved link and answer quick questions.");
      setSafetyMode("auto_send");
      setSimInput("LINK");
    } else {
      setName("");
      setAccountId(accountsRef.current[0]?.id ?? "");
      setFolderId("");
      setTriggerType("keyword");
      setKeywords("GUIDE");
      setTargetScope("any_post");
      setTargetMediaId("");
      setPublicReplyOn(true);
      setPublicReplies("Sent it to your DMs.\nCheck your inbox.");
      setOpeningDm("Hey {{handle}}, here is the guide you asked for.");
      setLinks([{ label: "Free Guide", url: "https://inboxhog.com" }]);
      setFollowGateOn(false);
      setFollowGateMsg("Tap Follow on our profile so we can send your link.");
      setFollowGateVisitLabel("Visit Profile");
      setFollowGateConfirmLabel("I'm following");
      setFollowGateNotFollowingMsg(
        "Looks like you're not following yet! Tap Visit Profile, hit Follow, then tap I'm following to unlock your link."
      );
      setConfirmBeforeLink(false);
      setConfirmButtonLabel("Send me the guide");
      setRewardDmMsg("");
      setAiGoal(
        "Answer quick questions, share approved links only, and ask for their email."
      );
      setSafetyMode("auto_send");
      setSimInput("GUIDE please");
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, editingPlaybook?.id, prefillMedia?.mediaId]);

  useEffect(() => {
    if (!open) return;
    const id = overlayIdRef.current;
    pushOverlay(id);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && isTopOverlay(id)) {
        if (recipesOpen) setRecipesOpen(false);
        else onCloseRef.current();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
      popOverlay(id);
    };
  }, [open, recipesOpen]);

  const applyRecipe = (recipe: WorkflowRecipe) => {
    setName(recipe.title);
    setTriggerType(recipe.triggerType);
    setKeywords(recipe.keywords);
    setPublicReplyOn(true);
    setPublicReplies(recipe.publicReplies);
    setOpeningDm(recipe.openingDm);
    setAiGoal(recipe.goal);
    setLinks([{ label: recipe.linkLabel, url: recipe.linkUrl }]);
    setSimInput(recipe.keywords.split(",")[0]?.trim() || "Pricing?");
    setRecipesOpen(false);
  };

  const handleSave = async () => {
    setError(null);
    if (!accountId) {
      setError("Connect an Instagram account in Settings first.");
      return;
    }
    const cleanName = name.trim() || "Untitled automation";
    const kwList = keywords
      .split(",")
      .map((k) => k.trim())
      .filter(Boolean);
    if (triggerType === "keyword" && kwList.length === 0) {
      setError("Add at least one trigger keyword.");
      return;
    }
    if (targetScope === "specific_post" && !targetMediaId.trim()) {
      setError("Enter an Instagram Media ID for Specific Reel targeting.");
      return;
    }
    const replyList = publicReplyOn
      ? publicReplies
          .split("\n")
          .map((r) => r.trim())
          .filter(Boolean)
      : ["Sent it to your DMs."];
    const cleanLinks = links
      .map((l) => ({ label: l.label.trim(), url: l.url.trim() }))
      .filter((l) => l.label && l.url);

    for (const link of cleanLinks) {
      try {
        const parsed = new URL(link.url);
        if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
          setError(`"${link.label}" must start with https:// or http://.`);
          return;
        }
      } catch {
        setError(`Enter a valid URL for "${link.label}".`);
        return;
      }
    }

    setSaving(true);
    try {
      const isEdit = Boolean(editingPlaybook);
      const res = await fetch(
        isEdit ? `/api/playbooks/${editingPlaybook!.id}` : "/api/playbooks",
        {
          method: isEdit ? "PATCH" : "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            ...(isEdit ? {} : { socialAccountId: accountId }),
            name: cleanName,
            triggerType,
            triggerKeywords: triggerType === "keyword" ? kwList : [],
            publicReplyTemplates:
              replyList.length > 0 ? replyList : ["Sent it to your DMs."],
            openingDmTemplate: openingDm.trim(),
            aiCloserGoal: aiGoal.trim(),
            approvedLinks: cleanLinks,
            safetyMode,
            folderId: folderId || null,
            targetScope,
            targetMediaId:
              targetScope === "specific_post" ? targetMediaId.trim() : null,
            followGateEnabled: followGateOn,
            followGateMessage: followGateOn ? followGateMsg.trim() || null : null,
            flowConfig: {
              ctaButtons: cleanLinks
                .slice(0, 3)
                .map((l) => ({ label: l.label.slice(0, 20), url: l.url })),
              confirmBeforeLink,
              confirmButtonLabel: (confirmButtonLabel.trim() || "Send me the guide").slice(0, 20),
              followGateVisitLabel: (followGateVisitLabel.trim() || "Visit Profile").slice(0, 20),
              followGateConfirmLabel: (followGateConfirmLabel.trim() || "I'm following").slice(0, 20),
              followGateNotFollowingMessage:
                followGateNotFollowingMsg.trim() ||
                "Looks like you're not following yet! Tap Visit Profile, hit Follow, then tap I'm following to unlock your link.",
              ...(rewardDmMsg.trim() ? { rewardDmMessage: rewardDmMsg.trim() } : {}),
            },
          }),
        }
      );
      const json = (await res.json().catch(() => ({}))) as {
        playbook?: StudioPlaybook;
        migrationRequired?: boolean;
        error?: string;
      };
      if (!res.ok || !json.playbook) {
        throw new Error(json.error || "Could not save automation.");
      }
      onSaved(json.playbook, { isEdit, migrationRequired: json.migrationRequired });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save automation.");
    } finally {
      setSaving(false);
    }
  };

  const activeHandle =
    accounts.find((a) => a.id === accountId)?.handle || "yourbrand";

  return (
    <AnimatePresence>
      {open ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-5"
          role="dialog"
          aria-modal="true"
          aria-label="Automation Studio"
        >
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: prefersReducedMotion ? 0 : 0.18 }}
            onClick={onClose}
            className="absolute inset-0 bg-[#0B0D12]/28 backdrop-blur-[3px]"
          />

          <motion.div
            initial={
              prefersReducedMotion
                ? { opacity: 0 }
                : { opacity: 0, scale: 0.97, y: 12 }
            }
            animate={
              prefersReducedMotion
                ? { opacity: 1 }
                : { opacity: 1, scale: 1, y: 0 }
            }
            exit={
              prefersReducedMotion
                ? { opacity: 0 }
                : { opacity: 0, scale: 0.98, y: 8 }
            }
            transition={
              prefersReducedMotion
                ? { duration: 0.1 }
                : { duration: 0.28, ease: EDITORIAL_EASE }
            }
            className="relative z-10 flex h-full max-h-[860px] w-full max-w-6xl flex-col overflow-hidden rounded-[24px] border border-[#EAECEF] bg-white shadow-[0_32px_80px_rgba(11,13,18,0.16)]"
          >
            {/* Minimal Studio Top Bar */}
            <header className="flex shrink-0 flex-wrap items-center justify-between gap-3 border-b border-[#EAECEF] px-5 py-3.5">
              <div className="flex min-w-0 flex-1 items-center gap-3">
                <button
                  type="button"
                  aria-label="Close Automation Studio"
                  onClick={onClose}
                  className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-[#667085] hover:bg-[#F2F4F7] hover:text-[#0B0D12]"
                >
                  <X className="h-4 w-4" />
                </button>
                <input
                  type="text"
                  aria-label="Automation name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Untitled automation…"
                  className="font-display min-w-0 flex-1 bg-transparent text-base font-semibold tracking-[-0.02em] text-[#0B0D12] placeholder:text-[#98A2B3] focus:outline-none sm:text-lg"
                />
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {/* Compact Recipes Popover */}
                <div className="relative">
                  <button
                    type="button"
                    aria-expanded={recipesOpen}
                    onClick={() => setRecipesOpen((p) => !p)}
                    className="inline-flex h-8 items-center gap-1 rounded-full border border-[#EAECEF] bg-[#F8F9FA] px-3 text-xs font-medium text-[#344054] hover:bg-[#F2F4F7]"
                  >
                    Recipes
                    <CaretDown className="h-3 w-3 text-[#667085]" />
                  </button>
                  {recipesOpen && (
                    <div className="absolute right-0 top-[calc(100%+6px)] z-30 w-52 rounded-2xl border border-[#EAECEF] bg-white p-1.5 shadow-[0_16px_40px_rgba(11,13,18,0.12)]">
                      {RECIPES.map((r) => (
                        <button
                          key={r.id}
                          type="button"
                          onClick={() => applyRecipe(r)}
                          className="flex w-full items-center rounded-xl px-3 py-2 text-left text-xs font-medium text-[#344054] hover:bg-[#F8F9FA] hover:text-[#1D4ED8]"
                        >
                          {r.title}
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                {/* Draft / Auto Segmented Control */}
                <div className="inline-flex rounded-full border border-[#EAECEF] bg-[#F5F6F8] p-0.5 text-xs font-medium">
                  {(
                    [
                      { id: "draft_approve", label: "Draft" },
                      { id: "auto_send", label: "Auto" },
                    ] as const
                  ).map((mode) => (
                    <button
                      key={mode.id}
                      type="button"
                      onClick={() => setSafetyMode(mode.id)}
                      className={cn(
                        "rounded-full px-3 py-1 transition-all",
                        safetyMode === mode.id
                          ? "bg-white text-[#0B0D12] shadow-[0_1px_2px_rgba(11,13,18,0.08)]"
                          : "text-[#667085]"
                      )}
                    >
                      {mode.label}
                    </button>
                  ))}
                </div>

                <button
                  type="button"
                  disabled={saving || accounts.length === 0}
                  onClick={() => void handleSave()}
                  className="inline-flex h-8 items-center rounded-full bg-[#1D4ED8] px-4 text-xs font-semibold text-white transition-colors hover:bg-[#1E40AF] disabled:opacity-45"
                >
                  {saving ? "Saving…" : editingPlaybook ? "Save" : "Publish"}
                </button>
              </div>
            </header>

            {error && (
              <div
                role="alert"
                className="border-b border-[#EAECEF] bg-[#F8F9FA] px-6 py-2.5 text-xs font-medium text-[#B42318]"
              >
                {error}
              </div>
            )}

            {/* 2-Column Split Studio */}
            <div className="grid min-h-0 flex-1 grid-cols-1 lg:grid-cols-[minmax(0,1fr)_390px]">
              {/* Left: Calm Minimalist Steps */}
              <div className="space-y-5 overflow-y-auto p-5 sm:p-7">
                {/* Step 1: Trigger */}
                <section className="rounded-2xl border border-[#EAECEF] bg-white p-5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="font-display text-sm font-semibold text-[#0B0D12]">
                      When this happens
                    </h3>
                    {accounts.length > 1 && (
                      <select
                        aria-label="Instagram account"
                        value={accountId}
                        onChange={(e) => setAccountId(e.target.value)}
                        className="rounded-full border border-[#EAECEF] bg-[#F8F9FA] px-3 py-1 text-base text-[#344054] sm:text-xs"
                      >
                        {accounts.map((a) => (
                          <option key={a.id} value={a.id}>
                            @{a.handle.replace(/^@+/, "")}
                          </option>
                        ))}
                      </select>
                    )}
                  </div>

                  <div className="mt-3.5 grid grid-cols-2 gap-2 sm:grid-cols-4">
                    {TRIGGER_OPTIONS.map((opt) => {
                      const Icon = opt.icon;
                      const active = triggerType === opt.id;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => setTriggerType(opt.id)}
                          className={cn(
                            "flex flex-col items-start gap-2 rounded-xl border p-3 text-left transition-all",
                            active
                              ? "border-[#1D4ED8] bg-[#EFF6FF]/60 text-[#1D4ED8]"
                              : "border-[#EAECEF] bg-[#FAFAFB] text-[#525866] hover:border-[#D0D5DD] hover:text-[#0B0D12]"
                          )}
                        >
                          <Icon className="h-4 w-4" weight={active ? "fill" : "regular"} />
                          <span className="text-xs font-medium">{opt.label}</span>
                        </button>
                      );
                    })}
                  </div>

                  {triggerType === "keyword" && (
                    <div className="mt-4">
                      <input
                        type="text"
                        aria-label="Trigger keywords"
                        value={keywords}
                        onChange={(e) => setKeywords(e.target.value)}
                        placeholder="Keywords separated by commas (e.g. GUIDE, LINK)"
                        className="w-full rounded-xl border border-[#EAECEF] bg-[#FAFAFB] px-3.5 py-2 text-base text-[#0B0D12] placeholder:text-[#8A94A6] focus:border-[#1D4ED8] focus:bg-white focus:outline-none sm:text-xs"
                      />
                    </div>
                  )}

                  <div className="mt-4 grid gap-3 sm:grid-cols-2">
                    <select
                      aria-label="Target Reel"
                      value={targetScope}
                      onChange={(e) =>
                        setTargetScope(
                          e.target.value as "any_post" | "specific_post" | "next_post"
                        )
                      }
                      className="rounded-xl border border-[#EAECEF] bg-[#FAFAFB] px-3 py-2 text-base text-[#344054] focus:border-[#1D4ED8] focus:bg-white focus:outline-none sm:text-xs"
                    >
                      <option value="any_post">Any Reel or post</option>
                      <option value="specific_post">Specific Reel (Media ID)</option>
                      <option value="next_post" disabled>
                        Next Reel (soon)
                      </option>
                    </select>
                    <select
                      aria-label="Folder"
                      value={folderId}
                      onChange={(e) => setFolderId(e.target.value)}
                      className="rounded-xl border border-[#EAECEF] bg-[#FAFAFB] px-3 py-2 text-base text-[#344054] focus:border-[#1D4ED8] focus:bg-white focus:outline-none sm:text-xs"
                    >
                      <option value="">No folder</option>
                      {folders.map((f) => (
                        <option key={f.id} value={f.id}>
                          {f.name}
                        </option>
                      ))}
                    </select>
                  </div>

                  {targetScope === "specific_post" && (
                    <input
                      type="text"
                      aria-label="Instagram Media ID"
                      value={targetMediaId}
                      onChange={(e) => setTargetMediaId(e.target.value)}
                      placeholder="Paste Instagram Media ID"
                      className="mt-3 w-full rounded-xl border border-[#EAECEF] bg-[#FAFAFB] px-3.5 py-2 text-base text-[#0B0D12] focus:border-[#1D4ED8] focus:bg-white focus:outline-none sm:text-xs"
                    />
                  )}
                </section>

                {/* Step 2: Reply & DM */}
                <section className="space-y-4 rounded-2xl border border-[#EAECEF] bg-white p-5">
                  <div className="flex items-center justify-between gap-3">
                    <div>
                      <h3 className="font-display text-sm font-semibold text-[#0B0D12]">
                        Public comment reply
                      </h3>
                      <p className="text-xs text-[#667085]">
                        Rotate 2–3 lines below the comment
                      </p>
                    </div>
                    <ToggleSwitch
                      checked={publicReplyOn}
                      onChange={setPublicReplyOn}
                      ariaLabel="Toggle public comment reply"
                    />
                  </div>
                  {publicReplyOn && (
                    <textarea
                      rows={2}
                      aria-label="Public reply variations"
                      value={publicReplies}
                      onChange={(e) => setPublicReplies(e.target.value)}
                      placeholder="One reply variation per line"
                      className="w-full rounded-xl border border-[#EAECEF] bg-[#FAFAFB] px-3.5 py-2 text-base text-[#0B0D12] focus:border-[#1D4ED8] focus:bg-white focus:outline-none sm:text-xs"
                    />
                  )}

                  <div className="border-t border-[#F2F4F7] pt-4">
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="font-display text-sm font-semibold text-[#0B0D12]">
                        Opening DM
                      </h3>
                      <button
                        type="button"
                        onClick={() =>
                          setOpeningDm(
                            (prev) => `${prev}${prev.endsWith(" ") ? "" : " "}{{handle}}`
                          )
                        }
                        className="text-xs font-medium text-[#1D4ED8] hover:underline"
                      >
                        + {"{{handle}}"}
                      </button>
                    </div>
                    <textarea
                      rows={3}
                      aria-label="Opening DM template"
                      value={openingDm}
                      onChange={(e) => setOpeningDm(e.target.value)}
                      className="mt-2.5 w-full rounded-xl border border-[#EAECEF] bg-[#FAFAFB] px-3.5 py-2 text-base text-[#0B0D12] focus:border-[#1D4ED8] focus:bg-white focus:outline-none sm:text-xs"
                    />
                  </div>

                  {/* Interactive DM Link Buttons */}
                  <div className="space-y-2 border-t border-[#F2F4F7] pt-4">
                    <div className="flex items-center justify-between">
                      <div>
                        <span className="text-xs font-semibold text-[#0B0D12]">
                          Interactive DM buttons
                        </span>
                        <span className="ml-2 text-[11px] text-[#667085]">
                          Up to 3 clickable link buttons
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          setLinks((prev) =>
                            prev.length < 10 ? [...prev, { label: "", url: "" }] : prev
                          )
                        }
                        className="inline-flex items-center gap-1 text-xs font-medium text-[#1D4ED8] hover:underline"
                      >
                        <Plus className="h-3 w-3" weight="bold" />
                        Add
                      </button>
                    </div>
                    {links.map((lnk, idx) => (
                      <div key={idx} className="flex items-center gap-2">
                        <div className="relative w-36 shrink-0">
                          <input
                            type="text"
                            maxLength={20}
                            aria-label={`Button ${idx + 1} label`}
                            value={lnk.label}
                            onChange={(e) =>
                              setLinks((prev) =>
                                prev.map((row, i) =>
                                  i === idx ? { ...row, label: e.target.value } : row
                                )
                              )
                            }
                            placeholder="Button label"
                            className="w-full rounded-xl border border-[#EAECEF] bg-[#FAFAFB] py-1.5 pl-3 pr-10 text-base text-[#0B0D12] focus:border-[#1D4ED8] focus:bg-white focus:outline-none sm:text-xs"
                          />
                          <span className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-[10px] text-[#8A94A6] tabular-nums">
                            {lnk.label.length}/20
                          </span>
                        </div>
                        <input
                          type="url"
                          aria-label={`Button ${idx + 1} URL`}
                          value={lnk.url}
                          onChange={(e) =>
                            setLinks((prev) =>
                              prev.map((row, i) =>
                                i === idx ? { ...row, url: e.target.value } : row
                              )
                            )
                          }
                          placeholder="https://…"
                          className="min-w-0 flex-1 rounded-xl border border-[#EAECEF] bg-[#FAFAFB] px-3 py-1.5 text-base text-[#0B0D12] focus:border-[#1D4ED8] focus:bg-white focus:outline-none sm:text-xs"
                        />
                        {links.length > 1 && (
                          <button
                            type="button"
                            aria-label={`Remove button ${idx + 1}`}
                            onClick={() =>
                              setLinks((prev) => prev.filter((_, i) => i !== idx))
                            }
                            className="rounded-lg p-1.5 text-[#8A94A6] hover:text-[#0B0D12]"
                          >
                            <Trash className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>
                    ))}
                  </div>

                  {/* Ask Before Sending Link */}
                  <div className="border-t border-[#F2F4F7] pt-4">
                    <div className="flex items-center justify-between gap-3">
                      <div>
                        <p className="text-xs font-semibold text-[#0B0D12]">
                          Send confirmation button first
                        </p>
                        <p className="text-[11px] text-[#667085]">
                          Recipient taps a button to unlock the link
                        </p>
                      </div>
                      <ToggleSwitch
                        checked={confirmBeforeLink}
                        onChange={setConfirmBeforeLink}
                        ariaLabel="Toggle confirmation button before sending link"
                      />
                    </div>
                    {confirmBeforeLink && (
                      <div className="relative mt-2.5">
                        <input
                          type="text"
                          maxLength={20}
                          aria-label="Confirmation button label"
                          value={confirmButtonLabel}
                          onChange={(e) => setConfirmButtonLabel(e.target.value)}
                          placeholder="Send me the guide"
                          className="w-full rounded-xl border border-[#EAECEF] bg-[#FAFAFB] py-2 pl-3.5 pr-12 text-base text-[#0B0D12] focus:border-[#1D4ED8] focus:bg-white focus:outline-none sm:text-xs"
                        />
                        <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-[10px] text-[#8A94A6] tabular-nums">
                          {confirmButtonLabel.length}/20
                        </span>
                      </div>
                    )}
                  </div>

                  {/* Real Interactive Follow-for-Link Gate */}
                  <div className="border-t border-[#F2F4F7] pt-4">
                    <div className="flex items-center justify-between gap-3">
                      <div>
                        <p className="text-xs font-semibold text-[#0B0D12]">
                          Require follow to unlock link
                        </p>
                        <p className="text-[11px] text-[#667085]">
                          Checks follower status live via Instagram API
                        </p>
                      </div>
                      <ToggleSwitch
                        checked={followGateOn}
                        onChange={setFollowGateOn}
                        ariaLabel="Toggle follow-for-link verification"
                      />
                    </div>
                    {followGateOn && (
                      <div className="mt-3 space-y-3 rounded-xl border border-[#EAECEF] bg-[#FAFAFB] p-3.5">
                        <div>
                          <label className="block text-[11px] font-medium text-[#344054]">
                            Follow prompt message
                          </label>
                          <textarea
                            rows={2}
                            aria-label="Follow prompt message"
                            value={followGateMsg}
                            onChange={(e) => setFollowGateMsg(e.target.value)}
                            className="mt-1 w-full rounded-xl border border-[#EAECEF] bg-white px-3 py-2 text-base text-[#0B0D12] focus:border-[#1D4ED8] focus:outline-none sm:text-xs"
                          />
                        </div>
                        <div className="grid gap-2.5 sm:grid-cols-2">
                          <div>
                            <label className="block text-[11px] font-medium text-[#344054]">
                              Profile button
                            </label>
                            <input
                              type="text"
                              maxLength={20}
                              aria-label="Visit profile button label"
                              value={followGateVisitLabel}
                              onChange={(e) => setFollowGateVisitLabel(e.target.value)}
                              className="mt-1 w-full rounded-xl border border-[#EAECEF] bg-white px-3 py-1.5 text-base text-[#0B0D12] focus:border-[#1D4ED8] focus:outline-none sm:text-xs"
                            />
                          </div>
                          <div>
                            <label className="block text-[11px] font-medium text-[#344054]">
                              Verify button
                            </label>
                            <input
                              type="text"
                              maxLength={20}
                              aria-label="Verify follow button label"
                              value={followGateConfirmLabel}
                              onChange={(e) => setFollowGateConfirmLabel(e.target.value)}
                              className="mt-1 w-full rounded-xl border border-[#EAECEF] bg-white px-3 py-1.5 text-base text-[#0B0D12] focus:border-[#1D4ED8] focus:outline-none sm:text-xs"
                            />
                          </div>
                        </div>
                        <div>
                          <label className="block text-[11px] font-medium text-[#344054]">
                            If not following yet
                          </label>
                          <textarea
                            rows={2}
                            aria-label="Not following message"
                            value={followGateNotFollowingMsg}
                            onChange={(e) => setFollowGateNotFollowingMsg(e.target.value)}
                            className="mt-1 w-full rounded-xl border border-[#EAECEF] bg-white px-3 py-2 text-base text-[#0B0D12] focus:border-[#1D4ED8] focus:outline-none sm:text-xs"
                          />
                        </div>
                        <div>
                          <label className="block text-[11px] font-medium text-[#344054]">
                            Unlocked link message (optional)
                          </label>
                          <textarea
                            rows={2}
                            aria-label="Reward DM message"
                            value={rewardDmMsg}
                            onChange={(e) => setRewardDmMsg(e.target.value)}
                            placeholder="Defaults to your opening DM above"
                            className="mt-1 w-full rounded-xl border border-[#EAECEF] bg-white px-3 py-2 text-base text-[#0B0D12] placeholder:text-[#8A94A6] focus:border-[#1D4ED8] focus:outline-none sm:text-xs"
                          />
                        </div>
                      </div>
                    )}
                  </div>
                </section>

                {/* Step 3: AI Closer Goal */}
                <section className="rounded-2xl border border-[#EAECEF] bg-white p-5">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="font-display text-sm font-semibold text-[#0B0D12]">
                      AI Closer goal
                    </h3>
                    <span className="text-[11px] text-[#667085]">
                      {safetyMode === "auto_send" ? "Auto-send" : "Review in Inbox"}
                    </span>
                  </div>
                  <textarea
                    rows={2}
                    aria-label="AI Closer goal"
                    value={aiGoal}
                    onChange={(e) => setAiGoal(e.target.value)}
                    className="mt-2.5 w-full rounded-xl border border-[#EAECEF] bg-[#FAFAFB] px-3.5 py-2 text-base text-[#0B0D12] focus:border-[#1D4ED8] focus:bg-white focus:outline-none sm:text-xs"
                  />
                </section>
              </div>

              {/* Right: Pixel-Faithful Live Instagram Screen */}
              <div className="hidden overflow-y-auto border-l border-[#EAECEF] bg-[#F8F9FA] px-5 py-5 lg:flex lg:flex-col lg:items-center">
                <div className="my-auto flex w-full justify-center">
                  <InstagramPhonePreview
                    accountHandle={activeHandle}
                    triggerType={triggerType}
                    keywords={keywords}
                    publicReplies={publicReplyOn ? publicReplies : ""}
                    openingDm={openingDm}
                    links={links}
                    targetScope={targetScope}
                    targetMediaId={targetMediaId}
                    followGateEnabled={followGateOn}
                    followGateMessage={followGateMsg}
                    followGateVisitLabel={followGateVisitLabel}
                    followGateConfirmLabel={followGateConfirmLabel}
                    followGateNotFollowingMessage={followGateNotFollowingMsg}
                    confirmBeforeLink={confirmBeforeLink}
                    confirmButtonLabel={confirmButtonLabel}
                    rewardDmMessage={rewardDmMsg}
                    safetyMode={safetyMode}
                    simInput={simInput}
                    onSimInputChange={setSimInput}
                  />
                </div>
              </div>
            </div>
          </motion.div>
        </div>
      ) : null}
    </AnimatePresence>
  );
}
