"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  BookmarkSimple,
  FolderPlus,
  LinkSimple,
  ListBullets,
  MagnifyingGlass,
  PaperPlaneTilt,
  PencilSimple,
  Plus,
  Robot,
  SquaresFour,
  Trash,
  X,
} from "@phosphor-icons/react";
import { confirmAction } from "@/components/ui/confirm-dialog";
import { DialogModal } from "@/components/ui/dialog-modal";
import { StatusNotice } from "@/components/ui/status-notice";
import { ToggleSwitch } from "@/components/ui/toggle-switch";
import { cn } from "@/lib/utils";
import {
  AUTOMATION_DRAFT_UPDATED_EVENT,
  AutomationStudioOverlay,
  clearSavedAutomationDraft,
  readSavedAutomationDraft,
  type SavedAutomationDraft,
} from "./AutomationStudioOverlay";
import { VisualCalendarView } from "./VisualCalendarView";
import { LiveInstagramFeedTab } from "./LiveInstagramFeedTab";
import { ReelComposerDrawer } from "./ReelComposerDrawer";
import {
  dispatchScheduleUpdated,
  notifyDashboard,
  openConnectInstagramModal,
} from "./DashboardNotifications";
import {
  SequencesManagerTab,
  type StudioSequence,
} from "./SequencesManagerTab";

export interface StudioAccount {
  id: string;
  handle: string;
  is_active: boolean;
}

export interface ApprovedLink {
  label: string;
  url: string;
}

export interface StudioFolder {
  id: string;
  name: string;
  created_at: string;
}

export interface StudioTemplate {
  id: string;
  name: string;
  description: string;
  share_slug: string | null;
  created_at: string;
}

export type StudioFlowStep =
  | {
      id: string;
      type: "button_prompt";
      message: string;
      buttonLabel: string;
    }
  | {
      id: string;
      type: "follow_gate";
      message: string;
      visitLabel: string;
      confirmLabel: string;
      notFollowingMessage: string;
    }
  | {
      id: string;
      type: "link_delivery";
      message: string;
      buttons: ApprovedLink[];
    }
  | {
      id: string;
      type: "ask_question";
      message: string;
      buttonLabel?: string;
    };

export interface StudioFlowConfig {
  ctaButtons?: ApprovedLink[];
  confirmBeforeLink?: boolean;
  confirmButtonLabel?: string;
  followGateVisitLabel?: string;
  followGateConfirmLabel?: string;
  followGateNotFollowingMessage?: string;
  rewardDmMessage?: string;
  steps?: StudioFlowStep[];
}

export interface StudioPlaybook {
  id: string;
  social_account_id: string;
  name: string;
  trigger_type: "keyword" | "any_comment" | "story_reply" | "dm_inbound";
  trigger_keywords: string[];
  public_reply_templates: string[];
  opening_dm_template: string;
  ai_closer_goal: string;
  approved_links: ApprovedLink[];
  safety_mode: "auto_send" | "draft_approve";
  is_active: boolean;
  folder_id?: string | null;
  target_scope?: "any_post" | "specific_post" | "next_post";
  target_media_id?: string | null;
  follow_gate_enabled?: boolean;
  follow_gate_message?: string | null;
  flow_config?: StudioFlowConfig | null;
}

export interface StudioPostPublishOptions {
  shareToFeed?: boolean;
  thumbOffsetMs?: number;
  audioName?: string;
  collaborators?: string[];
  coverObjectKey?: string;
}

export interface StudioPost {
  id: string;
  social_account_id: string;
  playbook_id: string | null;
  caption: string;
  status: string;
  scheduled_for: string;
  external_media_id: string | null;
  error_message: string | null;
  cover_object_key?: string | null;
  publish_options?: StudioPostPublishOptions | null;
}

export interface QuickStartPreset {
  goal: "send-link" | "ai-leads" | "link-and-ai";
  scope: "specific_post" | "any_post" | "next_post";
  accountId: string;
  mediaId: string;
  label: string;
}

