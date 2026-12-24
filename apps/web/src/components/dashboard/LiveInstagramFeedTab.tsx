"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  ArrowSquareOut,
  ArrowsClockwise,
  ChatCircleDots,
  FilmSlate,
  Heart,
  Image as ImageIcon,
  InstagramLogo,
  Sparkle,
  WarningCircle,
} from "@phosphor-icons/react";
import type { StudioAccount } from "./SchedulePlaybookStudio";

interface FeedMediaItem {
  id: string;
  caption: string;
  mediaType: string;
  mediaUrl: string | null;
  thumbnailUrl: string | null;
  permalink: string | null;
  timestamp: string | null;
  commentsCount: number | null;
  likeCount: number | null;
}

const UTC_DATE = new Intl.DateTimeFormat("en-US", {
  timeZone: "UTC",
  month: "short",
  day: "numeric",
  year: "numeric",
});

function formatUtcDate(raw: string | null): string | null {
  if (!raw) return null;
  const d = new Date(raw);
  if (Number.isNaN(d.getTime())) return null;
  return UTC_DATE.format(d);
}

function formatMediaType(raw: string): string {
  switch (raw) {
    case "REELS":
    case "VIDEO":
      return "Reel";
    case "CAROUSEL_ALBUM":
      return "Carousel";
    default:
      return "Post";
  }
}

