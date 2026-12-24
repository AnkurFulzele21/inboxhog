"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  ClockCounterClockwise,
  PaperPlaneTilt,
  Trash,
} from "@phosphor-icons/react";
import { confirmAction } from "@/components/ui/confirm-dialog";
import { SlideOver } from "@/components/ui/slide-over";
import { StatusNotice } from "@/components/ui/status-notice";
import { cn } from "@/lib/utils";
import {
  dispatchScheduleUpdated,
  notifyDashboard,
  onScheduleUpdated,
} from "./DashboardNotifications";

interface ActivityPost {
  id: string;
  caption: string;
  status: string;
  scheduled_for: string;
  published_at?: string | null;
  external_media_id: string | null;
  error_message: string | null;
}

type ActivityFilter = "all" | "upcoming" | "published" | "failed";

function formatLocalTimestamp(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "Unknown time";
  return new Intl.DateTimeFormat(undefined, {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  }).format(d);
}

function statusMeta(status: string): { label: string; dot: string } {
  switch (status) {
    case "published":
      return { label: "Published", dot: "bg-[#1D4ED8]" };
    case "failed":
      return { label: "Failed", dot: "bg-[#0B0D12]" };
    case "publishing":
      return { label: "Publishing", dot: "bg-[#1D4ED8] animate-pulse" };
    default:
      return { label: "Scheduled", dot: "bg-[#667085]" };
  }
}

