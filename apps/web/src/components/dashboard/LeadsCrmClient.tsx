"use client";

import { useMemo, useState } from "react";
import {
  DownloadSimple,
  GitMerge,
  MagnifyingGlass,
  Plus,
  Tag,
  Trash,
  X,
} from "@phosphor-icons/react";
import { confirmAction } from "@/components/ui/confirm-dialog";
import { DialogModal } from "@/components/ui/dialog-modal";
import { SlideOver } from "@/components/ui/slide-over";
import { StatusNotice } from "@/components/ui/status-notice";
import { ToggleSwitch } from "@/components/ui/toggle-switch";
import { cn } from "@/lib/utils";

export interface LeadRow {
  id: string;
  ig_handle: string;
  full_name: string | null;
  email: string | null;
  intent: "hot" | "warm" | "cold";
  notes: string;
  source_post_id: string | null;
  status?: "subscribed" | "unsubscribed";
  automations_paused?: boolean;
  created_at: string;
}

export interface ContactTagRow {
  id: string;
  name: string;
  color: string;
}

export interface LeadTagLinkRow {
  lead_id: string;
  tag_id: string;
}

const LOCAL_DATE_FMT = new Intl.DateTimeFormat(undefined, {
  month: "short",
  day: "numeric",
});

function formatUtcDate(iso: string | null | undefined): string {
  if (!iso) return "—";
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? "—" : LOCAL_DATE_FMT.format(d);
}

function intentDot(intent: LeadRow["intent"]): string {
  if (intent === "hot") return "bg-[#0B0D12]";
  if (intent === "warm") return "bg-[#1D4ED8]";
  return "bg-[#CBD5E1]";
}

