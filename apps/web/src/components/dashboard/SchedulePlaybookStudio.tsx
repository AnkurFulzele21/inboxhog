"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  BookmarkSimple,
  FilmSlate,
  FolderPlus,
  ListBullets,
  MagnifyingGlass,
  PencilSimple,
  Plus,
  SquaresFour,
  Trash,
  UploadSimple,
  X,
} from "@phosphor-icons/react";
import { DialogModal } from "@/components/ui/dialog-modal";
import { SlideOver } from "@/components/ui/slide-over";
import { ToggleSwitch } from "@/components/ui/toggle-switch";
import { cn } from "@/lib/utils";
import { AutomationStudioOverlay } from "./AutomationStudioOverlay";
import { VisualCalendarView } from "./VisualCalendarView";
import { LiveInstagramFeedTab } from "./LiveInstagramFeedTab";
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
}

const MAX_MB = 100;

function toLocalDateTimeInput(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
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
  const [folderModalOpen, setFolderModalOpen] = useState(false);
  const [reelDrawerOpen, setReelDrawerOpen] = useState(false);
  const [seqDrawerOpen, setSeqDrawerOpen] = useState(false);

  // Filter / Sort / View State
  const [folderFilter, setFolderFilter] = useState("all");
  const [newFolderName, setNewFolderName] = useState("");
  const [pbSearch, setPbSearch] = useState("");
  const [pbStatusFilter, setPbStatusFilter] = useState<"all" | "live" | "paused">("all");
  const [pbSort, setPbSort] = useState<"newest" | "name" | "live">("newest");
  const [pbView, setPbView] = useState<"grid" | "list">("grid");
  const [busyId, setBusyId] = useState<string | null>(null);

  // Reel Upload State (lives cleanly inside SlideOver)
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [uploading, setUploading] = useState(false);
  const [reelAccountId, setReelAccountId] = useState(initialAccounts[0]?.id ?? "");
  const [reelPlaybookId, setReelPlaybookId] = useState(initialPlaybooks[0]?.id ?? "");
  const [caption, setCaption] = useState("");
  const [scheduledLocal, setScheduledLocal] = useState("");
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [folderError, setFolderError] = useState<string | null>(null);
  const [reelError, setReelError] = useState<string | null>(null);

  useEffect(() => {
    setScheduledLocal(toLocalDateTimeInput(new Date(Date.now() + 60 * 60 * 1000)));
  }, []);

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
      setError("Could not update Playbook status.");
    } finally {
      setBusyId(null);
    }
  };

  const handleDeletePlaybook = async (pb: StudioPlaybook) => {
    if (!window.confirm(`Delete "${pb.name}"?`)) return;
    const prev = playbooks;
    setPlaybooks((list) => list.filter((p) => p.id !== pb.id));
    try {
      const res = await fetch(`/api/playbooks/${pb.id}`, { method: "DELETE" });
      if (!res.ok) throw new Error("Failed");
    } catch {
      setPlaybooks(prev);
      setError("Could not delete Playbook.");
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
    if (!window.confirm(`Delete folder "${folder.name}"?`)) return;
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

  const uploadViaXhr = (uploadUrl: string, file: File): Promise<void> =>
    new Promise((resolve, reject) => {
      const xhr = new XMLHttpRequest();
      xhr.open("PUT", uploadUrl, true);
      xhr.setRequestHeader("Content-Type", "video/mp4");
      xhr.upload.onprogress = (ev) => {
        if (ev.lengthComputable) setUploadProgress(Math.round((ev.loaded / ev.total) * 100));
      };
      xhr.onload = () =>
        xhr.status >= 200 && xhr.status < 300
          ? resolve()
          : reject(new Error(`Upload failed (${xhr.status}).`));
      xhr.onerror = () => reject(new Error("Network error uploading video."));
      xhr.send(file);
    });

  const handleScheduleReel = async (e: React.FormEvent) => {
    e.preventDefault();
    setReelError(null);
    setError(null);
    if (!selectedFile) return setReelError("Pick an MP4 file first.");
    const isMp4 =
      selectedFile.type === "video/mp4" ||
      (!selectedFile.type && selectedFile.name.toLowerCase().endsWith(".mp4"));
    if (!isMp4) return setReelError("Only MP4 (H.264) videos are supported.");
    if (!reelAccountId) return setReelError("Connect an Instagram account in Settings.");
    if (selectedFile.size > MAX_MB * 1024 * 1024) {
      return setReelError(`Max file size is ${MAX_MB} MB.`);
    }
    const scheduledDate = new Date(scheduledLocal);
    if (Number.isNaN(scheduledDate.getTime())) return setReelError("Pick a valid date.");

    setUploading(true);
    setUploadProgress(5);
    try {
      const presignRes = await fetch("/api/media/presign", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mimeType: "video/mp4",
          fileSizeBytes: selectedFile.size,
        }),
      });
      const presignJson = (await presignRes.json().catch(() => ({}))) as {
        uploadUrl?: string;
        objectKey?: string;
        error?: string;
      };
      if (!presignRes.ok || !presignJson.uploadUrl || !presignJson.objectKey) {
        throw new Error(presignJson.error || "R2 upload unavailable.");
      }
      await uploadViaXhr(presignJson.uploadUrl, selectedFile);
      const schedRes = await fetch("/api/reels/schedule", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          socialAccountId: reelAccountId,
          playbookId: reelPlaybookId || null,
          mediaObjectKey: presignJson.objectKey,
          caption: caption.trim(),
          scheduledFor: scheduledDate.toISOString(),
        }),
      });
      const schedJson = (await schedRes.json().catch(() => ({}))) as {
        post?: StudioPost;
        error?: string;
      };
      if (!schedRes.ok || !schedJson.post) {
        throw new Error(schedJson.error || "Failed to schedule Reel.");
      }
      setPosts((prev) => [schedJson.post!, ...prev]);
      setSelectedFile(null);
      setCaption("");
      if (fileInputRef.current) fileInputRef.current.value = "";
      setReelError(null);
      setReelDrawerOpen(false);
      setNotice("Reel scheduled.");
    } catch (err) {
      setReelError(err instanceof Error ? err.message : "Schedule failed.");
    } finally {
      setUploading(false);
    }
  };

  const primaryAction = () => {
    if (tab === "calendar") {
      return (
        <button
          type="button"
          onClick={() => setReelDrawerOpen(true)}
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
        New Playbook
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
              { id: "playbooks", label: `Playbooks (${playbooks.length})` },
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
            <Link
              href="/dashboard/settings"
              className="text-xs font-medium text-[#1D4ED8] hover:underline"
            >
              Connect IG
            </Link>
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
                  aria-label="Search Playbooks"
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
                aria-label="Sort Playbooks"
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
          {visiblePlaybooks.length === 0 ? (
            <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-[#D0D5DD] bg-white px-6 py-20 text-center">
              <p className="font-display text-sm font-semibold text-[#0B0D12]">
                {playbooks.length === 0 ? "No automations yet" : "No matches"}
              </p>
              <p className="mt-1 text-xs text-[#667085]">
                Launch a Comment-to-DM workflow inside the split-screen studio.
              </p>
              <button
                type="button"
                onClick={() => {
                  setEditingPlaybook(null);
                  setPrefillMedia(null);
                  setStudioOpen(true);
                }}
                className="mt-4 inline-flex items-center gap-1.5 rounded-full bg-[#1D4ED8] px-4 py-2 text-xs font-semibold text-white hover:bg-[#1E40AF]"
              >
                <Plus className="h-3.5 w-3.5" weight="bold" />
                New Playbook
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
          onSelectDate={(isoDay) => {
            const utcNoon = new Date(`${isoDay}T12:00:00Z`);
            if (!Number.isNaN(utcNoon.getTime())) {
              setScheduledLocal(toLocalDateTimeInput(utcNoon));
            }
            setReelDrawerOpen(true);
          }}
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
        onClose={() => setStudioOpen(false)}
        accounts={initialAccounts}
        folders={folders}
        editingPlaybook={editingPlaybook}
        prefillMedia={prefillMedia}
        onSaved={(pb, meta) => {
          if (meta.isEdit) {
            setPlaybooks((prev) => prev.map((p) => (p.id === pb.id ? pb : p)));
            setNotice(`Updated "${pb.name}".`);
          } else {
            setPlaybooks((prev) => [pb, ...prev]);
            setReelPlaybookId(pb.id);
            setNotice(
              meta.migrationRequired
                ? `Saved base "${pb.name}". Apply 0005_company_saas_os.sql for folders & targeting.`
                : `Published "${pb.name}".`
            );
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
        subtitle="Group Playbooks by campaign or launch"
        maxWidthClass="max-w-sm"
      >
        <form onSubmit={handleCreateFolder} className="space-y-4">
          {folderError && (
            <p
              role="alert"
              className="rounded-xl border border-[#FEE4E2] bg-[#FEF3F2] px-3.5 py-2.5 text-xs text-[#B42318]"
            >
              {folderError}
            </p>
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

      {/* Schedule Reel Slide-Over */}
      <SlideOver
        open={reelDrawerOpen}
        onClose={() => {
          setReelError(null);
          setReelDrawerOpen(false);
        }}
        title="Schedule Reel"
        subtitle="Direct MP4 upload to Cloudflare R2"
        footer={
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => {
                setReelError(null);
                setReelDrawerOpen(false);
              }}
              className="rounded-full px-4 py-2 text-xs font-medium text-[#525866] hover:bg-[#F2F4F7]"
            >
              Cancel
            </button>
            <button
              type="submit"
              form="reel-drawer-form"
              disabled={uploading || !r2Ready || initialAccounts.length === 0}
              className="inline-flex items-center gap-1.5 rounded-full bg-[#1D4ED8] px-5 py-2 text-xs font-semibold text-white hover:bg-[#1E40AF] disabled:opacity-45"
            >
              <FilmSlate className="h-3.5 w-3.5" weight="fill" />
              {uploading ? `Uploading ${uploadProgress}%` : "Schedule"}
            </button>
          </div>
        }
      >
        <form id="reel-drawer-form" onSubmit={handleScheduleReel} className="space-y-4">
          {reelError && (
            <p
              role="alert"
              className="rounded-xl border border-[#FEE4E2] bg-[#FEF3F2] px-3.5 py-2.5 text-xs text-[#B42318]"
            >
              {reelError}
            </p>
          )}
          {!r2Ready && (
            <p className="rounded-xl border border-[#EAECEF] bg-[#FAFAFB] px-3.5 py-2.5 text-xs text-[#525866]">
              Add Cloudflare R2 credentials in env to enable MP4 uploads.
            </p>
          )}

          <label className="flex cursor-pointer flex-col items-center justify-center rounded-2xl border border-dashed border-[#D0D5DD] bg-[#FAFAFB] px-4 py-8 text-center transition-colors hover:border-[#1D4ED8]">
            <UploadSimple className="h-6 w-6 text-[#1D4ED8]" />
            <span className="mt-2 text-xs font-semibold text-[#0B0D12]">
              {selectedFile ? selectedFile.name : "Choose MP4 video"}
            </span>
            <span className="mt-0.5 text-[11px] text-[#667085]">
              {selectedFile
                ? `${(selectedFile.size / (1024 * 1024)).toFixed(1)} MB`
                : "9:16 H.264 · max 100 MB"}
            </span>
            <input
              ref={fileInputRef}
              type="file"
              accept="video/mp4"
              className="sr-only"
              onChange={(e) => setSelectedFile(e.target.files?.[0] ?? null)}
            />
          </label>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-medium text-[#344054]">Account</label>
              <select
                value={reelAccountId}
                onChange={(e) => setReelAccountId(e.target.value)}
                className="mt-1 w-full rounded-xl border border-[#EAECEF] bg-[#FAFAFB] px-3 py-2 text-base text-[#0B0D12] sm:text-xs"
              >
                {initialAccounts.map((a) => (
                  <option key={a.id} value={a.id}>
                    @{a.handle.replace(/^@+/, "")}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-[#344054]">Playbook</label>
              <select
                value={reelPlaybookId}
                onChange={(e) => setReelPlaybookId(e.target.value)}
                className="mt-1 w-full rounded-xl border border-[#EAECEF] bg-[#FAFAFB] px-3 py-2 text-base text-[#0B0D12] sm:text-xs"
              >
                <option value="">None</option>
                {playbooks.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-[#344054]">Caption</label>
            <textarea
              rows={3}
              value={caption}
              onChange={(e) => setCaption(e.target.value)}
              placeholder="Write your Reel caption…"
              className="mt-1 w-full rounded-xl border border-[#EAECEF] bg-[#FAFAFB] px-3.5 py-2 text-base text-[#0B0D12] focus:border-[#1D4ED8] focus:bg-white focus:outline-none sm:text-xs"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-[#344054]">
              Publish date &amp; time
            </label>
            <input
              type="datetime-local"
              value={scheduledLocal}
              onChange={(e) => setScheduledLocal(e.target.value)}
              className="mt-1 w-full rounded-xl border border-[#EAECEF] bg-[#FAFAFB] px-3 py-2 text-base text-[#0B0D12] focus:border-[#1D4ED8] focus:bg-white focus:outline-none sm:text-xs"
            />
          </div>
        </form>
      </SlideOver>
    </div>
  );
}
