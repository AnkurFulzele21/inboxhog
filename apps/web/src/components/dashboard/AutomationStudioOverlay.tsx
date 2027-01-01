"use client";

import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import {
  ArrowDown,
  ArrowUp,
  CaretDown,
  ChatCircleDots,
  ChatTeardropText,
  Check,
  Lightning,
  Link as LinkIcon,
  PaperPlaneTilt,
  Plus,
  Question,
  Trash,
  UserCheck,
  X,
} from "@phosphor-icons/react";
import { ToggleSwitch } from "@/components/ui/toggle-switch";
import { confirmAction } from "@/components/ui/confirm-dialog";
import { isTopOverlay, popOverlay, pushOverlay } from "@/components/ui/overlay-stack";
import {
  notifyDashboard,
  openConnectInstagramModal,
} from "./DashboardNotifications";
import { InstagramPhonePreview } from "./InstagramPhonePreview";
import { cn } from "@/lib/utils";
import type {
  ApprovedLink,
  QuickStartPreset,
  StudioAccount,
  StudioFlowStep,
  StudioFolder,
  StudioPlaybook,
} from "./SchedulePlaybookStudio";

const EDITORIAL_EASE: [number, number, number, number] = [0.22, 1, 0.36, 1];
const MAX_STEPS = 6;

export const AUTOMATION_DRAFT_STORAGE_KEY = "inboxhog:automation_studio_draft:v1";
export const AUTOMATION_DRAFT_UPDATED_EVENT = "inboxhog:automation-draft-updated";

export interface SavedAutomationDraft {
  name: string;
  accountId: string;
  folderId: string;
  triggerType: StudioPlaybook["trigger_type"];
  keywords: string;
  targetScope: "any_post" | "specific_post" | "next_post";
  targetMediaId: string;
  publicReplyOn: boolean;
  publicReplies: string;
  steps: StudioFlowStep[];
  activeTemplateId: string;
  aiGoal: string;
  safetyMode: "draft_approve" | "auto_send";
  savedAt: string;
}

export function readSavedAutomationDraft(): SavedAutomationDraft | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(AUTOMATION_DRAFT_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<SavedAutomationDraft>;
    if (!parsed || typeof parsed !== "object" || !Array.isArray(parsed.steps)) {
      return null;
    }
    const validTriggers = new Set<StudioPlaybook["trigger_type"]>([
      "keyword",
      "any_comment",
      "story_reply",
      "dm_inbound",
    ]);
    const validScopes = new Set<SavedAutomationDraft["targetScope"]>([
      "any_post",
      "specific_post",
      "next_post",
    ]);
    return {
      name: typeof parsed.name === "string" ? parsed.name : "",
      accountId: typeof parsed.accountId === "string" ? parsed.accountId : "",
      folderId: typeof parsed.folderId === "string" ? parsed.folderId : "",
      triggerType: validTriggers.has(parsed.triggerType as StudioPlaybook["trigger_type"])
        ? (parsed.triggerType as StudioPlaybook["trigger_type"])
        : "keyword",
      keywords: typeof parsed.keywords === "string" ? parsed.keywords : "GUIDE",
      targetScope: validScopes.has(parsed.targetScope as SavedAutomationDraft["targetScope"])
        ? (parsed.targetScope as SavedAutomationDraft["targetScope"])
        : "any_post",
      targetMediaId: typeof parsed.targetMediaId === "string" ? parsed.targetMediaId : "",
      publicReplyOn: typeof parsed.publicReplyOn === "boolean" ? parsed.publicReplyOn : true,
      publicReplies:
        typeof parsed.publicReplies === "string"
          ? parsed.publicReplies
          : "Sent it to your DMs.\nCheck your inbox.",
      steps: cloneSteps(parsed.steps.slice(0, MAX_STEPS)),
      activeTemplateId:
        typeof parsed.activeTemplateId === "string" ? parsed.activeTemplateId : "",
      aiGoal: typeof parsed.aiGoal === "string" ? parsed.aiGoal : FLOW_TEMPLATES[0].goal,
      safetyMode: parsed.safetyMode === "auto_send" ? "auto_send" : "draft_approve",
      savedAt:
        typeof parsed.savedAt === "string" ? parsed.savedAt : new Date().toISOString(),
    };
  } catch {
    return null;
  }
}

export function clearSavedAutomationDraft(): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.removeItem(AUTOMATION_DRAFT_STORAGE_KEY);
    window.dispatchEvent(new CustomEvent(AUTOMATION_DRAFT_UPDATED_EVENT));
  } catch {
    // Ignore storage quota/privacy failures.
  }
}

function writeSavedAutomationDraft(draft: SavedAutomationDraft): boolean {
  if (typeof window === "undefined") return false;
  try {
    window.localStorage.setItem(AUTOMATION_DRAFT_STORAGE_KEY, JSON.stringify(draft));
    window.dispatchEvent(new CustomEvent(AUTOMATION_DRAFT_UPDATED_EVENT));
    return true;
  } catch {
    return false;
  }
}

function buildAutomationSnapshot(fields: {
  name: string;
  accountId: string;
  folderId: string;
  triggerType: StudioPlaybook["trigger_type"];
  keywords: string;
  targetScope: "any_post" | "specific_post" | "next_post";
  targetMediaId: string;
  publicReplyOn: boolean;
  publicReplies: string;
  steps: ReadonlyArray<StudioFlowStep>;
  aiGoal: string;
  safetyMode: "draft_approve" | "auto_send";
}): string {
  return JSON.stringify({
    name: fields.name,
    accountId: fields.accountId,
    folderId: fields.folderId,
    triggerType: fields.triggerType,
    keywords: fields.keywords,
    targetScope: fields.targetScope,
    targetMediaId: fields.targetMediaId,
    publicReplyOn: fields.publicReplyOn,
    publicReplies: fields.publicReplies,
    steps: fields.steps.map((s) => {
      if (s.type === "button_prompt") {
        return { type: s.type, message: s.message, buttonLabel: s.buttonLabel };
      }
      if (s.type === "follow_gate") {
        return {
          type: s.type,
          message: s.message,
          visitLabel: s.visitLabel,
          confirmLabel: s.confirmLabel,
          notFollowingMessage: s.notFollowingMessage,
        };
      }
      if (s.type === "link_delivery") {
        return {
          type: s.type,
          message: s.message,
          buttons: s.buttons.map((b) => ({ label: b.label, url: b.url })),
        };
      }
      return {
        type: s.type,
        message: s.message,
        buttonLabel: s.buttonLabel ?? "",
      };
    }),
    aiGoal: fields.aiGoal,
    safetyMode: fields.safetyMode,
  });
}

function makeStepId(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}

function cloneSteps(steps: ReadonlyArray<StudioFlowStep>): StudioFlowStep[] {
  return steps.map((step) =>
    step.type === "link_delivery"
      ? { ...step, id: makeStepId(step.type), buttons: step.buttons.map((b) => ({ ...b })) }
      : { ...step, id: makeStepId(step.type) }
  );
}

function createDefaultStep(type: StudioFlowStep["type"]): StudioFlowStep {
  if (type === "button_prompt") {
    return {
      id: makeStepId("btn"),
      type: "button_prompt",
      message:
        "Hey {{handle}}! Thanks for stopping by.\n\nTap below and I'll send you the access right away.",
      buttonLabel: "Send me the access",
    };
  }
  if (type === "follow_gate") {
    return {
      id: makeStepId("follow"),
      type: "follow_gate",
      message:
        "Oops! Looks like you haven't followed me yet. Visit my profile, hit Follow, then tap I'm following below.",
      visitLabel: "Visit Profile",
      confirmLabel: "I'm following",
      notFollowingMessage:
        "Still not showing as following yet! Tap Visit Profile, hit Follow, then tap I'm following to unlock your link.",
    };
  }
  if (type === "link_delivery") {
    return {
      id: makeStepId("links"),
      type: "link_delivery",
      message: "Hi {{handle}}!\nAppreciate your comment — as promised, here's the link for you:",
      buttons: [{ label: "Open Guide", url: "https://inboxhog.com" }],
    };
  }
  return {
    id: makeStepId("ask"),
    type: "ask_question",
    message: "Quick question — drop your email if you want future drops, or ask me anything!",
  };
}

