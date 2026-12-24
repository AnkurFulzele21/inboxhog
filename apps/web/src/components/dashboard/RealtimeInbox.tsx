"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  ArrowSquareOut,
  Bell,
  Check,
  CheckCircle,
  Clock,
  EnvelopeSimple,
  Info,
  Lightning,
  MagnifyingGlass,
  NotePencil,
  PaperPlaneRight,
  Pause,
  Play,
  Robot,
  Smiley,
  Sparkle,
  Star,
  Tag,
  Trash,
  UserCircle,
  WarningCircle,
  X,
} from "@phosphor-icons/react";
import { createSupabaseBrowserClient } from "@/lib/supabase/browser";
import { cn } from "@/lib/utils";

const META_REPLY_WINDOW_MS = 24 * 60 * 60 * 1000;
const META_PRIVATE_REPLY_WINDOW_MS = 7 * 24 * 60 * 60 * 1000;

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
  is_favorite?: boolean;
  is_completed?: boolean;
  reminder_at?: string | null;
  reminder_note?: string | null;
}

export interface InboxCannedResponse {
  id: string;
  title: string;
  shortcut: string;
  body: string;
}

export interface InboxLabel {
  id: string;
  name: string;
  color: string;
}

export interface InboxLabelLink {
  conversation_id: string;
  label_id: string;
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

export interface InboxLead {
  id: string;
  ig_handle: string;
  full_name: string | null;
  email: string | null;
  intent: "hot" | "warm" | "cold";
  notes: string;
}

export interface InboxPlaybookSummary {
  id: string;
  name: string;
  safety_mode: "auto_send" | "draft_approve";
}

type FilterKey = "open" | "drafts" | "favorites" | "completed" | "paused";

const EMOJI_CHOICES = [
  "😊", "🙌", "🔥", "🚀", "💯", "👋",
  "✨", "🎉", "❤️", "🙏", "👍", "📩",
  "🔗", "⚡", "💡", "✅", "🤝", "😄",
];

const QUICK_REPLIES = [
  "Sent you the link — check it out!",
  "Happy to help! What's your email?",
  "Thanks for reaching out!",
];

const UTC_TIME_FMT = new Intl.DateTimeFormat("en-US", {
  hour: "2-digit",
  minute: "2-digit",
  hour12: true,
  timeZone: "UTC",
});

function formatUtcTime(iso: string | null | undefined): string {
  if (!iso) return "—";
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? "—" : UTC_TIME_FMT.format(d);
}

function formatWindowRemaining(lastInboundAt: string, nowMs: number | null): {
  expired: boolean;
  label: string;
} {
  const inboundMs = new Date(lastInboundAt).getTime();
  if (!Number.isFinite(inboundMs)) return { expired: true, label: "Window closed" };
  if (nowMs === null) return { expired: false, label: "24h window" };
  const remaining = META_REPLY_WINDOW_MS - (nowMs - inboundMs);
  if (remaining <= 0) return { expired: true, label: "24h expired" };
  const hours = Math.floor(remaining / (60 * 60 * 1000));
  const mins = Math.floor((remaining % (60 * 60 * 1000)) / (60 * 1000));
  return { expired: false, label: `${hours}h ${mins}m left` };
}

function getInitials(handle: string): string {
  const cleaned = handle.replace(/^@/, "").trim();
  return (cleaned.slice(0, 2) || "IG").toUpperCase();
}

export function RealtimeInbox({
  workspaceId,
  initialConversations,
  initialDraftCounts,
  initialSelectedId,
  initialMessages,
  initialLeads,
  initialPlaybooks,
  initialCanned = [],
  initialLabels = [],
  initialLabelLinks = [],
}: {
  workspaceId: string;
  initialConversations: InboxConversation[];
  initialDraftCounts: Record<string, number>;
  initialSelectedId: string;
  initialMessages: InboxMessage[];
  initialLeads: InboxLead[];
  initialPlaybooks: InboxPlaybookSummary[];
  initialCanned?: InboxCannedResponse[];
  initialLabels?: InboxLabel[];
  initialLabelLinks?: InboxLabelLink[];
}) {
  const [conversations, setConversations] =
    useState<InboxConversation[]>(initialConversations);
  const [draftCounts, setDraftCounts] =
    useState<Record<string, number>>(initialDraftCounts);
  const [leads, setLeads] = useState<InboxLead[]>(initialLeads);
  const [cannedResponses, setCannedResponses] =
    useState<InboxCannedResponse[]>(initialCanned);
  const [labels, setLabels] = useState<InboxLabel[]>(initialLabels);
  const [labelLinks, setLabelLinks] = useState<InboxLabelLink[]>(initialLabelLinks);
  const [activeLabelFilter, setActiveLabelFilter] = useState<string>("");

  const [filter, setFilter] = useState<FilterKey>("open");
  const [search, setSearch] = useState("");
  const [selectedId, setSelectedId] = useState<string>(initialSelectedId);
  const [messages, setMessages] = useState<InboxMessage[]>(initialMessages);
  const [loadingMsgs, setLoadingMsgs] = useState(false);
  const [replyText, setReplyText] = useState("");
  const [sending, setSending] = useState(false);
  const [editingDraftId, setEditingDraftId] = useState<string | null>(null);
  const [editedDraftText, setEditedDraftText] = useState("");
  const [leadNoteDraft, setLeadNoteDraft] = useState("");
  const [savingLead, setSavingLead] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [nowMs, setNowMs] = useState<number | null>(null);
  const [realtimeLive, setRealtimeLive] = useState(false);
  const [reconnectNonce, setReconnectNonce] = useState(0);
  const [showInspector, setShowInspector] = useState(true);
  const [inspectorTab, setInspectorTab] = useState<"profile" | "history">("profile");

  // Pro Inbox Popovers & Modes
  const [noteMode, setNoteMode] = useState(false);
  const [emojiOpen, setEmojiOpen] = useState(false);
  const [cannedOpen, setCannedOpen] = useState(false);
  const [cannedTitle, setCannedTitle] = useState("");
  const [cannedShortcut, setCannedShortcut] = useState("");
  const [cannedBody, setCannedBody] = useState("");
  const [reminderOpen, setReminderOpen] = useState(false);
  const [reminderInput, setReminderInput] = useState("");
  const [reminderNoteInput, setReminderNoteInput] = useState("");
  const [newLabelName, setNewLabelName] = useState("");

  const messagesCacheRef = useRef<Map<string, InboxMessage[]>>(
    initialSelectedId
      ? new Map([[initialSelectedId, initialMessages]])
      : new Map()
  );
  const selectedIdRef = useRef(selectedId);
  const sendingRef = useRef(sending);
  const reqSeqRef = useRef(0);
  const msgReqSeqRef = useRef(0);
  const reconnectAttemptRef = useRef(0);
  const pendingDraftTransitionsRef = useRef<Set<string>>(new Set());
  const bottomRef = useRef<HTMLDivElement | null>(null);

  const setCachedThread = useCallback((convId: string, list: InboxMessage[]) => {
    const cache = messagesCacheRef.current;
    if (!cache.has(convId) && cache.size >= 25) {
      const oldestKey = cache.keys().next().value;
      if (oldestKey !== undefined) cache.delete(oldestKey);
    }
    cache.set(convId, list);
  }, []);

  const mergeFetchedWithTemp = useCallback(
    (convId: string, fetched: InboxMessage[]): InboxMessage[] => {
      const existing = messagesCacheRef.current.get(convId) ?? [];
      const temps = existing.filter((m) => m.id.startsWith("temp-"));
      if (temps.length === 0) return fetched;
      return [...fetched, ...temps];
    },
    []
  );

  useEffect(() => {
    selectedIdRef.current = selectedId;
  }, [selectedId]);

  useEffect(() => {
    sendingRef.current = sending;
  }, [sending]);

  useEffect(() => {
    setNowMs(Date.now());
    const t = setInterval(() => setNowMs(Date.now()), 60_000);
    return () => clearInterval(t);
  }, []);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [messages.length, selectedId]);

  const playbookMap = useMemo(() => {
    const m = new Map<string, InboxPlaybookSummary>();
    for (const pb of initialPlaybooks) m.set(pb.id, pb);
    return m;
  }, [initialPlaybooks]);

