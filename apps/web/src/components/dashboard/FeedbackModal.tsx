"use client";

import { useState } from "react";
import { CheckCircle, PaperPlaneRight } from "@phosphor-icons/react";
import { DialogModal } from "@/components/ui/dialog-modal";
import { StatusNotice } from "@/components/ui/status-notice";
import { cn } from "@/lib/utils";
import { notifyDashboard } from "./DashboardNotifications";

type FeedbackCategory = "setup" | "feature" | "bug" | "billing";

const CATEGORIES: Array<{ id: FeedbackCategory; label: string }> = [
  { id: "setup", label: "Setup help" },
  { id: "feature", label: "Feature idea" },
  { id: "bug", label: "Bug report" },
  { id: "billing", label: "Billing" },
];

export function FeedbackModal({
  open,
  onClose,
  currentPage = "/dashboard",
}: {
  open: boolean;
  onClose: () => void;
  currentPage?: string;
}) {
  const [category, setCategory] = useState<FeedbackCategory>("setup");
  const [message, setMessage] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const rawBooking = process.env.NEXT_PUBLIC_BOOKING_URL?.trim() || "";
  const bookingUrl = rawBooking.startsWith("https://")
    ? rawBooking
    : "mailto:support@inboxhog.com?subject=15-min%20InboxHog%20Setup%20Help";

  const handleClose = () => {
    setSubmitted(false);
    setError(null);
    onClose();
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (message.trim().length < 5) {
      setError("Write a quick note (at least 5 characters) so we can help.");
      return;
    }
    setError(null);
    setSubmitting(true);
    try {
      const res = await fetch("/api/feedback", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          category,
          message: message.trim(),
          page: currentPage,
        }),
      });
      const json = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) {
        throw new Error(json.error || "Could not send message.");
      }
      setSubmitted(true);
      setMessage("");
      notifyDashboard({
        message: "Sent straight to Ankur — expect a reply shortly.",
        tone: "success",
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not send message.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <DialogModal
      open={open}
      onClose={handleClose}
      title="Ask Ankur / Feedback"
      subtitle="Stuck on a Reel flow, spotted a bug, or want a feature? Message the founder directly."
      maxWidthClass="max-w-md"
    >
      {submitted ? (
        <div className="space-y-4 py-2 text-center">
          <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-[#EFF6FF] text-[#1D4ED8]">
            <CheckCircle className="h-6 w-6" weight="fill" />
          </span>
          <div>
            <p className="font-display text-base font-semibold text-[#0B0D12]">
              Message received
            </p>
            <p className="mt-1 text-xs leading-relaxed text-[#525866]">
              Thanks for reaching out! We&apos;ll follow up by email right away.
            </p>
          </div>
          <button
            type="button"
            onClick={handleClose}
            className="inline-flex h-9 items-center rounded-full bg-[#1D4ED8] px-5 text-xs font-semibold text-white hover:bg-[#1E40AF]"
          >
            Back to dashboard
          </button>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-4">
          {error && <StatusNotice tone="error" message={error} />}

          <div>
            <p className="mb-2 text-xs font-medium text-[#344054]">Topic</p>
            <div className="flex flex-wrap gap-1.5">
              {CATEGORIES.map((cat) => (
                <button
                  key={cat.id}
                  type="button"
                  aria-pressed={category === cat.id}
                  onClick={() => setCategory(cat.id)}
                  className={cn(
                    "rounded-full border px-3 py-1.5 text-xs font-medium transition-all active:scale-[0.97]",
                    category === cat.id
                      ? "border-[#1D4ED8] bg-[#EFF6FF] font-semibold text-[#1D4ED8]"
                      : "border-[#E4E7EC] bg-white text-[#475467] hover:bg-[#F8F9FB]"
                  )}
                >
                  {cat.label}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label
              htmlFor="feedback-message"
              className="block text-xs font-medium text-[#344054]"
            >
              Message
            </label>
            <textarea
              id="feedback-message"
              rows={4}
              required
              maxLength={2000}
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              placeholder="Tell us what you're trying to set up or what feels off…"
              className="mt-1.5 w-full rounded-xl border border-[#E4E7EC] bg-[#F8FAFC] px-3.5 py-2.5 text-base text-[#0B0D12] focus:border-[#1D4ED8] focus:bg-white focus:outline-none sm:text-xs"
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
            <a
              href={bookingUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="text-xs font-medium text-[#1D4ED8] hover:underline"
            >
              Book 15-min call →
            </a>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleClose}
                className="rounded-full px-3.5 py-2 text-xs font-medium text-[#525866] hover:text-[#0B0D12]"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="inline-flex h-9 items-center gap-1.5 rounded-full bg-[#1D4ED8] px-4.5 text-xs font-semibold text-white shadow-[0_6px_16px_-6px_rgba(29,78,216,0.45)] transition-all hover:bg-[#1E40AF] active:scale-[0.98] disabled:opacity-50"
              >
                <PaperPlaneRight className="h-3.5 w-3.5" weight="fill" />
                {submitting ? "Sending…" : "Send to Ankur"}
              </button>
            </div>
          </div>
        </form>
      )}
    </DialogModal>
  );
}
