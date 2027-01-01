"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  ChatCircleText,
  LinkSimple,
  PaperPlaneRight,
  PlayCircle,
  Plus,
  Sparkle,
  ThumbsDown,
  ThumbsUp,
  Trash,
  X,
} from "@phosphor-icons/react";
import { findUnfilledKnowledgePlaceholders } from "@inboxhog/shared/ai-guardrails";
import { confirmAction } from "@/components/ui/confirm-dialog";
import { DialogModal } from "@/components/ui/dialog-modal";
import { SlideOver } from "@/components/ui/slide-over";
import { StatusNotice } from "@/components/ui/status-notice";
import { ToggleSwitch } from "@/components/ui/toggle-switch";
import { cn } from "@/lib/utils";

export interface KnowledgeSourceRow {
  id: string;
  source_type: "text" | "faq" | "url";
  title: string;
  content: string;
  source_url: string | null;
  is_active: boolean;
  created_at: string;
}

export interface AiGoalItem {
  id: string;
  title: string;
  description: string;
  enabled: boolean;
}

export interface AiSkillsConfig {
  aiRepliesEnabled: boolean;
  aiCommentsEnabled: boolean;
  discloseAiAssistant: boolean;
  goals: AiGoalItem[];
}

interface PlaygroundTurn {
  id: string;
  role: "user" | "assistant";
  text: string;
  citedSource?: string | null;
  shouldPauseForHuman?: boolean;
  heldForReview?: boolean;
  liveModel?: boolean;
  fallbackReason?: "byo_key_error" | "no_key" | "provider_error" | "quota_exceeded";
  feedback?: "up" | "down";
}

const STARTER_KNOWLEDGE_PRESETS: Array<{
  id: string;
  sourceType: "faq" | "url" | "text";
  label: string;
  desc: string;
  title: string;
  sourceUrl?: string;
  content: string;
  icon: typeof Sparkle;
}> = [
  {
    id: "pricing-faq",
    sourceType: "faq",
    label: "Pricing & Plans FAQ",
    desc: "Answer common cost, refund, and plan questions accurately.",
    title: "Pricing & plans FAQ",
    content:
      "[Offer name] costs [price] and includes [what is included]. Refund policy: [refund or cancellation terms].",
    icon: ChatCircleText,
  },
  {
    id: "offer-link",
    sourceType: "url",
    label: "Offer / Booking Link",
    desc: "Store your approved checkout or discovery-call URL.",
    title: "Primary offer & booking link",
    sourceUrl: "",
    content:
      "Share this link only when a follower asks to [book a call / buy / claim the guide] for [offer name].",
    icon: LinkSimple,
  },
  {
    id: "brand-tone",
    sourceType: "text",
    label: "Brand Tone & Guardrails",
    desc: "Set reply length, voice rules, and handoff triggers.",
    title: "Brand tone & handoff rules",
    content:
      "Keep DM replies friendly, direct, and under 2 sentences. Never invent discounts or deadlines. Hand off custom agency or partnership inquiries to a human.",
    icon: Sparkle,
  },
];