export function LeadsCrmClient({
  initialLeads,
  initialTags = [],
  initialTagLinks = [],
  migrationRequired = false,
}: {
  initialLeads: LeadRow[];
  initialTags?: ContactTagRow[];
  initialTagLinks?: LeadTagLinkRow[];
  migrationRequired?: boolean;
}) {
  const [leads, setLeads] = useState<LeadRow[]>(initialLeads);
  const [tags, setTags] = useState<ContactTagRow[]>(initialTags);
  const [tagLinks, setTagLinks] = useState<LeadTagLinkRow[]>(initialTagLinks);

  const [intentFilter, setIntentFilter] = useState<
    "all" | "email" | "unsubscribed" | "paused" | LeadRow["intent"]
  >("all");
  const [activeTagId, setActiveTagId] = useState("");
  const [search, setSearch] = useState("");

  // Selection & Bulk Actions
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [bulkTagId, setBulkTagId] = useState("");
  const [busyBulk, setBusyBulk] = useState(false);

  // Overlays (NO inline forms bloating the page!)
  const [addModalOpen, setAddModalOpen] = useState(false);
  const [tagModalOpen, setTagModalOpen] = useState(false);
  const [inspectLeadId, setInspectLeadId] = useState<string | null>(null);

  // Add Contact fields
  const [newHandle, setNewHandle] = useState("");
  const [newName, setNewName] = useState("");
  const [newEmail, setNewEmail] = useState("");
  const [newIntent, setNewIntent] = useState<LeadRow["intent"]>("warm");
  const [newNotes, setNewNotes] = useState("");
  const [saving, setSaving] = useState(false);

  // Tag fields (strict monochrome/cobalt)
  const [tagName, setTagName] = useState("");

  // Inspector note draft
  const [noteDraft, setNoteDraft] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [addError, setAddError] = useState<string | null>(null);
  const [tagError, setTagError] = useState<string | null>(null);
  const [inspectorError, setInspectorError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const tagsByLeadId = useMemo(() => {
    const tagMap = new Map(tags.map((t) => [t.id, t]));
    const out = new Map<string, ContactTagRow[]>();
    for (const link of tagLinks) {
      const t = tagMap.get(link.tag_id);
      if (!t) continue;
      const arr = out.get(link.lead_id) ?? [];
      arr.push(t);
      out.set(link.lead_id, arr);
    }
    return out;
  }, [tags, tagLinks]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return leads.filter((l) => {
      if (intentFilter === "email" && !l.email) return false;
      if (intentFilter === "unsubscribed" && l.status !== "unsubscribed") return false;
      if (intentFilter === "paused" && !l.automations_paused) return false;
      if (
        intentFilter !== "all" &&
        intentFilter !== "email" &&
        intentFilter !== "unsubscribed" &&
        intentFilter !== "paused" &&
        l.intent !== intentFilter
      ) {
        return false;
      }
      if (activeTagId) {
        const hasTag = (tagsByLeadId.get(l.id) ?? []).some((t) => t.id === activeTagId);
        if (!hasTag) return false;
      }
      if (
        q &&
        !l.ig_handle.toLowerCase().includes(q) &&
        !(l.full_name ?? "").toLowerCase().includes(q) &&
        !(l.email ?? "").toLowerCase().includes(q) &&
        !(l.notes ?? "").toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [leads, intentFilter, activeTagId, search, tagsByLeadId]);

  const inspectedLead = useMemo(
    () => leads.find((l) => l.id === inspectLeadId) ?? null,
    [leads, inspectLeadId]
  );

  const openInspector = (lead: LeadRow) => {
    setInspectLeadId(lead.id);
    setNoteDraft(lead.notes || "");
    setInspectorError(null);
  };

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const toggleSelectAll = () => {
    if (selectedIds.size === filtered.length && filtered.length > 0) {
      setSelectedIds(new Set());
    } else {
      setSelectedIds(new Set(filtered.map((l) => l.id)));
    }
  };

  const handleAddLead = async (e: React.FormEvent) => {
    e.preventDefault();
    setAddError(null);
    setError(null);
    setSaving(true);
    try {
      const res = await fetch("/api/leads", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          igHandle: newHandle,
          fullName: newName.trim() || null,
          email: newEmail.trim() || null,
          intent: newIntent,
          notes: newNotes.trim(),
        }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        lead?: LeadRow;
        error?: string;
      };
      if (!res.ok || !data.lead) throw new Error(data.error || "Failed to save contact.");
      setLeads((prev) => {
        const exists = prev.some((l) => l.id === data.lead!.id);
        return exists
          ? prev.map((l) => (l.id === data.lead!.id ? { ...l, ...data.lead! } : l))
          : [{ ...data.lead!, status: "subscribed", automations_paused: false }, ...prev];
      });
      setNewHandle("");
      setNewName("");
      setNewEmail("");
      setNewNotes("");
      setAddError(null);
      setAddModalOpen(false);
      setNotice(`Saved @${data.lead.ig_handle}.`);
    } catch (err) {
      setAddError(err instanceof Error ? err.message : "Failed to save contact.");
    } finally {
      setSaving(false);
    }
  };

  const handleCreateTag = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = tagName.trim();
    if (!clean) {
      setTagError("Enter a tag name.");
      return;
    }
    setTagError(null);
    setError(null);
    try {
      const res = await fetch("/api/contacts/tags", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: clean, color: "#1D4ED8" }),
      });
      const json = (await res.json().catch(() => ({}))) as {
        tag?: ContactTagRow;
        error?: string;
      };
      if (!res.ok || !json.tag) throw new Error(json.error || "Failed to create tag.");
      setTags((prev) => [...prev, json.tag!].sort((a, b) => a.name.localeCompare(b.name)));
      setTagName("");
      setTagError(null);
      setTagModalOpen(false);
      setNotice(`Created tag "${json.tag.name}".`);
    } catch (err) {
      setTagError(err instanceof Error ? err.message : "Failed to create tag.");
    }
  };

  const handleTagAssign = async (
    leadIds: string[],
    tagId: string,
    action: "add" | "remove"
  ): Promise<boolean> => {
    if (leadIds.length === 0 || !tagId) return false;
    setError(null);
    try {
      const res = await fetch("/api/contacts/tags", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ leadIds, tagId, action }),
      });
      const json = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) throw new Error(json.error || "Failed to update tag.");
      setTagLinks((prev) => {
        if (action === "add") {
          const existing = new Set(prev.map((p) => `${p.lead_id}:${p.tag_id}`));
          const additions: LeadTagLinkRow[] = [];
          for (const lid of leadIds) {
            const key = `${lid}:${tagId}`;
            if (!existing.has(key)) additions.push({ lead_id: lid, tag_id: tagId });
          }
          return [...prev, ...additions];
        }
        const idSet = new Set(leadIds);
        return prev.filter((p) => !(p.tag_id === tagId && idSet.has(p.lead_id)));
      });
      return true;
    } catch (err) {
      setError(err instanceof Error ? err.message : "Tag update failed.");
      return false;
    }
  };

  const patchLead = async (
    lead: LeadRow,
    patch: Record<string, unknown>,
    optimistic: Partial<LeadRow>
  ): Promise<boolean> => {
    setError(null);
    setInspectorError(null);
    const prevFields: Partial<LeadRow> = {};
    for (const k of Object.keys(optimistic) as Array<keyof LeadRow>) {
      (prevFields as Record<string, unknown>)[k] = lead[k];
    }
    setLeads((prev) => prev.map((l) => (l.id === lead.id ? { ...l, ...optimistic } : l)));
    try {
      const res = await fetch("/api/leads", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: lead.id, ...patch }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        lead?: LeadRow;
        error?: string;
      };
      if (!res.ok || !data.lead) throw new Error(data.error || "Update failed.");
      return true;
    } catch (err) {
      setLeads((prev) => prev.map((l) => (l.id === lead.id ? { ...l, ...prevFields } : l)));
      const msg = err instanceof Error ? err.message : "Failed to update contact.";
      setError(msg);
      if (inspectLeadId === lead.id) setInspectorError(msg);
      return false;
    }
  };

  const handleDeleteLead = async (lead: LeadRow) => {
    const confirmed = await confirmAction({
      title: `Delete @${lead.ig_handle}?`,
      description:
        "This permanently removes this contact and their saved notes from your workspace.",
      confirmLabel: "Delete contact",
    });
    if (!confirmed) return;
    setError(null);
    const prev = leads;
    setLeads((list) => list.filter((l) => l.id !== lead.id));
    if (inspectLeadId === lead.id) setInspectLeadId(null);
    setSelectedIds((s) => {
      const next = new Set(s);
      next.delete(lead.id);
      return next;
    });
    try {
      const res = await fetch(`/api/leads?id=${encodeURIComponent(lead.id)}`, {
        method: "DELETE",
      });
      if (!res.ok) throw new Error("Failed");
    } catch {
      setLeads(prev);
      setError("Could not delete contact.");
    }
  };

  const handleMergeSelected = async () => {
    const ids = Array.from(selectedIds);
    if (ids.length !== 2) return;
    const primary = leads.find((l) => l.id === ids[0]);
    const secondary = leads.find((l) => l.id === ids[1]);
    if (!primary || !secondary) return;
    const confirmed = await confirmAction({
      title: `Merge @${secondary.ig_handle} into @${primary.ig_handle}?`,
      description: `Tags, notes, and lead details will combine under @${primary.ig_handle}.`,
      confirmLabel: "Merge contacts",
      tone: "primary",
    });
    if (!confirmed) return;
    setBusyBulk(true);
    setError(null);
    try {
      const res = await fetch("/api/leads/merge", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ primaryId: primary.id, secondaryId: secondary.id }),
      });
      const json = (await res.json().catch(() => ({}))) as {
        lead?: LeadRow;
        removedId?: string;
        error?: string;
      };
      if (!res.ok || !json.lead || !json.removedId) {
        throw new Error(json.error || "Merge failed.");
      }
      setLeads((prev) =>
        prev
          .filter((l) => l.id !== json.removedId)
          .map((l) => (l.id === json.lead!.id ? { ...l, ...json.lead! } : l))
      );
      setTagLinks((prev) => {
        const seen = new Set<string>();
        const out: LeadTagLinkRow[] = [];
        for (const lk of prev) {
          const lead_id = lk.lead_id === json.removedId ? json.lead!.id : lk.lead_id;
          const key = `${lead_id}:${lk.tag_id}`;
          if (!seen.has(key)) {
            seen.add(key);
            out.push({ lead_id, tag_id: lk.tag_id });
          }
        }
        return out;
      });
      setSelectedIds(new Set());
      setNotice(`Merged into @${primary.ig_handle}.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Merge failed.");
    } finally {
      setBusyBulk(false);
    }
  };

  const handleBulkAction = async (
    action: "pause" | "unsubscribe" | "delete" | "tag"
  ) => {
    const ids = Array.from(selectedIds);
    if (ids.length === 0) return;
    setError(null);
    setBusyBulk(true);
    try {
      if (action === "tag") {
        if (!bulkTagId) return;
        const ok = await handleTagAssign(ids, bulkTagId, "add");
        if (ok) setNotice(`Tagged ${ids.length} contact(s).`);
      } else if (action === "delete") {
        const confirmed = await confirmAction({
          title: `Delete ${ids.length} contact${ids.length === 1 ? "" : "s"}?`,
          description:
            "Selected contacts and their notes will be permanently removed from your workspace.",
          confirmLabel: ids.length === 1 ? "Delete contact" : "Delete contacts",
        });
        if (!confirmed) return;
        const succeeded = new Set<string>();
        for (const id of ids) {
          const res = await fetch(`/api/leads?id=${encodeURIComponent(id)}`, {
            method: "DELETE",
          });
          if (!res.ok) {
            if (succeeded.size > 0) {
              setLeads((prev) => prev.filter((l) => !succeeded.has(l.id)));
              setSelectedIds((prev) => {
                const next = new Set(prev);
                for (const s of succeeded) next.delete(s);
                return next;
              });
            }
            throw new Error(`Deleted ${succeeded.size}/${ids.length} — one or more deletes failed.`);
          }
          succeeded.add(id);
        }
        setLeads((prev) => prev.filter((l) => !succeeded.has(l.id)));
        setSelectedIds(new Set());
        setNotice(`Deleted ${succeeded.size} contact(s).`);
      } else {
        const patch =
          action === "pause"
            ? { automationsPaused: true }
            : { status: "unsubscribed" };
        const succeeded = new Set<string>();
        for (const id of ids) {
          const res = await fetch("/api/leads", {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ id, ...patch }),
          });
          if (!res.ok) {
            if (succeeded.size > 0) {
              setLeads((prev) =>
                prev.map((l) =>
                  succeeded.has(l.id)
                    ? action === "pause"
                      ? { ...l, automations_paused: true }
                      : { ...l, status: "unsubscribed" }
                    : l
                )
              );
              setSelectedIds((prev) => {
                const next = new Set(prev);
                for (const s of succeeded) next.delete(s);
                return next;
              });
            }
            const j = (await res.json().catch(() => ({}))) as { error?: string };
            throw new Error(j.error || `Updated ${succeeded.size}/${ids.length} — bulk update failed.`);
          }
          succeeded.add(id);
        }
        setLeads((prev) =>
          prev.map((l) =>
            succeeded.has(l.id)
              ? action === "pause"
                ? { ...l, automations_paused: true }
                : { ...l, status: "unsubscribed" }
              : l
          )
        );
        setSelectedIds(new Set());
        setNotice(`Updated ${succeeded.size} contact(s).`);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Bulk action failed.");
    } finally {
      setBusyBulk(false);
    }
  };

  const exportUrl = (format: "csv" | "json") => {
    const sp = new URLSearchParams({ format });
    if (intentFilter === "hot" || intentFilter === "warm" || intentFilter === "cold") {
      sp.set("intent", intentFilter);
    } else if (intentFilter === "email") {
      sp.set("hasEmail", "true");
    } else if (intentFilter === "paused") {
      sp.set("paused", "true");
    } else if (intentFilter === "unsubscribed") {
      sp.set("status", "unsubscribed");
    }
    if (activeTagId) sp.set("tagId", activeTagId);
    const q = search.trim();
    if (q) sp.set("q", q);
    return `/api/leads?${sp.toString()}`;
  };

  return (
    <div className="space-y-4">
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

      {/* Single Minimal Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto">
          <div className="relative w-full sm:w-auto">
            <MagnifyingGlass className="pointer-events-none absolute left-3 top-2.5 h-3.5 w-3.5 text-[#8A94A6]" />
            <input
              type="search"
              aria-label="Search contacts"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search contacts…"
              className="h-9 w-full rounded-full border border-[#EAECEF] bg-white pl-8 pr-3 text-[16px] text-[#0B0D12] placeholder:text-[#8A94A6] focus:border-[#1D4ED8] focus:outline-none sm:w-52 sm:text-xs"
            />
          </div>

          <select
            aria-label="Filter contacts"
            value={intentFilter}
            onChange={(e) =>
              setIntentFilter(e.target.value as typeof intentFilter)
            }
            className="h-9 rounded-full border border-[#EAECEF] bg-white px-3 text-base text-[#344054] sm:text-xs"
          >
            <option value="all">All ({leads.length})</option>
            <option value="hot">Hot</option>
            <option value="warm">Warm</option>
            <option value="cold">Cold</option>
            <option value="email">Has email</option>
            <option value="paused">Paused</option>
            <option value="unsubscribed">Unsubscribed</option>
          </select>

          {tags.length > 0 && (
            <select
              aria-label="Filter by tag"
              value={activeTagId}
              onChange={(e) => setActiveTagId(e.target.value)}
              className="h-9 rounded-full border border-[#EAECEF] bg-white px-3 text-base text-[#344054] sm:text-xs"
            >
              <option value="">All tags</option>
              {tags.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name}
                </option>
              ))}
            </select>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setTagModalOpen(true)}
            className="inline-flex h-9 items-center gap-1.5 rounded-full border border-[#EAECEF] bg-white px-3.5 text-xs font-medium text-[#344054] hover:bg-[#F8F9FA]"
          >
            <Tag className="h-3.5 w-3.5" />
            Tag
          </button>
          <a
            href={exportUrl("csv")}
            className="inline-flex h-9 items-center gap-1.5 rounded-full border border-[#EAECEF] bg-white px-3.5 text-xs font-medium text-[#344054] hover:bg-[#F8F9FA]"
          >
            <DownloadSimple className="h-3.5 w-3.5" />
            Export
          </a>
          <button
            type="button"
            onClick={() => setAddModalOpen(true)}
            className="inline-flex h-9 items-center gap-1.5 rounded-full bg-[#1D4ED8] px-4 text-xs font-semibold text-white hover:bg-[#1E40AF]"
          >
            <Plus className="h-3.5 w-3.5" weight="bold" />
            Add contact
          </button>
        </div>
      </div>

      {/* Contextual Bulk Action Bar */}
      {selectedIds.size > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[#DBEAFE] bg-[#EFF6FF]/70 px-4 py-2 text-xs">
          <span className="font-semibold text-[#1D4ED8]">
            {selectedIds.size} selected
          </span>
          <div className="flex flex-wrap items-center gap-2">
            {tags.length > 0 && (
              <>
                <select
                  aria-label="Choose tag"
                  value={bulkTagId}
                  onChange={(e) => setBulkTagId(e.target.value)}
                  className="rounded-full border border-[#BFDBFE] bg-white px-2.5 py-1 text-base text-[#0B0D12] sm:text-xs"
                >
                  <option value="">Tag…</option>
                  {tags.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.name}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  disabled={busyBulk || !bulkTagId}
                  onClick={() => void handleBulkAction("tag")}
                  className="rounded-full border border-[#BFDBFE] bg-white px-3 py-1 font-medium text-[#1D4ED8] disabled:opacity-40"
                >
                  Apply
                </button>
              </>
            )}
            <button
              type="button"
              disabled={busyBulk}
              onClick={() => void handleBulkAction("pause")}
              className="rounded-full border border-[#EAECEF] bg-white px-3 py-1 font-medium text-[#344054]"
            >
              Pause
            </button>
            <button
              type="button"
              disabled={busyBulk}
              onClick={() => void handleBulkAction("unsubscribe")}
              className="rounded-full border border-[#EAECEF] bg-white px-3 py-1 font-medium text-[#344054]"
            >
              Unsubscribe
            </button>
            {selectedIds.size === 2 && (
              <button
                type="button"
                disabled={busyBulk}
                onClick={() => void handleMergeSelected()}
                className="inline-flex items-center gap-1 rounded-full bg-[#1D4ED8] px-3 py-1 font-semibold text-white"
              >
                <GitMerge className="h-3.5 w-3.5" />
                Merge
              </button>
            )}
            <button
              type="button"
              disabled={busyBulk}
              onClick={() => void handleBulkAction("delete")}
              className="rounded-full border border-[#EAECEF] bg-white px-3 py-1 font-medium text-[#B42318]"
            >
              Delete
            </button>
          </div>
        </div>
      )}

      {/* Calm Minimalist Data Table (Desktop) + Native Card List (Mobile) */}
      <div className="overflow-hidden rounded-2xl border border-[#EAECEF] bg-white">
        {/* Mobile Card List (zero horizontal scroll) */}
        <div className="divide-y divide-[#F2F4F7] md:hidden">
          {filtered.length === 0 ? (
            <p className="px-5 py-12 text-center text-xs text-[#667085]">
              {leads.length === 0 ? "No contacts yet." : "No matching contacts."}
            </p>
          ) : (
            filtered.map((lead) => {
              const assigned = tagsByLeadId.get(lead.id) ?? [];
              const isPaused = Boolean(lead.automations_paused);
              const isUnsub = lead.status === "unsubscribed";
              const stateLabel = isUnsub ? "Unsubscribed" : isPaused ? "Paused" : "Active";
              return (
                <div
                  key={lead.id}
                  onClick={() => openInspector(lead)}
                  className="flex cursor-pointer items-start gap-3 px-4 py-3.5 transition-colors active:bg-[#F8FAFC]"
                >
                  <input
                    type="checkbox"
                    aria-label={`Select @${lead.ig_handle}`}
                    checked={selectedIds.has(lead.id)}
                    onClick={(e) => e.stopPropagation()}
                    onChange={() => toggleSelect(lead.id)}
                    className="mt-1 h-4 w-4 shrink-0 accent-[#1D4ED8]"
                  />
                  <div className="min-w-0 flex-1 space-y-1.5">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold text-[#0B0D12]">
                          @{lead.ig_handle}
                        </p>
                        {lead.email && (
                          <p className="truncate text-xs text-[#667085]">{lead.email}</p>
                        )}
                      </div>
                      <span className="shrink-0 whitespace-nowrap rounded-full border border-[#EAECEF] bg-[#F8FAFC] px-2 py-0.5 text-[10.5px] font-medium text-[#475469]">
                        {stateLabel}
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="inline-flex items-center gap-1 font-medium capitalize text-[#344054]">
                          <span className={cn("h-1.5 w-1.5 rounded-full", intentDot(lead.intent))} />
                          {lead.intent}
                        </span>
                        {assigned.slice(0, 2).map((t) => (
                          <span
                            key={t.id}
                            className="rounded-full border border-[#EAECEF] bg-[#F8F9FA] px-2 py-0.5 text-[10px] font-medium text-[#344054]"
                          >
                            {t.name}
                          </span>
                        ))}
                      </div>
                      <span className="whitespace-nowrap text-[#667085] tabular-nums">
                        {formatUtcDate(lead.created_at)}
                      </span>
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Desktop Table */}
        <div className="hidden overflow-x-auto md:block">
          <table className="w-full min-w-[680px] text-left text-xs">
            <thead>
              <tr className="border-b border-[#EAECEF] bg-[#FAFAFB] font-medium text-[#667085]">
                <th className="w-10 px-4 py-3">
                  <input
                    type="checkbox"
                    aria-label="Select all contacts"
                    checked={filtered.length > 0 && selectedIds.size === filtered.length}
                    onChange={toggleSelectAll}
                    className="h-3.5 w-3.5 accent-[#1D4ED8]"
                  />
                </th>
                <th className="px-3 py-3">Contact</th>
                <th className="px-3 py-3">Tags</th>
                <th className="px-3 py-3">Intent</th>
                <th className="px-3 py-3">State</th>
                <th className="px-4 py-3 text-right">Captured</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F2F4F7]">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-5 py-16 text-center text-[#667085]">
                    {leads.length === 0 ? "No contacts yet." : "No matching contacts."}
                  </td>
                </tr>
              ) : (
                filtered.map((lead) => {
                  const assigned = tagsByLeadId.get(lead.id) ?? [];
                  const isPaused = Boolean(lead.automations_paused);
                  const isUnsub = lead.status === "unsubscribed";
                  return (
                    <tr
                      key={lead.id}
                      onClick={() => openInspector(lead)}
                      className="cursor-pointer transition-colors hover:bg-[#FAFAFB]"
                    >
                      <td
                        className="px-4 py-3"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <input
                          type="checkbox"
                          aria-label={`Select @${lead.ig_handle}`}
                          checked={selectedIds.has(lead.id)}
                          onChange={() => toggleSelect(lead.id)}
                          className="h-3.5 w-3.5 accent-[#1D4ED8]"
                        />
                      </td>
                      <td className="px-3 py-3">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            openInspector(lead);
                          }}
                          className="text-left focus:outline-none focus-visible:underline"
                        >
                          <p className="font-semibold text-[#0B0D12]">
                            @{lead.ig_handle}
                          </p>
                          {lead.email && (
                            <p className="text-[11px] text-[#667085]">{lead.email}</p>
                          )}
                        </button>
                      </td>
                      <td className="px-3 py-3">
                        <div className="flex flex-wrap gap-1">
                          {assigned.length === 0 ? (
                            <span className="text-[#98A2B3]">—</span>
                          ) : (
                            assigned.slice(0, 3).map((t) => (
                              <span
                                key={t.id}
                                className="rounded-full border border-[#EAECEF] bg-[#F8F9FA] px-2 py-0.5 text-[10.5px] font-medium text-[#344054]"
                              >
                                {t.name}
                              </span>
                            ))
                          )}
                        </div>
                      </td>
                      <td className="px-3 py-3">
                        <span className="inline-flex items-center gap-1.5 font-medium capitalize text-[#344054]">
                          <span className={cn("h-1.5 w-1.5 rounded-full", intentDot(lead.intent))} />
                          {lead.intent}
                        </span>
                      </td>
                      <td className="px-3 py-3 text-[#667085]">
                        {isUnsub
                          ? "Unsubscribed"
                          : isPaused
                            ? "Paused"
                            : "Active"}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-right text-[#667085] tabular-nums">
                        {formatUtcDate(lead.created_at)}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {leads.length >= 200 && (
        <p className="text-center text-xs text-[#667085]">
          Showing latest 200 contacts — search or export CSV for older records.
        </p>
      )}

      {/* Contact Inspector Slide-Over */}
      <SlideOver
        open={Boolean(inspectedLead)}
        onClose={() => setInspectLeadId(null)}
        title={inspectedLead ? `@${inspectedLead.ig_handle}` : "Contact"}
        subtitle={inspectedLead?.email || inspectedLead?.full_name || "Instagram contact"}
        widthClass="max-w-md"
        footer={
          inspectedLead ? (
            <div className="flex items-center justify-between">
              <button
                type="button"
                onClick={() => void handleDeleteLead(inspectedLead)}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-[#B42318] hover:underline"
              >
                <Trash className="h-3.5 w-3.5" />
                Delete contact
              </button>
              <button
                type="button"
                onClick={() => {
                  const trimmed = noteDraft.trim();
                  if (trimmed !== (inspectedLead.notes || "").trim()) {
                    void patchLead(
                      inspectedLead,
                      { notes: trimmed },
                      { notes: trimmed }
                    ).then((ok) => {
                      if (ok) setInspectLeadId(null);
                    });
                  } else {
                    setInspectLeadId(null);
                  }
                }}
                className="rounded-full bg-[#1D4ED8] px-5 py-2 text-xs font-semibold text-white hover:bg-[#1E40AF]"
              >
                Done
              </button>
            </div>
          ) : null
        }
      >
        {inspectedLead && (
          <div className="space-y-6 text-xs">
            {inspectorError && (
              <StatusNotice tone="error" message={inspectorError} />
            )}
            {/* Intent segmented control */}
            <div>
              <p className="mb-2 font-medium text-[#344054]">Intent</p>
              <div className="grid grid-cols-3 rounded-full border border-[#EAECEF] bg-[#F5F6F8] p-0.5 font-medium">
                {(["hot", "warm", "cold"] as const).map((tier) => (
                  <button
                    key={tier}
                    type="button"
                    onClick={() =>
                      void patchLead(
                        inspectedLead,
                        { intent: tier },
                        { intent: tier }
                      )
                    }
                    className={cn(
                      "rounded-full py-1.5 capitalize transition-all",
                      inspectedLead.intent === tier
                        ? "bg-white text-[#0B0D12] shadow-[0_1px_2px_rgba(11,13,18,0.08)]"
                        : "text-[#667085]"
                    )}
                  >
                    {tier}
                  </button>
                ))}
              </div>
            </div>

            {/* Clean Toggle Switches */}
            <div className="divide-y divide-[#F2F4F7] rounded-2xl border border-[#EAECEF] px-4">
              <div className="flex items-center justify-between py-3.5">
                <div>
                  <p className="font-medium text-[#0B0D12]">Automations paused</p>
                  <p className="text-[11px] text-[#667085]">Stop auto-DMs for this person</p>
                </div>
                <ToggleSwitch
                  checked={Boolean(inspectedLead.automations_paused)}
                  ariaLabel="Pause automations"
                  onChange={(val) =>
                    void patchLead(
                      inspectedLead,
                      { automationsPaused: val },
                      { automations_paused: val }
                    )
                  }
                />
              </div>
              <div className="flex items-center justify-between py-3.5">
                <div>
                  <p className="font-medium text-[#0B0D12]">Subscribed</p>
                  <p className="text-[11px] text-[#667085]">Allow automated replies</p>
                </div>
                <ToggleSwitch
                  checked={inspectedLead.status !== "unsubscribed"}
                  ariaLabel="Subscribed status"
                  onChange={(val) => {
                    const status = val ? "subscribed" : "unsubscribed";
                    void patchLead(inspectedLead, { status }, { status });
                  }}
                />
              </div>
            </div>

            {/* Tags */}
            <div className="space-y-2">
              <p className="font-medium text-[#344054]">Tags</p>
              <div className="flex flex-wrap gap-1.5">
                {(tagsByLeadId.get(inspectedLead.id) ?? []).map((t) => (
                  <span
                    key={t.id}
                    className="inline-flex items-center gap-1 rounded-full border border-[#EAECEF] bg-[#F8F9FA] px-2.5 py-1 text-[11px] font-medium text-[#0B0D12]"
                  >
                    {t.name}
                    <button
                      type="button"
                      aria-label={`Remove ${t.name}`}
                      onClick={() => void handleTagAssign([inspectedLead.id], t.id, "remove")}
                    >
                      ×
                    </button>
                  </span>
                ))}
                {tags.some(
                  (t) =>
                    !(tagsByLeadId.get(inspectedLead.id) ?? []).some((a) => a.id === t.id)
                ) && (
                  <select
                    aria-label="Add tag"
                    value=""
                    onChange={(e) => {
                      if (e.target.value) {
                        void handleTagAssign([inspectedLead.id], e.target.value, "add");
                      }
                    }}
                    className="rounded-full border border-[#EAECEF] bg-white px-2.5 py-1 text-base text-[#525866] sm:text-[11px]"
                  >
                    <option value="">+ Add tag</option>
                    {tags
                      .filter(
                        (t) =>
                          !(tagsByLeadId.get(inspectedLead.id) ?? []).some(
                            (a) => a.id === t.id
                          )
                      )
                      .map((t) => (
                        <option key={t.id} value={t.id}>
                          {t.name}
                        </option>
                      ))}
                  </select>
                )}
              </div>
            </div>

            {/* Notes */}
            <div>
              <label htmlFor="contact-drawer-notes" className="mb-1.5 block font-medium text-[#344054]">
                Notes
              </label>
              <textarea
                id="contact-drawer-notes"
                rows={4}
                value={noteDraft}
                onChange={(e) => setNoteDraft(e.target.value)}
                placeholder="Add context or follow-up plan…"
                className="w-full rounded-xl border border-[#EAECEF] bg-[#FAFAFB] px-3.5 py-2.5 text-base text-[#0B0D12] focus:border-[#1D4ED8] focus:bg-white focus:outline-none sm:text-xs"
              />
            </div>
          </div>
        )}
      </SlideOver>

      {/* Add Contact Dialog */}
      <DialogModal
        open={addModalOpen}
        onClose={() => {
          setAddError(null);
          setAddModalOpen(false);
        }}
        title="Add contact"
        maxWidthClass="max-w-sm"
      >
        <form onSubmit={handleAddLead} className="space-y-3">
          {addError && (
            <StatusNotice tone="error" message={addError} />
          )}
          <input
            type="text"
            required
            placeholder="@handle"
            value={newHandle}
            onChange={(e) => setNewHandle(e.target.value)}
            className="w-full rounded-xl border border-[#EAECEF] bg-[#FAFAFB] px-3.5 py-2 text-base text-[#0B0D12] sm:text-xs"
          />
          <input
            type="text"
            placeholder="Full name"
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            className="w-full rounded-xl border border-[#EAECEF] bg-[#FAFAFB] px-3.5 py-2 text-base text-[#0B0D12] sm:text-xs"
          />
          <input
            type="email"
            placeholder="Email address"
            value={newEmail}
            onChange={(e) => setNewEmail(e.target.value)}
            className="w-full rounded-xl border border-[#EAECEF] bg-[#FAFAFB] px-3.5 py-2 text-base text-[#0B0D12] sm:text-xs"
          />
          <select
            aria-label="Intent"
            value={newIntent}
            onChange={(e) => setNewIntent(e.target.value as LeadRow["intent"])}
            className="w-full rounded-xl border border-[#EAECEF] bg-[#FAFAFB] px-3 py-2 text-base text-[#0B0D12] sm:text-xs"
          >
            <option value="hot">Hot</option>
            <option value="warm">Warm</option>
            <option value="cold">Cold</option>
          </select>
          <textarea
            rows={2}
            placeholder="Notes (optional)"
            value={newNotes}
            onChange={(e) => setNewNotes(e.target.value)}
            className="w-full rounded-xl border border-[#EAECEF] bg-[#FAFAFB] px-3.5 py-2 text-base text-[#0B0D12] sm:text-xs"
          />
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setAddModalOpen(false)}
              className="rounded-full px-4 py-2 text-xs font-medium text-[#525866]"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="rounded-full bg-[#1D4ED8] px-5 py-2 text-xs font-semibold text-white"
            >
              {saving ? "Saving…" : "Save"}
            </button>
          </div>
        </form>
      </DialogModal>

      {/* New Tag Dialog */}
      <DialogModal
        open={tagModalOpen}
        onClose={() => {
          setTagError(null);
          setTagModalOpen(false);
        }}
        title="New tag"
        maxWidthClass="max-w-sm"
      >
        <form onSubmit={handleCreateTag} className="space-y-4">
          {tagError && (
            <StatusNotice tone="error" message={tagError} />
          )}
          <input
            type="text"
            autoFocus
            required
            aria-label="Tag name"
            value={tagName}
            onChange={(e) => setTagName(e.target.value)}
            placeholder="e.g. VIP, Launch waitlist"
            className="w-full rounded-xl border border-[#EAECEF] bg-[#FAFAFB] px-3.5 py-2.5 text-base text-[#0B0D12] sm:text-xs"
          />
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setTagModalOpen(false)}
              className="rounded-full px-4 py-2 text-xs font-medium text-[#525866]"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="rounded-full bg-[#1D4ED8] px-5 py-2 text-xs font-semibold text-white"
            >
              Create
            </button>
          </div>
        </form>
      </DialogModal>
    </div>
  );
}