export function SchedulePlaybookStudio({
  initialAccounts,
  initialPlaybooks,
  initialPosts,
  initialFolders = [],
  initialSequences = [],
  initialTemplates = [],
  migrationRequired = false,
  r2Ready,
  initialTab = "playbooks",
  initialQuickStart = null,
}: {
  initialAccounts: StudioAccount[];
  initialPlaybooks: StudioPlaybook[];
  initialPosts: StudioPost[];
  initialFolders?: StudioFolder[];
  initialSequences?: StudioSequence[];
  initialTemplates?: StudioTemplate[];
  migrationRequired?: boolean;
  r2Ready: boolean;
  initialTab?: "playbooks" | "sequences" | "calendar" | "feed";
  initialQuickStart?: QuickStartPreset | null;
}) {
  const [tab, setTab] = useState<"playbooks" | "sequences" | "calendar" | "feed">(
    initialTab
  );
  const [playbooks, setPlaybooks] = useState<StudioPlaybook[]>(initialPlaybooks);
  const [posts, setPosts] = useState<StudioPost[]>(initialPosts);
  const [folders, setFolders] = useState<StudioFolder[]>(initialFolders);
  const [templates, setTemplates] = useState<StudioTemplate[]>(initialTemplates);
  const [seqCount, setSeqCount] = useState(initialSequences.length);

  // Overlays
  const [studioOpen, setStudioOpen] = useState(false);
  const [editingPlaybook, setEditingPlaybook] = useState<StudioPlaybook | null>(null);
  const [prefillMedia, setPrefillMedia] = useState<{
    accountId: string;
    label: string;
    mediaId: string;
  } | null>(null);
  const [quickStart, setQuickStart] = useState<QuickStartPreset | null>(null);
  const quickStartAppliedRef = useRef(false);

  useEffect(() => {
    if (!initialQuickStart || quickStartAppliedRef.current) return;
    quickStartAppliedRef.current = true;
    setEditingPlaybook(null);
    setPrefillMedia(null);
    setQuickStart(initialQuickStart);
    setStudioOpen(true);

    if (typeof window !== "undefined") {
      const url = new URL(window.location.href);
      ["newAutomation", "goal", "scope", "accountId", "mediaId", "label"].forEach(
        (k) => url.searchParams.delete(k)
      );
      window.history.replaceState(
        null,
        "",
        `${url.pathname}${url.search}${url.hash}`
      );
    }
  }, [initialQuickStart]);
  const [folderModalOpen, setFolderModalOpen] = useState(false);
  const [reelDrawerOpen, setReelDrawerOpen] = useState(false);
  const [editingPost, setEditingPost] = useState<StudioPost | null>(null);
  const [reelPrefillDate, setReelPrefillDate] = useState<string | null>(null);
  const [seqDrawerOpen, setSeqDrawerOpen] = useState(false);

  // Filter / Sort / View State
  const [folderFilter, setFolderFilter] = useState("all");
  const [newFolderName, setNewFolderName] = useState("");
  const [pbSearch, setPbSearch] = useState("");
  const [pbStatusFilter, setPbStatusFilter] = useState<"all" | "live" | "paused">("all");
  const [pbSort, setPbSort] = useState<"newest" | "name" | "live">("newest");
  const [pbView, setPbView] = useState<"grid" | "list">("grid");
  const [busyId, setBusyId] = useState<string | null>(null);

  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [folderError, setFolderError] = useState<string | null>(null);
  const [savedDraft, setSavedDraft] = useState<SavedAutomationDraft | null>(null);

  useEffect(() => {
    const syncDraft = () => setSavedDraft(readSavedAutomationDraft());
    syncDraft();
    window.addEventListener(AUTOMATION_DRAFT_UPDATED_EVENT, syncDraft);
    window.addEventListener("storage", syncDraft);
    return () => {
      window.removeEventListener(AUTOMATION_DRAFT_UPDATED_EVENT, syncDraft);
      window.removeEventListener("storage", syncDraft);
    };
  }, []);

  const handleDiscardSavedDraft = async () => {
    const confirmed = await confirmAction({
      title: "Discard saved draft?",
      description:
        "This permanently removes the local draft saved in this browser.",
      confirmLabel: "Discard draft",
    });
    if (!confirmed) return;
    clearSavedAutomationDraft();
    setSavedDraft(null);
  };

  const visiblePlaybooks = useMemo(() => {
    const q = pbSearch.trim().toLowerCase();
    const list = playbooks.filter((pb) => {
      if (folderFilter === "unfiled" && pb.folder_id) return false;
      if (
        folderFilter !== "all" &&
        folderFilter !== "unfiled" &&
        pb.folder_id !== folderFilter
      ) {
        return false;
      }
      if (pbStatusFilter === "live" && !pb.is_active) return false;
      if (pbStatusFilter === "paused" && pb.is_active) return false;
      if (q) {
        const hay = `${pb.name} ${pb.trigger_keywords.join(" ")}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
    if (pbSort === "name") return [...list].sort((a, b) => a.name.localeCompare(b.name));
    if (pbSort === "live") {
      return [...list].sort((a, b) => Number(b.is_active) - Number(a.is_active));
    }
    return list;
  }, [playbooks, folderFilter, pbSearch, pbStatusFilter, pbSort]);

  const handleToggleActive = async (pb: StudioPlaybook) => {
    if (busyId === pb.id) return;
    setBusyId(pb.id);
    const next = !pb.is_active;
    setPlaybooks((prev) =>
      prev.map((p) => (p.id === pb.id ? { ...p, is_active: next } : p))
    );
    try {
      const res = await fetch(`/api/playbooks/${pb.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isActive: next }),
      });
      if (!res.ok) throw new Error("Failed");
    } catch {
      setPlaybooks((prev) =>
        prev.map((p) => (p.id === pb.id ? { ...p, is_active: !next } : p))
      );
      setError("Could not update automation status.");
    } finally {
      setBusyId(null);
    }
  };

  const handleDeletePlaybook = async (pb: StudioPlaybook) => {
    const confirmed = await confirmAction({
      title: `Delete "${pb.name}"?`,
      description:
        "This permanently removes the automation and stops future keyword replies.",
      confirmLabel: "Delete automation",
    });
    if (!confirmed) return;
    const prev = playbooks;
    setPlaybooks((list) => list.filter((p) => p.id !== pb.id));
    try {
      const res = await fetch(`/api/playbooks/${pb.id}`, { method: "DELETE" });
      if (!res.ok) throw new Error("Failed");
      notifyDashboard({ message: `Deleted "${pb.name}".`, tone: "info" });
    } catch {
      setPlaybooks(prev);
      setError("Could not delete automation.");
    }
  };

  const handleCreateFolder = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = newFolderName.trim();
    if (!clean) {
      setFolderError("Enter a folder name.");
      return;
    }
    setFolderError(null);
    setError(null);
    try {
      const res = await fetch("/api/automations/folders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: clean }),
      });
      const json = (await res.json().catch(() => ({}))) as {
        folder?: StudioFolder;
        error?: string;
      };
      if (!res.ok || !json.folder) throw new Error(json.error || "Failed to create folder.");
      setFolders((prev) => [json.folder!, ...prev]);
      setNewFolderName("");
      setFolderError(null);
      setFolderModalOpen(false);
    } catch (err) {
      setFolderError(err instanceof Error ? err.message : "Failed to create folder.");
    }
  };

  const handleDeleteFolder = async (folder: StudioFolder) => {
    const confirmed = await confirmAction({
      title: `Delete folder "${folder.name}"?`,
      description:
        "Automations inside this folder will stay active and move to Unfiled.",
      confirmLabel: "Delete folder",
    });
    if (!confirmed) return;
    const prev = folders;
    setFolders((f) => f.filter((item) => item.id !== folder.id));
    if (folderFilter === folder.id) setFolderFilter("all");
    try {
      const res = await fetch(
        `/api/automations/folders?id=${encodeURIComponent(folder.id)}`,
        { method: "DELETE" }
      );
      if (!res.ok) throw new Error("Failed");
      setPlaybooks((list) =>
        list.map((p) => (p.folder_id === folder.id ? { ...p, folder_id: null } : p))
      );
    } catch {
      setFolders(prev);
      setError("Could not delete folder.");
    }
  };

  const handleSaveTemplate = async (pb: StudioPlaybook) => {
    setError(null);
    try {
      const res = await fetch("/api/automations/templates", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: `${pb.name} template`,
          description: pb.opening_dm_template.slice(0, 120),
          payload: {
            triggerType: pb.trigger_type,
            triggerKeywords: pb.trigger_keywords,
            publicReplyTemplates: pb.public_reply_templates,
            openingDmTemplate: pb.opening_dm_template,
            aiCloserGoal: pb.ai_closer_goal,
            approvedLinks: pb.approved_links,
          },
        }),
      });
      const json = (await res.json().catch(() => ({}))) as {
        template?: StudioTemplate;
        error?: string;
      };
      if (!res.ok || !json.template) throw new Error(json.error || "Failed.");
      setTemplates((prev) => [json.template!, ...prev]);
      setNotice(`Saved reusable template "${json.template.name}".`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save template.");
    }
  };

  const handleDeletePost = async (post: StudioPost): Promise<boolean> => {
    const confirmed = await confirmAction({
      title: `Delete "${post.caption || "Untitled Reel"}"?`,
      description:
        "This removes the Reel from your schedule and cleans up pending media.",
      confirmLabel: "Delete Reel",
    });
    if (!confirmed) return false;
    setError(null);
    try {
      const res = await fetch(
        `/api/reels/schedule?id=${encodeURIComponent(post.id)}`,
        { method: "DELETE" }
      );
      const json = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) throw new Error(json.error || "Could not delete Reel.");
      setPosts((prev) => prev.filter((p) => p.id !== post.id));
      dispatchScheduleUpdated();
      notifyDashboard({
        message: "Reel deleted and pending media cleaned up.",
        tone: "info",
        showActivityAction: true,
      });
      return true;
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not delete Reel.");
      return false;
    }
  };

  const handlePostNow = async (post: StudioPost) => {
    setError(null);
    try {
      const res = await fetch(`/api/reels/schedule/${post.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ publishNow: true }),
      });
      const json = (await res.json().catch(() => ({}))) as {
        post?: StudioPost;
        error?: string;
      };
      if (!res.ok || !json.post) throw new Error(json.error || "Could not publish Reel.");
      setPosts((prev) => prev.map((p) => (p.id === post.id ? json.post! : p)));
      dispatchScheduleUpdated();
      notifyDashboard({
        message: "Queued for immediate Instagram publishing.",
        tone: "success",
        showActivityAction: true,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not publish Reel.");
    }
  };

  const primaryAction = () => {
    if (tab === "calendar") {
      return (
        <button
          type="button"
          onClick={() => {
            setEditingPost(null);
            setReelPrefillDate(null);
            setReelDrawerOpen(true);
          }}
          className="inline-flex h-9 items-center gap-1.5 rounded-full bg-[#1D4ED8] px-4 text-xs font-semibold text-white transition-colors hover:bg-[#1E40AF]"
        >
          <Plus className="h-3.5 w-3.5" weight="bold" />
          Schedule Reel
        </button>
      );
    }
    if (tab === "sequences") {
      return (
        <button
          type="button"
          onClick={() => setSeqDrawerOpen(true)}
          className="inline-flex h-9 items-center gap-1.5 rounded-full bg-[#1D4ED8] px-4 text-xs font-semibold text-white transition-colors hover:bg-[#1E40AF]"
        >
          <Plus className="h-3.5 w-3.5" weight="bold" />
          New sequence
        </button>
      );
    }
    return (
      <button
        type="button"
        onClick={() => {
          setEditingPlaybook(null);
          setPrefillMedia(null);
          setStudioOpen(true);
        }}
        className="inline-flex h-9 items-center gap-1.5 rounded-full bg-[#1D4ED8] px-4 text-xs font-semibold text-white transition-colors hover:bg-[#1E40AF]"
      >
        <Plus className="h-3.5 w-3.5" weight="bold" />
        New automation
      </button>
    );
  };

  return (
    <div className="space-y-5">
      {/* Unified Minimal Top Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div
          role="tablist"
          aria-label="Automations sections"
          className="inline-flex flex-wrap rounded-full border border-[#EAECEF] bg-white p-0.5 text-xs font-medium"
        >
          {(
            [
              { id: "playbooks", label: `Automations (${playbooks.length})` },
              { id: "sequences", label: `Sequences (${seqCount})` },
              { id: "calendar", label: `Calendar (${posts.length})` },
              { id: "feed", label: "Live Feed" },
            ] as const
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              role="tab"
              aria-selected={tab === item.id}
              onClick={() => setTab(item.id)}
              className={cn(
                "rounded-full px-3.5 py-1.5 transition-all",
                tab === item.id
                  ? "bg-[#0B0D12] text-white"
                  : "text-[#525866] hover:text-[#0B0D12]"
              )}
            >
              {item.label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2.5">
          {initialAccounts.length === 0 && (
            <button
              type="button"
              onClick={() => openConnectInstagramModal({ returnTo: "/dashboard/schedule" })}
              className="text-xs font-medium text-[#1D4ED8] hover:underline"
            >
              Connect IG
            </button>
          )}
          {primaryAction()}
        </div>
      </div>

      {(error || notice) && (
        <div
          role={error ? "alert" : "status"}
          className="flex items-center justify-between gap-2 rounded-xl border border-[#EAECEF] bg-white px-4 py-2.5 text-xs"
        >
          <span className={error ? "text-[#B42318]" : "text-[#0B0D12]"}>
            {error ?? notice}
          </span>
          <button
            type="button"
            aria-label="Dismiss"
            onClick={() => {
              setError(null);
              setNotice(null);
            }}
          >
            <X className="h-3.5 w-3.5 text-[#8A94A6]" />
          </button>
        </div>
      )}

      {/* TAB 1: Calm Minimalist Playbooks Library */}
      {tab === "playbooks" && (
        <div className="space-y-4">
          {savedDraft && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#BFDBFE] bg-[#EFF6FF]/70 px-5 py-3.5">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="rounded-full bg-white px-2 py-0.5 text-[10.5px] font-semibold text-[#1D4ED8] ring-1 ring-[#BFDBFE]">
                    Local draft
                  </span>
                  <p className="font-display truncate text-sm font-semibold text-[#0B0D12]">
                    {savedDraft.name.trim() || "Untitled automation"}
                  </p>
                </div>
                <p className="mt-0.5 text-xs text-[#344054]">
                  {savedDraft.triggerType === "keyword" && savedDraft.keywords.trim()
                    ? `Keywords: ${savedDraft.keywords.trim()}`
                    : savedDraft.triggerType.replace("_", " ")}
                  {" · "}
                  {initialAccounts.length === 0
                    ? "Connect Instagram to publish"
                    : "Not published yet"}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {initialAccounts.length === 0 && (
                  <button
                    type="button"
                    onClick={() =>
                      openConnectInstagramModal({ returnTo: "/dashboard/schedule" })
                    }
                    className="inline-flex h-8 items-center rounded-full border border-[#BFDBFE] bg-white px-3.5 text-xs font-medium text-[#1D4ED8] hover:bg-[#DBEAFE]/50"
                  >
                    Connect Instagram
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    setEditingPlaybook(null);
                    setPrefillMedia(null);
                    setQuickStart(null);
                    setStudioOpen(true);
                  }}
                  className="inline-flex h-8 items-center rounded-full bg-[#1D4ED8] px-3.5 text-xs font-semibold text-white hover:bg-[#1E40AF]"
                >
                  Resume draft
                </button>
                <button
                  type="button"
                  onClick={() => void handleDiscardSavedDraft()}
                  className="inline-flex h-8 items-center rounded-full px-3 text-xs font-medium text-[#525866] hover:bg-white/80 hover:text-[#B42318]"
                >
                  Discard
                </button>
              </div>
            </div>
          )}

          {/* Compact Single-Row Control Bar */}
          <div className="flex flex-wrap items-center justify-between gap-2.5">
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => setFolderFilter("all")}
                className={cn(
                  "rounded-full px-3 py-1 text-xs font-medium transition-colors",
                  folderFilter === "all"
                    ? "bg-[#EFF6FF] text-[#1D4ED8]"
                    : "text-[#525866] hover:bg-[#F2F4F7]"
                )}
              >
                All
              </button>
              <button
                type="button"
                onClick={() => setFolderFilter("unfiled")}
                className={cn(
                  "rounded-full px-3 py-1 text-xs font-medium transition-colors",
                  folderFilter === "unfiled"
                    ? "bg-[#EFF6FF] text-[#1D4ED8]"
                    : "text-[#525866] hover:bg-[#F2F4F7]"
                )}
              >
                Unfiled
              </button>
              {folders.map((folder) => (
                <span
                  key={folder.id}
                  className={cn(
                    "inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-medium",
                    folderFilter === folder.id
                      ? "bg-[#EFF6FF] text-[#1D4ED8]"
                      : "bg-white text-[#525866] border border-[#EAECEF]"
                  )}
                >
                  <button type="button" onClick={() => setFolderFilter(folder.id)}>
                    {folder.name}
                  </button>
                  <button
                    type="button"
                    aria-label={`Delete folder ${folder.name}`}
                    onClick={() => void handleDeleteFolder(folder)}
                    className="text-[#98A2B3] hover:text-[#B42318]"
                  >
                    <X className="h-3 w-3" />
                  </button>
                </span>
              ))}
              <button
                type="button"
                aria-label="Create folder"
                onClick={() => setFolderModalOpen(true)}
                className="inline-flex h-7 w-7 items-center justify-center rounded-full border border-[#EAECEF] bg-white text-[#525866] hover:border-[#1D4ED8] hover:text-[#1D4ED8]"
              >
                <FolderPlus className="h-3.5 w-3.5" />
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="relative">
                <MagnifyingGlass className="pointer-events-none absolute left-2.5 top-2 h-3.5 w-3.5 text-[#8A94A6]" />
                <input
                  type="search"
                  aria-label="Search automations"
                  value={pbSearch}
                  onChange={(e) => setPbSearch(e.target.value)}
                  placeholder="Search…"
                  className="h-8 w-40 rounded-full border border-[#EAECEF] bg-white pl-8 pr-3 text-base text-[#0B0D12] placeholder:text-[#8A94A6] focus:border-[#1D4ED8] focus:outline-none sm:text-xs"
                />
              </div>
              <select
                aria-label="Filter status"
                value={pbStatusFilter}
                onChange={(e) =>
                  setPbStatusFilter(e.target.value as "all" | "live" | "paused")
                }
                className="h-8 rounded-full border border-[#EAECEF] bg-white px-3 text-base text-[#344054] sm:text-xs"
              >
                <option value="all">All</option>
                <option value="live">Live</option>
                <option value="paused">Paused</option>
              </select>
              <select
                aria-label="Sort automations"
                value={pbSort}
                onChange={(e) =>
                  setPbSort(e.target.value as "newest" | "name" | "live")
                }
                className="h-8 rounded-full border border-[#EAECEF] bg-white px-3 text-base text-[#344054] sm:text-xs"
              >
                <option value="newest">Newest</option>
                <option value="name">Name</option>
                <option value="live">Live first</option>
              </select>
              <div className="inline-flex rounded-full border border-[#EAECEF] bg-white p-0.5">
                <button
                  type="button"
                  aria-label="Grid view"
                  aria-pressed={pbView === "grid"}
                  onClick={() => setPbView("grid")}
                  className={cn(
                    "rounded-full p-1",
                    pbView === "grid" ? "bg-[#F2F4F7] text-[#0B0D12]" : "text-[#8A94A6]"
                  )}
                >
                  <SquaresFour className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  aria-label="List view"
                  aria-pressed={pbView === "list"}
                  onClick={() => setPbView("list")}
                  className={cn(
                    "rounded-full p-1",
                    pbView === "list" ? "bg-[#F2F4F7] text-[#0B0D12]" : "text-[#8A94A6]"
                  )}
                >
                  <ListBullets className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          </div>

          {/* Playbooks Cards / Rows */}
          {playbooks.length === 0 ? (
            <div className="rounded-[24px] border border-[#EAECEF] bg-white p-6 sm:p-8">
              <div className="max-w-lg">
                <h2 className="font-display text-base font-semibold tracking-[-0.02em] text-[#0B0D12]">
                  Pick a quick-start automation
                </h2>
                <p className="mt-1 text-xs text-[#667085]">
                  Start from a proven Comment-to-DM template or click <strong className="font-semibold text-[#0B0D12]">New automation</strong> above to build from scratch.
                </p>
              </div>
              <div className="mt-5 grid gap-3.5 sm:grid-cols-3">
                {(
                  [
                    {
                      goal: "send-link" as const,
                      title: "Comment Link Drop",
                      desc: "Reply to Reel comments and deliver your guide or link automatically.",
                      icon: LinkSimple,
                    },
                    {
                      goal: "ai-leads" as const,
                      title: "AI Lead Qualifier",
                      desc: "Answer follow-up questions with approved links and capture emails.",
                      icon: Robot,
                    },
                    {
                      goal: "link-and-ai" as const,
                      title: "Link + AI Follow-up",
                      desc: "Drop the requested link first, then let InboxHog AI handle replies.",
                      icon: PaperPlaneTilt,
                    },
                  ] as const
                ).map((starter) => {
                  const Icon = starter.icon;
                  return (
                    <button
                      key={starter.goal}
                      type="button"
                      onClick={() => {
                        setEditingPlaybook(null);
                        setPrefillMedia(null);
                        setQuickStart({
                          goal: starter.goal,
                          scope: "any_post",
                          accountId: initialAccounts[0]?.id ?? "",
                          mediaId: "",
                          label: "",
                        });
                        setStudioOpen(true);
                      }}
                      className="group flex flex-col justify-between rounded-2xl border border-[#E4E7EC] bg-[#F8FAFC] p-5 text-left transition-all duration-150 hover:border-[#BFDBFE] hover:bg-[#EFF6FF]/60 active:scale-[0.985] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1D4ED8]"
                    >
                      <div>
                        <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-white text-[#1D4ED8] ring-1 ring-[#DBEAFE] transition-colors group-hover:bg-[#1D4ED8] group-hover:text-white">
                          <Icon className="h-4.5 w-4.5" weight="duotone" />
                        </span>
                        <h3 className="font-display mt-3.5 text-sm font-semibold text-[#0B0D12]">
                          {starter.title}
                        </h3>
                        <p className="mt-1 text-xs leading-relaxed text-[#525866]">
                          {starter.desc}
                        </p>
                      </div>
                      <span className="mt-4 inline-flex items-center gap-1 text-xs font-semibold text-[#1D4ED8]">
                        Use starter
                        <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" weight="bold" />
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          ) : visiblePlaybooks.length === 0 ? (
            <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-[#D0D5DD] bg-white px-6 py-16 text-center">
              <p className="font-display text-sm font-semibold text-[#0B0D12]">
                No matches
              </p>
              <p className="mt-1 text-xs text-[#667085]">
                No automations match your current search or filter.
              </p>
              <button
                type="button"
                onClick={() => {
                  setPbSearch("");
                  setPbStatusFilter("all");
                  setFolderFilter("all");
                }}
                className="mt-3 text-xs font-semibold text-[#1D4ED8] hover:underline"
              >
                Clear filters
              </button>
            </div>
          ) : pbView === "grid" ? (
            <div className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
              {visiblePlaybooks.map((pb) => (
                <article
                  key={pb.id}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      setEditingPlaybook(pb);
                      setPrefillMedia(null);
                      setStudioOpen(true);
                    }
                  }}
                  onClick={() => {
                    setEditingPlaybook(pb);
                    setPrefillMedia(null);
                    setStudioOpen(true);
                  }}
                  className="group flex cursor-pointer flex-col justify-between rounded-2xl border border-[#EAECEF] bg-white p-5 transition-all hover:border-[#D0D5DD] hover:shadow-[0_6px_20px_rgba(11,13,18,0.04)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#1D4ED8]/40"
                >
                  <div>
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span
                            className={cn(
                              "h-1.5 w-1.5 shrink-0 rounded-full",
                              pb.is_active ? "bg-[#1D4ED8]" : "bg-[#CBD5E1]"
                            )}
                          />
                          <h3 className="font-display truncate text-sm font-semibold text-[#0B0D12]">
                            {pb.name}
                          </h3>
                        </div>
                        <p className="mt-1 truncate text-xs text-[#667085]">
                          {pb.trigger_type === "keyword" && pb.trigger_keywords.length > 0
                            ? pb.trigger_keywords.join(", ")
                            : pb.trigger_type.replace("_", " ")}
                        </p>
                      </div>
                      <ToggleSwitch
                        size="sm"
                        checked={pb.is_active}
                        disabled={busyId === pb.id}
                        ariaLabel={`Toggle ${pb.name}`}
                        onChange={() => void handleToggleActive(pb)}
                      />
                    </div>
                  </div>

                  <div className="mt-5 flex items-center justify-between border-t border-[#F2F4F7] pt-3 text-xs text-[#667085]">
                    <span>
                      {pb.safety_mode === "auto_send" ? "Auto-send" : "Draft mode"}
                      {pb.target_scope === "specific_post" ? " · 1 Reel" : ""}
                    </span>
                    <div
                      className="flex items-center gap-1 opacity-75 transition-opacity group-hover:opacity-100"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <button
                        type="button"
                        aria-label={`Save ${pb.name} as template`}
                        onClick={() => void handleSaveTemplate(pb)}
                        className="rounded-full p-1 hover:bg-[#F2F4F7] hover:text-[#1D4ED8]"
                      >
                        <BookmarkSimple className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        aria-label={`Edit ${pb.name}`}
                        onClick={() => {
                          setEditingPlaybook(pb);
                          setPrefillMedia(null);
                          setStudioOpen(true);
                        }}
                        className="rounded-full p-1 hover:bg-[#F2F4F7] hover:text-[#0B0D12]"
                      >
                        <PencilSimple className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        aria-label={`Delete ${pb.name}`}
                        onClick={() => void handleDeletePlaybook(pb)}
                        className="rounded-full p-1 hover:bg-[#F2F4F7] hover:text-[#B42318]"
                      >
                        <Trash className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          ) : (
            <div className="overflow-hidden rounded-2xl border border-[#EAECEF] bg-white">
              <ul className="divide-y divide-[#F2F4F7]">
                {visiblePlaybooks.map((pb) => (
                  <li
                    key={pb.id}
                    role="button"
                    tabIndex={0}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        setEditingPlaybook(pb);
                        setPrefillMedia(null);
                        setStudioOpen(true);
                      }
                    }}
                    onClick={() => {
                      setEditingPlaybook(pb);
                      setPrefillMedia(null);
                      setStudioOpen(true);
                    }}
                    className="flex cursor-pointer items-center justify-between gap-4 px-5 py-3.5 transition-colors hover:bg-[#FAFAFB] focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#1D4ED8]/40"
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <span
                        className={cn(
                          "h-1.5 w-1.5 shrink-0 rounded-full",
                          pb.is_active ? "bg-[#1D4ED8]" : "bg-[#CBD5E1]"
                        )}
                      />
                      <div className="min-w-0">
                        <p className="font-display truncate text-sm font-semibold text-[#0B0D12]">
                          {pb.name}
                        </p>
                        <p className="truncate text-xs text-[#667085]">
                          {pb.trigger_type === "keyword" && pb.trigger_keywords.length > 0
                            ? pb.trigger_keywords.join(", ")
                            : pb.trigger_type.replace("_", " ")}
                          {" · "}
                          {pb.safety_mode === "auto_send" ? "Auto-send" : "Draft mode"}
                        </p>
                      </div>
                    </div>
                    <div
                      className="flex shrink-0 items-center gap-2.5"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <ToggleSwitch
                        size="sm"
                        checked={pb.is_active}
                        disabled={busyId === pb.id}
                        ariaLabel={`Toggle ${pb.name}`}
                        onChange={() => void handleToggleActive(pb)}
                      />
                      <button
                        type="button"
                        aria-label={`Edit ${pb.name}`}
                        onClick={() => {
                          setEditingPlaybook(pb);
                          setPrefillMedia(null);
                          setStudioOpen(true);
                        }}
                        className="rounded-full p-1.5 text-[#8A94A6] hover:bg-[#F2F4F7] hover:text-[#0B0D12]"
                      >
                        <PencilSimple className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        aria-label={`Delete ${pb.name}`}
                        onClick={() => void handleDeletePlaybook(pb)}
                        className="rounded-full p-1.5 text-[#8A94A6] hover:bg-[#F2F4F7] hover:text-[#B42318]"
                      >
                        <Trash className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {templates.length > 0 && (
            <p className="text-xs text-[#667085]">
              {templates.length} saved template{templates.length === 1 ? "" : "s"} ·{" "}
              <Link href="/dashboard/accounts" className="text-[#1D4ED8] hover:underline">
                View in Accounts
              </Link>
            </p>
          )}
        </div>
      )}

      {/* TAB 2: Sequences */}
      {tab === "sequences" && (
        <SequencesManagerTab
          accounts={initialAccounts}
          initialSequences={initialSequences}
          migrationRequired={migrationRequired}
          drawerOpen={seqDrawerOpen}
          onDrawerOpenChange={setSeqDrawerOpen}
          onCountChange={setSeqCount}
        />
      )}

      {/* TAB 3: Full-Canvas Visual Calendar */}
      {tab === "calendar" && (
        <VisualCalendarView
          posts={posts}
          playbooks={playbooks}
          onSelectDate={(localDayKey) => {
            setEditingPost(null);
            setReelPrefillDate(localDayKey);
            setReelDrawerOpen(true);
          }}
          onEditPost={(post) => {
            setEditingPost(post);
            setReelPrefillDate(null);
            setReelDrawerOpen(true);
          }}
          onPostNow={handlePostNow}
          onDeletePost={handleDeletePost}
        />
      )}

      {/* TAB 4: Live Instagram Feed */}
      {tab === "feed" && (
        <LiveInstagramFeedTab
          accounts={initialAccounts}
          onAttachPlaybook={(item) => {
            setEditingPlaybook(null);
            setPrefillMedia(item);
            setStudioOpen(true);
          }}
        />
      )}

      {/* Split-Screen Automation Studio Overlay */}
      <AutomationStudioOverlay
        open={studioOpen}
        onClose={() => {
          setStudioOpen(false);
          setQuickStart(null);
        }}
        accounts={initialAccounts}
        folders={folders}
        editingPlaybook={editingPlaybook}
        prefillMedia={prefillMedia}
        quickStart={quickStart}
        onSaved={(pb, meta) => {
          if (meta.isEdit) {
            setPlaybooks((prev) => prev.map((p) => (p.id === pb.id ? pb : p)));
            notifyDashboard({
              message: `Saved changes to "${pb.name}".`,
              tone: "success",
            });
          } else {
            setPlaybooks((prev) => [pb, ...prev]);
            notifyDashboard({
              message: `Published "${pb.name}".`,
              tone: "success",
            });
          }
        }}
      />

      {/* New Folder Dialog */}
      <DialogModal
        open={folderModalOpen}
        onClose={() => {
          setFolderError(null);
          setFolderModalOpen(false);
        }}
        title="New folder"
        subtitle="Group automations by campaign or launch"
        maxWidthClass="max-w-sm"
      >
        <form onSubmit={handleCreateFolder} className="space-y-4">
          {folderError && (
            <StatusNotice tone="error" message={folderError} />
          )}
          <input
            type="text"
            autoFocus
            required
            aria-label="Folder name"
            value={newFolderName}
            onChange={(e) => setNewFolderName(e.target.value)}
            placeholder="e.g. Launch Reels"
            className="w-full rounded-xl border border-[#EAECEF] bg-[#FAFAFB] px-3.5 py-2.5 text-base text-[#0B0D12] focus:border-[#1D4ED8] focus:bg-white focus:outline-none sm:text-sm"
          />
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setFolderModalOpen(false)}
              className="rounded-full px-4 py-2 text-xs font-medium text-[#525866] hover:bg-[#F2F4F7]"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="rounded-full bg-[#1D4ED8] px-4 py-2 text-xs font-semibold text-white hover:bg-[#1E40AF]"
            >
              Create
            </button>
          </div>
        </form>
      </DialogModal>

      {/* Instagram-Native Reel Composer / Rescheduler Slide-Over */}
      <ReelComposerDrawer
        open={reelDrawerOpen}
        onClose={() => {
          setReelDrawerOpen(false);
          setEditingPost(null);
          setReelPrefillDate(null);
        }}
        accounts={initialAccounts}
        playbooks={playbooks}
        r2Ready={r2Ready}
        editingPost={editingPost}
        prefillDateIso={reelPrefillDate}
        onSaved={(savedPost, meta) => {
          dispatchScheduleUpdated();
          if (meta.isEdit) {
            setPosts((prev) =>
              prev.map((p) => (p.id === savedPost.id ? savedPost : p))
            );
            notifyDashboard({
              message: meta.publishNow
                ? "Reel queued for immediate publishing."
                : "Reel updated and rescheduled.",
              tone: "success",
              showActivityAction: true,
            });
          } else {
            setPosts((prev) => [savedPost, ...prev]);
            notifyDashboard({
              message: meta.publishNow
                ? "Reel uploaded and queued to post now."
                : "Reel scheduled in your local timezone.",
              tone: "success",
              showActivityAction: true,
            });
          }
        }}
      />
    </div>
  );
}