export function LiveInstagramFeedTab({
  accounts,
  onAttachPlaybook,
}: {
  accounts: StudioAccount[];
  onAttachPlaybook: (item: {
    accountId: string;
    label: string;
    mediaId: string;
  }) => void;
}) {
  const [selectedAccountId, setSelectedAccountId] = useState(
    accounts[0]?.id ?? ""
  );
  const [handle, setHandle] = useState<string | null>(
    accounts[0]?.handle ?? null
  );
  const [items, setItems] = useState<FeedMediaItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [warning, setWarning] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const reqSeqRef = useRef(0);
  const abortRef = useRef<AbortController | null>(null);

  const loadFeed = useCallback(async (accountId: string) => {
    if (!accountId) return;
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    const seq = ++reqSeqRef.current;

    setLoading(true);
    setError(null);
    setWarning(null);
    try {
      const url = new URL("/api/instagram/media", window.location.origin);
      url.searchParams.set("accountId", accountId);
      const res = await fetch(url.toString(), {
        cache: "no-store",
        signal: controller.signal,
      });
      const data = (await res.json().catch(() => ({}))) as {
        handle?: string | null;
        media?: FeedMediaItem[];
        warning?: string;
        error?: string;
      };
      if (seq !== reqSeqRef.current || controller.signal.aborted) return;
      if (!res.ok) {
        setError(data.error ?? "Failed to load Instagram feed.");
        setItems([]);
        return;
      }
      setHandle(data.handle ?? null);
      setItems(Array.isArray(data.media) ? data.media : []);
      if (data.warning) setWarning(data.warning);
    } catch {
      if (seq !== reqSeqRef.current || controller.signal.aborted) return;
      setError("Network error while refreshing Instagram feed.");
      setItems([]);
    } finally {
      if (seq === reqSeqRef.current && !controller.signal.aborted) {
        setLoading(false);
      }
    }
  }, []);

  useEffect(() => {
    if (selectedAccountId) {
      setItems([]);
      setHandle(accounts.find((a) => a.id === selectedAccountId)?.handle ?? null);
      void loadFeed(selectedAccountId);
    }
    return () => {
      abortRef.current?.abort();
    };
  }, [selectedAccountId, accounts, loadFeed]);

  if (accounts.length === 0) {
    return (
      <div className="rounded-[22px] border border-dashed border-[#CBD5E1] bg-white p-10 text-center">
        <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-[#EFF6FF] text-[#1D4ED8]">
          <InstagramLogo className="h-6 w-6" weight="duotone" />
        </span>
        <h2 className="font-display mt-4 text-lg font-semibold text-[#0B0D12]">
          Connect an Instagram account to browse your live feed
        </h2>
        <p className="mx-auto mt-1.5 max-w-md text-sm text-[#525866]">
          Pick any Reel you posted natively on Instagram (even with trending audio) and create a keyword Playbook in one click.
        </p>
        <Link
          href="/dashboard/settings"
          className="mt-5 inline-flex items-center gap-2 rounded-full bg-[#1D4ED8] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#1E40AF]"
        >
          Connect Instagram
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {/* Header Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#E4E7EC] bg-white px-5 py-3.5">
        <div className="flex flex-wrap items-center gap-3">
          <div>
            <p className="font-display text-sm font-semibold text-[#0B0D12]">
              Live Instagram Feed
              {handle ? (
                <span className="ml-1.5 font-normal text-[#525866]">
                  @{handle.replace(/^@/, "")}
                </span>
              ) : null}
            </p>
            <p className="text-xs text-[#667085]">
              Pick any published Reel or post to target comments specifically on that post (requires migration 0005).
            </p>
          </div>
          {accounts.length > 1 && (
            <select
              aria-label="Choose Instagram account"
              value={selectedAccountId}
              onChange={(e) => setSelectedAccountId(e.target.value)}
              className="rounded-xl border border-[#D0D5DD] bg-[#F8F9FB] px-3 py-1.5 text-base font-medium text-[#0B0D12] focus:border-[#1D4ED8] focus:bg-white focus:outline-none sm:text-xs"
            >
              {accounts.map((a) => (
                <option key={a.id} value={a.id}>
                  @{a.handle.replace(/^@/, "")}
                </option>
              ))}
            </select>
          )}
        </div>

        <button
          type="button"
          disabled={loading}
          onClick={() => void loadFeed(selectedAccountId)}
          className="inline-flex items-center gap-1.5 rounded-full border border-[#E4E7EC] bg-[#F8F9FB] px-3.5 py-2 text-xs font-semibold text-[#0B0D12] transition-colors hover:border-[#BFDBFE] hover:bg-[#EFF6FF] hover:text-[#1D4ED8] disabled:opacity-50"
        >
          <ArrowsClockwise className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
          {loading ? "Refreshing…" : "Refresh feed"}
        </button>
      </div>

      {warning && (
        <div
          role="status"
          className="flex items-center gap-2 rounded-xl border border-[#EAECEF] bg-[#FAFAFB] px-4 py-3 text-xs text-[#525866]"
        >
          <WarningCircle className="h-4 w-4 shrink-0" weight="fill" />
          <span>{warning}</span>
        </div>
      )}

      {error && (
        <div
          role="alert"
          className="flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-700"
        >
          <WarningCircle className="h-4 w-4 shrink-0" weight="fill" />
          <span>{error}</span>
        </div>
      )}

      {loading && items.length === 0 ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {[1, 2, 3].map((n) => (
            <div
              key={n}
              className="h-80 animate-pulse rounded-2xl border border-[#E4E7EC] bg-white"
            />
          ))}
        </div>
      ) : items.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-[#CBD5E1] bg-white p-10 text-center text-sm text-[#525866]">
          No published Instagram posts returned for this account yet.
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {items.map((item) => {
            const imgSrc =
              item.thumbnailUrl ||
              (item.mediaType !== "VIDEO" && item.mediaType !== "REELS"
                ? item.mediaUrl
                : null);
            const snippet = item.caption.trim()
              ? item.caption.trim().slice(0, 72)
              : `Instagram ${formatMediaType(item.mediaType)}`;

            return (
              <article
                key={item.id}
                className="flex flex-col overflow-hidden rounded-2xl border border-[#E4E7EC] bg-white shadow-[0_1px_2px_rgba(16,24,40,0.03)] transition-all hover:border-[#93C5FD] hover:shadow-sm"
              >
                <div className="relative aspect-[4/3] w-full overflow-hidden bg-[#EFF6FF]">
                  {imgSrc ? (
                    <img
                      src={imgSrc}
                      alt={snippet}
                      loading="lazy"
                      referrerPolicy="no-referrer"
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <div className="flex h-full w-full flex-col items-center justify-center gap-2 text-[#1D4ED8]">
                      {item.mediaType === "REELS" || item.mediaType === "VIDEO" ? (
                        <FilmSlate className="h-8 w-8" weight="duotone" />
                      ) : (
                        <ImageIcon className="h-8 w-8" weight="duotone" />
                      )}
                      <span className="text-xs font-medium">
                        {formatMediaType(item.mediaType)} preview
                      </span>
                    </div>
                  )}

                  <span className="absolute left-3 top-3 rounded-full bg-white/90 px-2.5 py-0.5 text-[11px] font-semibold text-[#0B0D12] shadow-xs backdrop-blur-xs">
                    {formatMediaType(item.mediaType)}
                  </span>

                  {item.permalink && (
                    <a
                      href={item.permalink}
                      target="_blank"
                      rel="noopener noreferrer"
                      aria-label="Open on Instagram"
                      className="absolute right-3 top-3 inline-flex h-7 w-7 items-center justify-center rounded-full bg-white/90 text-[#0B0D12] shadow-xs backdrop-blur-xs hover:bg-white hover:text-[#1D4ED8]"
                    >
                      <ArrowSquareOut className="h-3.5 w-3.5" weight="bold" />
                    </a>
                  )}
                </div>

                <div className="flex flex-1 flex-col justify-between p-4">
                  <div>
                    <p className="line-clamp-2 text-xs leading-relaxed text-[#344054]">
                      {item.caption.trim() || "No caption"}
                    </p>
                    <div className="mt-2.5 flex flex-wrap items-center gap-3 text-[11px] text-[#667085] tabular-nums">
                      {item.likeCount !== null && (
                        <span className="inline-flex items-center gap-1">
                          <Heart className="h-3 w-3" />
                          {item.likeCount.toLocaleString()}
                        </span>
                      )}
                      {item.commentsCount !== null && (
                        <span className="inline-flex items-center gap-1">
                          <ChatCircleDots className="h-3 w-3" />
                          {item.commentsCount.toLocaleString()}
                        </span>
                      )}
                      {formatUtcDate(item.timestamp) && (
                        <span>{formatUtcDate(item.timestamp)}</span>
                      )}
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() =>
                      onAttachPlaybook({
                        accountId: selectedAccountId,
                        label: snippet.slice(0, 44),
                        mediaId: item.id,
                      })
                    }
                    className="mt-4 inline-flex w-full items-center justify-center gap-1.5 rounded-full bg-[#EFF6FF] px-3.5 py-2 text-xs font-semibold text-[#1D4ED8] transition-colors hover:bg-[#1D4ED8] hover:text-white"
                  >
                    <Sparkle className="h-3.5 w-3.5" weight="fill" />
                    Create Playbook from post
                  </button>
                  <p className="mt-1.5 text-center text-[10px] text-[#667085]">
                    Targets comments specifically on this post
                  </p>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
