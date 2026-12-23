"use client";

import { useState } from "react";
import { motion } from "motion/react";

/**
 * Illustrative flat vs. contact-tiered pricing comparison slider
 * mirroring Fruitful November's interactive horizontal bar section (`cd8804f9`).
 */
export function InteractiveSavingsCalculator() {
  const [contacts, setContacts] = useState(25000);

  const inboxHogPro = 79;
  // Illustrative tiered estimate for contact-based DM tools
  const tieredEstimate =
    contacts <= 5000
      ? 95
      : contacts <= 15000
        ? 145
        : contacts <= 25000
          ? 235
          : contacts <= 50000
            ? 395
            : 595;
  const maxVal = 620;

  const bars = [
    {
      name: "InboxHog Pro",
      badge: "Flat · Unlimited contacts",
      value: inboxHogPro,
      color: "#1D4ED8",
    },
    {
      name: "Typical Contact-Tiered Tool",
      badge: "Illustrative estimate",
      value: tieredEstimate,
      color: "#CBD5E1",
    },
  ];

  const annualDiff = Math.max(0, (tieredEstimate - inboxHogPro) * 12);

  return (
    <section id="compare" className="bg-transparent px-5 py-20 md:px-8 md:py-28">
      <div className="mx-auto grid max-w-5xl items-center gap-12 lg:grid-cols-12">
        <div className="lg:col-span-5">
          <h2 className="text-[clamp(2rem,3.8vw,2.75rem)] font-bold leading-[1.08] tracking-[-0.03em] text-[var(--color-text-primary)] [text-wrap:balance]">
            Keep more as your Reels go viral.
          </h2>
          <p className="mt-4 text-[0.96875rem] leading-[1.6] text-[var(--color-text-muted)]">
            Slide to see how flat pricing compares to contact-based billing as
            your audience grows.
          </p>

          <div className="mt-7 rounded-2xl border border-[var(--color-border-hairline)] bg-white p-5 shadow-[0_12px_32px_rgba(11,13,18,0.04)]">
            <div className="flex items-center justify-between gap-2">
              <label
                htmlFor="contacts-slider"
                className="text-sm font-medium text-[var(--color-text-primary)]"
              >
                Monthly Instagram contacts
              </label>
              <span className="font-mono text-base font-bold text-[var(--color-accent-text)] tabular-nums">
                {contacts.toLocaleString("en-US")}
              </span>
            </div>
            <input
              id="contacts-slider"
              type="range"
              min={5000}
              max={100000}
              step={5000}
              value={contacts}
              onChange={(e) => setContacts(Number(e.target.value))}
              className="mt-4 h-2 w-full cursor-pointer appearance-none rounded-full bg-[#CBD5E1] accent-[#1D4ED8]"
            />
            <div className="mt-2 flex justify-between font-mono text-[0.75rem] text-[var(--color-text-muted)] tabular-nums">
              <span>5k</span>
              <span>50k</span>
              <span>100k</span>
            </div>
          </div>

          <p className="mt-4 text-xs text-[var(--color-text-muted)]">
            Estimated annual difference:{" "}
            <span className="font-mono font-semibold text-[var(--color-text-primary)] tabular-nums">
              ${annualDiff.toLocaleString("en-US")}/yr
            </span>{" "}
            saved at {contacts.toLocaleString("en-US")} contacts (illustrative comparison).
          </p>
        </div>

        <div className="space-y-7 lg:col-span-7">
          {bars.map((bar) => {
            const pct = Math.max(12, Math.round((bar.value / maxVal) * 100));
            return (
              <div key={bar.name}>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <span className="text-sm font-bold text-[var(--color-text-primary)]">
                      {bar.name}
                    </span>
                    <span className="rounded-full bg-[var(--color-bg-subtle)] px-2.5 py-0.5 text-[0.75rem] font-medium text-[var(--color-text-muted)]">
                      {bar.badge}
                    </span>
                  </div>
                  <span className="font-mono text-lg font-bold text-[var(--color-text-primary)] tabular-nums">
                    ${bar.value}/mo
                  </span>
                </div>
                <div className="mt-2.5 h-3.5 w-full overflow-hidden rounded-full bg-white ring-1 ring-[var(--color-border-hairline)]">
                  <motion.div
                    initial={false}
                    animate={{ width: `${pct}%` }}
                    transition={{ type: "spring", stiffness: 260, damping: 28 }}
                    className="h-full rounded-full"
                    style={{ backgroundColor: bar.color }}
                  />
                </div>
              </div>
            );
          })}

          <p className="pt-2 text-xs leading-relaxed text-[var(--color-text-muted)]">
            Self-hosting InboxHog under GNU AGPL-3.0 is $0 forever (you bring
            your own Meta Dev App, database, and LLM key).
          </p>
        </div>
      </div>
    </section>
  );
}
