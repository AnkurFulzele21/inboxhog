"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  CalendarBlank,
  CaretDown,
  Clock,
  FilmSlate,
  Image as ImageIcon,
  MusicNote,
  PaperPlaneTilt,
  Plus,
  UploadSimple,
  Users,
  X,
} from "@phosphor-icons/react";
import { SlideOver } from "@/components/ui/slide-over";
import { StatusNotice } from "@/components/ui/status-notice";
import { ToggleSwitch } from "@/components/ui/toggle-switch";
import { DateTimePicker } from "@/components/ui/date-time-picker";
import { cn } from "@/lib/utils";
import type {
  StudioAccount,
  StudioPlaybook,
  StudioPost,
} from "./SchedulePlaybookStudio";

const MAX_VIDEO_MB = 100;
const MAX_COVER_MB = 8;
const MAX_CAPTION = 2200;
const MAX_HASHTAGS = 30;
const MAX_COLLABS = 3;

function toLocalDateTimeInput(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

function getLocalTimezoneBadge(): string {
  try {
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || "Local time";
    const parts = new Intl.DateTimeFormat("en-US", {
      timeZoneName: "shortOffset",
    }).formatToParts(new Date());
    const offset = parts.find((p) => p.type === "timeZoneName")?.value ?? "";
    return offset ? `${tz} · ${offset}` : tz;
  } catch {
    return "Local time";
  }
}

function uploadViaXhr(
  uploadUrl: string,
  file: File,
  contentType: string,
  onProgress?: (pct: number) => void
): Promise<void> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("PUT", uploadUrl, true);
    xhr.setRequestHeader("Content-Type", contentType);
    xhr.upload.onprogress = (ev) => {
      if (ev.lengthComputable && onProgress) {
        onProgress(Math.round((ev.loaded / ev.total) * 100));
      }
    };
    xhr.onload = () =>
      xhr.status >= 200 && xhr.status < 300
        ? resolve()
        : reject(new Error(`Upload failed (${xhr.status}).`));
    xhr.onerror = () => reject(new Error("Network error uploading media."));
    xhr.send(file);
  });
}

function safeParseOptions(raw: StudioPost["publish_options"]): {
  shareToFeed: boolean;
  thumbOffsetMs: number;
  audioName: string;
  collaborators: string[];
  coverObjectKey: string | null;
} {
  const obj = raw && typeof raw === "object" ? raw : {};
  return {
    shareToFeed: obj.shareToFeed !== false,
    thumbOffsetMs:
      typeof obj.thumbOffsetMs === "number" && Number.isFinite(obj.thumbOffsetMs)
        ? Math.max(0, Math.floor(obj.thumbOffsetMs))
        : 0,
    audioName: typeof obj.audioName === "string" ? obj.audioName : "",
    collaborators: Array.isArray(obj.collaborators)
      ? obj.collaborators
          .filter((c): c is string => typeof c === "string")
          .map((c) => c.replace(/^@+/, "").trim())
          .filter(Boolean)
          .slice(0, MAX_COLLABS)
      : [],
    coverObjectKey:
      typeof obj.coverObjectKey === "string" && obj.coverObjectKey.trim()
        ? obj.coverObjectKey.trim()
        : null,
  };
}

function formatMs(ms: number): string {
  const totalSec = Math.floor(ms / 1000);
  const m = Math.floor(totalSec / 60);
  const s = totalSec % 60;
  return `${m}:${String(s).padStart(2, "0")}`;
}

