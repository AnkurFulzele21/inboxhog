"use client";

import { useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  CheckCircle,
  FilmSlate,
  Plus,
  Trash,
  UploadSimple,
  WarningCircle,
} from "@phosphor-icons/react";

export interface StudioAccount {
  id: string;
  handle: string;
  is_active: boolean;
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
  approved_links: Array<{ label: string; url: string }>;
  safety_mode: "auto_send" | "draft_approve";
  is_active: boolean;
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

function statusPillClass(status: string): string {
  switch (status) {
    case "published":
      return "bg-emerald-500/15 text-emerald-300 border-emerald-500/30";
    case "scheduled":
      return "bg-blue-500/15 text-blue-300 border-blue-500/30";
    case "publishing":
      return "bg-amber-500/15 text-amber-300 border-amber-500/30";
    case "failed":
      return "bg-red-500/15 text-red-300 border-red-500/30";
    default:
      return "bg-white/10 text-slate-300 border-white/15";
  }
}

function defaultScheduleDateTimeLocal(): string {
  const d = new Date(Date.now() + 60 * 60 * 1000);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function SchedulePlaybookStudio({
  initialAccounts,
  initialPlaybooks,
  initialPosts,
  r2Ready,
}: {
  initialAccounts: StudioAccount[];
  initialPlaybooks: StudioPlaybook[];
  initialPosts: StudioPost[];
  r2Ready: boolean;
}) {
  const [playbooks, setPlaybooks] = useState<StudioPlaybook[]>(initialPlaybooks);
  const [posts, setPosts] = useState<StudioPost[]>(initialPosts);

  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Reel Scheduler State
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [uploadProgress, setUploadProgress] = useState<number>(0);
  const [uploading, setUploading] = useState(false);
  const [reelAccountId, setReelAccountId] = useState(initialAccounts[0]?.id ?? "");
  const [reelPlaybookId, setReelPlaybookId] = useState(initialPlaybooks[0]?.id ?? "");
  const [caption, setCaption] = useState("");
  const [scheduledLocal, setScheduledLocal] = useState(defaultScheduleDateTimeLocal);

  // Playbook Creator State (3-field clarity, zero flowchart canvas)
  const [pbName, setPbName] = useState("");
  const [pbAccountId, setPbAccountId] = useState(initialAccounts[0]?.id ?? "");
  const [pbTrigger, setPbTrigger] = useState<StudioPlaybook["trigger_type"]>("keyword");
  const [pbKeywords, setPbKeywords] = useState("GUIDE");
  const [pbPublicReplies, setPbPublicReplies] = useState("Sent it to your DMs!\nCheck your inbox — just dropped it!");
  const [pbOpeningDm, setPbOpeningDm] = useState("Hey {{handle}}! Here is the guide you asked for. Quick question — what are you building right now?");
  const [pbGoal, setPbGoal] = useState("Understand what the creator is building, share the approved guide link, and politely ask for their email if they want updates.");
  const [pbLinkLabel, setPbLinkLabel] = useState("Free Guide");
  const [pbLinkUrl, setPbLinkUrl] = useState("https://inboxhog.com");
  const [pbSafety, setPbSafety] = useState<"draft_approve" | "auto_send">("draft_approve");
  const [savingPb, setSavingPb] = useState(false);
  const [busyPlaybookId, setBusyPlaybookId] = useState<string | null>(null);

  const timezoneLabel = useMemo(() => {
    try {
      return Intl.DateTimeFormat().resolvedOptions().timeZone;
    } catch {
      return "Local time";
    }
  }, []);

  const uploadViaXhr = (uploadUrl: string, file: File): Promise<void> =>
    new Promise((resolve, reject) => {
      const xhr = new XMLHttpRequest();
      xhr.open("PUT", uploadUrl, true);
      xhr.setRequestHeader("Content-Type", file.type);
      xhr.upload.onprogress = (e) => {
        if (e.lengthComputable) {
          setUploadProgress(Math.round((e.loaded / e.total) * 100));
        }
      };
      xhr.onload = () => {
        if (xhr.status >= 200 && xhr.status < 300) resolve();
        else reject(new Error(`Upload to R2 failed (HTTP ${xhr.status}).`));
      };
      xhr.onerror = () => reject(new Error("Network error uploading to R2."));
      xhr.send(file);
    });

  const handleScheduleReel = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setNotice(null);

    if (!reelAccountId) {
      setError("Connect an Instagram account in Settings first.");
      return;
    }
    if (!selectedFile) {
      setError("Select an MP4 Reel file to upload.");
      return;
    }
    if (selectedFile.type !== "video/mp4") {
      setError("Instagram Reels require an MP4 video file.");
      return;
    }
    if (selectedFile.size > MAX_MB * 1024 * 1024) {
      setError(`File exceeds ${MAX_MB} MB limit.`);
      return;
    }

    setUploading(true);
    setUploadProgress(0);

    try {
      const presignRes = await fetch("/api/media/presign", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mimeType: selectedFile.type,
          fileSizeBytes: selectedFile.size,
        }),
      });
      const presignData = (await presignRes.json().catch(() => ({}))) as {
        uploadUrl?: string;
        objectKey?: string;
        error?: string;
      };
      if (!presignRes.ok || !presignData.uploadUrl || !presignData.objectKey) {
        throw new Error(presignData.error || "Could not prepare R2 upload URL.");
      }

