"use client";

import { useState } from "react";
import { Plus, Trash } from "@phosphor-icons/react";
import { SlideOver } from "@/components/ui/slide-over";
import { ToggleSwitch } from "@/components/ui/toggle-switch";
import type { StudioAccount } from "./SchedulePlaybookStudio";

export interface SequenceStep {
  id: string;
  delayHours: number;
  body: string;
}

export interface StudioSequence {
  id: string;
  social_account_id: string | null;
  name: string;
  is_active: boolean;
  steps: SequenceStep[];
  updated_at: string;
}

export function SequencesManagerTab({
  accounts,
  initialSequences,
  migrationRequired,
  drawerOpen,
  onDrawerOpenChange,
  onCountChange,
}: {
  accounts: StudioAccount[];
  initialSequences: StudioSequence[];
  migrationRequired: boolean;
  drawerOpen: boolean;
  onDrawerOpenChange: (open: boolean) => void;
  onCountChange?: (count: number) => void;
}) {
  const [sequences, setSequences] = useState<StudioSequence[]>(initialSequences);
  const [name, setName] = useState("");
  const [accountId, setAccountId] = useState(accounts[0]?.id ?? "");
  const [steps, setSteps] = useState<SequenceStep[]>([
    {
      id: "step-1",
      delayHours: 0,
      body: "Hey, thanks for grabbing the guide. Any questions so far?",
    },
    {
      id: "step-2",
      delayHours: 24,
      body: "Quick follow-up — want a quick walkthrough?",
    },
  ]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [drawerError, setDrawerError] = useState<string | null>(null);

  const defaultSteps = (): SequenceStep[] => [
    {
      id: "step-1",
      delayHours: 0,
      body: "Hey, thanks for grabbing the guide. Any questions so far?",
    },
    {
      id: "step-2",
      delayHours: 24,
      body: "Quick follow-up — want a quick walkthrough?",
    },
  ];

  const addStep = () => {
    setSteps((prev) => [
      ...prev,
      { id: `step-${Date.now()}-${prev.length}`, delayHours: 24, body: "" },
    ]);
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setDrawerError(null);
    setError(null);
    const cleanSteps = steps.filter((s) => s.body.trim().length > 0);
    if (!name.trim() || cleanSteps.length === 0) {
      setDrawerError("Add a name and at least one message step.");
      return;
    }
    setSaving(true);
    try {
      const res = await fetch("/api/automations/sequences", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: name.trim(),
          socialAccountId: accountId || null,
          isActive: false,
          steps: cleanSteps.map((s) => ({
            id: s.id,
            delayHours: Number(s.delayHours) || 0,
            body: s.body.trim(),
          })),
        }),
      });
      const json = (await res.json().catch(() => ({}))) as {
        sequence?: StudioSequence;
        error?: string;
      };
      if (!res.ok || !json.sequence) {
        throw new Error(json.error || "Failed to save sequence.");
      }
      setSequences((prev) => {
        const next = [json.sequence!, ...prev];
        onCountChange?.(next.length);
        return next;
      });
      setName("");
      setAccountId(accounts[0]?.id ?? "");
      setSteps(defaultSteps());
      setDrawerError(null);
      onDrawerOpenChange(false);
    } catch (err) {
      setDrawerError(err instanceof Error ? err.message : "Failed to save sequence.");
    } finally {
      setSaving(false);
    }
  };

  const handleToggle = async (seq: StudioSequence) => {
    const nextActive = !seq.is_active;
    setSequences((prev) =>
      prev.map((s) => (s.id === seq.id ? { ...s, is_active: nextActive } : s))
    );
    try {
      const res = await fetch("/api/automations/sequences", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: seq.id, isActive: nextActive }),
      });
      if (!res.ok) throw new Error("Failed");
    } catch {
      setSequences((prev) =>
        prev.map((s) => (s.id === seq.id ? { ...s, is_active: seq.is_active } : s))
      );
      setError("Could not update sequence.");
    }
  };

  const handleDelete = async (seq: StudioSequence) => {
    if (!window.confirm(`Delete "${seq.name}"?`)) return;
    setSequences((prev) => {
      const next = prev.filter((s) => s.id !== seq.id);
      onCountChange?.(next.length);
      return next;
    });
    try {
      const res = await fetch(
        `/api/automations/sequences?id=${encodeURIComponent(seq.id)}`,
        { method: "DELETE" }
      );
      if (!res.ok) throw new Error("Failed");
    } catch {
      setSequences((prev) => {
        if (prev.some((s) => s.id === seq.id)) return prev;
        const next = [seq, ...prev];
        onCountChange?.(next.length);
        return next;
      });
      setError("Could not delete sequence.");
    }
  };

  return (
    <div className="space-y-4">
      {migrationRequired && (
        <p className="rounded-xl border border-[#EAECEF] bg-white px-4 py-2.5 text-xs text-[#525866]">
          Apply <code>0005_company_saas_os.sql</code> in Supabase to save sequences.
        </p>
      )}
      {error && (
        <p role="alert" className="rounded-xl border border-[#EAECEF] bg-white px-4 py-2.5 text-xs text-[#B42318]">
          {error}
        </p>
      )}

      {/* Minimal List */}
      <div className="overflow-hidden rounded-2xl border border-[#EAECEF] bg-white">
        {sequences.length === 0 ? (
          <div className="flex flex-col items-center justify-center px-6 py-16 text-center">
            <p className="font-display text-sm font-semibold text-[#0B0D12]">
              No sequences yet
            </p>
            <p className="mt-1 text-xs text-[#667085]">
              Save timed follow-up DM blueprints (QStash dispatch coming next).
            </p>
            <button
              type="button"
              onClick={() => onDrawerOpenChange(true)}
              className="mt-4 inline-flex items-center gap-1.5 rounded-full bg-[#1D4ED8] px-4 py-2 text-xs font-semibold text-white hover:bg-[#1E40AF]"
            >
              <Plus className="h-3.5 w-3.5" weight="bold" />
              New sequence
            </button>
          </div>
        ) : (
          <ul className="divide-y divide-[#F2F4F7]">
            {sequences.map((seq) => (
              <li
                key={seq.id}
                className="flex items-center justify-between gap-4 px-5 py-4 transition-colors hover:bg-[#FAFAFB]"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <span
                      className={
                        seq.is_active
                          ? "h-1.5 w-1.5 rounded-full bg-[#1D4ED8]"
                          : "h-1.5 w-1.5 rounded-full bg-[#CBD5E1]"
                      }
                    />
                    <p className="truncate font-display text-sm font-semibold text-[#0B0D12]">
                      {seq.name}
                    </p>
                  </div>
                  <p className="mt-0.5 text-xs text-[#667085]">
                    {seq.steps.length} step{seq.steps.length === 1 ? "" : "s"} ·{" "}
                    {seq.steps[0]?.body.slice(0, 68) || "Blueprint"}
                  </p>
                </div>

                <div className="flex shrink-0 items-center gap-3">
                  <ToggleSwitch
                    size="sm"
                    checked={seq.is_active}
                    onChange={() => void handleToggle(seq)}
                    ariaLabel={`Toggle ${seq.name}`}
                  />
                  <button
                    type="button"
                    aria-label={`Delete ${seq.name}`}
                    onClick={() => void handleDelete(seq)}
                    className="rounded-full p-1.5 text-[#8A94A6] hover:bg-[#F2F4F7] hover:text-[#B42318]"
                  >
                    <Trash className="h-4 w-4" />
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>

      {/* Create Sequence Slide-Over */}
      <SlideOver
        open={drawerOpen}
        onClose={() => {
          setDrawerError(null);
          onDrawerOpenChange(false);
        }}
        title="New sequence"
        subtitle="Timed follow-up blueprint inside Meta's 24h window"
        footer={
          <div className="flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={() => {
                setDrawerError(null);
                onDrawerOpenChange(false);
              }}
              className="rounded-full px-4 py-2 text-xs font-medium text-[#525866] hover:bg-[#F2F4F7]"
            >
              Cancel
            </button>
            <button
              type="submit"
              form="seq-create-form"
              disabled={saving}
              className="rounded-full bg-[#1D4ED8] px-5 py-2 text-xs font-semibold text-white hover:bg-[#1E40AF] disabled:opacity-50"
            >
              {saving ? "Saving…" : "Save sequence"}
            </button>
          </div>
        }
      >
        <form id="seq-create-form" onSubmit={handleCreate} className="space-y-4">
          {drawerError && (
            <p
              role="alert"
              className="rounded-xl border border-[#FEE4E2] bg-[#FEF3F2] px-3.5 py-2.5 text-xs text-[#B42318]"
            >
              {drawerError}
            </p>
          )}
          <div>
            <label htmlFor="seq-name-input" className="block text-xs font-medium text-[#344054]">Name</label>
            <input
              id="seq-name-input"
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Post-guide nurture"
              className="mt-1.5 w-full rounded-xl border border-[#EAECEF] bg-[#FAFAFB] px-3.5 py-2 text-base text-[#0B0D12] focus:border-[#1D4ED8] focus:bg-white focus:outline-none sm:text-xs"
            />
          </div>

          {accounts.length > 0 && (
            <div>
              <label className="block text-xs font-medium text-[#344054]">
                Account
              </label>
              <select
                value={accountId}
                onChange={(e) => setAccountId(e.target.value)}
                className="mt-1.5 w-full rounded-xl border border-[#EAECEF] bg-[#FAFAFB] px-3 py-2 text-base text-[#0B0D12] sm:text-xs"
              >
                {accounts.map((a) => (
                  <option key={a.id} value={a.id}>
                    @{a.handle.replace(/^@+/, "")}
                  </option>
                ))}
              </select>
            </div>
          )}

          <div className="space-y-3 pt-1">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-[#344054]">Steps</span>
              <button
                type="button"
                onClick={addStep}
                className="inline-flex items-center gap-1 text-xs font-medium text-[#1D4ED8] hover:underline"
              >
                <Plus className="h-3 w-3" weight="bold" />
                Add step
              </button>
            </div>
            {steps.map((step, idx) => (
              <div
                key={step.id}
                className="space-y-2 rounded-xl border border-[#EAECEF] bg-[#FAFAFB] p-3.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-[#0B0D12]">
                    Step {idx + 1}
                  </span>
                  <div className="flex items-center gap-2">
                    <label className="flex items-center gap-1.5 text-[11px] text-[#667085]">
                      Delay
                      <input
                        type="number"
                        min={0}
                        max={720}
                        value={step.delayHours}
                        onChange={(e) =>
                          setSteps((prev) =>
                            prev.map((s) =>
                              s.id === step.id
                                ? { ...s, delayHours: Number(e.target.value) }
                                : s
                            )
                          )
                        }
                        className="w-16 rounded-lg border border-[#EAECEF] bg-white px-2 py-1 text-base text-[#0B0D12] sm:text-xs"
                      />
                      h
                    </label>
                    {steps.length > 1 && (
                      <button
                        type="button"
                        aria-label={`Remove step ${idx + 1}`}
                        onClick={() =>
                          setSteps((prev) => prev.filter((s) => s.id !== step.id))
                        }
                        className="text-[#8A94A6] hover:text-[#B42318]"
                      >
                        <Trash className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                </div>
                <textarea
                  rows={2}
                  value={step.body}
                  onChange={(e) =>
                    setSteps((prev) =>
                      prev.map((s) =>
                        s.id === step.id ? { ...s, body: e.target.value } : s
                      )
                    )
                  }
                  placeholder="Write follow-up message…"
                  className="w-full rounded-lg border border-[#EAECEF] bg-white px-3 py-1.5 text-base text-[#0B0D12] focus:border-[#1D4ED8] focus:outline-none sm:text-xs"
                />
              </div>
            ))}
          </div>
        </form>
      </SlideOver>
    </div>
  );
}