export function ReelComposerDrawer({
  open,
  onClose,
  accounts,
  playbooks,
  r2Ready,
  editingPost,
  prefillDateIso,
  onSaved,
}: {
  open: boolean;
  onClose: () => void;
  accounts: StudioAccount[];
  playbooks: StudioPlaybook[];
  r2Ready: boolean;
  editingPost: StudioPost | null;
  prefillDateIso?: string | null;
  onSaved: (
    post: StudioPost,
    meta: { isEdit: boolean; publishNow: boolean; migrationRequired?: boolean }
  ) => void;
}) {
  const isEdit = Boolean(editingPost);
  const videoInputRef = useRef<HTMLInputElement | null>(null);
  const coverInputRef = useRef<HTMLInputElement | null>(null);
  const previewVideoRef = useRef<HTMLVideoElement | null>(null);

  const [tzBadge, setTzBadge] = useState("Local time");
  const [accountId, setAccountId] = useState(accounts[0]?.id ?? "");
  const [playbookId, setPlaybookId] = useState<string>("");
  const [caption, setCaption] = useState("");
  const [mode, setMode] = useState<"schedule" | "now">("schedule");
  const [scheduledLocal, setScheduledLocal] = useState("");

  // Instagram Reel Options
  const [shareToFeed, setShareToFeed] = useState(true);
  const [audioName, setAudioName] = useState("");
  const [collabInput, setCollabInput] = useState("");
  const [collaborators, setCollaborators] = useState<string[]>([]);
  const [thumbOffsetMs, setThumbOffsetMs] = useState(0);
  const [videoDurationMs, setVideoDurationMs] = useState(0);

  // Media Files & Preview URLs
  const [videoFile, setVideoFile] = useState<File | null>(null);
  const [videoPreviewUrl, setVideoPreviewUrl] = useState<string | null>(null);
  const [coverFile, setCoverFile] = useState<File | null>(null);
  const [coverPreviewUrl, setCoverPreviewUrl] = useState<string | null>(null);
  const [existingCoverKey, setExistingCoverKey] = useState<string | null>(null);

  const [submitting, setSubmitting] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setTzBadge(getLocalTimezoneBadge());
  }, []);

  // Revoke object URLs on change / unmount
  useEffect(() => {
    if (!videoFile) {
      setVideoPreviewUrl(null);
      setVideoDurationMs(0);
      return;
    }
    const url = URL.createObjectURL(videoFile);
    setVideoPreviewUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [videoFile]);

  useEffect(() => {
    if (!coverFile) {
      setCoverPreviewUrl(null);
      return;
    }
    const url = URL.createObjectURL(coverFile);
    setCoverPreviewUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [coverFile]);

  const editingPostId = editingPost?.id ?? null;
  const defaultAccountId = accounts[0]?.id ?? "";

  // Reset / hydrate form only when opening or switching target post
  useEffect(() => {
    if (!open) return;
    setError(null);
    setUploadProgress(0);
    setCollabInput("");
    setVideoFile(null);
    setCoverFile(null);
    if (videoInputRef.current) videoInputRef.current.value = "";
    if (coverInputRef.current) coverInputRef.current.value = "";

    if (editingPost) {
      const opts = safeParseOptions(editingPost.publish_options);
      setAccountId(editingPost.social_account_id);
      setPlaybookId(editingPost.playbook_id ?? "");
      setCaption(editingPost.caption ?? "");
      setShareToFeed(opts.shareToFeed);
      setAudioName(opts.audioName);
      setCollaborators(opts.collaborators);
      setThumbOffsetMs(opts.thumbOffsetMs);
      setExistingCoverKey(editingPost.cover_object_key ?? opts.coverObjectKey ?? null);
      const existingDate = new Date(editingPost.scheduled_for);
      const fallback = new Date(Date.now() + 60 * 60 * 1000);
      const useDate =
        !Number.isNaN(existingDate.getTime()) && existingDate.getTime() > Date.now()
          ? existingDate
          : fallback;
      setScheduledLocal(toLocalDateTimeInput(useDate));
      setMode("schedule");
    } else {
      setAccountId(defaultAccountId);
      setPlaybookId("");
      setCaption("");
      setShareToFeed(true);
      setAudioName("");
      setCollaborators([]);
      setThumbOffsetMs(0);
      setExistingCoverKey(null);
      setMode("schedule");

      if (prefillDateIso && /^\d{4}-\d{2}-\d{2}$/.test(prefillDateIso)) {
        const [y, m, d] = prefillDateIso.split("-").map(Number);
        const target = new Date(y, m - 1, d, 18, 0, 0, 0);
        const safeTarget =
          target.getTime() > Date.now() + 5 * 60_000
            ? target
            : new Date(Date.now() + 60 * 60_000);
        setScheduledLocal(toLocalDateTimeInput(safeTarget));
      } else {
        setScheduledLocal(toLocalDateTimeInput(new Date(Date.now() + 60 * 60_000)));
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, editingPostId, prefillDateIso, defaultAccountId]);

  const activeAccount = useMemo(
    () => accounts.find((a) => a.id === accountId) ?? accounts[0],
    [accounts, accountId]
  );
  const availablePlaybooks = useMemo(
    () => playbooks.filter((p) => !accountId || p.social_account_id === accountId),
    [playbooks, accountId]
  );
  const selectedPlaybook = useMemo(
    () => availablePlaybooks.find((p) => p.id === playbookId) ?? null,
    [availablePlaybooks, playbookId]
  );

  const hashtagCount = useMemo(
    () => (caption.match(/#[a-zA-Z0-9_]+/g) ?? []).length,
    [caption]
  );

  const minLocalDate = useMemo(() => {
    if (!open) return undefined;
    return new Date();
  }, [open]);

  const parsedScheduledDate = useMemo(() => {
    if (!scheduledLocal) return null;
    const d = new Date(scheduledLocal);
    return Number.isNaN(d.getTime()) ? null : d;
  }, [scheduledLocal]);

  const durationWarning =
    videoDurationMs > 0 && videoDurationMs < 3000
      ? "Instagram Reels must be at least 3 seconds long."
      : videoDurationMs > 900_000
        ? "Instagram Reels API recommends videos under 15 minutes."
        : null;

  const applyPreset = (preset: "15m" | "1h" | "today8" | "tomorrow10") => {
    const now = new Date();
    let next = new Date(now);
    if (preset === "15m") {
      next = new Date(now.getTime() + 15 * 60_000);
    } else if (preset === "1h") {
      next = new Date(now.getTime() + 60 * 60_000);
    } else if (preset === "today8") {
      next.setHours(20, 0, 0, 0);
      if (next.getTime() <= now.getTime() + 5 * 60_000) {
        next.setDate(next.getDate() + 1);
      }
    } else {
      next.setDate(next.getDate() + 1);
      next.setHours(10, 0, 0, 0);
    }
    setMode("schedule");
    setScheduledLocal(toLocalDateTimeInput(next));
    setError(null);
  };

  const addCollaborator = () => {
    const handle = collabInput.trim().replace(/^@+/, "");
    if (!handle) return;
    if (!/^[a-zA-Z0-9._]{1,30}$/.test(handle)) {
      setError("Collaborator handle must contain only letters, numbers, dots, or underscores.");
      return;
    }
    if (collaborators.length >= MAX_COLLABS) {
      setError(`Instagram allows up to ${MAX_COLLABS} collaborators per Reel.`);
      return;
    }
    if (collaborators.some((c) => c.toLowerCase() === handle.toLowerCase())) {
      setCollabInput("");
      return;
    }
    setCollaborators((prev) => [...prev, handle]);
    setCollabInput("");
    setError(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (caption.length > MAX_CAPTION) {
      return setError(`Caption exceeds Instagram's ${MAX_CAPTION}-character limit.`);
    }
    if (hashtagCount > MAX_HASHTAGS) {
      return setError(`Instagram allows at most ${MAX_HASHTAGS} hashtags per Reel.`);
    }

    let scheduledDate = new Date();
    if (mode === "schedule") {
      scheduledDate = new Date(scheduledLocal);
      if (Number.isNaN(scheduledDate.getTime())) {
        return setError("Pick a valid local publish date and time.");
      }
      if (scheduledDate.getTime() < Date.now() - 30_000) {
        return setError("That time is already in the past. Pick a future time or choose Post now.");
      }
    }

    if (!isEdit) {
      if (!videoFile) return setError("Choose an MP4 video first.");
      const isMp4 =
        videoFile.type === "video/mp4" ||
        (!videoFile.type && videoFile.name.toLowerCase().endsWith(".mp4"));
      if (!isMp4) return setError("Only MP4 (H.264) videos are supported for Reels.");
      if (!accountId) return setError("Connect an Instagram account in Settings first.");
      if (videoFile.size > MAX_VIDEO_MB * 1024 * 1024) {
        return setError(`Max video file size is ${MAX_VIDEO_MB} MB.`);
      }
    }

    if (coverFile) {
      const validCoverType =
        coverFile.type === "image/jpeg" || coverFile.type === "image/png";
      if (!validCoverType) return setError("Cover image must be a JPG or PNG file.");
      if (coverFile.size > MAX_COVER_MB * 1024 * 1024) {
        return setError(`Max cover image size is ${MAX_COVER_MB} MB.`);
      }
    }

    setSubmitting(true);
    setUploadProgress(5);

    try {
      let coverObjectKey = existingCoverKey;
      if (coverFile) {
        const cPresignRes = await fetch("/api/media/presign", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            mimeType: coverFile.type,
            fileSizeBytes: coverFile.size,
          }),
        });
        const cPresignJson = (await cPresignRes.json().catch(() => ({}))) as {
          uploadUrl?: string;
          objectKey?: string;
          error?: string;
        };
        if (!cPresignRes.ok || !cPresignJson.uploadUrl || !cPresignJson.objectKey) {
          throw new Error(cPresignJson.error || "Cover upload unavailable.");
        }
        await uploadViaXhr(cPresignJson.uploadUrl, coverFile, coverFile.type);
        coverObjectKey = cPresignJson.objectKey;
      }

      const publishOptions = {
        shareToFeed,
        ...(thumbOffsetMs > 0 && !coverObjectKey ? { thumbOffsetMs } : {}),
        ...(audioName.trim() ? { audioName: audioName.trim().slice(0, 80) } : {}),
        collaborators,
        ...(coverObjectKey ? { coverObjectKey } : {}),
      };

      if (isEdit && editingPost) {
        const res = await fetch(`/api/reels/schedule/${editingPost.id}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            caption: caption.trim(),
            playbookId: playbookId || null,
            publishNow: mode === "now",
            ...(mode === "schedule" ? { scheduledFor: scheduledDate.toISOString() } : {}),
            publishOptions,
          }),
        });
        const json = (await res.json().catch(() => ({}))) as {
          post?: StudioPost;
          migrationRequired?: boolean;
          error?: string;
        };
        if (!res.ok || !json.post) {
          throw new Error(json.error || "Failed to update scheduled Reel.");
        }
        onSaved(json.post, {
          isEdit: true,
          publishNow: mode === "now",
          migrationRequired: json.migrationRequired,
        });
        onClose();
        return;
      }

      // Create flow: upload MP4 directly to R2 then schedule
      const presignRes = await fetch("/api/media/presign", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mimeType: "video/mp4",
          fileSizeBytes: videoFile!.size,
        }),
      });
      const presignJson = (await presignRes.json().catch(() => ({}))) as {
        uploadUrl?: string;
        objectKey?: string;
        error?: string;
      };
      if (!presignRes.ok || !presignJson.uploadUrl || !presignJson.objectKey) {
        throw new Error(presignJson.error || "Video upload is temporarily unavailable. Please try again.");
      }

      await uploadViaXhr(presignJson.uploadUrl, videoFile!, "video/mp4", setUploadProgress);

      const schedRes = await fetch("/api/reels/schedule", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          socialAccountId: accountId,
          playbookId: playbookId || null,
          mediaObjectKey: presignJson.objectKey,
          caption: caption.trim(),
          publishNow: mode === "now",
          scheduledFor: scheduledDate.toISOString(),
          publishOptions,
        }),
      });
      const schedJson = (await schedRes.json().catch(() => ({}))) as {
        post?: StudioPost;
        migrationRequired?: boolean;
        error?: string;
      };
      if (!schedRes.ok || !schedJson.post) {
        throw new Error(schedJson.error || "Failed to schedule Reel.");
      }

      onSaved(schedJson.post, {
        isEdit: false,
        publishNow: mode === "now",
        migrationRequired: schedJson.migrationRequired,
      });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save Reel.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <SlideOver
      open={open}
      onClose={onClose}
      widthClass="max-w-[860px]"
      title={isEdit ? "Edit & reschedule Reel" : "Schedule Reel"}
      subtitle={`Times in ${tzBadge} · Media clears automatically after publish`}
      footer={
        <div className="flex flex-wrap items-center justify-between gap-3">
          <span className="text-[11px] text-[#667085]">{tzBadge}</span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-full px-4 py-2 text-xs font-medium text-[#525866] hover:bg-[#F2F4F7]"
            >
              Cancel
            </button>
            <button
              type="submit"
              form="reel-composer-form"
              disabled={submitting || (!isEdit && (!r2Ready || accounts.length === 0))}
              className="inline-flex items-center gap-1.5 rounded-full bg-[#1D4ED8] px-5 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#1E40AF] disabled:opacity-45"
            >
              {mode === "now" ? (
                <PaperPlaneTilt className="h-3.5 w-3.5" weight="fill" />
              ) : (
                <FilmSlate className="h-3.5 w-3.5" weight="fill" />
              )}
              {submitting
                ? isEdit
                  ? "Saving…"
                  : `Uploading ${uploadProgress}%`
                : isEdit
                  ? mode === "now"
                    ? "Publish now"
                    : "Save changes"
                  : mode === "now"
                    ? "Post now"
                    : "Schedule Reel"}
            </button>
          </div>
        </div>
      }
    >
      <form
        id="reel-composer-form"
        onSubmit={handleSubmit}
        className="grid gap-6 md:grid-cols-[268px_minmax(0,1fr)]"
      >
        {/* Left: Live 9:16 Instagram Reel Preview */}
        <div className="space-y-3">
          <div className="relative aspect-[9/16] w-full overflow-hidden rounded-[24px] border border-[#DBEAFE] bg-gradient-to-b from-[#0F172A] to-[#0B0D12] shadow-[0_14px_34px_-14px_rgba(11,13,18,0.28)]">
            {coverPreviewUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={coverPreviewUrl}
                alt="Custom Reel cover preview"
                className="h-full w-full object-cover"
              />
            ) : videoPreviewUrl ? (
              <video
                ref={previewVideoRef}
                src={videoPreviewUrl}
                playsInline
                muted
                controls
                onLoadedMetadata={(e) => {
                  const dur = e.currentTarget.duration;
                  if (Number.isFinite(dur) && dur > 0) {
                    setVideoDurationMs(Math.floor(dur * 1000));
                  }
                }}
                className="h-full w-full object-cover"
              />
            ) : !isEdit ? (
              <button
                type="button"
                onClick={() => videoInputRef.current?.click()}
                className="group flex h-full w-full flex-col items-center justify-center px-6 text-center text-white/80 transition-colors hover:bg-white/5 focus-visible:outline-2 focus-visible:outline-offset-[-4px] focus-visible:outline-[#60A5FA]"
              >
                <span className="flex h-12 w-12 items-center justify-center rounded-2xl border border-white/15 bg-white/10 text-white transition-transform duration-150 group-hover:scale-105">
                  <UploadSimple className="h-6 w-6" weight="duotone" />
                </span>
                <p className="font-display mt-3 text-sm font-semibold text-white">
                  Upload 9:16 Reel
                </p>
                <p className="mt-1 text-[11px] leading-relaxed text-white/55">
                  H.264 MP4 · up to 100 MB
                </p>
              </button>
            ) : (
              <div className="flex h-full flex-col items-center justify-center px-5 text-center text-white/75">
                <FilmSlate className="h-9 w-9 text-white/60" />
                <p className="mt-2.5 text-xs font-medium">
                  Video already uploaded
                </p>
                <p className="mt-1 text-[11px] text-white/50">
                  Edit timing, caption, cover, or options on the right.
                </p>
              </div>
            )}

            {/* Overlay IG metadata */}
            <div className="pointer-events-none absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/80 via-black/35 to-transparent p-3.5 pt-12 text-white">
              <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-semibold">
                <span>@{activeAccount?.handle.replace(/^@+/, "") || "account"}</span>
                {collaborators.length > 0 && (
                  <span className="font-normal text-white/80">
                    + {collaborators.slice(0, 2).map((c) => `@${c}`).join(", ")}
                    {collaborators.length > 2 ? ` +${collaborators.length - 2}` : ""}
                  </span>
                )}
              </div>
              {caption.trim() && (
                <p className="mt-1 line-clamp-2 text-[11px] leading-snug text-white/90">
                  {caption}
                </p>
              )}
              <div className="mt-2 flex flex-wrap items-center gap-1.5 text-[10px] text-white/80">
                <span className="inline-flex items-center gap-1 rounded-full bg-white/15 px-2 py-0.5 backdrop-blur-xs">
                  <MusicNote className="h-2.5 w-2.5" weight="fill" />
                  {audioName.trim() || "Original audio"}
                </span>
                {selectedPlaybook && (
                  <span className="rounded-full bg-[#1D4ED8] px-2 py-0.5 font-semibold text-white">
                    {selectedPlaybook.name}
                  </span>
                )}
              </div>
            </div>
          </div>

          {/* Interactive Cover Frame Scrubber */}
          {videoPreviewUrl && !coverPreviewUrl && videoDurationMs > 0 && (
            <div className="rounded-xl border border-[#EAECEF] bg-[#FAFAFB] p-3">
              <div className="flex items-center justify-between text-[11px]">
                <span className="font-medium text-[#344054]">Cover frame</span>
                <span className="font-medium text-[#1D4ED8] tabular-nums">
                  {formatMs(thumbOffsetMs)}
                </span>
              </div>
              <input
                type="range"
                min={0}
                max={Math.max(0, videoDurationMs - 100)}
                step={250}
                value={Math.min(thumbOffsetMs, Math.max(0, videoDurationMs - 100))}
                onChange={(e) => {
                  const nextMs = Number(e.target.value);
                  setThumbOffsetMs(nextMs);
                  if (previewVideoRef.current) {
                    previewVideoRef.current.currentTime = nextMs / 1000;
                  }
                }}
                aria-label="Choose cover frame timestamp"
                className="mt-2 w-full accent-[#1D4ED8]"
              />
            </div>
          )}
        </div>

        {/* Right: Controls */}
        <div className="space-y-4">
          {error && <StatusNotice tone="error" message={error} onDismiss={() => setError(null)} />}

          {!isEdit && !r2Ready && (
            <StatusNotice
              tone="info"
              message="Video uploads are temporarily unavailable. Please try again shortly."
            />
          )}

          {durationWarning && (
            <StatusNotice tone="info" message={durationWarning} />
          )}

          {!isEdit && (
            <div className="flex items-center justify-between gap-3 rounded-2xl border border-[#E4E7EC] bg-[#F8FAFC] px-4 py-3">
              <div className="flex min-w-0 items-center gap-2.5">
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-white text-[#1D4ED8] ring-1 ring-[#DBEAFE]">
                  <FilmSlate className="h-4 w-4" weight="duotone" />
                </span>
                <div className="min-w-0">
                  <p className="truncate text-xs font-semibold text-[#0B0D12]">
                    {videoFile ? videoFile.name : "No video selected yet"}
                  </p>
                  <p className="text-[11px] text-[#667085] tabular-nums">
                    {videoFile
                      ? `${(videoFile.size / (1024 * 1024)).toFixed(1)} MB${videoDurationMs > 0 ? ` · ${formatMs(videoDurationMs)}` : ""}`
                      : "9:16 H.264 MP4 · max 100 MB"}
                  </p>
                </div>
              </div>
              <label className="inline-flex h-8 shrink-0 cursor-pointer items-center gap-1.5 rounded-full border border-[#DBEAFE] bg-white px-3.5 text-xs font-semibold text-[#1D4ED8] transition-colors hover:bg-[#EFF6FF]">
                <UploadSimple className="h-3.5 w-3.5" weight="bold" />
                {videoFile ? "Replace" : "Choose MP4"}
                <input
                  ref={videoInputRef}
                  type="file"
                  accept="video/mp4"
                  className="sr-only"
                  onChange={(e) => setVideoFile(e.target.files?.[0] ?? null)}
                />
              </label>
            </div>
          )}

          {/* Account + Playbook */}
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor="reel-account" className="block text-xs font-medium text-[#344054]">Account</label>
              <select
                id="reel-account"
                value={accountId}
                disabled={isEdit}
                onChange={(e) => {
                  setAccountId(e.target.value);
                  setPlaybookId("");
                }}
                className="mt-1 w-full rounded-xl border border-[#EAECEF] bg-[#FAFAFB] px-3 py-2 text-base text-[#0B0D12] disabled:opacity-60 sm:text-xs"
              >
                {accounts.map((a) => (
                  <option key={a.id} value={a.id}>
                    @{a.handle.replace(/^@+/, "")}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="reel-playbook" className="block text-xs font-medium text-[#344054]">
                Auto-DM automation
              </label>
              <select
                id="reel-playbook"
                value={playbookId}
                onChange={(e) => setPlaybookId(e.target.value)}
                className="mt-1 w-full rounded-xl border border-[#EAECEF] bg-[#FAFAFB] px-3 py-2 text-base text-[#0B0D12] sm:text-xs"
              >
                <option value="">None</option>
                {availablePlaybooks.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Caption + live counters */}
          <div>
            <div className="flex items-center justify-between text-xs">
              <label htmlFor="reel-caption" className="font-medium text-[#344054]">Caption</label>
              <span className="text-[11px] text-[#667085] tabular-nums">
                {caption.length}/{MAX_CAPTION} · {hashtagCount}/{MAX_HASHTAGS} #
              </span>
            </div>
            <textarea
              id="reel-caption"
              rows={3}
              maxLength={MAX_CAPTION}
              value={caption}
              onChange={(e) => setCaption(e.target.value)}
              placeholder='Comment "GUIDE" and I will DM you the link...'
              className="mt-1 w-full rounded-xl border border-[#EAECEF] bg-[#FAFAFB] px-3.5 py-2 text-base text-[#0B0D12] focus:border-[#1D4ED8] focus:bg-white focus:outline-none sm:text-xs"
            />
          </div>

          {/* Publish Timing (Local Timezone Only) */}
          <div className="space-y-3 rounded-2xl border border-[#EAECEF] bg-[#FAFAFB] p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0B0D12]">
                <CalendarBlank className="h-3.5 w-3.5 text-[#1D4ED8]" />
                Publishing time
              </span>
              <div
                role="group"
                aria-label="Publishing timing mode"
                className="inline-flex rounded-full border border-[#E4E7EC] bg-white p-0.5 text-[11px] font-semibold"
              >
                <button
                  type="button"
                  aria-pressed={mode === "schedule"}
                  onClick={() => setMode("schedule")}
                  className={cn(
                    "rounded-full px-3 py-1 transition-colors",
                    mode === "schedule"
                      ? "bg-[#1D4ED8] text-white"
                      : "text-[#525866] hover:text-[#0B0D12]"
                  )}
                >
                  Schedule
                </button>
                <button
                  type="button"
                  aria-pressed={mode === "now"}
                  onClick={() => setMode("now")}
                  className={cn(
                    "rounded-full px-3 py-1 transition-colors",
                    mode === "now"
                      ? "bg-[#1D4ED8] text-white"
                      : "text-[#525866] hover:text-[#0B0D12]"
                  )}
                >
                  Post now
                </button>
              </div>
            </div>

            {mode === "schedule" ? (
              <>
                <DateTimePicker
                  value={parsedScheduledDate}
                  minDate={minLocalDate}
                  ariaLabel="Publish date and time"
                  onChange={(next) => {
                    setScheduledLocal(toLocalDateTimeInput(next));
                    setError(null);
                  }}
                />
                <div className="flex flex-wrap items-center gap-1.5">
                  <Clock className="h-3.5 w-3.5 text-[#667085]" />
                  {[
                    { id: "15m" as const, label: "+15m" },
                    { id: "1h" as const, label: "+1h" },
                    { id: "today8" as const, label: "Today 8 PM" },
                    { id: "tomorrow10" as const, label: "Tomorrow 10 AM" },
                  ].map((preset) => (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => applyPreset(preset.id)}
                      className="rounded-full border border-[#E4E7EC] bg-white px-2.5 py-1 text-[11px] font-medium text-[#344054] transition-colors hover:border-[#1D4ED8] hover:text-[#1D4ED8]"
                    >
                      {preset.label}
                    </button>
                  ))}
                </div>
              </>
            ) : (
              <p className="text-xs text-[#525866]">
                Queues immediately for Instagram publishing right after you click{" "}
                <strong className="font-semibold text-[#0B0D12]">
                  {isEdit ? "Publish now" : "Post now"}
                </strong>
                .
              </p>
            )}
          </div>

          {/* Instagram-Native Reel Options */}
          <div className="space-y-3 rounded-2xl border border-[#EAECEF] bg-white p-4">
            <div className="flex items-center justify-between gap-3">
              <div>
                <p className="text-xs font-medium text-[#0B0D12]">Also share to Feed</p>
                <p className="text-[11px] text-[#667085]">
                  Show this Reel on your main profile grid.
                </p>
              </div>
              <ToggleSwitch
                size="sm"
                checked={shareToFeed}
                ariaLabel="Also share Reel to profile grid"
                onChange={setShareToFeed}
              />
            </div>

            <details className="group border-t border-[#F2F4F7] pt-3">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-2 text-xs font-medium text-[#344054] transition-colors hover:text-[#1D4ED8] [&::-webkit-details-marker]:hidden">
                <span>
                  More Instagram options
                  {(collaborators.length > 0 || audioName.trim() || coverFile || existingCoverKey) && (
                    <span className="ml-2 rounded-full bg-[#EFF6FF] px-2 py-0.5 text-[10.5px] font-semibold text-[#1D4ED8] tabular-nums">
                      {[
                        collaborators.length > 0 ? 1 : 0,
                        audioName.trim() ? 1 : 0,
                        coverFile || existingCoverKey ? 1 : 0,
                      ].reduce((a, b) => a + b, 0)}{" "}
                      set
                    </span>
                  )}
                </span>
                <CaretDown
                  className="h-3.5 w-3.5 shrink-0 text-[#667085] transition-transform duration-150 group-open:rotate-180"
                  weight="bold"
                />
              </summary>

              <div className="mt-3.5 space-y-3.5">

            {/* Collaborators */}
            <div>
              <label className="flex items-center gap-1.5 text-xs font-medium text-[#344054]">
                <Users className="h-3.5 w-3.5 text-[#667085]" />
                Collaborators ({collaborators.length}/{MAX_COLLABS})
              </label>
              <div className="mt-1.5 flex gap-2">
                <input
                  type="text"
                  value={collabInput}
                  onChange={(e) => setCollabInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      addCollaborator();
                    }
                  }}
                  placeholder="@username"
                  className="flex-1 rounded-xl border border-[#EAECEF] bg-[#FAFAFB] px-3 py-1.5 text-base text-[#0B0D12] focus:border-[#1D4ED8] focus:bg-white focus:outline-none sm:text-xs"
                />
                <button
                  type="button"
                  onClick={addCollaborator}
                  disabled={collaborators.length >= MAX_COLLABS}
                  className="inline-flex items-center gap-1 rounded-xl border border-[#E4E7EC] bg-white px-3 py-1.5 text-xs font-medium text-[#0B0D12] hover:bg-[#F2F4F7] disabled:opacity-40"
                >
                  <Plus className="h-3 w-3" weight="bold" />
                  Add
                </button>
              </div>
              {collaborators.length > 0 && (
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {collaborators.map((c) => (
                    <span
                      key={c}
                      className="inline-flex items-center gap-1 rounded-full border border-[#DBEAFE] bg-[#EFF6FF] px-2.5 py-0.5 text-[11px] font-medium text-[#1D4ED8]"
                    >
                      @{c}
                      <button
                        type="button"
                        aria-label={`Remove @${c}`}
                        onClick={() =>
                          setCollaborators((prev) => prev.filter((item) => item !== c))
                        }
                        className="rounded-full p-0.5 hover:bg-[#DBEAFE]"
                      >
                        <X className="h-2.5 w-2.5" weight="bold" />
                      </button>
                    </span>
                  ))}
                </div>
              )}
            </div>

            {/* Original Audio Name */}
            <div>
              <label className="flex items-center gap-1.5 text-xs font-medium text-[#344054]">
                <MusicNote className="h-3.5 w-3.5 text-[#667085]" />
                Rename original audio (optional)
              </label>
              <input
                type="text"
                maxLength={80}
                value={audioName}
                onChange={(e) => setAudioName(e.target.value)}
                placeholder="e.g. InboxHog Launch Beat"
                className="mt-1 w-full rounded-xl border border-[#EAECEF] bg-[#FAFAFB] px-3 py-1.5 text-base text-[#0B0D12] focus:border-[#1D4ED8] focus:bg-white focus:outline-none sm:text-xs"
              />
            </div>

            {/* Custom Cover Image */}
            <div>
              <label className="flex items-center gap-1.5 text-xs font-medium text-[#344054]">
                <ImageIcon className="h-3.5 w-3.5 text-[#667085]" />
                Custom cover image (optional JPG/PNG)
              </label>
              <div className="mt-1.5 flex flex-wrap items-center gap-2">
                <label className="cursor-pointer rounded-xl border border-[#E4E7EC] bg-[#FAFAFB] px-3 py-1.5 text-xs font-medium text-[#0B0D12] hover:border-[#1D4ED8] hover:text-[#1D4ED8]">
                  {coverFile
                    ? coverFile.name
                    : existingCoverKey
                      ? "Replace cover image"
                      : "Upload cover image"}
                  <input
                    ref={coverInputRef}
                    type="file"
                    accept="image/jpeg,image/png"
                    className="sr-only"
                    onChange={(e) => setCoverFile(e.target.files?.[0] ?? null)}
                  />
                </label>
                {(coverFile || existingCoverKey) && (
                  <button
                    type="button"
                    onClick={() => {
                      setCoverFile(null);
                      setExistingCoverKey(null);
                      if (coverInputRef.current) coverInputRef.current.value = "";
                    }}
                    className="text-xs font-medium text-[#525866] hover:text-[#0B0D12]"
                  >
                    Remove cover
                  </button>
                )}
              </div>
              <p className="mt-1 text-[11px] text-[#667085]">
                Overrides the scrubbed video cover frame when set.
              </p>
            </div>
              </div>
            </details>
          </div>
        </div>
      </form>
    </SlideOver>
  );
}