export function ScheduledActivityDrawer({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const [posts, setPosts] = useState<ActivityPost[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [filter, setFilter] = useState<ActivityFilter>("all");
  const [busyId, setBusyId] = useState<string | null>(null);

  const loadPosts = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/reels/schedule", { cache: "no-store" });
      const json = (await res.json().catch(() => ({}))) as {
        posts?: ActivityPost[];
        error?: string;
      };
      if (!res.ok) {
        throw new Error(json.error || "Could not load scheduled activity.");
      }
      setPosts(json.posts ?? []);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load scheduled activity.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (open) {
      void loadPosts();
    }
  }, [open, loadPosts]);

  useEffect(() => {
    if (!open) return;
    return onScheduleUpdated(() => {
      void loadPosts();
    });
  }, [open, loadPosts]);

  const counts = useMemo(() => {
    let upcoming = 0;
    let published = 0;
    let failed = 0;
    for (const p of posts) {
      if (p.status === "published") published += 1;
      else if (p.status === "failed") failed += 1;
      else upcoming += 1;
    }
    return { all: posts.length, upcoming, published, failed };
  }, [posts]);

  const filtered = useMemo(() => {
    return posts.filter((p) => {
      if (filter === "published") return p.status === "published";
      if (filter === "failed") return p.status === "failed";
      if (filter === "upcoming") return p.status !== "published" && p.status !== "failed";
      return true;
    });
  }, [posts, filter]);

  const handlePostNow = async (post: ActivityPost) => {
    setBusyId(post.id);
    try {
      const res = await fetch(`/api/reels/schedule/${post.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ publishNow: true }),
      });
      const json = (await res.json().catch(() => ({}))) as {
        post?: ActivityPost;
        error?: string;
      };
      if (!res.ok || !json.post) {
        throw new Error(json.error || "Could not publish Reel.");
      }
      setPosts((prev) => prev.map((p) => (p.id === post.id ? json.post! : p)));
      dispatchScheduleUpdated();
      notifyDashboard({ message: "Reel queued for immediate publishing.", tone: "success" });
    } catch (err) {
      notifyDashboard({
        message: err instanceof Error ? err.message : "Could not publish Reel.",
        tone: "error",
      });
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = async (post: ActivityPost) => {
    const confirmed = await confirmAction({
      title: `Delete "${post.caption || "Untitled Reel"}"?`,
      description:
        "This removes the Reel from your schedule and cleans up pending media.",
      confirmLabel: "Delete Reel",
    });
    if (!confirmed) return;
    setBusyId(post.id);
    try {
      const res = await fetch(`/api/reels/schedule?id=${encodeURIComponent(post.id)}`, {
        method: "DELETE",
      });
      const json = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) throw new Error(json.error || "Could not delete Reel.");
      setPosts((prev) => prev.filter((p) => p.id !== post.id));
      dispatchScheduleUpdated();
      notifyDashboard({ message: "Reel removed from schedule.", tone: "success" });
    } catch (err) {
      notifyDashboard({
        message: err instanceof Error ? err.message : "Could not delete Reel.",
        tone: "error",
      });
    } finally {
      setBusyId(null);
    }
  };

  return (
    <SlideOver
      open={open}
      onClose={onClose}
      widthClass="max-w-lg"
      title="Scheduled activity"
      subtitle="Upcoming, published, and failed Reels in your local timezone"
      footer={
        <div className="flex items-center justify-between">
          <span className="text-xs text-[#667085] tabular-nums">
            {counts.all} total item{counts.all === 1 ? "" : "s"}
          </span>
          <Link
            href="/dashboard/schedule?tab=calendar"
            onClick={onClose}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-[#1D4ED8] hover:underline"
          >
            Open calendar
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      }
    >
      <div className="space-y-4">
        <div className="flex flex-wrap items-center gap-1.5">
          {(
            [
              { id: "all", label: `All (${counts.all})` },
              { id: "upcoming", label: `Upcoming (${counts.upcoming})` },
              { id: "published", label: `Published (${counts.published})` },
              { id: "failed", label: `Failed (${counts.failed})` },
            ] as const
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setFilter(item.id)}
              className={cn(
                "rounded-full px-3 py-1 text-xs font-medium transition-colors tabular-nums",
                filter === item.id
                  ? "bg-[#0B0D12] text-white"
                  : "text-[#525866] hover:bg-[#F2F4F7] hover:text-[#0B0D12]"
              )}
            >
              {item.label}
            </button>
          ))}
        </div>

        {error && <StatusNotice tone="error" message={error} />}

        {loading && posts.length === 0 ? (
          <div className="space-y-3 py-6">
            {[0, 1, 2].map((i) => (
              <div
                key={i}
                className="h-16 animate-pulse rounded-2xl border border-[#EAECEF] bg-[#F8F9FB]"
              />
            ))}
          </div>
        ) : filtered.length === 0 ? (
          <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-[#D0D5DD] px-6 py-14 text-center">
            <ClockCounterClockwise className="h-6 w-6 text-[#98A2B3]" />
            <p className="font-display mt-2.5 text-sm font-semibold text-[#0B0D12]">
              No activity here yet
            </p>
            <p className="mt-1 text-xs text-[#667085]">
              Schedule a Reel from the calendar to track every publish run.
            </p>
          </div>
        ) : (
          <ul className="divide-y divide-[#F2F4F7] rounded-2xl border border-[#EAECEF] bg-white">
            {filtered.map((post) => {
              const meta = statusMeta(post.status);
              const timestamp =
                post.status === "published" && post.published_at
                  ? post.published_at
                  : post.scheduled_for;
              const canRetry =
                post.status === "scheduled" ||
                post.status === "draft" ||
                post.status === "failed";

              return (
                <li key={post.id} className="space-y-2 px-4 py-3.5">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0 flex-1">
                      <p className="font-display truncate text-sm font-medium text-[#0B0D12]">
                        {post.caption || "Untitled Reel"}
                      </p>
                      <p className="mt-0.5 flex flex-wrap items-center gap-1.5 text-xs text-[#667085] tabular-nums">
                        <span className={cn("h-1.5 w-1.5 rounded-full", meta.dot)} />
                        <span>{meta.label}</span>
                        <span aria-hidden="true">·</span>
                        <span>{formatLocalTimestamp(timestamp)}</span>
                      </p>
                    </div>
                    <div className="flex shrink-0 items-center gap-1">
                      {canRetry && (
                        <button
                          type="button"
                          disabled={busyId === post.id}
                          onClick={() => void handlePostNow(post)}
                          aria-label={post.status === "failed" ? "Retry publishing Reel" : "Post Reel now"}
                          className="inline-flex h-7 items-center gap-1 rounded-full px-2.5 text-xs font-medium text-[#1D4ED8] transition-colors hover:bg-[#EFF6FF] disabled:opacity-45"
                        >
                          <PaperPlaneTilt className="h-3.5 w-3.5" weight="fill" />
                          {post.status === "failed" ? "Retry" : "Post"}
                        </button>
                      )}
                      <button
                        type="button"
                        disabled={busyId === post.id}
                        onClick={() => void handleDelete(post)}
                        aria-label="Delete Reel"
                        className="flex h-7 w-7 items-center justify-center rounded-full text-[#8A94A6] transition-colors hover:bg-[#F2F4F7] hover:text-[#0B0D12] disabled:opacity-45"
                      >
                        <Trash className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                  {post.error_message && post.error_message !== "__publishing_meta__" && (
                    <p className="text-xs text-[#525866]">{post.error_message}</p>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </SlideOver>
  );
}