export function InboxHogAiClient({
  initialSources,
  initialSkills,
  migrationRequired,
  isAdmin,
}: {
  initialSources: KnowledgeSourceRow[];
  initialSkills: AiSkillsConfig;
  migrationRequired: boolean;
  isAdmin: boolean;
}) {
  const [section, setSection] = useState<"knowledge" | "skills">("knowledge");
  const [sources, setSources] = useState<KnowledgeSourceRow[]>(initialSources);
  const [skills, setSkills] = useState<AiSkillsConfig>(initialSkills);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Add Source Modal
  const [addOpen, setAddOpen] = useState(false);
  const [sourceType, setSourceType] = useState<"faq" | "text" | "url">("faq");
  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");
  const [sourceUrl, setSourceUrl] = useState("");
  const [savingSource, setSavingSource] = useState(false);
  const [addError, setAddError] = useState<string | null>(null);

  // Playground Slide-Over
  const [playgroundOpen, setPlaygroundOpen] = useState(false);
  const [question, setQuestion] = useState("");
  const [testing, setTesting] = useState(false);
  const [turns, setTurns] = useState<PlaygroundTurn[]>([]);
  const abortRef = useRef<AbortController | null>(null);
  const turnSeqRef = useRef(0);

  useEffect(() => {
    if (!playgroundOpen) {
      abortRef.current?.abort();
      abortRef.current = null;
    }
    return () => abortRef.current?.abort();
  }, [playgroundOpen]);

  const unfilledPlaceholders = findUnfilledKnowledgePlaceholders({
    title,
    content,
    sourceUrl: sourceType === "url" ? sourceUrl : "",
  });

  const handleAddSource = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isAdmin) return;
    if (unfilledPlaceholders.length > 0) {
      setAddError(
        `Replace placeholder text before saving: ${unfilledPlaceholders.join(", ")}`
      );
      return;
    }
    setAddError(null);
    setError(null);
    setSavingSource(true);
    try {
      const res = await fetch("/api/ai/knowledge", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          sourceType,
          title: title.trim(),
          content: content.trim(),
          sourceUrl: sourceType === "url" ? sourceUrl.trim() : "",
        }),
      });
      const json = (await res.json().catch(() => ({}))) as {
        source?: KnowledgeSourceRow;
        error?: string;
      };
      if (!res.ok || !json.source) throw new Error(json.error || "Failed to add source.");
      setSources((prev) => [json.source!, ...prev]);
      setTitle("");
      setContent("");
      setSourceUrl("");
      setAddError(null);
      setAddOpen(false);
      setNotice(`Added "${json.source.title}".`);
    } catch (err) {
      setAddError(err instanceof Error ? err.message : "Failed to save source.");
    } finally {
      setSavingSource(false);
    }
  };

  const handleToggleSource = async (src: KnowledgeSourceRow) => {
    if (!isAdmin) return;
    const next = !src.is_active;
    setSources((prev) => prev.map((s) => (s.id === src.id ? { ...s, is_active: next } : s)));
    try {
      const res = await fetch("/api/ai/knowledge", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: src.id, isActive: next }),
      });
      if (!res.ok) throw new Error("Failed");
    } catch {
      setSources((prev) => prev.map((s) => (s.id === src.id ? { ...s, is_active: !next } : s)));
      setError("Could not update source.");
    }
  };

  const handleDeleteSource = async (src: KnowledgeSourceRow) => {
    if (!isAdmin) return;
    const confirmed = await confirmAction({
      title: `Remove "${src.title}"?`,
      description:
        "InboxHog AI will stop using this source when drafting replies.",
      confirmLabel: "Remove source",
    });
    if (!confirmed) return;
    const prev = sources;
    setSources((list) => list.filter((s) => s.id !== src.id));
    try {
      const res = await fetch(`/api/ai/knowledge?id=${encodeURIComponent(src.id)}`, {
        method: "DELETE",
      });
      if (!res.ok) throw new Error("Failed");
    } catch {
      setSources(prev);
      setError("Could not delete source.");
    }
  };

  const updateSkills = async (patch: Partial<AiSkillsConfig>) => {
    if (!isAdmin) return;
    const prevVals: Partial<AiSkillsConfig> = {};
    for (const k of Object.keys(patch) as Array<keyof AiSkillsConfig>) {
      (prevVals as Record<string, unknown>)[k] = skills[k];
    }
    setSkills((prev) => ({ ...prev, ...patch }));
    try {
      const res = await fetch("/api/ai/skills", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(patch),
      });
      if (!res.ok) throw new Error("Failed");
    } catch {
      setSkills((prev) => ({ ...prev, ...prevVals }));
      setError("Could not save AI setting.");
    }
  };

  const handleAskPlayground = async (e: React.FormEvent) => {
    e.preventDefault();
    const q = question.trim();
    if (!q || testing) return;
    setTesting(true);
    setQuestion("");
    const userTurnId = `u-${++turnSeqRef.current}`;
    setTurns((prev) => [...prev, { id: userTurnId, role: "user", text: q }]);

    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    try {
      const res = await fetch("/api/ai/playground", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ question: q }),
        signal: controller.signal,
      });
      const json = (await res.json().catch(() => ({}))) as {
        reply?: string;
        citedSource?: string | null;
        shouldPauseForHuman?: boolean;
        heldForReview?: boolean;
        liveModel?: boolean;
        fallbackReason?: "byo_key_error" | "no_key" | "provider_error" | "quota_exceeded";
        error?: string;
      };
      if (!res.ok) throw new Error(json.error || "Request failed.");
      setTurns((prev) => [
        ...prev,
        {
          id: `a-${++turnSeqRef.current}`,
          role: "assistant",
          text: json.reply || "No reply generated.",
          citedSource: json.citedSource ?? null,
          shouldPauseForHuman: Boolean(json.shouldPauseForHuman),
          heldForReview: Boolean(json.heldForReview),
          liveModel: json.liveModel,
          fallbackReason: json.fallbackReason,
        },
      ]);
    } catch (err) {
      if (err instanceof DOMException && err.name === "AbortError") return;
      setTurns((prev) => [
        ...prev,
        {
          id: `a-${++turnSeqRef.current}`,
          role: "assistant",
          text: err instanceof Error ? err.message : "Failed to test AI.",
        },
      ]);
    } finally {
      if (abortRef.current === controller) {
        abortRef.current = null;
        setTesting(false);
      }
    }
  };

  const activeCount = sources.filter((s) => s.is_active).length;

  return (
    <div className="space-y-5">
      {/* Calm Single-Row Header */}
      <header className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="font-display text-[clamp(1.6rem,2.4vw,2rem)] font-semibold tracking-[-0.03em] text-[#0B0D12]">
          InboxHog{" "}
          <span className="font-editorial-serif font-normal italic text-[#1D4ED8]">
            AI
          </span>
        </h1>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setPlaygroundOpen(true)}
            className="inline-flex h-9 items-center gap-1.5 rounded-full border border-[#EAECEF] bg-white px-4 text-xs font-medium text-[#0B0D12] hover:bg-[#F8F9FA]"
          >
            <PlayCircle className="h-3.5 w-3.5 text-[#1D4ED8]" weight="fill" />
            Test AI
          </button>
          {isAdmin && (
            <button
              type="button"
              onClick={() => setAddOpen(true)}
              className="inline-flex h-9 items-center gap-1.5 rounded-full bg-[#1D4ED8] px-4 text-xs font-semibold text-white hover:bg-[#1E40AF]"
            >
              <Plus className="h-3.5 w-3.5" weight="bold" />
              Add source
            </button>
          )}
        </div>
      </header>

      {(error || notice) && (
        <div
          role={error ? "alert" : "status"}
          className="flex items-center justify-between rounded-xl border border-[#EAECEF] bg-white px-4 py-2.5 text-xs"
        >
          <span className={error ? "text-[#B42318]" : "text-[#0B0D12]"}>
            {error ?? notice}
          </span>
          <button type="button" aria-label="Dismiss" onClick={() => { setError(null); setNotice(null); }}>
            <X className="h-3.5 w-3.5 text-[#8A94A6]" />
          </button>
        </div>
      )}

      {/* Quiet Segmented Tab Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex rounded-full border border-[#EAECEF] bg-white p-0.5 text-xs font-medium">
          <button
            type="button"
            onClick={() => setSection("knowledge")}
            className={cn(
              "rounded-full px-4 py-1.5 transition-all",
              section === "knowledge" ? "bg-[#0B0D12] text-white" : "text-[#525866]"
            )}
          >
            Knowledge ({activeCount}/{sources.length})
          </button>
          <button
            type="button"
            onClick={() => setSection("skills")}
            className={cn(
              "rounded-full px-4 py-1.5 transition-all",
              section === "skills" ? "bg-[#0B0D12] text-white" : "text-[#525866]"
            )}
          >
            Skills &amp; goals
          </button>
        </div>

        <Link
          href="/dashboard/settings?tab=developer"
          className="text-xs font-medium text-[#667085] transition-colors hover:text-[#1D4ED8]"
        >
          BYO AI key →
        </Link>
      </div>

      {/* Knowledge List */}
      {section === "knowledge" && (
        <div className="overflow-hidden rounded-[20px] border border-[#E4E7EC]/90 bg-white shadow-[0_12px_30px_-18px_rgba(11,13,18,0.1),0_1px_2px_rgba(11,13,18,0.03)]">
          {sources.length === 0 ? (
            <div className="px-6 py-10">
              <div className="text-center">
                <p className="font-display text-sm font-semibold text-[#0B0D12]">
                  Ground your AI in seconds
                </p>
                <p className="mx-auto mt-1 max-w-md text-xs text-[#667085]">
                  Pick a starter preset below to pre-fill your first source, or use <strong className="font-semibold text-[#0B0D12]">Add source</strong> above.
                </p>
              </div>
              <div className="mt-6 grid gap-3 sm:grid-cols-3">
                {STARTER_KNOWLEDGE_PRESETS.map((preset) => {
                  const Icon = preset.icon;
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      disabled={!isAdmin}
                      onClick={() => {
                        setSourceType(preset.sourceType);
                        setTitle(preset.title);
                        setSourceUrl(preset.sourceUrl ?? "");
                        setContent(preset.content);
                        setAddError(null);
                        setAddOpen(true);
                      }}
                      className="group flex flex-col items-start rounded-2xl border border-[#E4E7EC] bg-[#F8FAFC] p-4 text-left transition-all duration-150 hover:border-[#BFDBFE] hover:bg-white hover:shadow-[0_10px_24px_-12px_rgba(29,78,216,0.2)] active:scale-[0.98] disabled:cursor-default disabled:opacity-60"
                    >
                      <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#EFF6FF] text-[#1D4ED8] transition-colors group-hover:bg-[#1D4ED8] group-hover:text-white">
                        <Icon className="h-4 w-4" weight="fill" />
                      </span>
                      <span className="font-display mt-3 text-xs font-semibold text-[#0B0D12]">
                        {preset.label}
                      </span>
                      <span className="mt-1 text-[11px] leading-relaxed text-[#667085]">
                        {preset.desc}
                      </span>
                      <span className="mt-3 text-[11px] font-semibold text-[#1D4ED8]">
                        Use preset →
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          ) : (
            <ul className="divide-y divide-[#F2F4F7]">
              {sources.map((src) => (
                <li
                  key={src.id}
                  className="flex items-start justify-between gap-4 px-5 py-4 hover:bg-[#FAFAFB]"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <span className="font-display text-sm font-semibold text-[#0B0D12]">
                        {src.title}
                      </span>
                      <span className="rounded-full border border-[#EAECEF] bg-[#F8F9FA] px-2 py-0.5 text-[10.5px] font-medium capitalize text-[#525866]">
                        {src.source_type}
                      </span>
                    </div>
                    {src.source_url && (
                      <p className="mt-0.5 truncate text-[11px] text-[#1D4ED8]">
                        {src.source_url}
                      </p>
                    )}
                    {src.content && (
                      <p className="mt-1 line-clamp-2 text-xs text-[#667085]">
                        {src.content}
                      </p>
                    )}
                  </div>
                  <div className="flex shrink-0 items-center gap-3 pt-0.5">
                    <ToggleSwitch
                      size="sm"
                      checked={src.is_active}
                      disabled={!isAdmin}
                      ariaLabel={`Toggle ${src.title}`}
                      onChange={() => void handleToggleSource(src)}
                    />
                    {isAdmin && (
                      <button
                        type="button"
                        aria-label={`Delete ${src.title}`}
                        onClick={() => void handleDeleteSource(src)}
                        className="rounded-full p-1 text-[#8A94A6] hover:bg-[#F2F4F7] hover:text-[#B42318]"
                      >
                        <Trash className="h-4 w-4" />
                      </button>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      {/* Skills & Goals */}
      {section === "skills" && (
        <div className="space-y-4">
          <div className="divide-y divide-[#F2F4F7] overflow-hidden rounded-[20px] border border-[#E4E7EC]/90 bg-white shadow-[0_12px_30px_-18px_rgba(11,13,18,0.1),0_1px_2px_rgba(11,13,18,0.03)]">
            <div className="flex items-center justify-between gap-4 px-5 py-4">
              <div>
                <p className="font-display text-sm font-semibold text-[#0B0D12]">
                  AI DM replies
                </p>
                <p className="text-xs text-[#667085]">
                  Draft or reply inside Meta&apos;s 24h window using approved links only.
                </p>
              </div>
              <ToggleSwitch
                checked={skills.aiRepliesEnabled}
                disabled={!isAdmin}
                ariaLabel="Toggle AI DM replies"
                onChange={(val) => void updateSkills({ aiRepliesEnabled: val })}
              />
            </div>
            <div className="flex items-center justify-between gap-4 px-5 py-4">
              <div>
                <p className="font-display text-sm font-semibold text-[#0B0D12]">
                  AI comment replies
                </p>
                <p className="text-xs text-[#667085]">
                  Tailor public comment replies to follower questions.
                </p>
              </div>
              <ToggleSwitch
                checked={skills.aiCommentsEnabled}
                disabled={!isAdmin}
                ariaLabel="Toggle AI comment replies"
                onChange={(val) => void updateSkills({ aiCommentsEnabled: val })}
              />
            </div>
            <div className="flex items-center justify-between gap-4 px-5 py-4">
              <div>
                <p className="font-display text-sm font-semibold text-[#0B0D12]">
                  Disclose automated assistant in AI DMs
                </p>
                <p className="text-xs text-[#667085]">
                  Clearly identifies AI-generated replies as an automated assistant for Meta and regional transparency compliance.
                </p>
              </div>
              <ToggleSwitch
                checked={skills.discloseAiAssistant}
                disabled={!isAdmin}
                ariaLabel="Toggle automated assistant disclosure"
                onChange={(val) => void updateSkills({ discloseAiAssistant: val })}
              />
            </div>
          </div>

          <div className="grid gap-3.5 sm:grid-cols-3">
            {skills.goals.map((goal) => (
              <div
                key={goal.id}
                className="flex flex-col justify-between rounded-[20px] border border-[#E4E7EC]/90 bg-white p-5 shadow-[0_10px_24px_-16px_rgba(11,13,18,0.1)] transition-shadow hover:shadow-[0_14px_30px_-16px_rgba(29,78,216,0.14)]"
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <h3 className="font-display text-sm font-semibold text-[#0B0D12]">
                      {goal.title}
                    </h3>
                    <ToggleSwitch
                      size="sm"
                      checked={goal.enabled}
                      disabled={!isAdmin}
                      ariaLabel={`Toggle ${goal.title}`}
                      onChange={() =>
                        void updateSkills({
                          goals: skills.goals.map((g) =>
                            g.id === goal.id ? { ...g, enabled: !g.enabled } : g
                          ),
                        })
                      }
                    />
                  </div>
                  <p className="mt-2 text-xs leading-relaxed text-[#667085]">
                    {goal.description}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Add Source Modal */}
      <DialogModal
        open={addOpen}
        onClose={() => setAddOpen(false)}
        title="Add knowledge source"
        maxWidthClass="max-w-md"
      >
        <form onSubmit={handleAddSource} className="space-y-4">
          {addError && (
            <StatusNotice tone="error" message={addError} />
          )}
          <div className="grid grid-cols-3 rounded-full border border-[#EAECEF] bg-[#F5F6F8] p-0.5 text-xs font-medium">
            {(["faq", "text", "url"] as const).map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => setSourceType(t)}
                className={cn(
                  "rounded-full py-1.5 transition-all",
                  sourceType === t
                    ? "bg-white text-[#0B0D12] shadow-[0_1px_2px_rgba(11,13,18,0.08)]"
                    : "text-[#667085]"
                )}
              >
                {t === "faq" ? "FAQ" : t === "url" ? "URL" : "Brand text"}
              </button>
            ))}
          </div>

          <input
            type="text"
            required
            placeholder="Title (e.g. Refund policy)"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            className="w-full rounded-xl border border-[#EAECEF] bg-[#FAFAFB] px-3.5 py-2 text-base text-[#0B0D12] focus:border-[#1D4ED8] focus:bg-white focus:outline-none sm:text-xs"
          />

          {sourceType === "url" && (
            <div className="space-y-1">
              <input
                type="url"
                required
                placeholder="https://yourdomain.com/offer"
                value={sourceUrl}
                onChange={(e) => setSourceUrl(e.target.value)}
                className="w-full rounded-xl border border-[#EAECEF] bg-[#FAFAFB] px-3.5 py-2 text-base text-[#0B0D12] focus:border-[#1D4ED8] focus:bg-white focus:outline-none sm:text-xs"
              />
              <p className="text-[11px] text-[#667085]">
                Stored as reference link — paste key page facts below for Playground quotes.
              </p>
            </div>
          )}

          <textarea
            rows={4}
            placeholder="Write the exact answer or offer details…"
            value={content}
            onChange={(e) => setContent(e.target.value)}
            className="w-full rounded-xl border border-[#EAECEF] bg-[#FAFAFB] px-3.5 py-2 text-base text-[#0B0D12] focus:border-[#1D4ED8] focus:bg-white focus:outline-none sm:text-xs"
          />

          {unfilledPlaceholders.length > 0 && (
            <div
              role="status"
              className="rounded-xl border border-[#FCD34D] bg-[#FFFBEB] px-3.5 py-2 text-[11.5px] leading-relaxed text-[#92400E]"
            >
              Replace placeholder text before saving:{" "}
              <span className="font-medium">{unfilledPlaceholders.join(", ")}</span>
            </div>
          )}

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setAddOpen(false)}
              className="rounded-full px-4 py-2 text-xs font-medium text-[#525866]"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={savingSource || unfilledPlaceholders.length > 0}
              className="rounded-full bg-[#1D4ED8] px-5 py-2 text-xs font-semibold text-white hover:bg-[#1E40AF] disabled:opacity-45"
            >
              {savingSource ? "Saving…" : "Save source"}
            </button>
          </div>
        </form>
      </DialogModal>

      {/* Live AI Playground Slide-Over */}
      <SlideOver
        open={playgroundOpen}
        onClose={() => setPlaygroundOpen(false)}
        title="AI Playground"
        subtitle="Test replies against your active knowledge sources"
        widthClass="max-w-md"
        footer={
          <form onSubmit={handleAskPlayground} className="flex items-center gap-2">
            <input
              type="text"
              aria-label="Ask AI Playground"
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
              placeholder="Ask as a follower…"
              className="min-w-0 flex-1 rounded-full border border-[#EAECEF] bg-white px-4 py-2 text-base text-[#0B0D12] focus:border-[#1D4ED8] focus:outline-none sm:text-xs"
            />
            <button
              type="submit"
              disabled={testing || !question.trim()}
              className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full bg-[#1D4ED8] px-4 text-xs font-semibold text-white disabled:opacity-40"
            >
              <PaperPlaneRight className="h-3.5 w-3.5" weight="fill" />
              {testing ? "…" : "Ask"}
            </button>
          </form>
        }
      >
        <div aria-live="polite" className="space-y-3">
          {turns.length === 0 ? (
            <div className="py-16 text-center text-xs text-[#667085]">
              Try asking &ldquo;What is your pricing?&rdquo; or &ldquo;How do I get the guide?&rdquo;
            </div>
          ) : (
            turns.map((turn) => (
              <div
                key={turn.id}
                className={cn(
                  "flex flex-col",
                  turn.role === "user" ? "items-end" : "items-start"
                )}
              >
                <div
                  className={cn(
                    "max-w-[88%] rounded-[18px] px-4 py-2.5 text-xs leading-relaxed",
                    turn.role === "user"
                      ? "rounded-br-[5px] bg-[#1D4ED8] text-white"
                      : "rounded-bl-[5px] bg-[#F2F4F7] text-[#0B0D12]"
                  )}
                >
                  {turn.text}
                </div>
                {turn.role === "assistant" && (
                  <div className="mt-1 flex flex-wrap items-center gap-2 px-1 text-[10.5px] text-[#667085]">
                    {(turn.shouldPauseForHuman || turn.heldForReview) && (
                      <span className="rounded-full border border-[#FCD34D] bg-[#FFFBEB] px-2 py-0.5 font-medium text-[#92400E]">
                        Held for review · Not covered in sources
                      </span>
                    )}
                    {turn.liveModel === false && (
                      <span className="rounded-full border border-[#EAECEF] bg-[#F8F9FA] px-2 py-0.5 font-medium text-[#525866]">
                        {turn.fallbackReason === "quota_exceeded"
                          ? "Monthly AI quota reached · Preview"
                          : turn.fallbackReason === "byo_key_error"
                            ? "Preview excerpt · check BYO key"
                            : turn.fallbackReason === "provider_error"
                              ? "Preview excerpt · provider unavailable"
                              : "Preview excerpt · add AI key"}
                      </span>
                    )}
                    {turn.citedSource && <span>{turn.citedSource}</span>}
                    <button
                      type="button"
                      aria-label="Helpful"
                      onClick={() =>
                        setTurns((prev) =>
                          prev.map((t) => (t.id === turn.id ? { ...t, feedback: "up" } : t))
                        )
                      }
                      className={cn(turn.feedback === "up" && "text-[#1D4ED8]")}
                    >
                      <ThumbsUp className="h-3 w-3" weight={turn.feedback === "up" ? "fill" : "regular"} />
                    </button>
                    <button
                      type="button"
                      aria-label="Needs work"
                      onClick={() =>
                        setTurns((prev) =>
                          prev.map((t) => (t.id === turn.id ? { ...t, feedback: "down" } : t))
                        )
                      }
                      className={cn(turn.feedback === "down" && "text-[#0B0D12]")}
                    >
                      <ThumbsDown className="h-3 w-3" weight={turn.feedback === "down" ? "fill" : "regular"} />
                    </button>
                  </div>
                )}
              </div>
            ))
          )}
        </div>
      </SlideOver>
    </div>
  );
}
