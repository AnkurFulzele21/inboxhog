"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Check,
  Clock,
  PaperPlaneRight,
  Pause,
  Play,
  WarningCircle,
  X,
} from "@phosphor-icons/react";
import { createSupabaseBrowserClient } from "@/lib/supabase/browser";

const META_REPLY_WINDOW_MS = 24 * 60 * 60 * 1000;

export interface InboxConversation {
  id: string;
  social_account_id: string;
  playbook_id: string | null;
  source_post_id: string | null;
  participant_external_id: string;
  participant_handle: string;
  ai_paused: boolean;
  last_inbound_at: string;
  last_message_preview: string;
  unread_count: number;
  updated_at: string;
}

export interface InboxMessage {
  id: string;
  conversation_id: string;
  direction: "inbound" | "outbound" | string;
  delivery_state: string;
  body: string;
  is_ai_generated: boolean;
  is_echo: boolean;
  is_comment_draft?: boolean;
  error_message: string | null;
  created_at: string;
}

const META_PRIVATE_REPLY_WINDOW_MS = 7 * 24 * 60 * 60 * 1000;

type FilterKey = "all" | "unread" | "drafts" | "paused";

function formatWindowRemaining(lastInboundAt: string, nowMs: number): {
  expired: boolean;
  label: string;
} {
  const inboundMs = new Date(lastInboundAt).getTime();
  if (!Number.isFinite(inboundMs)) return { expired: true, label: "Window closed" };
  const remaining = META_REPLY_WINDOW_MS - (nowMs - inboundMs);
  if (remaining <= 0) return { expired: true, label: "24h window expired" };
  const hours = Math.floor(remaining / (60 * 60 * 1000));
  const mins = Math.floor((remaining % (60 * 60 * 1000)) / (60 * 1000));
  return { expired: false, label: `${hours}h ${mins}m left` };
}