      await uploadViaXhr(presignData.uploadUrl, selectedFile);

      const isoScheduled = new Date(scheduledLocal).toISOString();
      const schedRes = await fetch("/api/reels/schedule", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          socialAccountId: reelAccountId,
          playbookId: reelPlaybookId || null,
          mediaObjectKey: presignData.objectKey,
          caption,
          scheduledFor: isoScheduled,
        }),
      });
      const schedData = (await schedRes.json().catch(() => ({}))) as {
        post?: StudioPost;
        error?: string;
      };
      if (!schedRes.ok || !schedData.post) {
        throw new Error(schedData.error || "Failed to schedule Reel.");
      }

      setPosts((prev) => [schedData.post!, ...prev]);
      setSelectedFile(null);
      setCaption("");
      setUploadProgress(0);
      if (fileInputRef.current) fileInputRef.current.value = "";
      setNotice("Reel uploaded to R2 and scheduled via Upstash QStash.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Reel scheduling failed.");
    } finally {
      setUploading(false);
    }
  };

  const handleCreatePlaybook = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setNotice(null);

    if (!pbAccountId) {
      setError("Connect an Instagram account in Settings before creating a Playbook.");
      return;
    }

    const keywords = pbKeywords
      .split(",")
      .map((k) => k.trim())
      .filter(Boolean);
    const replies = pbPublicReplies
      .split("\n")
      .map((r) => r.trim())
      .filter(Boolean);
    const approvedLinks =
      pbLinkLabel.trim() && pbLinkUrl.trim()
        ? [{ label: pbLinkLabel.trim(), url: pbLinkUrl.trim() }]
        : [];

    setSavingPb(true);
    try {
      const res = await fetch("/api/playbooks", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: pbName.trim(),
          socialAccountId: pbAccountId,
          triggerType: pbTrigger,
          triggerKeywords: pbTrigger === "any_comment" ? [] : keywords,
          publicReplyTemplates: replies,
          openingDmTemplate: pbOpeningDm.trim(),
          aiCloserGoal: pbGoal.trim(),
          approvedLinks,
          safetyMode: pbSafety,
        }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        playbook?: StudioPlaybook;
        error?: string;
      };
      if (!res.ok || !data.playbook) {
        throw new Error(data.error || "Failed to create Playbook.");
      }

      setPlaybooks((prev) => [data.playbook!, ...prev]);
      setReelPlaybookId(data.playbook.id);
      setPbName("");
      setNotice(`Playbook "${data.playbook.name}" created (${data.playbook.safety_mode}).`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save Playbook.");
    } finally {
      setSavingPb(false);
    }
  };

  const handleTogglePlaybook = async (pb: StudioPlaybook) => {
    setError(null);
    setBusyPlaybookId(pb.id);
    try {
      const res = await fetch(`/api/playbooks/${pb.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isActive: !pb.is_active }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        playbook?: StudioPlaybook;
        error?: string;
      };
      if (!res.ok || !data.playbook) {
        throw new Error(data.error || "Failed to update Playbook status.");
      }
      setPlaybooks((prev) =>
        prev.map((item) => (item.id === pb.id ? data.playbook! : item))
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "Update failed.");
    } finally {
      setBusyPlaybookId(null);
    }
  };

  const handleToggleSafetyMode = async (pb: StudioPlaybook) => {
    setError(null);
    setBusyPlaybookId(pb.id);
    const nextMode =
      pb.safety_mode === "auto_send" ? "draft_approve" : "auto_send";
    try {
      const res = await fetch(`/api/playbooks/${pb.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ safetyMode: nextMode }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        playbook?: StudioPlaybook;
        error?: string;
      };
      if (!res.ok || !data.playbook) {
        throw new Error(data.error || "Failed to update Playbook mode.");
      }
      setPlaybooks((prev) =>
        prev.map((item) => (item.id === pb.id ? data.playbook! : item))
      );
      setNotice(
        `Switched "${pb.name}" to ${
          nextMode === "auto_send" ? "Auto-Send" : "Draft & Approve"
        }.`
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "Update failed.");
    } finally {
      setBusyPlaybookId(null);
    }
  };

  const handleDeletePlaybook = async (pb: StudioPlaybook) => {
    if (!window.confirm(`Delete Playbook "${pb.name}"?`)) return;
    setError(null);
    try {
      const res = await fetch(`/api/playbooks/${pb.id}`, { method: "DELETE" });
      if (!res.ok) {
        const d = (await res.json().catch(() => ({}))) as { error?: string };
        throw new Error(d.error || "Failed to delete Playbook.");
      }
      setPlaybooks((prev) => prev.filter((item) => item.id !== pb.id));
      if (reelPlaybookId === pb.id) setReelPlaybookId("");
      setNotice(`Deleted Playbook "${pb.name}".`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Delete failed.");
    }
  };

  return (
    <div className="space-y-6">
      {initialAccounts.length === 0 ? (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-500/30 bg-amber-500/10 px-5 py-4 text-sm text-amber-100">
          <div className="flex items-center gap-2.5">
            <WarningCircle className="h-5 w-5 shrink-0 text-amber-300" weight="fill" />
            <span>Connect an Instagram Professional account to publish Reels and activate Playbooks.</span>
          </div>
          <Link
            href="/dashboard/settings"
            className="rounded-xl bg-amber-400 px-3.5 py-1.5 text-xs font-semibold text-[#0B0D12] hover:bg-amber-300"
          >
            Connect Instagram
          </Link>
        </div>
      ) : null}

      {notice ? (
        <div
          role="status"
          className="flex items-center gap-2 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-3 text-sm text-emerald-200"
        >
          <CheckCircle className="h-4.5 w-4.5 shrink-0 text-emerald-400" weight="fill" />
          <span>{notice}</span>
        </div>
      ) : null}

      {error ? (
        <div
          role="alert"
          className="flex items-center gap-2 rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-200"
        >
          <WarningCircle className="h-4.5 w-4.5 shrink-0 text-red-400" weight="fill" />
          <span>{error}</span>
        </div>
      ) : null}

      {/* Unified 2-column Studio */}
      <div className="grid gap-6 lg:grid-cols-2">
        {/* Column 1: Direct-to-R2 Reel Scheduler */}
        <form
          onSubmit={handleScheduleReel}
          className="rounded-2xl border border-white/10 bg-[#121620] p-6"
        >
          <div className="flex items-center justify-between gap-2">
            <div>
              <p className="font-mono text-[0.68rem] uppercase tracking-[0.12em] text-[#60A5FA]">
                Step 1 · Upload &amp; Schedule
              </p>
              <h2 className="font-display mt-1 text-xl font-medium text-white">
                Schedule Reel
              </h2>
            </div>
            <span
              className={`rounded-full border px-2.5 py-0.5 font-mono text-[0.65rem] ${
                r2Ready
                  ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-300"
                  : "border-amber-500/30 bg-amber-500/10 text-amber-200"
              }`}
            >
              {r2Ready ? "R2 Ready" : "R2 Keys Needed"}
            </span>
          </div>

          <div className="mt-5 space-y-4">
            <label
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault();
                const dropped = e.dataTransfer.files?.[0];
                if (dropped) setSelectedFile(dropped);
              }}
              className="flex cursor-pointer flex-col items-center justify-center rounded-2xl border border-dashed border-white/20 bg-[#0B0D12] px-4 py-7 text-center transition-colors hover:border-[#3B82F6]"
            >
              <UploadSimple className="h-7 w-7 text-[#60A5FA]" />
              <p className="mt-2 text-sm font-medium text-white">
                {selectedFile ? selectedFile.name : "Drop MP4 Reel or click to browse"}
              </p>
              <p className="mt-1 text-xs text-[#64748B]">
                Direct-to-R2 presigned PUT · MP4 only · Max {MAX_MB} MB
              </p>
              <input
                ref={fileInputRef}
                type="file"
                accept="video/mp4"
                className="sr-only"
                onChange={(e) => setSelectedFile(e.target.files?.[0] ?? null)}
              />
            </label>

            {uploading ? (
              <div className="space-y-1">
                <div className="flex justify-between font-mono text-[0.7rem] text-[#94A3B8]">
                  <span>Uploading to R2…</span>
                  <span>{uploadProgress}%</span>
                </div>
                <div className="h-2 overflow-hidden rounded-full bg-white/10">
                  <div
                    className="h-full bg-[#3B82F6] transition-all"
                    style={{ width: `${uploadProgress}%` }}
                  />
                </div>
              </div>
            ) : null}

            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label htmlFor="reel-account" className="block text-xs font-medium text-[#CBD5E1]">
                  Instagram Account
                </label>
                <select
                  id="reel-account"
                  value={reelAccountId}
                  onChange={(e) => setReelAccountId(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-white/10 bg-[#0B0D12] px-3 py-2 text-sm text-white focus:border-[#3B82F6] focus:outline-none"
                >
                  {initialAccounts.length === 0 ? (
                    <option value="">No account connected</option>
                  ) : (
                    initialAccounts.map((a) => (
                      <option key={a.id} value={a.id}>
                        @{a.handle}
                      </option>
                    ))
                  )}
                </select>
              </div>
              <div>
                <label htmlFor="reel-playbook" className="block text-xs font-medium text-[#CBD5E1]">
                  Attach Playbook
                </label>
                <select
                  id="reel-playbook"
                  value={reelPlaybookId}
                  onChange={(e) => setReelPlaybookId(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-white/10 bg-[#0B0D12] px-3 py-2 text-sm text-white focus:border-[#3B82F6] focus:outline-none"
                >
                  <option value="">None (publish only)</option>
                  {playbooks.map((pb) => (
                    <option key={pb.id} value={pb.id}>
                      {pb.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between text-xs font-medium text-[#CBD5E1]">
                <label htmlFor="reel-caption">Caption</label>
                <span className="font-mono text-[#64748B]">{caption.length}/2200</span>
              </div>
              <textarea
                id="reel-caption"
                rows={3}
                maxLength={2200}
                value={caption}
                onChange={(e) => setCaption(e.target.value)}
                placeholder='Comment "GUIDE" and I will DM it right over.'
                className="mt-1 w-full rounded-xl border border-white/10 bg-[#0B0D12] px-3 py-2 text-sm text-white placeholder:text-[#64748B] focus:border-[#3B82F6] focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="reel-time" className="block text-xs font-medium text-[#CBD5E1]">
                Publish Time (<span suppressHydrationWarning>{timezoneLabel}</span>)
              </label>
              <input
                id="reel-time"
                type="datetime-local"
                required
                value={scheduledLocal}
                onChange={(e) => setScheduledLocal(e.target.value)}
                className="mt-1 w-full rounded-xl border border-white/10 bg-[#0B0D12] px-3 py-2 text-sm text-white focus:border-[#3B82F6] focus:outline-none"
              />
            </div>

            <button
              type="submit"
              disabled={uploading || initialAccounts.length === 0 || !r2Ready}
              className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#1D4ED8] px-4 py-2.5 text-sm font-medium text-white hover:bg-[#1E40AF] disabled:cursor-not-allowed disabled:opacity-50"
            >
              <FilmSlate className="h-4 w-4" weight="bold" />
              {uploading ? "Uploading & Scheduling…" : "Upload & Schedule Reel"}
            </button>
          </div>
        </form>

        {/* Column 2: 3-Field Playbook Creator (No Flowchart Canvas) */}
        <form
          onSubmit={handleCreatePlaybook}
          className="rounded-2xl border border-white/10 bg-[#121620] p-6"
        >
          <p className="font-mono text-[0.68rem] uppercase tracking-[0.12em] text-[#60A5FA]">
            Step 2 · 3-Field Automation
          </p>
          <h2 className="font-display mt-1 text-xl font-medium text-white">
            Create Playbook
          </h2>

          <div className="mt-5 space-y-3.5">
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label htmlFor="pb-name" className="block text-xs font-medium text-[#CBD5E1]">
                  Playbook Name
                </label>
                <input
                  id="pb-name"
                  type="text"
                  required
                  minLength={2}
                  value={pbName}
                  onChange={(e) => setPbName(e.target.value)}
                  placeholder="Free Guide Reel Drop"
                  className="mt-1 w-full rounded-xl border border-white/10 bg-[#0B0D12] px-3 py-2 text-sm text-white placeholder:text-[#64748B] focus:border-[#3B82F6] focus:outline-none"
                />
              </div>
              <div>
                <label htmlFor="pb-account" className="block text-xs font-medium text-[#CBD5E1]">Account</label>
                <select
                  id="pb-account"
                  value={pbAccountId}
                  onChange={(e) => setPbAccountId(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-white/10 bg-[#0B0D12] px-3 py-2 text-sm text-white focus:border-[#3B82F6] focus:outline-none"
                >
                  {initialAccounts.length === 0 ? (
                    <option value="">No account connected</option>
                  ) : (
                    initialAccounts.map((a) => (
                      <option key={a.id} value={a.id}>
                        @{a.handle}
                      </option>
                    ))
                  )}
                </select>
              </div>
            </div>

            {/* Field 1: Trigger & Keywords */}
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label htmlFor="pb-trigger" className="block text-xs font-medium text-[#CBD5E1]">
                  1. Trigger Type
                </label>
                <select
                  id="pb-trigger"
                  value={pbTrigger}
                  onChange={(e) =>
                    setPbTrigger(e.target.value as StudioPlaybook["trigger_type"])
                  }
                  className="mt-1 w-full rounded-xl border border-white/10 bg-[#0B0D12] px-3 py-2 text-sm text-white focus:border-[#3B82F6] focus:outline-none"
                >
                  <option value="keyword">Comment Keyword</option>
                  <option value="any_comment">Any Comment</option>
                  <option value="story_reply">Story Reply</option>
                  <option value="dm_inbound">Inbound DM</option>
                </select>
              </div>
              <div>
                <label htmlFor="pb-kw" className="block text-xs font-medium text-[#CBD5E1]">
                  Keywords (comma-separated)
                </label>
                <input
                  id="pb-kw"
                  type="text"
                  value={pbKeywords}
                  onChange={(e) => setPbKeywords(e.target.value)}
                  placeholder="GUIDE, LINK, 🔥"
                  className="mt-1 w-full rounded-xl border border-white/10 bg-[#0B0D12] px-3 py-2 text-sm text-white placeholder:text-[#64748B] focus:border-[#3B82F6] focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label htmlFor="pb-pub" className="block text-xs font-medium text-[#CBD5E1]">
                Public Comment Replies (one per line, rotated randomly)
              </label>
              <textarea
                id="pb-pub"
                rows={2}
                required
                value={pbPublicReplies}
                onChange={(e) => setPbPublicReplies(e.target.value)}
                className="mt-1 w-full rounded-xl border border-white/10 bg-[#0B0D12] px-3 py-2 text-xs text-white focus:border-[#3B82F6] focus:outline-none"
              />
            </div>

            {/* Field 2: Opening DM, AI Goal & Approved URL */}
            <div>
              <label htmlFor="pb-dm" className="block text-xs font-medium text-[#CBD5E1]">
                2. Opening DM Template
              </label>
              <textarea
                id="pb-dm"
                rows={2}
                required
                value={pbOpeningDm}
                onChange={(e) => setPbOpeningDm(e.target.value)}
                className="mt-1 w-full rounded-xl border border-white/10 bg-[#0B0D12] px-3 py-2 text-xs text-white focus:border-[#3B82F6] focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="pb-goal" className="block text-xs font-medium text-[#CBD5E1]">
                AI Closer Goal
              </label>
              <textarea
                id="pb-goal"
                rows={2}
                required
                value={pbGoal}
                onChange={(e) => setPbGoal(e.target.value)}
                className="mt-1 w-full rounded-xl border border-white/10 bg-[#0B0D12] px-3 py-2 text-xs text-white focus:border-[#3B82F6] focus:outline-none"
              />
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <input
                type="text"
                aria-label="Approved link label"
                value={pbLinkLabel}
                onChange={(e) => setPbLinkLabel(e.target.value)}
                placeholder="Approved link label"
                className="rounded-xl border border-white/10 bg-[#0B0D12] px-3 py-2 text-xs text-white placeholder:text-[#64748B] focus:border-[#3B82F6] focus:outline-none"
              />
              <input
                type="url"
                aria-label="Approved link URL"
                value={pbLinkUrl}
                onChange={(e) => setPbLinkUrl(e.target.value)}
                placeholder="https://yourdomain.com/guide"
                className="rounded-xl border border-white/10 bg-[#0B0D12] px-3 py-2 text-xs text-white placeholder:text-[#64748B] focus:border-[#3B82F6] focus:outline-none"
              />
            </div>

            {/* Field 3: Safety Mode */}
            <div className="flex items-center justify-between rounded-xl border border-white/10 bg-[#0B0D12] px-3.5 py-2.5">
              <div>
                <p className="text-xs font-medium text-white">3. Safety Mode</p>
                <p className="text-[0.68rem] text-[#64748B]">
                  {pbSafety === "draft_approve"
                    ? "Draft & Approve (recommended default)"
                    : "Auto-Send (verified URLs + 24h window only)"}
                </p>
              </div>
              <div className="flex rounded-lg bg-white/5 p-0.5 text-[0.7rem] font-medium">
                <button
                  type="button"
                  onClick={() => setPbSafety("draft_approve")}
                  className={`rounded-md px-2.5 py-1 ${
                    pbSafety === "draft_approve"
                      ? "bg-[#1D4ED8] text-white"
                      : "text-[#94A3B8]"
                  }`}
                >
                  Draft
                </button>
                <button
                  type="button"
                  onClick={() => setPbSafety("auto_send")}
                  className={`rounded-md px-2.5 py-1 ${
                    pbSafety === "auto_send"
                      ? "bg-emerald-600 text-white"
                      : "text-[#94A3B8]"
                  }`}
                >
                  Auto
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={savingPb || initialAccounts.length === 0}
              className="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-[#3B82F6]/40 bg-[#1D4ED8]/20 px-4 py-2.5 text-sm font-medium text-[#93C5FD] hover:bg-[#1D4ED8]/30 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <Plus className="h-4 w-4" weight="bold" />
              {savingPb ? "Saving Playbook…" : "Save Playbook"}
            </button>
          </div>
        </form>
      </div>

      {/* Playbooks List (ManyChat-inspired clean rows) */}
      <div className="rounded-2xl border border-white/10 bg-[#121620] p-6">
        <h3 className="font-display text-lg font-medium text-white">
          My Playbooks ({playbooks.length})
        </h3>
        {playbooks.length === 0 ? (
          <p className="mt-3 rounded-xl border border-dashed border-white/15 bg-[#0B0D12] px-4 py-6 text-center text-sm text-[#94A3B8]">
            No Playbooks yet. Create your first 3-field Playbook above to catch comments and DMs.
          </p>
        ) : (
          <ul className="mt-4 space-y-2.5">
            {playbooks.map((pb) => (
              <li
                key={pb.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-white/10 bg-[#0B0D12] px-4 py-3"
              >
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={`rounded px-1.5 py-0.5 font-mono text-[0.65rem] font-semibold uppercase ${
                        pb.is_active
                          ? "bg-emerald-500/20 text-emerald-300"
                          : "bg-white/10 text-slate-400"
                      }`}
                    >
                      {pb.is_active ? "LIVE" : "PAUSED"}
                    </span>
                    <span className="font-medium text-white">{pb.name}</span>
                    <span className="rounded-full border border-white/10 bg-white/5 px-2 py-0.5 font-mono text-[0.65rem] text-[#94A3B8]">
                      {pb.safety_mode}
                    </span>
                  </div>
                  <p className="mt-1 truncate text-xs text-[#64748B]">
                    Trigger: {pb.trigger_type}
                    {pb.trigger_keywords.length > 0
                      ? ` · ${pb.trigger_keywords.join(", ")}`
                      : ""}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    disabled={busyPlaybookId === pb.id}
                    onClick={() => handleToggleSafetyMode(pb)}
                    className={`rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors disabled:opacity-50 ${
                      pb.safety_mode === "auto_send"
                        ? "border-amber-500/30 text-amber-200 hover:bg-amber-500/10"
                        : "border-emerald-500/30 text-emerald-200 hover:bg-emerald-500/10"
                    }`}
                  >
                    {pb.safety_mode === "auto_send"
                      ? "Switch to Draft"
                      : "Switch to Auto-Send"}
                  </button>
                  <button
                    type="button"
                    disabled={busyPlaybookId === pb.id}
                    onClick={() => handleTogglePlaybook(pb)}
                    className="rounded-lg border border-white/15 px-3 py-1.5 text-xs font-medium text-[#CBD5E1] hover:bg-white/10 disabled:opacity-50"
                  >
                    {pb.is_active ? "Pause" : "Activate"}
                  </button>
                  <button
                    type="button"
                    aria-label={`Delete ${pb.name}`}
                    onClick={() => handleDeletePlaybook(pb)}
                    className="rounded-lg border border-white/10 p-1.5 text-[#94A3B8] hover:border-red-400/50 hover:text-red-300"
                  >
                    <Trash className="h-4 w-4" />
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>

      {/* Scheduled & Published Reels */}
      <div className="rounded-2xl border border-white/10 bg-[#121620] p-6">
        <h3 className="font-display text-lg font-medium text-white">
          Scheduled &amp; Published Reels ({posts.length})
        </h3>
        {posts.length === 0 ? (
          <p className="mt-3 rounded-xl border border-dashed border-white/15 bg-[#0B0D12] px-4 py-6 text-center text-sm text-[#94A3B8]">
            No Reels scheduled yet. Upload an MP4 above to queue your first publish.
          </p>
        ) : (
          <ul className="mt-4 space-y-2.5">
            {posts.map((post) => (
              <li
                key={post.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-white/10 bg-[#0B0D12] px-4 py-3"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={`rounded-full border px-2 py-0.5 font-mono text-[0.65rem] uppercase ${statusPillClass(post.status)}`}
                    >
                      {post.status}
                    </span>
                    <span className="truncate text-sm text-white">
                      {post.caption || "(No caption)"}
                    </span>
                  </div>
                  <p
                    suppressHydrationWarning
                    className="mt-1 font-mono text-[0.7rem] text-[#64748B]"
                  >
                    {new Date(post.scheduled_for).toLocaleString()}
                    {post.external_media_id ? ` · IG Media ${post.external_media_id}` : ""}
                  </p>
                  {post.error_message ? (
                    <p className="mt-1 text-xs text-red-300">{post.error_message}</p>
                  ) : null}
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