  const loadInbox = useCallback(async (convId?: string, silent = false) => {
    const seq = ++reqSeqRef.current;
    try {
      const url = new URL("/api/inbox", window.location.origin);
      url.searchParams.set("filter", "all");
      if (convId) url.searchParams.set("conversationId", convId);
      const res = await fetch(url.toString(), { cache: "no-store" });
      if (!res.ok) {
        if (!silent && seq === reqSeqRef.current && res.status === 401) {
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
        const merged = mergeFetchedWithTemp(convId, data.messages);
        setCachedThread(convId, merged);
        if (selectedIdRef.current === convId) {
          setMessages(merged);
        }
      } else if (data.conversations.length > 0 && !selectedIdRef.current) {
        setSelectedId(data.conversations[0].id);
      }
    } catch {
      // Keep current cached view during transient reconnects.
    }
  }, [mergeFetchedWithTemp, setCachedThread]);

  // 1-RTT thread-messages fetch (skips loading 50 conversations & workspace drafts).
  const loadThreadMessages = useCallback(async (convId: string, silent = false) => {
    const seq = ++msgReqSeqRef.current;
    try {
      const url = new URL("/api/inbox", window.location.origin);
      url.searchParams.set("conversationId", convId);
      url.searchParams.set("messagesOnly", "1");
      const res = await fetch(url.toString(), { cache: "no-store" });
      if (!res.ok) {
        if (!silent && seq === msgReqSeqRef.current && res.status === 401) {
          setError("Session expired. Please sign in again.");
        }
        return;
      }
      const data = (await res.json()) as { messages: InboxMessage[] };
      if (seq !== msgReqSeqRef.current) return;
      const merged = mergeFetchedWithTemp(convId, data.messages);
      setCachedThread(convId, merged);
      if (selectedIdRef.current === convId) {
        setMessages(merged);
      }
    } catch {
      // Keep cached thread messages during transient reconnects.
    }
  }, [mergeFetchedWithTemp, setCachedThread]);

  // 0ms thread switch using client-side message cache + 1-RTT background revalidate.
  const handleSelectThread = useCallback(
    (convId: string) => {
      if (convId === selectedIdRef.current) return;
      setSelectedId(convId);
      setEditingDraftId(null);
      setEditedDraftText("");
      setNoteMode(false);
      setEmojiOpen(false);
      setCannedOpen(false);
      setReminderOpen(false);
      setError(null);
      setNotice(null);

      const cached = messagesCacheRef.current.get(convId);
      if (cached) {
        setMessages(cached);
        setLoadingMsgs(false);
        void loadThreadMessages(convId, true);
      } else {
        setMessages([]);
        setLoadingMsgs(true);
        void loadThreadMessages(convId).finally(() => {
          if (selectedIdRef.current === convId) setLoadingMsgs(false);
        });
      }
    },
    [loadThreadMessages]
  );

  // Instant <100ms Supabase Realtime subscription with exponential auto-reconnect
  // and zero-refetch draft count & optimistic message reconciliation.
  useEffect(() => {
    const supabase = createSupabaseBrowserClient();
    let disposed = false;
    let reconnectTimer: ReturnType<typeof setTimeout> | null = null;

    const scheduleReconnect = () => {
      if (disposed || reconnectTimer || document.visibilityState === "hidden") return;
      const delays = [2_000, 5_000, 10_000, 15_000];
      const delay = delays[Math.min(reconnectAttemptRef.current, delays.length - 1)];
      reconnectAttemptRef.current += 1;
      reconnectTimer = setTimeout(() => {
        reconnectTimer = null;
        if (!disposed && document.visibilityState === "visible") {
          setReconnectNonce((n) => n + 1);
        }
      }, delay);
    };

    const channel = supabase
      .channel(`inbox-${workspaceId}-${reconnectNonce}`)
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "conversations",
          filter: `workspace_id=eq.${workspaceId}`,
        },
        (payload) => {
          const next = payload.new as InboxConversation | undefined;
          if (!next?.id) {
            void loadInbox(selectedIdRef.current || undefined, true);
            return;
          }
          setConversations((prev) => {
            const exists = prev.some((c) => c.id === next.id);
            const updated = exists
              ? prev.map((c) => (c.id === next.id ? { ...c, ...next } : c))
              : [next, ...prev];
            return [...updated].sort(
              (a, b) =>
                new Date(b.updated_at).getTime() -
                new Date(a.updated_at).getTime()
            );
          });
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
        (payload) => {
          if (payload.eventType === "DELETE") {
            const deletedOld = payload.old as
              | { id?: string; conversation_id?: string; delivery_state?: string }
              | undefined;
            if (!deletedOld?.id || !deletedOld.conversation_id) return;
            const cached = messagesCacheRef.current.get(deletedOld.conversation_id);
            if (cached) {
              const filtered = cached.filter((m) => m.id !== deletedOld.id);
              setCachedThread(deletedOld.conversation_id, filtered);
              if (deletedOld.conversation_id === selectedIdRef.current) {
                setMessages(filtered);
              }
            }
            if (deletedOld.delivery_state === "draft_pending") {
              setDraftCounts((prev) => ({
                ...prev,
                [deletedOld.conversation_id!]: Math.max(
                  0,
                  (prev[deletedOld.conversation_id!] ?? 0) - 1
                ),
              }));
            }
            return;
          }

          const raw = payload.new as
            | (InboxMessage & { external_message_id?: string | null })
            | undefined;
          const oldRaw = payload.old as { delivery_state?: string } | undefined;
          if (!raw?.id || !raw.conversation_id) return;

          const normalized: InboxMessage = {
            id: raw.id,
            conversation_id: raw.conversation_id,
            direction: raw.direction,
            delivery_state: raw.delivery_state,
            body: raw.body,
            is_ai_generated: raw.is_ai_generated,
            is_echo: raw.is_echo,
            is_comment_draft: Boolean(
              raw.external_message_id?.startsWith("draft:comment:")
            ),
            error_message: raw.error_message,
            created_at: raw.created_at,
          };

          let alreadyKnown = false;
          if (
            messagesCacheRef.current.has(raw.conversation_id) ||
            raw.conversation_id === selectedIdRef.current
          ) {
            const cached =
              messagesCacheRef.current.get(raw.conversation_id) ?? [];
            alreadyKnown = cached.some((m) => m.id === normalized.id);
            let nextCached: InboxMessage[];
            if (alreadyKnown) {
              nextCached = cached.map((m) =>
                m.id === normalized.id ? normalized : m
              );
            } else {
              // Strictly reconcile only matching non-AI, non-echo queued/sent outbound bubbles.
              const nowMsLocal = Date.now();
              const matchTempIdx =
                normalized.direction === "outbound" &&
                !normalized.is_echo &&
                !normalized.is_ai_generated &&
                (normalized.delivery_state === "queued" ||
                  normalized.delivery_state === "sent")
                  ? cached.findIndex(
                      (m) =>
                        m.id.startsWith("temp-") &&
                        m.body.trim() === normalized.body.trim() &&
                        nowMsLocal - new Date(m.created_at).getTime() < 15_000
                    )
                  : -1;
              if (matchTempIdx >= 0) {
                nextCached = cached.map((m, idx) =>
                  idx === matchTempIdx ? normalized : m
                );
              } else {
                nextCached = [...cached, normalized];
              }
            }
            setCachedThread(raw.conversation_id, nextCached);

            if (raw.conversation_id === selectedIdRef.current) {
              setMessages(nextCached);
            }
          }

          if (
            payload.eventType === "INSERT" &&
            !alreadyKnown &&
            normalized.delivery_state === "draft_pending"
          ) {
            setDraftCounts((prev) => ({
              ...prev,
              [raw.conversation_id]: (prev[raw.conversation_id] ?? 0) + 1,
            }));
          } else if (payload.eventType === "UPDATE") {
            if (pendingDraftTransitionsRef.current.has(normalized.id)) {
              pendingDraftTransitionsRef.current.delete(normalized.id);
              return;
            }
            const prevState = oldRaw?.delivery_state;
            if (prevState) {
              if (
                prevState === "draft_pending" &&
                normalized.delivery_state !== "draft_pending"
              ) {
                setDraftCounts((prev) => ({
                  ...prev,
                  [raw.conversation_id]: Math.max(
                    0,
                    (prev[raw.conversation_id] ?? 0) - 1
                  ),
                }));
              } else if (
                prevState !== "draft_pending" &&
                normalized.delivery_state === "draft_pending"
              ) {
                setDraftCounts((prev) => ({
                  ...prev,
                  [raw.conversation_id]: (prev[raw.conversation_id] ?? 0) + 1,
                }));
              }
            } else {
              // Pre-0008 fallback when replica identity full isn't applied yet.
              void loadInbox(selectedIdRef.current || undefined, true);
            }
          }
        }
      )
      .subscribe((status) => {
        if (disposed) return;
        if (status === "SUBSCRIBED") {
          reconnectAttemptRef.current = 0;
          setRealtimeLive(true);
        } else if (
          status === "CHANNEL_ERROR" ||
          status === "TIMED_OUT" ||
          status === "CLOSED"
        ) {
          setRealtimeLive(false);
          scheduleReconnect();
        }
      });

    const onOnline = () => {
      if (!disposed) {
        reconnectAttemptRef.current = 0;
        setReconnectNonce((n) => n + 1);
      }
    };
    window.addEventListener("online", onOnline);

    return () => {
      disposed = true;
      if (reconnectTimer) clearTimeout(reconnectTimer);
      window.removeEventListener("online", onOnline);
      void supabase.removeChannel(channel);
    };
  }, [workspaceId, reconnectNonce, loadInbox]);