interface FlowTemplate {
  id: string;
  shortLabel: string;
  title: string;
  triggerType: StudioPlaybook["trigger_type"];
  keywords: string;
  publicReplies: string;
  goal: string;
  steps: StudioFlowStep[];
}

const FLOW_TEMPLATES: FlowTemplate[] = [
  {
    id: "access-follow-links-email",
    shortLabel: "Access -> Follow -> Links -> Email",
    title: "Access + Follow + Links + Email",
    triggerType: "keyword",
    keywords: "GUIDE, FREE",
    publicReplies: "Sent it to your DMs.\nCheck your inbox — dropped the access.",
    goal: "Capture their email politely, answer follow-up questions using approved links only, and qualify warm leads.",
    steps: [
      {
        id: "tpl-s1",
        type: "button_prompt",
        message:
          "Hey {{handle}}! I'm so glad you're here — thanks a ton for stopping by.\n\nTap below and I'll send you the access in just a moment.",
        buttonLabel: "Send me the access",
      },
      {
        id: "tpl-s2",
        type: "follow_gate",
        message:
          "Oops! Looks like you haven't followed me yet. Visit my profile, hit Follow, then tap I'm following below.",
        visitLabel: "Visit Profile",
        confirmLabel: "I'm following",
        notFollowingMessage:
          "Still not showing as following yet! Tap Visit Profile, hit Follow, then tap I'm following to unlock your link.",
      },
      {
        id: "tpl-s3",
        type: "link_delivery",
        message: "Hi {{handle}}!\nAppreciate your comment — as promised, here's the link for you:",
        buttons: [{ label: "Open Guide", url: "https://inboxhog.com" }],
      },
      {
        id: "tpl-s4",
        type: "ask_question",
        message: "Quick question — drop your email if you want future drops, or ask me anything!",
      },
    ],
  },
  {
    id: "direct-link-email",
    shortLabel: "Direct link -> Email",
    title: "Direct link drop + Email",
    triggerType: "keyword",
    keywords: "LINK, SHOP",
    publicReplies: "Dropped the link in your DMs.\nSent it over.",
    goal: "Answer simple product questions using approved links only and capture their email.",
    steps: [
      {
        id: "tpl-dl-1",
        type: "link_delivery",
        message: "Hey {{handle}}, here is the exact link from the Reel:",
        buttons: [{ label: "View Link", url: "https://inboxhog.com" }],
      },
      {
        id: "tpl-dl-2",
        type: "ask_question",
        message: "Want future drops straight to your inbox? Reply with your email anytime.",
      },
    ],
  },
  {
    id: "waitlist-email",
    shortLabel: "Waitlist -> Email",
    title: "Waitlist & email collector",
    triggerType: "keyword",
    keywords: "WAITLIST, EARLY",
    publicReplies: "Sent your early-access invite.\nCheck your DMs.",
    goal: "Collect their email for early access and ask what they are building.",
    steps: [
      {
        id: "tpl-wl-1",
        type: "button_prompt",
        message: "Hey {{handle}}! Want early access to our next release?\n\nTap below to claim your spot.",
        buttonLabel: "Join the waitlist",
      },
      {
        id: "tpl-wl-2",
        type: "ask_question",
        message: "Awesome — what email should I reserve your spot under?",
      },
    ],
  },
  {
    id: "book-call",
    shortLabel: "Book a call",
    title: "Book a call qualifier",
    triggerType: "keyword",
    keywords: "CALL, AUDIT",
    publicReplies: "Sent booking details.\nCheck your DMs.",
    goal: "Qualify briefly, collect their email, and share only the approved booking link when intent is strong.",
    steps: [
      {
        id: "tpl-bc-1",
        type: "button_prompt",
        message: "Hey {{handle}}! Happy to share the booking link and walk through your setup.",
        buttonLabel: "Send booking link",
      },
      {
        id: "tpl-bc-2",
        type: "link_delivery",
        message: "Here is my calendar link — pick a time that works for you:",
        buttons: [{ label: "Book a Call", url: "https://inboxhog.com/pricing" }],
      },
      {
        id: "tpl-bc-3",
        type: "ask_question",
        message: "Before we chat, what is the biggest bottleneck you are hitting right now?",
      },
    ],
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

const STEP_META: Record<
  StudioFlowStep["type"],
  { label: string; addLabel: string; icon: typeof Lightning }
> = {
  button_prompt: {
    label: "Action button",
    addLabel: "Action button",
    icon: PaperPlaneTilt,
  },
  follow_gate: {
    label: "Follow check",
    addLabel: "Follow check",
    icon: UserCheck,
  },
  link_delivery: {
    label: "Link buttons",
    addLabel: "Link buttons",
    icon: LinkIcon,
  },
  ask_question: {
    label: "Ask email / question",
    addLabel: "Ask email / question",
    icon: Question,
  },
};

function synthesizeStepsFromPlaybook(pb: StudioPlaybook): StudioFlowStep[] {
  const fc = pb.flow_config ?? {};
  if (Array.isArray(fc.steps) && fc.steps.length > 0) {
    return cloneSteps(fc.steps.slice(0, MAX_STEPS));
  }
  const out: StudioFlowStep[] = [];
  if (fc.confirmBeforeLink) {
    out.push({
      id: makeStepId("btn"),
      type: "button_prompt",
      message: pb.opening_dm_template,
      buttonLabel: (fc.confirmButtonLabel || "Send me the access").slice(0, 20),
    });
  }
  if (pb.follow_gate_enabled) {
    out.push({
      id: makeStepId("follow"),
      type: "follow_gate",
      message:
        pb.follow_gate_message ||
        "Oops! Looks like you haven't followed me yet. Visit my profile, hit Follow, then tap I'm following below.",
      visitLabel: (fc.followGateVisitLabel || "Visit Profile").slice(0, 20),
      confirmLabel: (fc.followGateConfirmLabel || "I'm following").slice(0, 20),
      notFollowingMessage:
        fc.followGateNotFollowingMessage ||
        "Still not showing as following yet! Tap Visit Profile, hit Follow, then tap I'm following to unlock your link.",
    });
  }
  const linkSource =
    fc.ctaButtons && fc.ctaButtons.length > 0 ? fc.ctaButtons : pb.approved_links;
  const cleanLinks = linkSource
    .filter((l) => l.label.trim() && l.url.trim())
    .slice(0, 3)
    .map((l) => ({ label: l.label.slice(0, 20), url: l.url }));

  if (cleanLinks.length > 0) {
    out.push({
      id: makeStepId("links"),
      type: "link_delivery",
      message: fc.rewardDmMessage?.trim() || pb.opening_dm_template,
      buttons: cleanLinks,
    });
  } else if (out.length === 0) {
    out.push({
      id: makeStepId("ask"),
      type: "ask_question",
      message: pb.opening_dm_template,
    });
  }
  return out;
}

export function AutomationStudioOverlay({
  open,
  onClose,
  accounts,
  folders,
  editingPlaybook,
  prefillMedia,
  quickStart = null,
  onSaved,
}: {
  open: boolean;
  onClose: () => void;
  accounts: StudioAccount[];
  folders: StudioFolder[];
  editingPlaybook: StudioPlaybook | null;
  prefillMedia?: { accountId: string; label: string; mediaId: string } | null;
  quickStart?: QuickStartPreset | null;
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
  const [steps, setSteps] = useState<StudioFlowStep[]>(() =>
    cloneSteps(FLOW_TEMPLATES[0].steps)
  );
  const [activeTemplateId, setActiveTemplateId] = useState<string>(
    FLOW_TEMPLATES[0].id
  );
  const [aiGoal, setAiGoal] = useState(FLOW_TEMPLATES[0].goal);
  const [safetyMode, setSafetyMode] = useState<"draft_approve" | "auto_send">(
    "draft_approve"
  );
  const [templatesOpen, setTemplatesOpen] = useState(false);
  const [previewView, setPreviewView] = useState<"reel" | "comments" | "dm">("dm");
  const [simInput, setSimInput] = useState("GUIDE please");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [draftNotice, setDraftNotice] = useState<string | null>(null);
  const [restoredDraft, setRestoredDraft] = useState(false);
  const [baselineSnapshot, setBaselineSnapshot] = useState("");

  const accountsRef = useRef(accounts);
  accountsRef.current = accounts;
  const overlayIdRef = useRef(Symbol("automation-studio"));
  const templatesMenuRef = useRef<HTMLDivElement>(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;
  const closeConfirmInFlightRef = useRef(false);

  const currentSnapshot = buildAutomationSnapshot({
    name,
    accountId,
    folderId,
    triggerType,
    keywords,
    targetScope,
    targetMediaId,
    publicReplyOn,
    publicReplies,
    steps,
    aiGoal,
    safetyMode,
  });
  const isDirty =
    open && baselineSnapshot !== "" && currentSnapshot !== baselineSnapshot;
  const isDirtyRef = useRef(isDirty);
  isDirtyRef.current = isDirty;
  const savingRef = useRef(saving);
  savingRef.current = saving;

  useEffect(() => {
    if (!templatesOpen) return;
    const onOutside = (e: MouseEvent) => {
      if (
        templatesMenuRef.current &&
        !templatesMenuRef.current.contains(e.target as Node)
      ) {
        setTemplatesOpen(false);
      }
    };
    document.addEventListener("mousedown", onOutside);
    return () => document.removeEventListener("mousedown", onOutside);
  }, [templatesOpen]);

  useEffect(() => {
    if (!open) return;
    setError(null);
    setDraftNotice(null);
    setRestoredDraft(false);
    setTemplatesOpen(false);
    setPreviewView("dm");

    if (editingPlaybook) {
      const nextReplies = editingPlaybook.public_reply_templates ?? [];
      const nextPublicReplyOn = nextReplies.length > 0;
      const nextPublicReplies = nextReplies.join("\n") || "Sent it to your DMs.";
      const nextSteps = synthesizeStepsFromPlaybook(editingPlaybook);
      const nextFolderId = editingPlaybook.folder_id ?? "";
      const nextKeywords = editingPlaybook.trigger_keywords.join(", ");
      const nextScope = editingPlaybook.target_scope ?? "any_post";
      const nextMediaId = editingPlaybook.target_media_id ?? "";

      setName(editingPlaybook.name);
      setAccountId(editingPlaybook.social_account_id);
      setFolderId(nextFolderId);
      setTriggerType(editingPlaybook.trigger_type);
      setKeywords(nextKeywords);
      setTargetScope(nextScope);
      setTargetMediaId(nextMediaId);
      setPublicReplyOn(nextPublicReplyOn);
      setPublicReplies(nextPublicReplies);
      setSteps(nextSteps);
      setActiveTemplateId("");
      setAiGoal(editingPlaybook.ai_closer_goal);
      setSafetyMode(editingPlaybook.safety_mode);
      setSimInput(editingPlaybook.trigger_keywords[0] || "GUIDE");
      setBaselineSnapshot(
        buildAutomationSnapshot({
          name: editingPlaybook.name,
          accountId: editingPlaybook.social_account_id,
          folderId: nextFolderId,
          triggerType: editingPlaybook.trigger_type,
          keywords: nextKeywords,
          targetScope: nextScope,
          targetMediaId: nextMediaId,
          publicReplyOn: nextPublicReplyOn,
          publicReplies: nextPublicReplies,
          steps: nextSteps,
          aiGoal: editingPlaybook.ai_closer_goal,
          safetyMode: editingPlaybook.safety_mode,
        })
      );
    } else if (quickStart) {
      const targetTplId =
        quickStart.goal === "ai-leads"
          ? "waitlist-email"
          : quickStart.goal === "link-and-ai"
            ? "direct-link-email"
            : "direct-link-email";
      const tpl =
        FLOW_TEMPLATES.find((t) => t.id === targetTplId) ?? FLOW_TEMPLATES[1];
      const baseSteps =
        quickStart.goal === "send-link"
          ? [
              {
                id: makeStepId("links"),
                type: "link_delivery" as const,
                message: "Hey {{handle}}! Here is the link from my Reel:",
                buttons: [{ label: "Open Link", url: "https://inboxhog.com" }],
              },
            ]
          : quickStart.goal === "ai-leads"
            ? [
                {
                  id: makeStepId("ask"),
                  type: "ask_question" as const,
                  message:
                    "Hey {{handle}}! Happy to help — what question can I answer, and what email should I send details to?",
                },
              ]
            : [
                {
                  id: makeStepId("links"),
                  type: "link_delivery" as const,
                  message: "Hey {{handle}}! Here is the link you asked for:",
                  buttons: [{ label: "Open Link", url: "https://inboxhog.com" }],
                },
                {
                  id: makeStepId("ask"),
                  type: "ask_question" as const,
                  message:
                    "Have any questions after checking it out? Reply anytime and I will help!",
                },
              ];

      const defaultName =
        quickStart.scope === "specific_post" && quickStart.label
          ? `${quickStart.label} automation`
          : quickStart.goal === "ai-leads"
            ? "AI Lead Qualifier"
            : quickStart.goal === "link-and-ai"
              ? "Link + AI Follow-up"
              : "Comment Link Drop";
      const nextAccountId =
        quickStart.accountId || accountsRef.current[0]?.id || "";
      const nextKeywords =
        quickStart.goal === "ai-leads" ? "INFO, PRICE" : "LINK, GUIDE";
      const nextMediaId =
        quickStart.scope === "specific_post" ? quickStart.mediaId : "";
      const nextAiGoal =
        quickStart.goal === "send-link"
          ? "Confirm they got the link and answer brief follow-up questions using approved links only."
          : "Answer follow-up questions using approved links only, capture their email, and qualify warm leads.";

      setName(defaultName);
      setAccountId(nextAccountId);
      setFolderId("");
      setTriggerType("keyword");
      setKeywords(nextKeywords);
      setTargetScope(quickStart.scope);
      setTargetMediaId(nextMediaId);
      setPublicReplyOn(true);
      setPublicReplies(tpl.publicReplies);
      setSteps(baseSteps);
      setActiveTemplateId(quickStart.goal === "send-link" ? "" : tpl.id);
      setAiGoal(nextAiGoal);
      setSafetyMode("draft_approve");
      setSimInput(quickStart.goal === "ai-leads" ? "INFO" : "LINK");
      setBaselineSnapshot(
        buildAutomationSnapshot({
          name: defaultName,
          accountId: nextAccountId,
          folderId: "",
          triggerType: "keyword",
          keywords: nextKeywords,
          targetScope: quickStart.scope,
          targetMediaId: nextMediaId,
          publicReplyOn: true,
          publicReplies: tpl.publicReplies,
          steps: baseSteps,
          aiGoal: nextAiGoal,
          safetyMode: "draft_approve",
        })
      );
    } else if (prefillMedia) {
      const tpl = FLOW_TEMPLATES[0];
      const nextName = `${prefillMedia.label} funnel`;
      const nextSteps = cloneSteps(tpl.steps);
      const nextReplies = "Sent it to your DMs.\nCheck your inbox.";

      setName(nextName);
      setAccountId(prefillMedia.accountId);
      setFolderId("");
      setTriggerType("keyword");
      setKeywords("LINK");
      setTargetScope("specific_post");
      setTargetMediaId(prefillMedia.mediaId);
      setPublicReplyOn(true);
      setPublicReplies(nextReplies);
      setSteps(nextSteps);
      setActiveTemplateId(tpl.id);
      setAiGoal(tpl.goal);
      setSafetyMode("draft_approve");
      setSimInput("LINK");
      setBaselineSnapshot(
        buildAutomationSnapshot({
          name: nextName,
          accountId: prefillMedia.accountId,
          folderId: "",
          triggerType: "keyword",
          keywords: "LINK",
          targetScope: "specific_post",
          targetMediaId: prefillMedia.mediaId,
          publicReplyOn: true,
          publicReplies: nextReplies,
          steps: nextSteps,
          aiGoal: tpl.goal,
          safetyMode: "draft_approve",
        })
      );
    } else {
      const savedDraft = readSavedAutomationDraft();
      if (savedDraft) {
        const nextAccountId =
          savedDraft.accountId || accountsRef.current[0]?.id || "";
        setName(savedDraft.name);
        setAccountId(nextAccountId);
        setFolderId(savedDraft.folderId);
        setTriggerType(savedDraft.triggerType);
        setKeywords(savedDraft.keywords);
        setTargetScope(savedDraft.targetScope);
        setTargetMediaId(savedDraft.targetMediaId);
        setPublicReplyOn(savedDraft.publicReplyOn);
        setPublicReplies(savedDraft.publicReplies);
        setSteps(savedDraft.steps);
        setActiveTemplateId(savedDraft.activeTemplateId);
        setAiGoal(savedDraft.aiGoal);
        setSafetyMode(savedDraft.safetyMode);
        setSimInput(savedDraft.keywords.split(",")[0]?.trim() || "GUIDE");
        setRestoredDraft(true);
        setBaselineSnapshot(
          buildAutomationSnapshot({
            name: savedDraft.name,
            accountId: nextAccountId,
            folderId: savedDraft.folderId,
            triggerType: savedDraft.triggerType,
            keywords: savedDraft.keywords,
            targetScope: savedDraft.targetScope,
            targetMediaId: savedDraft.targetMediaId,
            publicReplyOn: savedDraft.publicReplyOn,
            publicReplies: savedDraft.publicReplies,
            steps: savedDraft.steps,
            aiGoal: savedDraft.aiGoal,
            safetyMode: savedDraft.safetyMode,
          })
        );
      } else {
        const tpl = FLOW_TEMPLATES[0];
        const nextAccountId = accountsRef.current[0]?.id ?? "";
        const nextSteps = cloneSteps(tpl.steps);
        setName("");
        setAccountId(nextAccountId);
        setFolderId("");
        setTriggerType(tpl.triggerType);
        setKeywords(tpl.keywords);
        setTargetScope("any_post");
        setTargetMediaId("");
        setPublicReplyOn(true);
        setPublicReplies(tpl.publicReplies);
        setSteps(nextSteps);
        setActiveTemplateId(tpl.id);
        setAiGoal(tpl.goal);
        setSafetyMode("draft_approve");
        setSimInput(tpl.keywords.split(",")[0]?.trim() || "GUIDE");
        setBaselineSnapshot(
          buildAutomationSnapshot({
            name: "",
            accountId: nextAccountId,
            folderId: "",
            triggerType: tpl.triggerType,
            keywords: tpl.keywords,
            targetScope: "any_post",
            targetMediaId: "",
            publicReplyOn: true,
            publicReplies: tpl.publicReplies,
            steps: nextSteps,
            aiGoal: tpl.goal,
            safetyMode: "draft_approve",
          })
        );
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, editingPlaybook?.id, prefillMedia?.mediaId, quickStart?.goal, quickStart?.scope, quickStart?.mediaId]);

  const requestClose = async () => {
    if (savingRef.current || closeConfirmInFlightRef.current) return;
    if (isDirtyRef.current) {
      closeConfirmInFlightRef.current = true;
      try {
        const discard = await confirmAction({
          title: "Discard unsaved changes?",
          description:
            accountsRef.current.length === 0 && !editingPlaybook
              ? "Closing now will discard your unsaved edits. Cancel and click Save draft to keep them while you connect Instagram."
              : "Your changes to this automation haven't been saved yet.",
          confirmLabel: "Discard changes",
          cancelLabel: "Keep editing",
          tone: "danger",
        });
        if (!discard) return;
      } finally {
        closeConfirmInFlightRef.current = false;
      }
    }
    onCloseRef.current();
  };
  const requestCloseRef = useRef(requestClose);
  requestCloseRef.current = requestClose;

  useEffect(() => {
    if (!open) return;
    const id = overlayIdRef.current;
    pushOverlay(id);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && isTopOverlay(id)) {
        if (templatesOpen) setTemplatesOpen(false);
        else void requestCloseRef.current();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
      popOverlay(id);
    };
  }, [open, templatesOpen]);

  useEffect(() => {
    if (!open || !isDirty) return;
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = "";
    };
    window.addEventListener("beforeunload", onBeforeUnload);
    return () => window.removeEventListener("beforeunload", onBeforeUnload);
  }, [open, isDirty]);

  const persistLocalDraft = (opts?: { silent?: boolean }) => {
    const draft: SavedAutomationDraft = {
      name,
      accountId,
      folderId,
      triggerType,
      keywords,
      targetScope,
      targetMediaId,
      publicReplyOn,
      publicReplies,
      steps,
      activeTemplateId,
      aiGoal,
      safetyMode,
      savedAt: new Date().toISOString(),
    };
    const ok = writeSavedAutomationDraft(draft);
    if (!ok) {
      setError("Could not save draft in browser storage.");
      return false;
    }
    setBaselineSnapshot(currentSnapshot);
    setRestoredDraft(true);
    setError(null);
    if (!opts?.silent) {
      setDraftNotice(
        "Draft saved in this browser. Connect Instagram whenever you're ready to publish."
      );
      notifyDashboard({
        message: "Automation draft saved locally.",
        tone: "success",
      });
    }
    return true;
  };

  const handleConnectInstagramFromStudio = () => {
    persistLocalDraft({ silent: true });
    openConnectInstagramModal({ returnTo: "/dashboard/schedule" });
  };

  const handleStartFreshFromRestored = () => {
    clearSavedAutomationDraft();
    const tpl = FLOW_TEMPLATES[0];
    const nextAccountId = accountsRef.current[0]?.id ?? "";
    const nextSteps = cloneSteps(tpl.steps);
    setName("");
    setAccountId(nextAccountId);
    setFolderId("");
    setTriggerType(tpl.triggerType);
    setKeywords(tpl.keywords);
    setTargetScope("any_post");
    setTargetMediaId("");
    setPublicReplyOn(true);
    setPublicReplies(tpl.publicReplies);
    setSteps(nextSteps);
    setActiveTemplateId(tpl.id);
    setAiGoal(tpl.goal);
    setSafetyMode("draft_approve");
    setSimInput(tpl.keywords.split(",")[0]?.trim() || "GUIDE");
    setRestoredDraft(false);
    setDraftNotice(null);
    setError(null);
    setBaselineSnapshot(
      buildAutomationSnapshot({
        name: "",
        accountId: nextAccountId,
        folderId: "",
        triggerType: tpl.triggerType,
        keywords: tpl.keywords,
        targetScope: "any_post",
        targetMediaId: "",
        publicReplyOn: true,
        publicReplies: tpl.publicReplies,
        steps: nextSteps,
        aiGoal: tpl.goal,
        safetyMode: "draft_approve",
      })
    );
  };

  const handleSelectSafetyMode = async (mode: "draft_approve" | "auto_send") => {
    if (mode === safetyMode) return;
    if (mode === "auto_send") {
      const confirmed = await confirmAction({
        title: "Switch to Auto-send?",
        description:
          "Matching comments and DMs will receive automated replies immediately without waiting for your review. You can switch back to Draft mode anytime.",
        confirmLabel: "Enable Auto-send",
        cancelLabel: "Stay in Draft",
        tone: "primary",
      });
      if (!confirmed) return;
    }
    setSafetyMode(mode);
  };

  const applyTemplate = (tpl: FlowTemplate) => {
    if (!editingPlaybook && !name.trim()) {
      setName(tpl.title);
    }
    setTriggerType(tpl.triggerType);
    setKeywords(tpl.keywords);
    setPublicReplyOn(true);
    setPublicReplies(tpl.publicReplies);
    setSteps(cloneSteps(tpl.steps));
    setActiveTemplateId(tpl.id);
    setAiGoal(tpl.goal);
    if (!editingPlaybook) {
      setSafetyMode("draft_approve");
    }
    setSimInput(tpl.keywords.split(",")[0]?.trim() || "GUIDE");
    setTemplatesOpen(false);
    setError(null);
  };

  const startFromScratch = () => {
    setSteps([]);
    setActiveTemplateId("scratch");
    if (!editingPlaybook) {
      setSafetyMode("draft_approve");
    }
    setTemplatesOpen(false);
    setError(null);
  };

  const updateStep = (idx: number, next: StudioFlowStep) => {
    setSteps((prev) => prev.map((s, i) => (i === idx ? next : s)));
  };

  const moveStep = (idx: number, delta: -1 | 1) => {
    setSteps((prev) => {
      const target = idx + delta;
      if (target < 0 || target >= prev.length) return prev;
      const copy = [...prev];
      const [moved] = copy.splice(idx, 1);
      copy.splice(target, 0, moved);
      return copy;
    });
  };

  const removeStep = (idx: number) => {
    setSteps((prev) => prev.filter((_, i) => i !== idx));
  };

  const addStep = (type: StudioFlowStep["type"]) => {
    setSteps((prev) => {
      if (prev.length >= MAX_STEPS) return prev;
      return [...prev, createDefaultStep(type)];
    });
    setError(null);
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
    if (steps.length === 0) {
      setError("Add at least one message step before saving.");
      return;
    }
    if (aiGoal.trim().length < 5) {
      setError("Write a short AI Closer goal (at least 5 characters).");
      return;
    }

    const sanitizedSteps: StudioFlowStep[] = [];
    for (let i = 0; i < steps.length; i++) {
      const s = steps[i];
      const cleanMsg = s.message.trim();
      if (!cleanMsg) {
        setError(`Step ${i + 1} needs a message.`);
        return;
      }
      if (s.type === "button_prompt") {
        const btnLabel = s.buttonLabel.trim();
        if (!btnLabel) {
          setError(`Step ${i + 1} needs a button label.`);
          return;
        }
        sanitizedSteps.push({
          id: s.id,
          type: "button_prompt",
          message: cleanMsg.slice(0, 640),
          buttonLabel: btnLabel.slice(0, 20),
        });
      } else if (s.type === "follow_gate") {
        sanitizedSteps.push({
          id: s.id,
          type: "follow_gate",
          message: cleanMsg.slice(0, 500),
          visitLabel: (s.visitLabel.trim() || "Visit Profile").slice(0, 20),
          confirmLabel: (s.confirmLabel.trim() || "I'm following").slice(0, 20),
          notFollowingMessage: (
            s.notFollowingMessage.trim() ||
            "Oops! Looks like you haven't followed me yet. Tap Visit Profile, hit Follow, then tap I'm following below."
          ).slice(0, 500),
        });
      } else if (s.type === "link_delivery") {
        const cleanButtons = s.buttons
          .map((b) => ({ label: b.label.trim().slice(0, 20), url: b.url.trim() }))
          .filter((b) => b.label || b.url);
        if (cleanButtons.length === 0 || cleanButtons.length > 3) {
          setError(`Step ${i + 1} needs between 1 and 3 link buttons.`);
          return;
        }
        for (const btn of cleanButtons) {
          if (!btn.label || !btn.url) {
            setError(`Every link button in Step ${i + 1} needs both a label and a URL.`);
            return;
          }
          try {
            const parsed = new URL(btn.url);
            if (parsed.username || parsed.password) {
              setError(`"${btn.label}" cannot contain credentials in its URL.`);
              return;
            }
            if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
              setError(`"${btn.label}" must start with https:// or http://.`);
              return;
            }
          } catch {
            setError(`Enter a valid URL for "${btn.label}" in Step ${i + 1}.`);
            return;
          }
        }
        sanitizedSteps.push({
          id: s.id,
          type: "link_delivery",
          message: cleanMsg.slice(0, 640),
          buttons: cleanButtons,
        });
      } else {
        const optBtn = s.buttonLabel?.trim();
        sanitizedSteps.push({
          id: s.id,
          type: "ask_question",
          message: cleanMsg.slice(0, 640),
          ...(optBtn ? { buttonLabel: optBtn.slice(0, 20) } : {}),
        });
      }
    }

    const replyList = publicReplyOn
      ? publicReplies
          .split("\n")
          .map((r) => r.trim())
          .filter(Boolean)
      : [];

    // Derive legacy columns automatically so AI Closer URL whitelist & older cards stay synced.
    const seenUrls = new Set<string>();
    const approvedLinks: ApprovedLink[] = [];
    for (const step of sanitizedSteps) {
      if (step.type !== "link_delivery") continue;
      for (const btn of step.buttons) {
        if (seenUrls.has(btn.url) || approvedLinks.length >= 10) continue;
        seenUrls.add(btn.url);
        approvedLinks.push({ label: btn.label, url: btn.url });
      }
    }

    const firstFollow = sanitizedSteps.find((s) => s.type === "follow_gate");
    const firstLink = sanitizedSteps.find((s) => s.type === "link_delivery");
    const firstButtonPrompt = sanitizedSteps[0]?.type === "button_prompt" ? sanitizedSteps[0] : null;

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
            publicReplyTemplates: replyList,
            openingDmTemplate: sanitizedSteps[0].message,
            aiCloserGoal: aiGoal.trim(),
            approvedLinks,
            safetyMode,
            folderId: folderId || null,
            targetScope,
            targetMediaId:
              targetScope === "specific_post" ? targetMediaId.trim() : null,
            followGateEnabled: Boolean(firstFollow),
            followGateMessage: firstFollow ? firstFollow.message : null,
            flowConfig: {
              steps: sanitizedSteps,
              ctaButtons: firstLink ? firstLink.buttons.slice(0, 3) : [],
              confirmBeforeLink: Boolean(firstButtonPrompt),
              confirmButtonLabel: firstButtonPrompt?.buttonLabel || "Send me the access",
              followGateVisitLabel: firstFollow?.visitLabel || "Visit Profile",
              followGateConfirmLabel: firstFollow?.confirmLabel || "I'm following",
              followGateNotFollowingMessage:
                firstFollow?.notFollowingMessage ||
                "Oops! Looks like you haven't followed me yet. Tap Visit Profile, hit Follow, then tap I'm following below.",
              ...(firstLink ? { rewardDmMessage: firstLink.message } : {}),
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
      if (!isEdit) {
        clearSavedAutomationDraft();
      }
      setBaselineSnapshot(currentSnapshot);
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

  const previewLinks: ApprovedLink[] = steps.flatMap((s) =>
    s.type === "link_delivery" ? s.buttons : []
  );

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
            onClick={() => void requestClose()}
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
                  onClick={() => void requestClose()}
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
                {/* Templates Popover (Single source of templates) */}
                <div ref={templatesMenuRef} className="relative">
                  <button
                    type="button"
                    aria-expanded={templatesOpen}
                    onClick={() => setTemplatesOpen((p) => !p)}
                    className="inline-flex h-8 items-center gap-1.5 rounded-full border border-[#EAECEF] bg-[#F8F9FA] px-3 text-xs font-medium text-[#344054] transition-colors hover:bg-[#F2F4F7]"
                  >
                    <span className="max-w-[140px] truncate">
                      {FLOW_TEMPLATES.find((t) => t.id === activeTemplateId)?.title ??
                        "Templates"}
                    </span>
                    <CaretDown
                      className={cn(
                        "h-3 w-3 shrink-0 text-[#667085] transition-transform duration-150",
                        templatesOpen && "rotate-180"
                      )}
                    />
                  </button>
                  {templatesOpen && (
                    <div className="absolute right-0 top-[calc(100%+6px)] z-30 w-72 rounded-2xl border border-[#EAECEF] bg-white p-1.5 shadow-[0_16px_40px_rgba(11,13,18,0.12)]">
                      {FLOW_TEMPLATES.map((tpl) => {
                        const isActive = activeTemplateId === tpl.id;
                        return (
                          <button
                            key={tpl.id}
                            type="button"
                            onClick={() => applyTemplate(tpl)}
                            className={cn(
                              "flex w-full items-center justify-between gap-2 rounded-xl px-3 py-2 text-left transition-colors",
                              isActive ? "bg-[#EFF6FF]" : "hover:bg-[#F8F9FA]"
                            )}
                          >
                            <div className="min-w-0">
                              <span
                                className={cn(
                                  "block text-xs font-medium",
                                  isActive ? "text-[#1D4ED8]" : "text-[#0B0D12]"
                                )}
                              >
                                {tpl.title}
                              </span>
                              <span className="block text-[11px] text-[#667085]">
                                {tpl.shortLabel}
                              </span>
                            </div>
                            {isActive && (
                              <Check className="h-3.5 w-3.5 shrink-0 text-[#1D4ED8]" weight="bold" />
                            )}
                          </button>
                        );
                      })}
                      <div className="my-1 border-t border-[#EAECEF]" />
                      <button
                        type="button"
                        onClick={startFromScratch}
                        className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-left text-xs font-medium text-[#1D4ED8] hover:bg-[#F8F9FA]"
                      >
                        <Plus className="h-3.5 w-3.5" weight="bold" />
                        Start from scratch
                      </button>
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
                      aria-pressed={safetyMode === mode.id}
                      onClick={() => void handleSelectSafetyMode(mode.id)}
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

                {accounts.length === 0 && !editingPlaybook ? (
                  <>
                    <button
                      type="button"
                      onClick={() => persistLocalDraft()}
                      className="inline-flex h-8 items-center rounded-full border border-[#EAECEF] bg-white px-3.5 text-xs font-medium text-[#0B0D12] transition-colors hover:bg-[#F8F9FA]"
                    >
                      Save draft
                    </button>
                    <button
                      type="button"
                      onClick={handleConnectInstagramFromStudio}
                      className="inline-flex h-8 items-center rounded-full bg-[#1D4ED8] px-4 text-xs font-semibold text-white transition-colors hover:bg-[#1E40AF]"
                    >
                      Connect Instagram to publish
                    </button>
                  </>
                ) : (
                  <button
                    type="button"
                    disabled={saving || accounts.length === 0}
                    onClick={() => void handleSave()}
                    className="inline-flex h-8 items-center rounded-full bg-[#1D4ED8] px-4 text-xs font-semibold text-white transition-colors hover:bg-[#1E40AF] disabled:opacity-45"
                  >
                    {saving ? "Saving…" : editingPlaybook ? "Save" : "Publish"}
                  </button>
                )}
              </div>
            </header>

            {accounts.length === 0 && !editingPlaybook && (
              <div
                role="status"
                className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-[#DBEAFE] bg-[#EFF6FF] px-6 py-2.5 text-xs text-[#1E3A8A]"
              >
                <span>
                  Connect an Instagram account to publish. You can save your draft in this browser now so nothing is lost.
                </span>
                <button
                  type="button"
                  onClick={handleConnectInstagramFromStudio}
                  className="shrink-0 font-semibold text-[#1D4ED8] underline underline-offset-2 hover:text-[#1E40AF]"
                >
                  Connect Instagram
                </button>
              </div>
            )}

            {restoredDraft && !editingPlaybook && (
              <div
                role="status"
                className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-[#EAECEF] bg-[#F8FAFC] px-6 py-2 text-xs text-[#344054]"
              >
                <span>
                  {draftNotice ?? "Restored your saved draft from this browser."}
                </span>
                <button
                  type="button"
                  onClick={handleStartFreshFromRestored}
                  className="shrink-0 font-semibold text-[#1D4ED8] hover:underline"
                >
                  Start fresh
                </button>
              </div>
            )}

            {error && (
              <div
                role="alert"
                className="shrink-0 border-b border-[#EAECEF] bg-[#F8F9FA] px-6 py-2.5 text-xs font-medium text-[#B42318]"
              >
                {error}
              </div>
            )}

            {/* 2-Column Split Studio */}
            <div className="grid min-h-0 flex-1 grid-cols-1 lg:grid-cols-[minmax(0,1fr)_390px]">
              {/* Left: Calm Ordered Flow Builder */}
              <div className="space-y-4 overflow-y-auto p-5 sm:p-7">
                {/* Trigger Card */}
                <section className="rounded-2xl border border-[#EAECEF] bg-white p-5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="font-display text-sm font-semibold text-[#0B0D12]">
                      When this happens
                    </h3>
                    {accounts.length > 1 && (
                      <select
                        aria-label="Instagram account"
                        disabled={Boolean(editingPlaybook)}
                        value={accountId}
                        onChange={(e) => setAccountId(e.target.value)}
                        className="rounded-full border border-[#EAECEF] bg-[#F8F9FA] px-3 py-1 text-base text-[#344054] disabled:opacity-60 sm:text-xs"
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
                    <div className="mt-3.5">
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

                  <div className="mt-3 grid gap-3 sm:grid-cols-2">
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

                  <div className="mt-4 border-t border-[#F2F4F7] pt-3.5">
                    <div className="flex items-center justify-between gap-3">
                      <div>
                        <p className="text-xs font-semibold text-[#0B0D12]">
                          Public comment reply
                        </p>
                        <p className="text-[11px] text-[#667085]">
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
                        className="mt-2.5 w-full rounded-xl border border-[#EAECEF] bg-[#FAFAFB] px-3.5 py-2 text-base text-[#0B0D12] focus:border-[#1D4ED8] focus:bg-white focus:outline-none sm:text-xs"
                      />
                    )}
                  </div>
                </section>

                {/* Ordered DM Flow Steps */}
                <div className="space-y-0">
                  {steps.length === 0 ? (
                    <div className="rounded-2xl border border-dashed border-[#D0D5DD] bg-[#FAFAFB] px-5 py-7 text-center">
                      <p className="font-display text-sm font-semibold text-[#0B0D12]">
                        Build your DM flow step by step
                      </p>
                      <p className="mt-1 text-xs text-[#667085]">
                        Add your first step below — then stack buttons, follow checks, links, or an email question in any order.
                      </p>
                    </div>
                  ) : (
                    steps.map((step, idx) => {
                      const meta = STEP_META[step.type];
                      const Icon = meta.icon;
                      return (
                        <div key={step.id}>
                          {idx > 0 && (
                            <div aria-hidden="true" className="mx-auto h-3.5 w-px bg-[#D0D5DD]" />
                          )}
                          <section className="rounded-2xl border border-[#EAECEF] bg-white p-4 sm:p-5">
                            {/* Step Header */}
                            <div className="flex items-center justify-between gap-2">
                              <div className="flex min-w-0 items-center gap-2.5">
                                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#F5F6F8] text-[#344054]">
                                  <Icon className="h-3.5 w-3.5" weight="regular" />
                                </span>
                                <div className="min-w-0">
                                  <div className="flex items-center gap-2">
                                    <span className="text-[11px] font-medium text-[#667085] tabular-nums">
                                      Step {idx + 1}
                                    </span>
                                    <span className="text-[#D0D5DD]">·</span>
                                    <h4 className="font-display truncate text-sm font-semibold text-[#0B0D12]">
                                      {meta.label}
                                    </h4>
                                  </div>
                                </div>
                              </div>

                              <div className="flex shrink-0 items-center gap-1">
                                <button
                                  type="button"
                                  disabled={idx === 0}
                                  aria-label={`Move step ${idx + 1} up`}
                                  onClick={() => moveStep(idx, -1)}
                                  className="flex h-7 w-7 items-center justify-center rounded-lg text-[#667085] hover:bg-[#F2F4F7] hover:text-[#0B0D12] disabled:opacity-30"
                                >
                                  <ArrowUp className="h-3.5 w-3.5" />
                                </button>
                                <button
                                  type="button"
                                  disabled={idx === steps.length - 1}
                                  aria-label={`Move step ${idx + 1} down`}
                                  onClick={() => moveStep(idx, 1)}
                                  className="flex h-7 w-7 items-center justify-center rounded-lg text-[#667085] hover:bg-[#F2F4F7] hover:text-[#0B0D12] disabled:opacity-30"
                                >
                                  <ArrowDown className="h-3.5 w-3.5" />
                                </button>
                                <button
                                  type="button"
                                  aria-label={`Remove step ${idx + 1}`}
                                  onClick={() => removeStep(idx)}
                                  className="flex h-7 w-7 items-center justify-center rounded-lg text-[#8A94A6] hover:bg-[#F2F4F7] hover:text-[#0B0D12]"
                                >
                                  <Trash className="h-3.5 w-3.5" />
                                </button>
                              </div>
                            </div>

                            {/* Step Body */}
                            <div className="mt-3.5 space-y-3">
                              <div>
                                <div className="mb-1 flex items-center justify-between">
                                  <span className="text-[11px] font-medium text-[#667085]">
                                    Message
                                  </span>
                                  <div className="flex items-center gap-2.5">
                                    <span className="text-[10px] text-[#8A94A6] tabular-nums">
                                      {step.message.length}/{step.type === "follow_gate" ? 500 : 640}
                                    </span>
                                    <button
                                      type="button"
                                      onClick={() =>
                                        updateStep(idx, {
                                          ...step,
                                          message: `${step.message}${step.message.endsWith(" ") || !step.message ? "" : " "}{{handle}}`,
                                        })
                                      }
                                      className="text-[11px] font-medium text-[#1D4ED8] hover:underline"
                                    >
                                      + {"{{handle}}"}
                                    </button>
                                  </div>
                                </div>
                                <textarea
                                  rows={step.type === "button_prompt" ? 3 : 2}
                                  maxLength={step.type === "follow_gate" ? 500 : 640}
                                  aria-label={`Step ${idx + 1} message`}
                                  value={step.message}
                                  onChange={(e) =>
                                    updateStep(idx, { ...step, message: e.target.value })
                                  }
                                  className="w-full rounded-xl border border-[#EAECEF] bg-[#FAFAFB] px-3.5 py-2 text-base text-[#0B0D12] focus:border-[#1D4ED8] focus:bg-white focus:outline-none sm:text-xs"
                                />
                              </div>

                              {step.type === "button_prompt" && (
                                <div>
                                  <label className="mb-1 block text-[11px] font-medium text-[#667085]">
                                    Button label
                                  </label>
                                  <div className="relative">
                                    <input
                                      type="text"
                                      maxLength={20}
                                      aria-label={`Step ${idx + 1} button label`}
                                      value={step.buttonLabel}
                                      onChange={(e) =>
                                        updateStep(idx, { ...step, buttonLabel: e.target.value })
                                      }
                                      placeholder="Send me the access"
                                      className="w-full rounded-xl border border-[#EAECEF] bg-[#FAFAFB] py-2 pl-3.5 pr-12 text-base text-[#0B0D12] focus:border-[#1D4ED8] focus:bg-white focus:outline-none sm:text-xs"
                                    />
                                    <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-[10px] text-[#8A94A6] tabular-nums">
                                      {step.buttonLabel.length}/20
                                    </span>
                                  </div>
                                  <p className="mt-1 text-[11px] text-[#667085]">
                                    Tapping sends your next message and opens the 24-hour DM window.
                                  </p>
                                </div>
                              )}

                              {step.type === "follow_gate" && (
                                <div className="space-y-3 rounded-xl border border-[#EAECEF] bg-[#FAFAFB] p-3.5">
                                  <div className="grid gap-2.5 sm:grid-cols-2">
                                    <div>
                                      <label className="block text-[11px] font-medium text-[#344054]">
                                        Profile button
                                      </label>
                                      <div className="relative mt-1">
                                        <input
                                          type="text"
                                          maxLength={20}
                                          aria-label={`Step ${idx + 1} profile button label`}
                                          value={step.visitLabel}
                                          onChange={(e) =>
                                            updateStep(idx, { ...step, visitLabel: e.target.value })
                                          }
                                          className="w-full rounded-xl border border-[#EAECEF] bg-white py-1.5 pl-3 pr-10 text-base text-[#0B0D12] focus:border-[#1D4ED8] focus:outline-none sm:text-xs"
                                        />
                                        <span className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-[10px] text-[#8A94A6] tabular-nums">
                                          {step.visitLabel.length}/20
                                        </span>
                                      </div>
                                    </div>
                                    <div>
                                      <label className="block text-[11px] font-medium text-[#344054]">
                                        Verify button
                                      </label>
                                      <div className="relative mt-1">
                                        <input
                                          type="text"
                                          maxLength={20}
                                          aria-label={`Step ${idx + 1} verify button label`}
                                          value={step.confirmLabel}
                                          onChange={(e) =>
                                            updateStep(idx, { ...step, confirmLabel: e.target.value })
                                          }
                                          className="w-full rounded-xl border border-[#EAECEF] bg-white py-1.5 pl-3 pr-10 text-base text-[#0B0D12] focus:border-[#1D4ED8] focus:outline-none sm:text-xs"
                                        />
                                        <span className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-[10px] text-[#8A94A6] tabular-nums">
                                          {step.confirmLabel.length}/20
                                        </span>
                                      </div>
                                    </div>
                                  </div>
                                  <div>
                                    <label className="block text-[11px] font-medium text-[#344054]">
                                      If not following yet
                                    </label>
                                    <textarea
                                      rows={2}
                                      maxLength={500}
                                      aria-label={`Step ${idx + 1} not following message`}
                                      value={step.notFollowingMessage}
                                      onChange={(e) =>
                                        updateStep(idx, {
                                          ...step,
                                          notFollowingMessage: e.target.value,
                                        })
                                      }
                                      className="mt-1 w-full rounded-xl border border-[#EAECEF] bg-white px-3 py-2 text-base text-[#0B0D12] focus:border-[#1D4ED8] focus:outline-none sm:text-xs"
                                    />
                                  </div>
                                </div>
                              )}

                              {step.type === "link_delivery" && (
                                <div className="space-y-2">
                                  <div className="flex items-center justify-between">
                                    <span className="text-[11px] font-medium text-[#667085]">
                                      Link buttons (up to 3)
                                    </span>
                                    {step.buttons.length < 3 && (
                                      <button
                                        type="button"
                                        onClick={() =>
                                          updateStep(idx, {
                                            ...step,
                                            buttons: [...step.buttons, { label: "", url: "" }],
                                          })
                                        }
                                        className="inline-flex items-center gap-1 text-xs font-medium text-[#1D4ED8] hover:underline"
                                      >
                                        <Plus className="h-3 w-3" weight="bold" />
                                        Add button
                                      </button>
                                    )}
                                  </div>
                                  {step.buttons.map((btn, bIdx) => (
                                    <div key={bIdx} className="flex items-center gap-2">
                                      <div className="relative w-36 shrink-0">
                                        <input
                                          type="text"
                                          maxLength={20}
                                          aria-label={`Step ${idx + 1} link ${bIdx + 1} label`}
                                          value={btn.label}
                                          onChange={(e) =>
                                            updateStep(idx, {
                                              ...step,
                                              buttons: step.buttons.map((row, j) =>
                                                j === bIdx ? { ...row, label: e.target.value } : row
                                              ),
                                            })
                                          }
                                          placeholder="Button label"
                                          className="w-full rounded-xl border border-[#EAECEF] bg-[#FAFAFB] py-1.5 pl-3 pr-10 text-base text-[#0B0D12] focus:border-[#1D4ED8] focus:bg-white focus:outline-none sm:text-xs"
                                        />
                                        <span className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-[10px] text-[#8A94A6] tabular-nums">
                                          {btn.label.length}/20
                                        </span>
                                      </div>
                                      <input
                                        type="url"
                                        aria-label={`Step ${idx + 1} link ${bIdx + 1} URL`}
                                        value={btn.url}
                                        onChange={(e) =>
                                          updateStep(idx, {
                                            ...step,
                                            buttons: step.buttons.map((row, j) =>
                                              j === bIdx ? { ...row, url: e.target.value } : row
                                            ),
                                          })
                                        }
                                        placeholder="https://…"
                                        className="min-w-0 flex-1 rounded-xl border border-[#EAECEF] bg-[#FAFAFB] px-3 py-1.5 text-base text-[#0B0D12] focus:border-[#1D4ED8] focus:bg-white focus:outline-none sm:text-xs"
                                      />
                                      {step.buttons.length > 1 && (
                                        <button
                                          type="button"
                                          aria-label={`Remove link ${bIdx + 1} from step ${idx + 1}`}
                                          onClick={() =>
                                            updateStep(idx, {
                                              ...step,
                                              buttons: step.buttons.filter((_, j) => j !== bIdx),
                                            })
                                          }
                                          className="rounded-lg p-1.5 text-[#8A94A6] hover:text-[#0B0D12]"
                                        >
                                          <Trash className="h-3.5 w-3.5" />
                                        </button>
                                      )}
                                    </div>
                                  ))}
                                </div>
                              )}

                              {step.type === "ask_question" && (
                                <div className="space-y-2">
                                  <p className="text-[11px] text-[#667085]">
                                    Their reply extracts any email to Leads and hands the thread off to AI Closer.
                                  </p>
                                  <div className="relative">
                                    <input
                                      type="text"
                                      maxLength={20}
                                      aria-label={`Step ${idx + 1} optional button label`}
                                      value={step.buttonLabel ?? ""}
                                      onChange={(e) =>
                                        updateStep(idx, {
                                          ...step,
                                          buttonLabel: e.target.value,
                                        })
                                      }
                                      placeholder="Optional button label (leave blank for free-text reply)"
                                      className="w-full rounded-xl border border-[#EAECEF] bg-[#FAFAFB] py-1.5 pl-3 pr-10 text-base text-[#0B0D12] placeholder:text-[#8A94A6] focus:border-[#1D4ED8] focus:bg-white focus:outline-none sm:text-xs"
                                    />
                                    {(step.buttonLabel?.length ?? 0) > 0 && (
                                      <span className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-[10px] text-[#8A94A6] tabular-nums">
                                        {step.buttonLabel?.length ?? 0}/20
                                      </span>
                                    )}
                                  </div>
                                </div>
                              )}
                            </div>
                          </section>
                        </div>
                      );
                    })
                  )}
                </div>

                {/* + Add step picker */}
                {steps.length < MAX_STEPS && (
                  <div className="rounded-2xl border border-dashed border-[#D0D5DD] bg-[#FAFAFB] p-3.5">
                    <div className="mb-2 flex items-center justify-between">
                      <span className="text-[11px] font-medium text-[#667085]">
                        Add step
                      </span>
                      <span className="text-[11px] text-[#8A94A6] tabular-nums">
                        {steps.length}/{MAX_STEPS}
                      </span>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {(
                        [
                          "button_prompt",
                          "follow_gate",
                          "link_delivery",
                          "ask_question",
                        ] as const
                      ).map((type) => {
                        const meta = STEP_META[type];
                        const Icon = meta.icon;
                        return (
                          <button
                            key={type}
                            type="button"
                            onClick={() => addStep(type)}
                            className="inline-flex items-center gap-1.5 rounded-xl border border-[#EAECEF] bg-white px-3 py-1.5 text-xs font-medium text-[#344054] transition-colors hover:border-[#1D4ED8] hover:text-[#1D4ED8]"
                          >
                            <Icon className="h-3.5 w-3.5" />
                            + {meta.addLabel}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* Final Handoff Connector -> AI Closer */}
                <div className="flex flex-col items-center py-0.5">
                  <div aria-hidden="true" className="h-3 w-px bg-[#D0D5DD]" />
                  <span className="my-1 text-[11px] font-medium text-[#667085] tabular-nums">
                    {steps.length > 0
                      ? `After Step ${steps.length} · AI Closer takes over`
                      : "AI Closer takes over"}
                  </span>
                  <div aria-hidden="true" className="h-3 w-px bg-[#D0D5DD]" />
                </div>

                {/* AI Closer Goal */}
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

              {/* Right: Pinned Switcher + Scrollable Pixel-Faithful Live Instagram Preview */}
              <div className="hidden min-h-0 flex-col border-l border-[#EAECEF] bg-[#F8F9FA] lg:flex">
                <div className="flex shrink-0 justify-center border-b border-[#EAECEF] bg-[#F8F9FA] px-5 py-3">
                  <div
                    role="tablist"
                    aria-label="Instagram preview screen"
                    className="inline-flex rounded-full border border-[#EAECEF] bg-white p-0.5 text-xs font-medium"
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
                        aria-selected={previewView === item.key}
                        onClick={() => setPreviewView(item.key)}
                        className={cn(
                          "rounded-full px-3.5 py-1 transition-all",
                          previewView === item.key
                            ? "bg-[#F5F6F8] text-[#0B0D12] shadow-[0_1px_2px_rgba(11,13,18,0.06)]"
                            : "text-[#667085] hover:text-[#0B0D12]"
                        )}
                      >
                        {item.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="flex min-h-0 flex-1 flex-col items-center overflow-y-auto px-5 py-5">
                  <InstagramPhonePreview
                    hideSwitcher
                    view={previewView}
                    onViewChange={setPreviewView}
                    accountHandle={activeHandle}
                    triggerType={triggerType}
                    keywords={keywords}
                    publicReplies={publicReplyOn ? publicReplies : ""}
                    openingDm={steps[0]?.message || ""}
                    links={previewLinks}
                    targetScope={targetScope}
                    targetMediaId={targetMediaId}
                    flowSteps={steps}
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
