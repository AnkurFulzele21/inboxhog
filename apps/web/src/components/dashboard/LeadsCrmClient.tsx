"use client";

import { useMemo, useState } from "react";
import { DownloadSimple, Plus, WarningCircle } from "@phosphor-icons/react";

export interface LeadRow {
  id: string;
  ig_handle: string;
  full_name: string | null;
  email: string | null;
  intent: "hot" | "warm" | "cold";
  notes: string;
  source_post_id: string | null;
  created_at: string;
}

const INTENT_STYLE: Record<LeadRow["intent"], string> = {
  hot: "bg-red-500/15 text-red-300 border-red-500/30",
  warm: "bg-amber-500/15 text-amber-300 border-amber-500/30",
  cold: "bg-slate-500/15 text-slate-300 border-slate-500/30",
};

export function LeadsCrmClient({ initialLeads }: { initialLeads: LeadRow[] }) {
  const [leads, setLeads] = useState<LeadRow[]>(initialLeads);
  const [intentFilter, setIntentFilter] = useState<"all" | LeadRow["intent"]>("all");
  const [search, setSearch] = useState("");
  const [showAdd, setShowAdd] = useState(false);
  const [newHandle, setNewHandle] = useState("");
  const [newName, setNewName] = useState("");
  const [newEmail, setNewEmail] = useState("");
  const [newIntent, setNewIntent] = useState<LeadRow["intent"]>("warm");
  const [newNotes, setNewNotes] = useState("");
  const [editingNoteId, setEditingNoteId] = useState<string | null>(null);
  const [noteDraft, setNoteDraft] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return leads.filter((l) => {
      if (intentFilter !== "all" && l.intent !== intentFilter) return false;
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
  }, [leads, intentFilter, search]);

  const handleAddLead = async (e: React.FormEvent) => {
    e.preventDefault();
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
      if (!res.ok || !data.lead) {
        throw new Error(data.error || "Failed to save lead.");
      }
      setLeads((prev) => {
        const exists = prev.some((l) => l.id === data.lead!.id);
        return exists
          ? prev.map((l) => (l.id === data.lead!.id ? data.lead! : l))
          : [data.lead!, ...prev];
      });
      setNewHandle("");
      setNewName("");
      setNewEmail("");
      setNewNotes("");
      setShowAdd(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save lead.");
    } finally {
      setSaving(false);
    }
  };

  const handleIntentChange = async (lead: LeadRow, intent: LeadRow["intent"]) => {
    setError(null);
    try {
      const res = await fetch("/api/leads", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: lead.id, intent }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        lead?: LeadRow;
        error?: string;
      };
      if (!res.ok || !data.lead) throw new Error(data.error || "Update failed.");
      setLeads((prev) => prev.map((l) => (l.id === lead.id ? data.lead! : l)));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to update intent.");
    }
  };

  const handleSaveNote = async (lead: LeadRow) => {
    setError(null);
    try {
      const res = await fetch("/api/leads", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: lead.id, notes: noteDraft }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        lead?: LeadRow;
        error?: string;
      };
      if (!res.ok || !data.lead) throw new Error(data.error || "Note update failed.");
      setLeads((prev) => prev.map((l) => (l.id === lead.id ? data.lead! : l)));
      setEditingNoteId(null);
      setNoteDraft("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save note.");
    }
  };

  const exportUrl = (format: "csv" | "json") => {
    const params = new URLSearchParams();
    params.set("format", format);
    if (intentFilter !== "all") params.set("intent", intentFilter);
    if (search.trim()) params.set("q", search.trim());
    return `/api/leads?${params.toString()}`;
  };

  return (
    <div className="space-y-5">
      {/* Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search @handle, name, email…"
            className="w-60 rounded-xl border border-white/10 bg-[#121620] px-3.5 py-2 text-xs text-white placeholder:text-[#64748B] focus:border-[#3B82F6] focus:outline-none"
          />
          <div className="flex rounded-xl border border-white/10 bg-[#121620] p-0.5 text-xs">
            {(["all", "hot", "warm", "cold"] as const).map((k) => (
              <button
                key={k}
                type="button"
                onClick={() => setIntentFilter(k)}
                className={`rounded-lg px-2.5 py-1.5 font-medium capitalize ${
                  intentFilter === k
                    ? "bg-[#1D4ED8] text-white"
                    : "text-[#94A3B8] hover:text-white"
                }`}
              >
                {k}
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <a
            href={exportUrl("csv")}
            className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-[#121620] px-3 py-2 text-xs font-medium text-[#CBD5E1] hover:bg-white/10"
          >
            <DownloadSimple className="h-4 w-4" />
            Export CSV
          </a>
          <a
            href={exportUrl("json")}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-[#121620] px-3 py-2 text-xs font-medium text-[#CBD5E1] hover:bg-white/10"
          >
            JSON
          </a>
          <button
            type="button"
            onClick={() => setShowAdd((v) => !v)}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#1D4ED8] px-3.5 py-2 text-xs font-medium text-white hover:bg-[#1E40AF]"
          >
            <Plus className="h-4 w-4" weight="bold" />
            Add Lead
          </button>
        </div>
      </div>

      {error ? (
        <div className="flex items-center gap-2 rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-2.5 text-xs text-red-200">
          <WarningCircle className="h-4 w-4 shrink-0 text-red-400" weight="fill" />
          {error}
        </div>
      ) : null}

      {showAdd ? (
        <form
          onSubmit={handleAddLead}
          className="grid gap-3 rounded-2xl border border-white/10 bg-[#121620] p-4 sm:grid-cols-5"
        >
          <input
            type="text"
            required
            placeholder="@handle"
            value={newHandle}
            onChange={(e) => setNewHandle(e.target.value)}
            className="rounded-xl border border-white/10 bg-[#0B0D12] px-3 py-2 text-xs text-white placeholder:text-[#64748B] focus:border-[#3B82F6] focus:outline-none"
          />
          <input
            type="text"
            placeholder="Full name"
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            className="rounded-xl border border-white/10 bg-[#0B0D12] px-3 py-2 text-xs text-white placeholder:text-[#64748B] focus:border-[#3B82F6] focus:outline-none"
          />
          <input
            type="email"
            placeholder="Email"
            value={newEmail}
            onChange={(e) => setNewEmail(e.target.value)}
            className="rounded-xl border border-white/10 bg-[#0B0D12] px-3 py-2 text-xs text-white placeholder:text-[#64748B] focus:border-[#3B82F6] focus:outline-none"
          />
          <select
            value={newIntent}
            onChange={(e) => setNewIntent(e.target.value as LeadRow["intent"])}
            className="rounded-xl border border-white/10 bg-[#0B0D12] px-3 py-2 text-xs text-white focus:border-[#3B82F6] focus:outline-none"
          >
            <option value="hot">Hot</option>
            <option value="warm">Warm</option>
            <option value="cold">Cold</option>
          </select>
          <input
            type="text"
            aria-label="Lead notes"
            placeholder="Notes (optional)"
            value={newNotes}
            onChange={(e) => setNewNotes(e.target.value)}
            className="rounded-xl border border-white/10 bg-[#0B0D12] px-3 py-2 text-xs text-white placeholder:text-[#64748B] focus:border-[#3B82F6] focus:outline-none sm:col-span-4"
          />
          <button
            type="submit"
            disabled={saving}
            className="rounded-xl bg-[#1D4ED8] px-3 py-2 text-xs font-medium text-white hover:bg-[#1E40AF] disabled:opacity-50"
          >
            {saving ? "Saving…" : "Save Lead"}
          </button>
        </form>
      ) : null}

      {/* Table */}
      <div className="overflow-x-auto rounded-2xl border border-white/10 bg-[#121620]">
        {filtered.length === 0 ? (
          <div className="p-10 text-center">
            <p className="text-sm font-medium text-white">No leads captured yet</p>
            <p className="mt-1 text-xs text-[#94A3B8]">
              Emails and high-intent DMs auto-upsert here once your Playbooks run.
            </p>
          </div>
        ) : (
          <table className="w-full min-w-[680px] text-left text-xs">
            <thead className="border-b border-white/10 bg-[#0F1219] font-mono text-[0.65rem] uppercase tracking-wider text-[#64748B]">
              <tr>
                <th className="px-4 py-3">Handle</th>
                <th className="px-4 py-3">Name</th>
                <th className="px-4 py-3">Email</th>
                <th className="px-4 py-3">Intent</th>
                <th className="px-4 py-3">Notes</th>
                <th className="px-4 py-3">Source</th>
                <th className="px-4 py-3">Captured</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {filtered.map((lead) => (
                <tr key={lead.id} className="hover:bg-white/[0.02]">
                  <td className="px-4 py-3 font-medium text-white">
                    @{lead.ig_handle}
                  </td>
                  <td className="px-4 py-3 text-[#CBD5E1]">
                    {lead.full_name || "—"}
                  </td>
                  <td className="px-4 py-3 font-mono text-[#93C5FD]">
                    {lead.email || "—"}
                  </td>
                  <td className="px-4 py-3">
                    <select
                      aria-label={`Intent for ${lead.ig_handle}`}
                      value={lead.intent}
                      onChange={(e) =>
                        handleIntentChange(
                          lead,
                          e.target.value as LeadRow["intent"]
                        )
                      }
                      className={`rounded-full border px-2 py-0.5 font-mono text-[0.65rem] uppercase focus:outline-none ${INTENT_STYLE[lead.intent]}`}
                    >
                      <option value="hot" className="bg-[#0B0D12] text-white">
                        hot
                      </option>
                      <option value="warm" className="bg-[#0B0D12] text-white">
                        warm
                      </option>
                      <option value="cold" className="bg-[#0B0D12] text-white">
                        cold
                      </option>
                    </select>
                  </td>
                  <td className="px-4 py-3 text-[#CBD5E1]">
                    {editingNoteId === lead.id ? (
                      <div className="flex items-center gap-1.5">
                        <input
                          type="text"
                          aria-label={`Edit notes for ${lead.ig_handle}`}
                          value={noteDraft}
                          onChange={(e) => setNoteDraft(e.target.value)}
                          className="w-40 rounded-lg border border-white/15 bg-[#0B0D12] px-2 py-1 text-xs text-white focus:border-[#3B82F6] focus:outline-none"
                        />
                        <button
                          type="button"
                          onClick={() => handleSaveNote(lead)}
                          className="rounded-lg bg-[#1D4ED8] px-2 py-1 text-[0.65rem] text-white"
                        >
                          Save
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => {
                          setEditingNoteId(lead.id);
                          setNoteDraft(lead.notes || "");
                        }}
                        className="max-w-[180px] truncate text-left text-[#94A3B8] hover:text-white"
                      >
                        {lead.notes || "+ Add note"}
                      </button>
                    )}
                  </td>
                  <td className="px-4 py-3 font-mono text-[0.68rem] text-[#64748B]">
                    {lead.source_post_id ? `Reel ${lead.source_post_id.slice(0, 6)}` : "DM / Manual"}
                  </td>
                  <td className="px-4 py-3 font-mono text-[#64748B]">
                    {new Date(lead.created_at).toLocaleDateString()}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