export function RealtimeInbox({
  workspaceId,
  initialConversations,
  initialDraftCounts,
}: {
  workspaceId: string;
  initialConversations: InboxConversation[];
  initialDraftCounts: Record<string, number>;
}) {
  const [conversations, setConversations] =
    useState<InboxConversation[]>(initialConversations);
  const [draftCounts, setDraftCounts] =
    useState<Record<string, number>>(initialDraftCounts);
  const [filter, setFilter] = useState<FilterKey>("all");
  const [search, setSearch] = useState("");
  const [selectedId, setSelectedId] = useState<string>(
    initialConversations[0]?.id ?? ""
  );
  const [messages, setMessages] = useState<InboxMessage[]>([]);
  const [loadingMsgs, setLoadingMsgs] = useState(false);
  const [replyText, setReplyText] = useState("");
  const [sending, setSending] = useState(false);
  const [editingDraftId, setEditingDraftId] = useState<string | null>(null);
  const [editedDraftText, setEditedDraftText] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [realtimeLive, setRealtimeLive] = useState(false);
  const selectedIdRef = useRef(selectedId);
  const sendingRef = useRef(sending);
  const reqSeqRef = useRef(0);

  useEffect(() => {
    selectedIdRef.current = selectedId;
  }, [selectedId]);

  useEffect(() => {
    sendingRef.current = sending;
  }, [sending]);

  // Refresh 24-hour Meta reply countdown every minute
  useEffect(() => {
    const t = setInterval(() => setNowMs(Date.now()), 60_000);
    return () => clearInterval(t);
  }, []);

  const loadInbox = useCallback(async (convId?: string) => {
    const seq = ++reqSeqRef.current;
    try {
      const url = new URL("/api/inbox", window.location.origin);
      url.searchParams.set("filter", "all");
      if (convId) url.searchParams.set("conversationId", convId);
      const res = await fetch(url.toString(), { cache: "no-store" });
      if (!res.ok) {
        if (seq === reqSeqRef.current && res.status === 401) {
          setError("Session expired. Please sign in again.");
        }
        return;
      }
      const data = (await res.json()) as {
        conversations: InboxConversation[];
        draftCountsByConversation: Record<string, number>;
        messages: InboxMessage[];
      };
      if (seq !== reqSeqRef.current) return;
      setConversations(data.conversations);
      setDraftCounts(data.draftCountsByConversation);
      if (convId) {
        setMessages(data.messages);
      } else if (data.conversations.length > 0 && !selectedIdRef.current) {
        setSelectedId(data.conversations[0].id);
      }
    } catch {
      // Keep current view during transient reconnects.
    }
  }, []);

  useEffect(() => {
    if (!selectedId) {
      setMessages([]);
      return;
    }
    setMessages([]);
    setEditingDraftId(null);
    setEditedDraftText("");
    setLoadingMsgs(true);
    setError(null);
    loadInbox(selectedId).finally(() => setLoadingMsgs(false));
  }, [selectedId, loadInbox]);

  // Subscribe once per workspace (selectedId read via ref to avoid churn).
  useEffect(() => {
    const supabase = createSupabaseBrowserClient();
    const channel = supabase
      .channel(`inbox-${workspaceId}`)
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "conversations",
          filter: `workspace_id=eq.${workspaceId}`,
        },
        () => {
          void loadInbox(selectedIdRef.current || undefined);
        }
      )
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "messages",
          filter: `workspace_id=eq.${workspaceId}`,
        },
        () => {
          void loadInbox(selectedIdRef.current || undefined);
        }
      )
      .subscribe((status) => {
        setRealtimeLive(status === "SUBSCRIBED");
      });

    return () => {
      void supabase.removeChannel(channel);
    };
  }, [workspaceId, loadInbox]);

  // Fallback polling & focus sync so new comments/DMs appear without refreshing.
  useEffect(() => {
    const intervalMs = realtimeLive ? 10_000 : 4_000;
    const tick = () => {
      if (document.visibilityState === "visible" && !sendingRef.current) {
        void loadInbox(selectedIdRef.current || undefined);
      }
    };
    const timer = setInterval(tick, intervalMs);
    const onFocusOrVisible = () => {
      if (document.visibilityState === "visible" && !sendingRef.current) {
        void loadInbox(selectedIdRef.current || undefined);
      }
    };
    window.addEventListener("focus", onFocusOrVisible);
    document.addEventListener("visibilitychange", onFocusOrVisible);

    return () => {
      clearInterval(timer);
      window.removeEventListener("focus", onFocusOrVisible);
      document.removeEventListener("visibilitychange", onFocusOrVisible);
    };
  }, [realtimeLive, loadInbox]);

  const filteredConversations = useMemo(() => {
    const q = search.trim().toLowerCase();
    return conversations.filter((c) => {
      if (filter === "unread" && c.unread_count <= 0) return false;
      if (filter === "drafts" && (draftCounts[c.id] ?? 0) <= 0) return false;
      if (filter === "paused" && !c.ai_paused) return false;
      if (
        q &&
        !c.participant_handle.toLowerCase().includes(q) &&
        !c.last_message_preview.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [conversations, draftCounts, filter, search]);

  const selected = conversations.find((c) => c.id === selectedId) ?? null;
  const pendingDrafts = messages.filter((m) => m.delivery_state === "draft_pending");
  const totalDrafts = Object.values(draftCounts).reduce((a, b) => a + b, 0);
  const windowInfo = selected
    ? formatWindowRemaining(selected.last_inbound_at, nowMs)
    : { expired: true, label: "" };

  const handleTogglePause = async () => {
    if (!selected) return;
    setError(null);
    const nextPaused = !selected.ai_paused;
    try {
      const res = await fetch(`/api/inbox/${selected.id}/pause`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ aiPaused: nextPaused }),
      });
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) throw new Error(data.error || "Failed to toggle AI pause.");
      setConversations((prev) =>
        prev.map((c) => (c.id === selected.id ? { ...c, ai_paused: nextPaused } : c))
      );
      setNotice(nextPaused ? "AI paused for this thread." : "AI resumed for this thread.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to update thread.");
    }
  };

  const handleDraftAction = async (
    msg: InboxMessage,
    action: "approve" | "dismiss",
    editedText?: string
  ) => {
    if (!selected) return;
    setError(null);
    setNotice(null);
    setSending(true);
    try {
      const trimmedEdit = editedText?.trim() || "";
      const res = await fetch(
        `/api/inbox/${selected.id}/drafts/${msg.id}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            action,
            ...(trimmedEdit ? { editedText: trimmedEdit } : {}),
          }),
        }
      );
      const data = (await res.json().catch(() => ({}))) as {
        message?: InboxMessage;
        error?: string;
      };
      if (!res.ok || !data.message) {
        throw new Error(data.error || "Draft action failed.");
      }
      setMessages((prev) =>
        prev.map((m) => (m.id === msg.id ? data.message! : m))
      );
      setEditingDraftId(null);
      setEditedDraftText("");
      setDraftCounts((prev) => ({
        ...prev,
        [selected.id]: Math.max(0, (prev[selected.id] ?? 1) - 1),
      }));
      setNotice(
        action === "approve"
          ? "Approved draft delivered to Instagram."
          : "Draft dismissed."
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "Action failed.");
    } finally {
      setSending(false);
    }
  };

  const handleManualReply = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selected || !replyText.trim()) return;
    setError(null);
    setNotice(null);
    setSending(true);
    try {
      const res = await fetch(`/api/inbox/${selected.id}/reply`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text: replyText.trim() }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        message?: InboxMessage;
        error?: string;
      };
      if (!res.ok || !data.message) {
        throw new Error(data.error || "Failed to send reply.");
      }
      setMessages((prev) =>
        prev.some((m) => m.id === data.message!.id)
          ? prev
          : [...prev, data.message!]
      );
      setConversations((prev) =>
        prev.map((c) =>
          c.id === selected.id
            ? {
                ...c,
                ai_paused: true,
                unread_count: 0,
                last_message_preview: replyText.trim().slice(0, 200),
              }
            : c
        )
      );
      setReplyText("");
      setNotice("Sent to Instagram. AI automatically paused for this thread.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Send failed.");
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 font-mono text-[0.7rem] text-[#94A3B8]">
          <span
            className={`h-2 w-2 rounded-full ${
              realtimeLive ? "bg-emerald-400" : "bg-amber-400"
            }`}
          />
          {realtimeLive ? "Supabase Realtime Connected" : "Connecting Realtime…"}
        </div>
        {notice ? (
          <p className="text-xs text-emerald-300">{notice}</p>
        ) : null}
      </div>

      {error ? (
        <div role="alert" className="flex items-center gap-2 rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-2.5 text-xs text-red-200">
          <WarningCircle className="h-4 w-4 shrink-0 text-red-400" weight="fill" />
          <span>{error}</span>
        </div>
      ) : null}

      {/* 3-Pane ManyChat-Inspired Inbox Layout */}
      <div className="grid min-h-[580px] overflow-hidden rounded-2xl border border-white/10 bg-[#121620] lg:grid-cols-[170px_270px_1fr]">
        {/* Pane 1: Folders / Filters */}
        <aside className="border-b border-white/10 bg-[#0F1219] p-3 lg:border-b-0 lg:border-r">
          <p className="px-2 pb-2 font-mono text-[0.65rem] uppercase tracking-wider text-[#64748B]">
            Views
          </p>
          <div className="flex gap-1.5 overflow-x-auto lg:flex-col">
            {(
              [
                { id: "all", label: "All chats", count: conversations.length },
                {
                  id: "unread",
                  label: "Unread",
                  count: conversations.filter((c) => c.unread_count > 0).length,
                },
                { id: "drafts", label: "Pending Drafts", count: totalDrafts },
                {
                  id: "paused",
                  label: "AI Paused",
                  count: conversations.filter((c) => c.ai_paused).length,
                },
              ] as const
            ).map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setFilter(item.id)}
                className={`flex shrink-0 items-center justify-between gap-2 rounded-xl px-3 py-2 text-left text-xs font-medium transition-colors ${
                  filter === item.id
                    ? "bg-[#1D4ED8] text-white"
                    : "text-[#CBD5E1] hover:bg-white/5"
                }`}
              >
                <span>{item.label}</span>
                <span className="font-mono text-[0.65rem] opacity-80">
                  {item.count}
                </span>
              </button>
            ))}
          </div>
        </aside>

        {/* Pane 2: Thread List */}
        <section className="flex flex-col border-b border-white/10 lg:border-b-0 lg:border-r">
          <div className="border-b border-white/10 p-3">
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search @handle…"
              className="w-full rounded-xl border border-white/10 bg-[#0B0D12] px-3 py-2 text-xs text-white placeholder:text-[#64748B] focus:border-[#3B82F6] focus:outline-none"
            />
          </div>

          <div className="max-h-[260px] flex-1 overflow-y-auto lg:max-h-[540px]">
            {filteredConversations.length === 0 ? (
              <div className="p-6 text-center text-xs text-[#94A3B8]">
                No conversations match this filter yet.
              </div>
            ) : (
              filteredConversations.map((conv) => {
                const draftCount = draftCounts[conv.id] ?? 0;
                const active = conv.id === selectedId;
                return (
                  <button
                    key={conv.id}
                    type="button"
                    onClick={() => setSelectedId(conv.id)}
                    className={`w-full border-b border-white/5 px-4 py-3 text-left transition-colors ${
                      active ? "bg-[#1D4ED8]/20" : "hover:bg-white/[0.03]"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="truncate text-sm font-medium text-white">
                        @{conv.participant_handle}
                      </span>
                      {draftCount > 0 ? (
                        <span className="shrink-0 rounded-full bg-amber-500/20 px-1.5 py-0.5 font-mono text-[0.6rem] text-amber-300">
                          {draftCount} draft
                        </span>
                      ) : conv.unread_count > 0 ? (
                        <span className="h-2 w-2 shrink-0 rounded-full bg-[#3B82F6]" />
                      ) : null}
                    </div>
                    <p className="mt-1 truncate text-xs text-[#94A3B8]">
                      {conv.last_message_preview || "New conversation"}
                    </p>
                    <div className="mt-1 flex items-center gap-2 font-mono text-[0.62rem] text-[#64748B]">
                      <span suppressHydrationWarning>
                        {new Date(conv.updated_at).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                      </span>
                      {conv.ai_paused ? (
                        <span className="text-amber-300">AI paused</span>
                      ) : null}
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </section>

        {/* Pane 3: Active Thread & Draft Queue */}
        <section className="flex flex-col">
          {!selected ? (
            <div className="flex flex-1 flex-col items-center justify-center p-10 text-center">
              <p className="text-sm font-medium text-white">Select a conversation</p>
              <p className="mt-1 text-xs text-[#94A3B8]">
                Inbound Instagram DMs and pending AI drafts appear here live.
              </p>
            </div>
          ) : (
            <>
              {/* Thread Header */}
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 px-5 py-3.5">
                <div>
                  <p className="text-sm font-semibold text-white">
                    @{selected.participant_handle}
                  </p>
                  <p className="font-mono text-[0.68rem] text-[#64748B]">
                    Instagram DM Thread
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <span
                    suppressHydrationWarning
                    className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 font-mono text-[0.66rem] ${
                      windowInfo.expired
                        ? "border-red-500/30 bg-red-500/10 text-red-300"
                        : "border-emerald-500/30 bg-emerald-500/10 text-emerald-300"
                    }`}
                  >
                    <Clock className="h-3.5 w-3.5" />
                    {windowInfo.label}
                  </span>
                  <button
                    type="button"
                    onClick={handleTogglePause}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 px-3 py-1.5 text-xs font-medium text-white hover:bg-white/10"
                  >
                    {selected.ai_paused ? (
                      <>
                        <Play className="h-3.5 w-3.5 text-emerald-400" weight="fill" />
                        Resume AI
                      </>
                    ) : (
                      <>
                        <Pause className="h-3.5 w-3.5 text-amber-300" weight="fill" />
                        Pause AI
                      </>
                    )}
                  </button>
                </div>
              </div>

              {/* Pending AI Drafts Banner */}
              {pendingDrafts.length > 0 ? (
                <div className="border-b border-amber-500/20 bg-amber-500/10 px-5 py-3">
                  <p className="text-xs font-semibold text-amber-200">
                    {pendingDrafts.length} Pending AI Draft{pendingDrafts.length > 1 ? "s" : ""} — Review before sending
                  </p>
                  <div className="mt-2 space-y-2">
                    {pendingDrafts.map((draft) => (
                      <div
                        key={draft.id}
                        className="rounded-xl border border-amber-500/25 bg-[#0B0D12] p-3"
                      >
                        {editingDraftId === draft.id ? (
                          <textarea
                            rows={2}
                            value={editedDraftText}
                            onChange={(e) => setEditedDraftText(e.target.value)}
                            className="w-full rounded-lg border border-white/15 bg-[#121620] px-2.5 py-1.5 text-xs text-white focus:border-[#3B82F6] focus:outline-none"
                          />
                        ) : (
                          <p className="text-xs text-white">{draft.body}</p>
                        )}
                        {draft.error_message ? (
                          <p className="mt-1 text-[0.68rem] text-red-300">
                            {draft.error_message}
                          </p>
                        ) : null}
                        <div className="mt-2 flex flex-wrap gap-2">
                          <button
                            type="button"
                            disabled={
                              sending ||
                              (editingDraftId === draft.id &&
                                !editedDraftText.trim()) ||
                              (draft.is_comment_draft
                                ? nowMs - new Date(draft.created_at).getTime() >=
                                  META_PRIVATE_REPLY_WINDOW_MS
                                : windowInfo.expired)
                            }
                            onClick={() =>
                              handleDraftAction(
                                draft,
                                "approve",
                                editingDraftId === draft.id
                                  ? editedDraftText
                                  : undefined
                              )
                            }
                            className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-1 text-[0.7rem] font-medium text-white hover:bg-emerald-500 disabled:opacity-50"
                          >
                            <Check className="h-3.5 w-3.5" weight="bold" />
                            Approve &amp; Send
                          </button>
                          {editingDraftId === draft.id ? (
                            <button
                              type="button"
                              onClick={() => setEditingDraftId(null)}
                              className="rounded-lg border border-white/15 px-2.5 py-1 text-[0.7rem] text-[#CBD5E1]"
                            >
                              Cancel
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() => {
                                setEditingDraftId(draft.id);
                                setEditedDraftText(draft.body);
                              }}
                              className="rounded-lg border border-white/15 px-2.5 py-1 text-[0.7rem] text-[#CBD5E1] hover:bg-white/10"
                            >
                              Edit Draft
                            </button>
                          )}
                          <button
                            type="button"
                            disabled={sending}
                            onClick={() => handleDraftAction(draft, "dismiss")}
                            className="inline-flex items-center gap-1 rounded-lg border border-red-400/30 px-2.5 py-1 text-[0.7rem] text-red-300 hover:bg-red-500/10"
                          >
                            <X className="h-3.5 w-3.5" />
                            Dismiss
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              ) : null}

              {/* Message Thread */}
              <div className="flex-1 space-y-3 overflow-y-auto px-5 py-4">
                {loadingMsgs ? (
                  <p className="text-center text-xs text-[#64748B]">Loading thread…</p>
                ) : messages.length === 0 ? (
                  <p className="text-center text-xs text-[#64748B]">No messages yet.</p>
                ) : (
                  messages.map((m) => {
                    const outbound = m.direction === "outbound";
                    return (
                      <div
                        key={m.id}
                        className={`flex ${outbound ? "justify-end" : "justify-start"}`}
                      >
                        <div
                          className={`max-w-[78%] rounded-2xl px-3.5 py-2.5 text-sm ${
                            m.delivery_state === "draft_pending"
                              ? "border border-dashed border-amber-400/50 bg-amber-500/10 text-amber-100"
                              : outbound
                                ? "bg-[#1D4ED8] text-white"
                                : "border border-white/10 bg-[#0B0D12] text-[#E2E8F0]"
                          }`}
                        >
                          <p className="whitespace-pre-wrap break-words text-[0.84rem]">
                            {m.body}
                          </p>
                          <p
                            suppressHydrationWarning
                            className="mt-1 font-mono text-[0.6rem] opacity-70"
                          >
                            {m.is_ai_generated ? "AI · " : m.is_echo ? "Phone Echo · " : ""}
                            {m.delivery_state} ·{" "}
                            {new Date(m.created_at).toLocaleTimeString([], {
                              hour: "2-digit",
                              minute: "2-digit",
                            })}
                          </p>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>

              {/* Manual Reply Composer */}
              <form
                onSubmit={handleManualReply}
                className="border-t border-white/10 bg-[#0F1219] p-3"
              >
                <div className="flex gap-2">
                  <input
                    type="text"
                    disabled={sending || windowInfo.expired}
                    value={replyText}
                    onChange={(e) => setReplyText(e.target.value)}
                    placeholder={
                      windowInfo.expired
                        ? "Meta 24h reply window expired — wait for user reply"
                        : "Reply manually (automatically pauses AI for this thread)…"
                    }
                    className="flex-1 rounded-xl border border-white/10 bg-[#0B0D12] px-3.5 py-2.5 text-sm text-white placeholder:text-[#64748B] focus:border-[#3B82F6] focus:outline-none disabled:opacity-50"
                  />
                  <button
                    type="submit"
                    disabled={sending || windowInfo.expired || !replyText.trim()}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-[#1D4ED8] px-4 py-2.5 text-xs font-medium text-white hover:bg-[#1E40AF] disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    <PaperPlaneRight className="h-4 w-4" weight="fill" />
                    Send
                  </button>
                </div>
              </form>
            </>
          )}
        </section>
      </div>
    </div>
  );
}