  // Adaptive fallback polling: quiet 30s when WebSocket is live, brisk 4s while recovering.
  useEffect(() => {
    const intervalMs = realtimeLive ? 30_000 : 4_000;
    const timer = setInterval(() => {
      if (document.visibilityState === "visible" && !sendingRef.current) {
        void loadInbox(selectedIdRef.current || undefined, true);
      }
    }, intervalMs);

    const onFocusOrVisible = () => {
      if (document.visibilityState === "visible" && !sendingRef.current) {
        void loadInbox(selectedIdRef.current || undefined, true);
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

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setEmojiOpen(false);
        setCannedOpen(false);
        setReminderOpen(false);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const labelsByConvId = useMemo(() => {
    const lblMap = new Map(labels.map((l) => [l.id, l]));
    const out = new Map<string, InboxLabel[]>();
    for (const lk of labelLinks) {
      const lbl = lblMap.get(lk.label_id);
      if (!lbl) continue;
      const arr = out.get(lk.conversation_id) ?? [];
      arr.push(lbl);
      out.set(lk.conversation_id, arr);
    }
    return out;
  }, [labels, labelLinks]);

  const filteredConversations = useMemo(() => {
    const q = search.trim().toLowerCase();
    return conversations.filter((c) => {
      if (filter === "open" && c.is_completed) return false;
      if (filter === "completed" && !c.is_completed) return false;
      if (filter === "favorites" && !c.is_favorite) return false;
      if (filter === "drafts" && (draftCounts[c.id] ?? 0) <= 0) return false;
      if (filter === "paused" && !c.ai_paused) return false;
      if (activeLabelFilter) {
        const assigned = labelsByConvId.get(c.id) ?? [];
        if (!assigned.some((l) => l.id === activeLabelFilter)) return false;
      }
      if (
        q &&
        !c.participant_handle.toLowerCase().includes(q) &&
        !c.last_message_preview.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [conversations, draftCounts, filter, search, activeLabelFilter, labelsByConvId]);

  const selected = conversations.find((c) => c.id === selectedId) ?? null;
  const matchedLead = useMemo(() => {
    if (!selected) return null;
    const normalized = selected.participant_handle.replace(/^@/, "").toLowerCase();
    return (
      leads.find(
        (l) => l.ig_handle.replace(/^@/, "").toLowerCase() === normalized
      ) ?? null
    );
  }, [leads, selected]);

  useEffect(() => {
    setLeadNoteDraft(matchedLead?.notes ?? "");
  }, [matchedLead?.id, matchedLead?.notes]);

  const pendingDrafts = messages.filter(
    (m) => m.delivery_state === "draft_pending"
  );
  const totalDrafts = Object.values(draftCounts).reduce((a, b) => a + b, 0);
  const windowInfo = selected
    ? formatWindowRemaining(selected.last_inbound_at, nowMs)
    : { expired: true, label: "" };

  // Optimistic AI Pause / Resume
  const handleTogglePause = async () => {
    if (!selected) return;
    const targetConvId = selected.id;
    setError(null);
    const prevPaused = selected.ai_paused;
    const nextPaused = !prevPaused;

    setConversations((prev) =>
      prev.map((c) =>
        c.id === targetConvId ? { ...c, ai_paused: nextPaused } : c
      )
    );
    setNotice(
      nextPaused ? "AI paused for this thread." : "AI resumed for this thread."
    );

    try {
      const res = await fetch(`/api/inbox/${targetConvId}/pause`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ aiPaused: nextPaused }),
      });
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) throw new Error(data.error || "Failed to toggle AI pause.");
    } catch (err) {
      setConversations((prev) =>
        prev.map((c) =>
          c.id === targetConvId ? { ...c, ai_paused: prevPaused } : c
        )
      );
      if (selectedIdRef.current === targetConvId) {
        setNotice(null);
        setError(err instanceof Error ? err.message : "Failed to update thread.");
      }
    }
  };

  // Optimistic Draft Approve / Dismiss
  const handleDraftAction = async (
    msg: InboxMessage,
    action: "approve" | "dismiss",
    editedText?: string
  ) => {
    if (!selected) return;
    const targetConvId = selected.id;
    setError(null);
    setNotice(null);
    setSending(true);
    const trimmedEdit = editedText?.trim() || "";

    // Optimistically reflect state using latest cached list for targetConvId.
    const optimisticMsg: InboxMessage = {
      ...msg,
      body: trimmedEdit || msg.body,
      delivery_state: action === "approve" ? "sent" : "blocked",
    };
    const patchThread = (list: InboxMessage[], replacement: InboxMessage) =>
      list.some((m) => m.id === msg.id)
        ? list.map((m) => (m.id === msg.id ? replacement : m))
        : [...list, replacement];

    const optCached = patchThread(
      messagesCacheRef.current.get(targetConvId) ?? messages,
      optimisticMsg
    );
    messagesCacheRef.current.set(targetConvId, optCached);
    if (selectedIdRef.current === targetConvId) {
      setMessages(optCached);
    }
    setDraftCounts((prev) => ({
      ...prev,
      [targetConvId]: Math.max(0, (prev[targetConvId] ?? 0) - 1),
    }));
    pendingDraftTransitionsRef.current.add(msg.id);
    setEditingDraftId(null);
    setEditedDraftText("");

    try {
      const res = await fetch(
        `/api/inbox/${targetConvId}/drafts/${msg.id}`,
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
      const synced = patchThread(
        messagesCacheRef.current.get(targetConvId) ?? [],
        data.message
      );
      messagesCacheRef.current.set(targetConvId, synced);
      if (selectedIdRef.current === targetConvId) {
        setMessages(synced);
        setNotice(
          action === "approve"
            ? "Draft delivered to Instagram."
            : "Draft dismissed."
        );
      }
    } catch (err) {
      const reverted = patchThread(
        messagesCacheRef.current.get(targetConvId) ?? [],
        msg
      );
      messagesCacheRef.current.set(targetConvId, reverted);
      if (selectedIdRef.current === targetConvId) {
        setMessages(reverted);
        setError(err instanceof Error ? err.message : "Action failed.");
      }
      setDraftCounts((prev) => ({
        ...prev,
        [targetConvId]: (prev[targetConvId] ?? 0) + 1,
      }));
      pendingDraftTransitionsRef.current.delete(msg.id);
    } finally {
      setSending(false);
    }
  };

  const handleMetaUpdate = async (
    patch: {
      isFavorite?: boolean;
      isCompleted?: boolean;
      reminderAt?: string | null;
      reminderNote?: string | null;
    },
    optimistic: Partial<InboxConversation>,
    successMsg: string
  ) => {
    if (!selected) return;
    const prevConv = selected;
    setError(null);
    setConversations((prev) =>
      prev.map((c) => (c.id === selected.id ? { ...c, ...optimistic } : c))
    );
    try {
      const res = await fetch(`/api/inbox/${selected.id}/meta`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(patch),
      });
      const json = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) throw new Error(json.error || "Failed to update conversation.");
      setNotice(successMsg);
    } catch (err) {
      setConversations((prev) =>
        prev.map((c) => (c.id === prevConv.id ? prevConv : c))
      );
      setError(err instanceof Error ? err.message : "Failed to update conversation.");
    }
  };

  const handleSaveReminder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selected || !reminderInput) return;
    const dt = new Date(reminderInput);
    if (Number.isNaN(dt.getTime())) {
      setError("Pick a valid reminder date and time.");
      return;
    }
    const iso = dt.toISOString();
    await handleMetaUpdate(
      { reminderAt: iso, reminderNote: reminderNoteInput.trim() || null },
      { reminder_at: iso, reminder_note: reminderNoteInput.trim() || null },
      "Follow-up reminder saved."
    );
    setReminderOpen(false);
    setReminderInput("");
    setReminderNoteInput("");
  };

  const handleCreateCanned = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!cannedTitle.trim() || !cannedShortcut.trim() || !cannedBody.trim()) return;
    setError(null);
    try {
      const res = await fetch("/api/inbox/canned", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: cannedTitle.trim(),
          shortcut: cannedShortcut.trim(),
          body: cannedBody.trim(),
        }),
      });
      const json = (await res.json().catch(() => ({}))) as {
        response?: InboxCannedResponse;
        error?: string;
      };
      if (!res.ok || !json.response) throw new Error(json.error || "Failed to save canned reply.");
      setCannedResponses((prev) => [json.response!, ...prev]);
      setCannedTitle("");
      setCannedShortcut("");
      setCannedBody("");
      setNotice(`Saved /${json.response.shortcut} canned reply.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save canned reply.");
    }
  };

  const handleDeleteCanned = async (id: string) => {
    const prev = cannedResponses;
    setCannedResponses((list) => list.filter((r) => r.id !== id));
    try {
      const res = await fetch(`/api/inbox/canned?id=${encodeURIComponent(id)}`, {
        method: "DELETE",
      });
      if (!res.ok) throw new Error("Failed to delete.");
    } catch {
      setCannedResponses(prev);
      setError("Could not delete canned response.");
    }
  };

  const handleCreateLabel = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = newLabelName.trim();
    if (!clean) return;
    setError(null);
    try {
      const res = await fetch("/api/inbox/labels", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: clean, color: "#1D4ED8" }),
      });
      const json = (await res.json().catch(() => ({}))) as {
        label?: InboxLabel;
        error?: string;
      };
      if (!res.ok || !json.label) throw new Error(json.error || "Failed to create label.");
      setLabels((prev) => [...prev, json.label!].sort((a, b) => a.name.localeCompare(b.name)));
      setNewLabelName("");
      if (selected) {
        await handleToggleLabel(selected.id, json.label.id, "add");
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to create label.");
    }
  };

  const handleToggleLabel = async (
    convId: string,
    labelId: string,
    action: "add" | "remove"
  ) => {
    setError(null);
    try {
      const res = await fetch("/api/inbox/labels", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ conversationId: convId, labelId, action }),
      });
      const json = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) throw new Error(json.error || "Failed to update label.");
      setLabelLinks((prev) => {
        if (action === "add") {
          return prev.some((l) => l.conversation_id === convId && l.label_id === labelId)
            ? prev
            : [...prev, { conversation_id: convId, label_id: labelId }];
        }
        return prev.filter((l) => !(l.conversation_id === convId && l.label_id === labelId));
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to update label.");
    }
  };

  // Optimistic Manual Reply OR Internal Note Save
  const handleManualReply = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = replyText.trim();
    if (!selected || !trimmed) return;

    if (noteMode) {
      const targetConvId = selected.id;
      setSending(true);
      setError(null);
      const stamp = new Date().toISOString().slice(0, 16).replace("T", " ");
      const line = `[Note ${stamp} UTC] ${trimmed}`;
      const nextNotes = matchedLead?.notes?.trim()
        ? `${matchedLead.notes.trim()}\n${line}`.slice(0, 2000)
        : line.slice(0, 2000);
      try {
        if (matchedLead) {
          const res = await fetch("/api/leads", {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ id: matchedLead.id, notes: nextNotes }),
          });
          const data = (await res.json().catch(() => ({}))) as {
            lead?: InboxLead;
            error?: string;
          };
          if (!res.ok || !data.lead) throw new Error(data.error || "Failed to save note.");
          setLeads((prev) =>
            prev.map((l) => (l.id === matchedLead.id ? data.lead! : l))
          );
        } else {
          const res = await fetch("/api/leads", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              igHandle: selected.participant_handle,
              intent: "warm",
              notes: nextNotes,
            }),
          });
          const data = (await res.json().catch(() => ({}))) as {
            lead?: InboxLead;
            error?: string;
          };
          if (!res.ok || !data.lead) throw new Error(data.error || "Failed to save note.");
          setLeads((prev) => [data.lead!, ...prev]);
        }
        if (selectedIdRef.current === targetConvId) {
          setReplyText("");
          setNoteMode(false);
          setNotice("Internal note saved to contact profile (not sent to Instagram).");
        }
      } catch (err) {
        if (selectedIdRef.current === targetConvId) {
          setError(err instanceof Error ? err.message : "Failed to save internal note.");
        }
      } finally {
        setSending(false);
      }
      return;
    }
    const targetConvId = selected.id;
    const prevConvSnapshot = selected;
    setError(null);
    setNotice(null);
    setSending(true);
    setReplyText("");

    const tempId =
      typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
        ? `temp-${crypto.randomUUID()}`
        : `temp-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    const optimistic: InboxMessage = {
      id: tempId,
      conversation_id: targetConvId,
      direction: "outbound",
      delivery_state: "queued",
      body: trimmed,
      is_ai_generated: false,
      is_echo: false,
      error_message: null,
      created_at: new Date().toISOString(),
    };

    const optCached = [
      ...(messagesCacheRef.current.get(targetConvId) ?? messages),
      optimistic,
    ];
    messagesCacheRef.current.set(targetConvId, optCached);
    if (selectedIdRef.current === targetConvId) {
      setMessages(optCached);
    }
    setConversations((prev) =>
      prev.map((c) =>
        c.id === targetConvId
          ? {
              ...c,
              ai_paused: true,
              unread_count: 0,
              last_message_preview: trimmed.slice(0, 120),
              updated_at: optimistic.created_at,
            }
          : c
      )
    );

    try {
      const res = await fetch(`/api/inbox/${targetConvId}/reply`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text: trimmed }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        message?: InboxMessage;
        error?: string;
      };
      if (!res.ok || !data.message) {
        throw new Error(data.error || "Failed to send reply.");
      }
      const withoutTemp = (
        messagesCacheRef.current.get(targetConvId) ?? []
      ).filter((m) => m.id !== tempId);
      const synced = withoutTemp.some((m) => m.id === data.message!.id)
        ? withoutTemp
        : [...withoutTemp, data.message!];
      messagesCacheRef.current.set(targetConvId, synced);
      if (selectedIdRef.current === targetConvId) {
        setMessages(synced);
        setNotice("Sent. AI paused so you have full control.");
      }
    } catch (err) {
      const rolledBack = (
        messagesCacheRef.current.get(targetConvId) ?? []
      ).filter((m) => m.id !== tempId);
      messagesCacheRef.current.set(targetConvId, rolledBack);
      setConversations((prev) =>
        prev.map((c) => (c.id === targetConvId ? prevConvSnapshot : c))
      );
      if (selectedIdRef.current === targetConvId) {
        setMessages(rolledBack);
        setReplyText((cur) => cur || trimmed);
        setError(err instanceof Error ? err.message : "Failed to send reply.");
      }
    } finally {
      setSending(false);
    }
  };

  const handleUpdateLeadIntent = async (intent: InboxLead["intent"]) => {
    if (!selected) return;
    setSavingLead(true);
    setError(null);
    const prevLeads = leads;
    try {
      if (matchedLead) {
        setLeads((prev) =>
          prev.map((l) => (l.id === matchedLead.id ? { ...l, intent } : l))
        );
        const res = await fetch("/api/leads", {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ id: matchedLead.id, intent }),
        });
        const data = (await res.json().catch(() => ({}))) as {
          lead?: InboxLead;
          error?: string;
        };
        if (!res.ok || !data.lead) throw new Error(data.error || "Update failed.");
        setLeads((prev) =>
          prev.map((l) => (l.id === matchedLead.id ? data.lead! : l))
        );
      } else {
        const res = await fetch("/api/leads", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            igHandle: selected.participant_handle,
            intent,
            notes: leadNoteDraft.trim(),
          }),
        });
        const data = (await res.json().catch(() => ({}))) as {
          lead?: InboxLead;
          error?: string;
        };
        if (!res.ok || !data.lead) throw new Error(data.error || "Create failed.");
        setLeads((prev) => [data.lead!, ...prev]);
      }
      setNotice(`Lead tagged as ${intent}.`);
    } catch (err) {
      setLeads(prevLeads);
      setError(err instanceof Error ? err.message : "Failed to update lead.");
    } finally {
      setSavingLead(false);
    }
  };

  const handleSaveLeadNote = async () => {
    if (!selected) return;
    setSavingLead(true);
    setError(null);
    try {
      if (matchedLead) {
        const res = await fetch("/api/leads", {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ id: matchedLead.id, notes: leadNoteDraft.trim() }),
        });
        const data = (await res.json().catch(() => ({}))) as {
          lead?: InboxLead;
          error?: string;
        };
        if (!res.ok || !data.lead) throw new Error(data.error || "Failed to save note.");
        setLeads((prev) =>
          prev.map((l) => (l.id === matchedLead.id ? data.lead! : l))
        );
      } else {
        const res = await fetch("/api/leads", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            igHandle: selected.participant_handle,
            intent: "warm",
            notes: leadNoteDraft.trim(),
          }),
        });
        const data = (await res.json().catch(() => ({}))) as {
          lead?: InboxLead;
          error?: string;
        };
        if (!res.ok || !data.lead) throw new Error(data.error || "Failed to save lead.");
        setLeads((prev) => [data.lead!, ...prev]);
      }
      setNotice("Lead note saved.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save note.");
    } finally {
      setSavingLead(false);
    }
  };

  const activePlaybook = selected?.playbook_id
    ? playbookMap.get(selected.playbook_id) ?? null
    : null;
  const visibleMessages = useMemo(
    () => messages.filter((m) => m.delivery_state !== "draft_pending"),
    [messages]
  );

  return (
    <div
      className={cn(
        "grid h-[calc(100vh-3.5rem)] grid-cols-1 bg-white lg:h-full",
        showInspector
          ? "lg:grid-cols-[312px_minmax(0,1fr)_280px]"
          : "lg:grid-cols-[312px_minmax(0,1fr)]"
      )}
    >
      {/* Pane 1 — Instagram Direct Thread List */}
      <aside className="flex min-h-0 flex-col border-b border-[#E4E7EC] bg-white lg:border-b-0 lg:border-r">
        <div className="px-4 pb-3 pt-4">
          <div className="flex items-center justify-between gap-2">
            <h1 className="font-display text-lg font-semibold tracking-[-0.025em] text-[#0B0D12]">
              Messages
            </h1>
            <span
              className={cn(
                "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-medium",
                realtimeLive
                  ? "border-[#DBEAFE] bg-[#EFF6FF] text-[#1D4ED8]"
                  : "border-[#EAECEF] bg-[#F8F9FA] text-[#525866]"
              )}
            >
              <span
                className={cn(
                  "h-1.5 w-1.5 rounded-full",
                  realtimeLive ? "bg-[#1D4ED8]" : "bg-[#98A2B3]"
                )}
              />
              {realtimeLive ? "Live" : "Syncing"}
            </span>
          </div>

          <div className="relative mt-3">
            <MagnifyingGlass className="pointer-events-none absolute left-3 top-2.5 h-3.5 w-3.5 text-[#667085]" />
            <input
              type="search"
              aria-label="Search conversations"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search Instagram DMs…"
              className="w-full rounded-full border border-transparent bg-[#F2F4F7] py-2 pl-9 pr-3.5 text-base text-[#0B0D12] placeholder:text-[#667085] focus:border-[#BFDBFE] focus:bg-white focus:outline-none sm:text-xs"
            />
          </div>

          <div className="mt-3 flex flex-wrap gap-1.5">
            {(
              [
                { key: "open", label: "Open" },
                { key: "drafts", label: `Drafts${totalDrafts ? ` (${totalDrafts})` : ""}` },
                { key: "favorites", label: "Favorites" },
                { key: "completed", label: "Done" },
                { key: "paused", label: "Paused" },
              ] as const
            ).map((tab) => (
              <button
                key={tab.key}
                type="button"
                onClick={() => setFilter(tab.key)}
                className={cn(
                  "rounded-full px-2.5 py-1 text-xs font-semibold transition-colors",
                  filter === tab.key
                    ? "bg-[#EFF6FF] text-[#1D4ED8]"
                    : "bg-[#F8F9FB] text-[#525866] hover:bg-[#F2F4F7] hover:text-[#0B0D12]"
                )}
              >
                {tab.label}
              </button>
            ))}
          </div>
          {labels.length > 0 && (
            <div className="mt-2 flex flex-wrap gap-1">
              {activeLabelFilter && (
                <button
                  type="button"
                  onClick={() => setActiveLabelFilter("")}
                  className="rounded-full bg-[#0B0D12] px-2 py-0.5 text-[10px] font-medium text-white"
                >
                  Clear label
                </button>
              )}
              {labels.map((lbl) => (
                <button
                  key={lbl.id}
                  type="button"
                  onClick={() =>
                    setActiveLabelFilter((prev) => (prev === lbl.id ? "" : lbl.id))
                  }
                  className={cn(
                    "rounded-full border px-2 py-0.5 text-[10px] font-semibold",
                    activeLabelFilter === lbl.id
                      ? "border-[#1D4ED8] bg-[#EFF6FF] text-[#1D4ED8]"
                      : "border-[#E4E7EC] bg-white text-[#525866]"
                  )}
                >
                  {lbl.name}
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="flex-1 overflow-y-auto px-2 pb-2">
          {filteredConversations.length === 0 ? (
            <div className="px-4 py-12 text-center text-xs text-[#667085]">
              No conversations match this filter yet.
            </div>
          ) : (
            <ul className="space-y-0.5">
              {filteredConversations.map((c) => {
                const active = c.id === selectedId;
                const draftCount = draftCounts[c.id] ?? 0;
                const hasHighlight = c.unread_count > 0 || draftCount > 0;
                return (
                  <li key={c.id}>
                    <button
                      type="button"
                      onClick={() => handleSelectThread(c.id)}
                      className={cn(
                        "flex w-full items-center gap-3 rounded-2xl px-3 py-2.5 text-left transition-colors",
                        active ? "bg-[#EFF6FF]" : "hover:bg-[#F8F9FB]"
                      )}
                    >
                      {/* Instagram-style story ring avatar */}
                      <span
                        className={cn(
                          "flex h-11 w-11 shrink-0 items-center justify-center rounded-full p-[2px]",
                          hasHighlight
                            ? "bg-gradient-to-tr from-[#1D4ED8] via-[#3B82F6] to-[#38BDF8]"
                            : "bg-[#E4E7EC]"
                        )}
                      >
                        <span
                          className={cn(
                            "flex h-full w-full items-center justify-center rounded-full border-2 border-white text-xs font-semibold",
                            active
                              ? "bg-[#1D4ED8] text-white"
                              : "bg-[#F8F9FB] text-[#0B0D12]"
                          )}
                        >
                          {getInitials(c.participant_handle)}
                        </span>
                      </span>

                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-2">
                          <span
                            className={cn(
                              "truncate text-sm text-[#0B0D12]",
                              c.unread_count > 0 ? "font-semibold" : "font-medium"
                            )}
                          >
                            @{c.participant_handle.replace(/^@/, "")}
                          </span>
                          {c.unread_count > 0 && (
                            <span className="h-2 w-2 shrink-0 rounded-full bg-[#1D4ED8]" />
                          )}
                        </div>
                        <p
                          className={cn(
                            "mt-0.5 truncate text-xs",
                            c.unread_count > 0
                              ? "font-medium text-[#0B0D12]"
                              : "text-[#667085]"
                          )}
                        >
                          {c.last_message_preview || "New conversation"}
                        </p>
                        <div className="mt-1 flex flex-wrap items-center gap-1.5">
                          {draftCount > 0 ? (
                            <span className="rounded-full bg-[#DBEAFE] px-2 py-0.5 text-[10px] font-semibold text-[#1D4ED8]">
                              {draftCount} draft ready
                            </span>
                          ) : null}
                          {c.ai_paused ? (
                            <span className="text-[10px] font-medium text-[#667085]">
                              AI paused
                            </span>
                          ) : (
                            <span className="text-[10px] font-medium text-[#1D4ED8]">
                              AI active
                            </span>
                          )}
                        </div>
                      </div>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </aside>

      {/* Pane 2 — Authentic Instagram Direct Conversation Stream */}
      <section className="flex min-h-0 flex-col bg-white">
        {!selected ? (
          <div className="flex flex-1 flex-col items-center justify-center p-8 text-center">
            <span className="flex h-16 w-16 items-center justify-center rounded-full border border-[#DBEAFE] bg-[#EFF6FF] text-[#1D4ED8]">
              <UserCircle className="h-9 w-9" weight="light" />
            </span>
            <p className="font-display mt-4 text-lg font-semibold text-[#0B0D12]">
              Your Instagram Direct messages
            </p>
            <p className="mt-1 max-w-xs text-sm text-[#667085]">
              Pick a thread on the left to review AI drafts or chat directly with your leads.
            </p>
          </div>
        ) : (
          <>
            {/* Instagram-style Thread Header */}
            <header className="flex shrink-0 flex-wrap items-center justify-between gap-3 border-b border-[#EFEFEF] bg-white px-5 py-3">
              <div className="flex items-center gap-3">
                <div className="relative">
                  <span className="flex h-10 w-10 items-center justify-center rounded-full bg-gradient-to-tr from-[#1D4ED8] via-[#3B82F6] to-[#38BDF8] p-[2px]">
                    <span className="flex h-full w-full items-center justify-center rounded-full border-2 border-white bg-[#EFF6FF] text-xs font-semibold text-[#1D4ED8]">
                      {getInitials(selected.participant_handle)}
                    </span>
                  </span>
                  {!windowInfo.expired && (
                    <span
                      aria-hidden="true"
                      className="absolute bottom-0 right-0 h-2.5 w-2.5 rounded-full border-2 border-white bg-[#1D4ED8]"
                    />
                  )}
                </div>
                <div>
                  <p className="text-sm font-semibold text-[#0B0D12]">
                    @{selected.participant_handle.replace(/^@/, "")}
                  </p>
                  <p className="flex items-center gap-1.5 text-[11px] text-[#667085]">
                    <Clock className="h-3 w-3" />
                    <span
                      suppressHydrationWarning
                      className={cn(
                        windowInfo.expired ? "font-medium text-[#525866]" : "text-[#1D4ED8]"
                      )}
                    >
                      {windowInfo.label}
                    </span>
                    {activePlaybook ? (
                      <>
                        <span>·</span>
                        <span>{activePlaybook.name}</span>
                      </>
                    ) : null}
                  </p>
                </div>
              </div>

              <div className="relative flex flex-wrap items-center gap-1.5">
                {selected.reminder_at && (
                  <span
                    suppressHydrationWarning
                    title={selected.reminder_note || "Scheduled reminder"}
                    className="inline-flex items-center gap-1 rounded-full border border-[#EAECEF] bg-[#F5F6F8] px-2.5 py-1 text-[11px] font-medium text-[#0B0D12]"
                  >
                    <Bell className="h-3 w-3" weight="fill" />
                    {selected.reminder_at.slice(5, 10)} · {formatUtcTime(selected.reminder_at)} UTC
                    <button
                      type="button"
                      aria-label="Clear reminder"
                      onClick={() =>
                        void handleMetaUpdate(
                          { reminderAt: null, reminderNote: null },
                          { reminder_at: null, reminder_note: null },
                          "Reminder cleared."
                        )
                      }
                      className="ml-0.5 rounded-full hover:text-red-700"
                    >
                      ×
                    </button>
                  </span>
                )}
                <button
                  type="button"
                  aria-label={selected.is_favorite ? "Remove from favorites" : "Favorite chat"}
                  aria-pressed={Boolean(selected.is_favorite)}
                  onClick={() =>
                    void handleMetaUpdate(
                      { isFavorite: !selected.is_favorite },
                      { is_favorite: !selected.is_favorite },
                      selected.is_favorite ? "Removed from favorites." : "Pinned to favorites."
                    )
                  }
                  className={cn(
                    "inline-flex h-8 w-8 items-center justify-center rounded-full border transition-colors",
                    selected.is_favorite
                      ? "border-[#1D4ED8] bg-[#EFF6FF] text-[#1D4ED8]"
                      : "border-[#EAECEF] text-[#525866] hover:bg-[#F2F4F7]"
                  )}
                >
                  <Star className="h-4 w-4" weight={selected.is_favorite ? "fill" : "regular"} />
                </button>
                <button
                  type="button"
                  aria-label="Set follow-up reminder"
                  aria-expanded={reminderOpen}
                  onClick={() => setReminderOpen((prev) => !prev)}
                  className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-[#E4E7EC] text-[#525866] hover:bg-[#F2F4F7]"
                >
                  <Bell className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  aria-label={selected.is_completed ? "Reopen chat" : "Mark chat as done"}
                  aria-pressed={Boolean(selected.is_completed)}
                  onClick={() =>
                    void handleMetaUpdate(
                      { isCompleted: !selected.is_completed },
                      { is_completed: !selected.is_completed },
                      selected.is_completed ? "Chat reopened." : "Marked as done."
                    )
                  }
                  className={cn(
                    "inline-flex h-8 w-8 items-center justify-center rounded-full border transition-colors",
                    selected.is_completed
                      ? "border-[#0B0D12] bg-[#0B0D12] text-white"
                      : "border-[#EAECEF] text-[#525866] hover:bg-[#F2F4F7] hover:text-[#0B0D12]"
                  )}
                >
                  <CheckCircle className="h-4 w-4" weight={selected.is_completed ? "fill" : "regular"} />
                </button>

                {reminderOpen && (
                  <form
                    onSubmit={handleSaveReminder}
                    className="absolute right-0 top-[calc(100%+8px)] z-40 w-64 space-y-2.5 rounded-2xl border border-[#E4E7EC] bg-white p-3.5 shadow-xl"
                  >
                    <p className="text-xs font-semibold text-[#0B0D12]">Follow-up reminder</p>
                    <input
                      type="datetime-local"
                      required
                      aria-label="Reminder date and time"
                      value={reminderInput}
                      onChange={(e) => setReminderInput(e.target.value)}
                      className="w-full rounded-xl border border-[#D0D5DD] px-2.5 py-1.5 text-base sm:text-xs"
                    />
                    <input
                      type="text"
                      aria-label="Reminder note"
                      value={reminderNoteInput}
                      onChange={(e) => setReminderNoteInput(e.target.value)}
                      placeholder="Short note (optional)"
                      className="w-full rounded-xl border border-[#D0D5DD] px-2.5 py-1.5 text-base sm:text-xs"
                    />
                    <div className="flex justify-end gap-1.5">
                      <button
                        type="button"
                        onClick={() => setReminderOpen(false)}
                        className="rounded-full px-3 py-1 text-[11px] text-[#525866]"
                      >
                        Cancel
                      </button>
                      <button
                        type="submit"
                        className="rounded-full bg-[#1D4ED8] px-3 py-1 text-[11px] font-semibold text-white"
                      >
                        Save
                      </button>
                    </div>
                  </form>
                )}

                <button
                  type="button"
                  onClick={handleTogglePause}
                  className={cn(
                    "inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-semibold transition-colors active:scale-[0.98]",
                    selected.ai_paused
                      ? "border-[#1D4ED8] bg-[#EFF6FF] text-[#1D4ED8] hover:bg-[#DBEAFE]"
                      : "border-[#E4E7EC] bg-[#F8F9FB] text-[#344054] hover:bg-[#F2F4F7]"
                  )}
                >
                  {selected.ai_paused ? (
                    <>
                      <Play className="h-3.5 w-3.5" weight="fill" />
                      Resume AI
                    </>
                  ) : (
                    <>
                      <Pause className="h-3.5 w-3.5" weight="fill" />
                      Pause AI
                    </>
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => setShowInspector((prev) => !prev)}
                  aria-label={showInspector ? "Hide lead details" : "Show lead details"}
                  className={cn(
                    "hidden h-8 w-8 items-center justify-center rounded-full border transition-colors lg:inline-flex",
                    showInspector
                      ? "border-[#DBEAFE] bg-[#EFF6FF] text-[#1D4ED8]"
                      : "border-[#E4E7EC] text-[#525866] hover:bg-[#F2F4F7]"
                  )}
                >
                  <Info className="h-4 w-4" weight={showInspector ? "fill" : "regular"} />
                </button>
              </div>
            </header>

            {/* Feedback Banner */}
            {(error || notice) && (
              <div className="shrink-0 px-5 pt-3">
                {error ? (
                  <div
                    role="alert"
                    className="flex items-center justify-between gap-2 rounded-2xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-700"
                  >
                    <span className="flex items-center gap-2">
                      <WarningCircle className="h-4 w-4 shrink-0" weight="fill" />
                      {error}
                    </span>
                    <button
                      type="button"
                      onClick={() => setError(null)}
                      aria-label="Dismiss error"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ) : notice ? (
                  <div
                    role="status"
                    className="flex items-center justify-between gap-2 rounded-2xl border border-[#DBEAFE] bg-[#EFF6FF] px-3.5 py-2.5 text-xs text-[#1E40AF]"
                  >
                    <span className="flex items-center gap-2">
                      <Check className="h-4 w-4 shrink-0" weight="bold" />
                      {notice}
                    </span>
                    <button
                      type="button"
                      onClick={() => setNotice(null)}
                      aria-label="Dismiss notice"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ) : null}
              </div>
            )}

            {/* Authentic Instagram DM Message Stream */}
            <div className="flex-1 space-y-1.5 overflow-y-auto px-5 py-5">
              {loadingMsgs && visibleMessages.length === 0 ? (
                <div className="animate-pulse space-y-3 py-4">
                  <div className="h-11 w-2/3 rounded-[22px] bg-[#EFEFEF]" />
                  <div className="ml-auto h-11 w-1/2 rounded-[22px] bg-[#DBEAFE]" />
                </div>
              ) : visibleMessages.length === 0 ? (
                <p className="py-12 text-center text-xs text-[#667085]">
                  No messages synced for this thread yet.
                </p>
              ) : (
                visibleMessages.map((m, idx) => {
                  const isOutbound = m.direction === "outbound";
                  const prev = visibleMessages[idx - 1];
                  const next = visibleMessages[idx + 1];
                  const isLastInGroup = !next || next.direction !== m.direction;
                  const showMetaLine = isLastInGroup;
                  const isNewGroup = !prev || prev.direction !== m.direction;

                  return (
                    <div
                      key={m.id}
                      className={cn(
                        "flex flex-col",
                        isOutbound ? "items-end" : "items-start",
                        isNewGroup && idx > 0 ? "pt-3" : ""
                      )}
                    >
                      <div
                        className={cn(
                          "flex items-end gap-2",
                          isOutbound ? "justify-end" : "justify-start",
                          "w-full"
                        )}
                      >
                        {!isOutbound && (
                          <span className="h-7 w-7 shrink-0">
                            {isLastInGroup && (
                              <span className="flex h-7 w-7 items-center justify-center rounded-full bg-[#EFEFEF] text-[10px] font-semibold text-[#344054]">
                                {getInitials(selected.participant_handle)}
                              </span>
                            )}
                          </span>
                        )}

                        <div
                          className={cn(
                            "max-w-[74%] px-4 py-2.5 text-[0.9rem] leading-snug",
                            isOutbound
                              ? m.delivery_state === "failed"
                                ? "rounded-[22px] rounded-br-[6px] border border-red-200 bg-red-50 text-red-900"
                                : "rounded-[22px] rounded-br-[6px] bg-gradient-to-br from-[#2563EB] to-[#1D4ED8] text-white"
                              : "rounded-[22px] rounded-bl-[6px] bg-[#EFEFEF] text-[#0B0D12]"
                          )}
                        >
                          <p className="whitespace-pre-wrap break-words">
                            {m.body}
                          </p>
                        </div>
                      </div>

                      {showMetaLine && (
                        <span
                          suppressHydrationWarning
                          className={cn(
                            "mt-1 flex items-center gap-1.5 text-[11px] text-[#667085]",
                            isOutbound ? "pr-1" : "pl-10"
                          )}
                        >
                          {isOutbound ? (
                            m.is_ai_generated ? (
                              <span className="inline-flex items-center gap-1 font-medium text-[#1D4ED8]">
                                <Robot className="h-3 w-3" /> AI Closer
                              </span>
                            ) : (
                              <span>You</span>
                            )
                          ) : (
                            <span>@{selected.participant_handle.replace(/^@/, "")}</span>
                          )}
                          <span>·</span>
                          <span>{formatUtcTime(m.created_at)} UTC</span>
                          {m.delivery_state === "queued" ? <span>· Sending…</span> : null}
                          {m.delivery_state === "blocked" ? <span>· Dismissed</span> : null}
                        </span>
                      )}
                    </div>
                  );
                })
              )}

              {/* Elevated Cobalt-Ice AI Draft Approval Card */}
              {pendingDrafts.map((draft) => {
                const isEditing = editingDraftId === draft.id;
                const draftWindowMs = draft.is_comment_draft
                  ? META_PRIVATE_REPLY_WINDOW_MS
                  : META_REPLY_WINDOW_MS;
                const draftExpired =
                  nowMs !== null &&
                  nowMs - new Date(draft.created_at).getTime() >= draftWindowMs;

                return (
                  <div
                    key={draft.id}
                    className="mt-4 ml-auto max-w-[85%] rounded-[22px] border border-[#BFDBFE] bg-[#EFF6FF]/90 p-4 shadow-[0_6px_20px_rgba(29,78,216,0.08)]"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#1D4ED8]">
                        <Sparkle className="h-3.5 w-3.5" weight="fill" />
                        AI Draft ready · {draft.is_comment_draft ? "7d Comment Private Reply" : "24h DM"}
                      </span>
                      {draftExpired ? (
                        <span
                          suppressHydrationWarning
                          className="text-[11px] font-medium text-red-700"
                        >
                          Window expired
                        </span>
                      ) : null}
                    </div>

                    {isEditing ? (
                      <textarea
                        rows={3}
                        aria-label="Edit AI draft message"
                        value={editedDraftText}
                        onChange={(e) => setEditedDraftText(e.target.value)}
                        className="mt-2.5 w-full rounded-2xl border border-[#93C5FD] bg-white px-3.5 py-2.5 text-base text-[#0B0D12] focus:border-[#1D4ED8] focus:outline-none sm:text-sm"
                      />
                    ) : (
                      <p className="mt-2 whitespace-pre-wrap text-sm leading-relaxed text-[#0B0D12]">
                        {draft.body}
                      </p>
                    )}

                    <div className="mt-3 flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        disabled={
                          sending ||
                          draftExpired ||
                          (isEditing && !editedDraftText.trim())
                        }
                        onClick={() =>
                          handleDraftAction(
                            draft,
                            "approve",
                            isEditing ? editedDraftText : undefined
                          )
                        }
                        className="inline-flex items-center gap-1.5 rounded-full bg-[#1D4ED8] px-4 py-1.5 text-xs font-semibold text-white hover:bg-[#1E40AF] disabled:opacity-50"
                      >
                        <Check className="h-3.5 w-3.5" weight="bold" />
                        Approve &amp; Send
                      </button>

                      {isEditing ? (
                        <button
                          type="button"
                          onClick={() => {
                            setEditingDraftId(null);
                            setEditedDraftText("");
                          }}
                          className="rounded-full border border-[#D0D5DD] bg-white px-3.5 py-1.5 text-xs font-medium text-[#344054] hover:bg-[#F2F4F7]"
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
                          className="rounded-full border border-[#BFDBFE] bg-white px-3.5 py-1.5 text-xs font-medium text-[#1D4ED8] hover:bg-[#DBEAFE]/50"
                        >
                          Edit
                        </button>
                      )}

                      <button
                        type="button"
                        disabled={sending}
                        onClick={() => handleDraftAction(draft, "dismiss")}
                        className="rounded-full px-3 py-1.5 text-xs font-medium text-[#525866] hover:bg-white hover:text-red-700"
                      >
                        Dismiss
                      </button>
                    </div>
                  </div>
                );
              })}

              <div ref={bottomRef} />
            </div>

            {/* Popovers positioned OUTSIDE the DM composer <form> so Enter never sends to IG */}
            <div className="relative shrink-0 bg-white px-5 pb-4 pt-2">
              {emojiOpen && (
                <div className="absolute bottom-[calc(100%+4px)] left-5 z-40 grid grid-cols-6 gap-1 rounded-2xl border border-[#E4E7EC] bg-white p-2.5 shadow-xl">
                  {EMOJI_CHOICES.map((emoji) => (
                    <button
                      key={emoji}
                      type="button"
                      onClick={() => {
                        setReplyText((prev) => `${prev}${emoji}`);
                        setEmojiOpen(false);
                      }}
                      className="rounded-lg p-1.5 text-lg hover:bg-[#F2F4F7]"
                    >
                      {emoji}
                    </button>
                  ))}
                </div>
              )}

              {cannedOpen && (
                <form
                  onSubmit={(ev) => void handleCreateCanned(ev)}
                  className="absolute bottom-[calc(100%+4px)] left-5 z-40 w-80 space-y-2.5 rounded-2xl border border-[#E4E7EC] bg-white p-3.5 shadow-xl"
                >
                  <div className="flex items-center justify-between">
                    <p className="text-xs font-semibold text-[#0B0D12]">Canned replies</p>
                    <button
                      type="button"
                      aria-label="Close canned replies"
                      onClick={() => setCannedOpen(false)}
                    >
                      <X className="h-3.5 w-3.5 text-[#667085]" />
                    </button>
                  </div>
                  <div className="max-h-36 space-y-1 overflow-y-auto">
                    {cannedResponses.length === 0 ? (
                      <p className="py-2 text-[11px] text-[#667085]">
                        No saved snippets yet. Add one below.
                      </p>
                    ) : (
                      cannedResponses.map((cr) => (
                        <div
                          key={cr.id}
                          className="flex items-center justify-between gap-2 rounded-xl bg-[#F8F9FB] px-2.5 py-1.5 text-xs"
                        >
                          <button
                            type="button"
                            onClick={() => {
                              setReplyText(cr.body);
                              setCannedOpen(false);
                            }}
                            className="min-w-0 flex-1 text-left"
                          >
                            <span className="font-semibold text-[#1D4ED8]">/{cr.shortcut}</span>{" "}
                            <span className="truncate text-[#344054]">{cr.title}</span>
                          </button>
                          <button
                            type="button"
                            aria-label={`Delete /${cr.shortcut}`}
                            onClick={() => void handleDeleteCanned(cr.id)}
                            className="text-[#667085] hover:text-red-700"
                          >
                            <Trash className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      ))
                    )}
                  </div>
                  <div className="space-y-1.5 border-t border-[#F2F4F7] pt-2">
                    <div className="grid grid-cols-2 gap-1.5">
                      <input
                        type="text"
                        placeholder="Title"
                        value={cannedTitle}
                        onChange={(e) => setCannedTitle(e.target.value)}
                        className="rounded-lg border border-[#D0D5DD] px-2 py-1 text-base sm:text-xs"
                      />
                      <input
                        type="text"
                        placeholder="/shortcut"
                        value={cannedShortcut}
                        onChange={(e) => setCannedShortcut(e.target.value)}
                        className="rounded-lg border border-[#D0D5DD] px-2 py-1 text-base sm:text-xs"
                      />
                    </div>
                    <input
                      type="text"
                      placeholder="Reply text…"
                      value={cannedBody}
                      onChange={(e) => setCannedBody(e.target.value)}
                      className="w-full rounded-lg border border-[#D0D5DD] px-2 py-1 text-base sm:text-xs"
                    />
                    <button
                      type="submit"
                      className="w-full rounded-full bg-[#1D4ED8] py-1 text-[11px] font-semibold text-white"
                    >
                      Save snippet
                    </button>
                  </div>
                </form>
              )}

              <form onSubmit={handleManualReply}>
                {noteMode && (
                  <div className="mb-2 flex items-center justify-between rounded-xl border border-[#EAECEF] bg-[#F5F6F8] px-3 py-1.5 text-[11px] font-medium text-[#0B0D12]">
                    <span>Internal note — saved to contact profile, not sent to Instagram</span>
                    <button
                      type="button"
                      onClick={() => setNoteMode(false)}
                      className="font-semibold underline"
                    >
                      Switch to reply
                    </button>
                  </div>
                )}

                <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap gap-1.5">
                    {QUICK_REPLIES.map((qr) => (
                      <button
                        key={qr}
                        type="button"
                        onClick={() => {
                          setNoteMode(false);
                          setReplyText(qr);
                        }}
                        className="rounded-full border border-[#E4E7EC] bg-[#F8F9FB] px-3 py-1 text-[11px] font-medium text-[#475467] transition-colors hover:border-[#BFDBFE] hover:bg-[#EFF6FF] hover:text-[#1D4ED8]"
                      >
                        {qr}
                      </button>
                    ))}
                  </div>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      aria-label="Insert emoji"
                      aria-expanded={emojiOpen}
                      onClick={() => {
                        setCannedOpen(false);
                        setEmojiOpen((p) => !p);
                      }}
                      className="rounded-full border border-[#E4E7EC] p-1.5 text-[#525866] hover:bg-[#F2F4F7]"
                    >
                      <Smiley className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      aria-label="Canned replies"
                      aria-expanded={cannedOpen}
                      onClick={() => {
                        setEmojiOpen(false);
                        setCannedOpen((p) => !p);
                      }}
                      className="rounded-full border border-[#E4E7EC] p-1.5 text-[#525866] hover:bg-[#F2F4F7]"
                    >
                    <Lightning className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    aria-label="Toggle internal note mode"
                    aria-pressed={noteMode}
                    onClick={() => setNoteMode((p) => !p)}
                    className={cn(
                      "rounded-full border p-1.5 transition-colors",
                      noteMode
                        ? "border-[#0B0D12] bg-[#0B0D12] text-white"
                        : "border-[#EAECEF] text-[#525866] hover:bg-[#F2F4F7]"
                    )}
                  >
                    <NotePencil className="h-4 w-4" />
                  </button>
                </div>
              </div>

              <div
                className={cn(
                  "flex items-center gap-2 rounded-full border py-1.5 pl-4 pr-2 transition-colors",
                  noteMode
                    ? "border-[#0B0D12] bg-[#F8F9FA]"
                    : "border-[#D0D5DD] bg-white focus-within:border-[#1D4ED8]"
                )}
              >
                <textarea
                  rows={1}
                  aria-label={noteMode ? "Write an internal note" : "Write a manual reply"}
                  value={replyText}
                  onChange={(e) => setReplyText(e.target.value)}
                  onKeyDown={(e) => {
                    if (
                      e.key === "Enter" &&
                      !e.shiftKey &&
                      !e.nativeEvent.isComposing
                    ) {
                      e.preventDefault();
                      if (replyText.trim() && !sending) {
                        e.currentTarget.form?.requestSubmit();
                      }
                    }
                  }}
                  placeholder={
                    noteMode
                      ? "Write internal team note (not sent to Instagram)…"
                      : "Message… (sending auto-pauses AI)"
                  }
                  className="max-h-24 flex-1 resize-none bg-transparent py-1 text-base text-[#0B0D12] placeholder:text-[#667085] focus:outline-none sm:text-sm"
                />
                <button
                  type="submit"
                  disabled={sending || !replyText.trim()}
                  className={cn(
                    "inline-flex h-8 shrink-0 items-center gap-1 rounded-full px-4 text-xs font-semibold text-white transition-colors active:scale-[0.98] disabled:opacity-40",
                    noteMode
                      ? "bg-[#0B0D12] hover:bg-[#23272F]"
                      : "bg-[#1D4ED8] hover:bg-[#1E40AF]"
                  )}
                >
                  <PaperPlaneRight className="h-3.5 w-3.5" weight="fill" />
                  {noteMode ? "Save note" : "Send"}
                </button>
              </div>
              </form>
            </div>
          </>
        )}
      </section>

      {/* Pane 3 — Toggleable Contact & Lead Inspector (Profile & Labels | Channel History) */}
      {showInspector && (
        <aside className="hidden flex-col border-l border-[#EFEFEF] bg-white lg:flex">
          <div className="grid grid-cols-2 border-b border-[#EFEFEF] text-xs font-semibold">
            <button
              type="button"
              onClick={() => setInspectorTab("profile")}
              className={cn(
                "py-3.5 transition-colors",
                inspectorTab === "profile"
                  ? "border-b-2 border-[#1D4ED8] text-[#1D4ED8]"
                  : "text-[#525866] hover:text-[#0B0D12]"
              )}
            >
              Profile
            </button>
            <button
              type="button"
              onClick={() => setInspectorTab("history")}
              className={cn(
                "py-3.5 transition-colors",
                inspectorTab === "history"
                  ? "border-b-2 border-[#1D4ED8] text-[#1D4ED8]"
                  : "text-[#525866] hover:text-[#0B0D12]"
              )}
            >
              History
            </button>
          </div>
          {!selected ? (
            <div className="p-5 text-xs text-[#667085]">
              Select a thread to inspect lead details.
            </div>
          ) : inspectorTab === "history" ? (
            <div className="flex-1 space-y-4 overflow-y-auto p-4 text-xs">
              <div className="space-y-2 rounded-2xl border border-[#E4E7EC] bg-[#F8F9FB] p-3.5">
                <div className="flex items-center justify-between">
                  <span className="text-[#667085]">Inbound msgs</span>
                  <span className="font-semibold text-[#0B0D12] tabular-nums">
                    {messages.filter((m) => m.direction === "inbound").length}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-[#667085]">AI generated</span>
                  <span className="font-semibold text-[#1D4ED8] tabular-nums">
                    {messages.filter((m) => m.is_ai_generated).length}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-[#667085]">Matched Playbook</span>
                  <span className="truncate font-semibold text-[#0B0D12]">
                    {activePlaybook?.name ?? "None"}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-[#667085]">Meta 24h window</span>
                  <span suppressHydrationWarning className="font-semibold text-[#0B0D12]">
                    {windowInfo.label}
                  </span>
                </div>
              </div>
              <div className="space-y-2">
                <p className="font-semibold text-[#344054]">Channel timeline</p>
                {messages.slice(-8).reverse().map((m) => (
                  <div
                    key={m.id}
                    className="rounded-xl border border-[#F2F4F7] bg-white p-2.5 text-[11px]"
                  >
                    <p className="flex items-center justify-between font-medium text-[#0B0D12]">
                      <span>
                        {m.direction === "inbound"
                          ? "Follower message"
                          : m.is_ai_generated
                            ? "AI reply"
                            : "Manual reply"}
                      </span>
                      <span className="text-[10px] text-[#667085]">
                        {m.delivery_state}
                      </span>
                    </p>
                    <p className="mt-0.5 line-clamp-2 text-[#525866]">{m.body}</p>
                  </div>
                ))}
              </div>
            </div>
          ) : (
            <div className="flex-1 space-y-5 overflow-y-auto p-4 text-xs">
              <div className="flex items-center gap-3">
                <span className="flex h-11 w-11 items-center justify-center rounded-full bg-gradient-to-tr from-[#1D4ED8] via-[#3B82F6] to-[#38BDF8] p-[2px]">
                  <span className="flex h-full w-full items-center justify-center rounded-full border-2 border-white bg-[#EFF6FF] text-sm font-semibold text-[#1D4ED8]">
                    {getInitials(selected.participant_handle)}
                  </span>
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate font-semibold text-[#0B0D12]">
                    @{selected.participant_handle.replace(/^@/, "")}
                  </p>
                  <a
                    href={`https://instagram.com/${encodeURIComponent(
                      selected.participant_handle.replace(/^@/, "")
                    )}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-[11px] font-medium text-[#1D4ED8] hover:underline"
                  >
                    View profile
                    <ArrowSquareOut className="h-3 w-3" />
                  </a>
                </div>
              </div>

              {/* Conversation Labels */}
              <div className="space-y-2">
                <p className="flex items-center gap-1 text-xs font-semibold text-[#344054]">
                  <Tag className="h-3.5 w-3.5" />
                  Labels
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {(labelsByConvId.get(selected.id) ?? []).map((lbl) => (
                    <span
                      key={lbl.id}
                      className="inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-semibold"
                      style={{
                        backgroundColor: `${lbl.color}18`,
                        color: lbl.color,
                      }}
                    >
                      {lbl.name}
                      <button
                        type="button"
                        aria-label={`Remove label ${lbl.name}`}
                        onClick={() => void handleToggleLabel(selected.id, lbl.id, "remove")}
                      >
                        ×
                      </button>
                    </span>
                  ))}
                  {labels.some(
                    (lbl) =>
                      !(labelsByConvId.get(selected.id) ?? []).some((a) => a.id === lbl.id)
                  ) && (
                    <select
                      aria-label="Add label to conversation"
                      value=""
                      onChange={(e) => {
                        if (e.target.value) {
                          void handleToggleLabel(selected.id, e.target.value, "add");
                        }
                      }}
                      className="rounded-full border border-[#E4E7EC] bg-white px-2 py-0.5 text-base text-[#525866] sm:text-[11px]"
                    >
                      <option value="">+ Add</option>
                      {labels
                        .filter(
                          (lbl) =>
                            !(labelsByConvId.get(selected.id) ?? []).some(
                              (a) => a.id === lbl.id
                            )
                        )
                        .map((lbl) => (
                          <option key={lbl.id} value={lbl.id}>
                            {lbl.name}
                          </option>
                        ))}
                    </select>
                  )}
                </div>
                <form onSubmit={handleCreateLabel} className="flex gap-1.5">
                  <input
                    type="text"
                    placeholder="New label…"
                    value={newLabelName}
                    onChange={(e) => setNewLabelName(e.target.value)}
                    className="min-w-0 flex-1 rounded-full border border-[#D0D5DD] px-2.5 py-1 text-base sm:text-[11px]"
                  />
                  <button
                    type="submit"
                    className="rounded-full border border-[#DBEAFE] bg-[#EFF6FF] px-2.5 py-1 text-[11px] font-semibold text-[#1D4ED8]"
                  >
                    Add
                  </button>
                </form>
              </div>

              <div className="space-y-1.5 rounded-2xl border border-[#E4E7EC] bg-[#F8F9FB] p-3.5">
                <p className="flex items-center gap-1.5 text-[11px] font-medium text-[#525866]">
                  <EnvelopeSimple className="h-3.5 w-3.5" />
                  Captured email
                </p>
                <p className="break-all text-xs font-medium text-[#0B0D12]">
                  {matchedLead?.email || "Not captured yet"}
                </p>
              </div>

              <div>
                <p className="mb-2 text-xs font-semibold text-[#344054]">
                  Lead intent
                </p>
                <div className="grid grid-cols-3 gap-1.5">
                  {(["hot", "warm", "cold"] as const).map((tier) => {
                    const isActive = matchedLead?.intent === tier;
                    return (
                      <button
                        key={tier}
                        type="button"
                        disabled={savingLead}
                        onClick={() => handleUpdateLeadIntent(tier)}
                        className={cn(
                          "rounded-full border py-1.5 text-xs font-semibold capitalize transition-colors",
                          isActive
                            ? tier === "hot"
                              ? "border-[#0B0D12] bg-[#0B0D12] text-white"
                              : "border-[#BFDBFE] bg-[#EFF6FF] text-[#1D4ED8]"
                            : "border-[#E4E7EC] bg-white text-[#525866] hover:bg-[#F8F9FB]"
                        )}
                      >
                        {tier}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <label
                  htmlFor="lead-note"
                  className="mb-1.5 block text-xs font-semibold text-[#344054]"
                >
                  Notes
                </label>
                <textarea
                  id="lead-note"
                  rows={4}
                  value={leadNoteDraft}
                  onChange={(e) => setLeadNoteDraft(e.target.value)}
                  placeholder="Add qualification notes or follow-up plan…"
                  className="w-full rounded-2xl border border-[#D0D5DD] bg-[#F8F9FB] px-3 py-2 text-base text-[#0B0D12] placeholder:text-[#667085] focus:border-[#1D4ED8] focus:bg-white focus:outline-none sm:text-xs"
                />
                <button
                  type="button"
                  disabled={savingLead}
                  onClick={handleSaveLeadNote}
                  className="mt-2 w-full rounded-full border border-[#D0D5DD] bg-white py-2 text-xs font-semibold text-[#0B0D12] hover:bg-[#F8F9FB] disabled:opacity-50"
                >
                  {savingLead ? "Saving…" : "Save note"}
                </button>
              </div>

              <div className="space-y-2 border-t border-[#EFEFEF] pt-4">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-[#667085]">Automation</span>
                  <span className="font-medium text-[#0B0D12]">
                    {activePlaybook?.name ?? "None"}
                  </span>
                </div>
                <div className="flex items-center justify-between text-xs">
                  <span className="text-[#667085]">Reply window</span>
                  <span suppressHydrationWarning className="font-medium text-[#0B0D12]">
                    {windowInfo.label}
                  </span>
                </div>
                <Link
                  href="/dashboard/leads"
                  className="mt-2 block text-center text-xs font-semibold text-[#1D4ED8] hover:underline"
                >
                  Open in Leads CRM →
                </Link>
              </div>
            </div>
          )}
        </aside>
      )}
    </div>
  );
}
