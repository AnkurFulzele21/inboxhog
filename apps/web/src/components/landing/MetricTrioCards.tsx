"use client";

import { motion } from "motion/react";

const EDITORIAL_EASE: [number, number, number, number] = [0.22, 1, 0.36, 1];

const CARDS = [
  {
    figure: "3 fields",
    title: "Instead of flowcharts",
    body: "Define trigger, AI closer goal with approved URLs, and safety mode. Launch in under 90 seconds.",
    bg: "bg-[var(--color-bg-ice)]",
    fg: "text-[var(--color-accent-text)]",
    bodyColor: "text-[var(--color-text-muted-ice)]",
    border: "border border-[#BFDBFE]/60",
  },
  {
    figure: "24h",
    title: "Policy-safe replies",
    body: "Automatic Meta 24-hour window enforcement, 3–15s queued reply delay, and human takeover auto-pause.",
    bg: "bg-[var(--color-bg-subtle)]",
    fg: "text-[var(--color-text-primary)]",
    bodyColor: "text-[var(--color-text-muted)]",
    border: "border border-[var(--color-border-hairline)]",
  },
  {
    figure: "$0",
    title: "Viral-reel overage",
    body: "Unlimited contacts on every flat plan. When a Reel blows up overnight, your bill stays exact.",
    bg: "bg-[var(--color-bg-cmd)]",
    fg: "text-[var(--color-cmd-accent)]",
    bodyColor: "text-[var(--color-text-inverse-muted)]",
    border: "border border-white/10",
  },
] as const;

/**
 * Mirrors Fruitful November's 3 centered rounded square tinted cards (`24d37dd3`).
 */
export function MetricTrioCards() {
  return (
    <section className="bg-transparent px-5 py-20 md:px-8 md:py-28">
      <div className="mx-auto max-w-4xl text-center">
        <h2 className="text-[clamp(2rem,4vw,3.125rem)] font-bold leading-[1.08] tracking-[-0.03em] text-[var(--color-text-primary)] [text-wrap:balance]">
          Publish faster, reply safer, keep every lead.
        </h2>
      </div>

      <div className="mx-auto mt-12 grid max-w-4xl gap-5 md:grid-cols-3">
        {CARDS.map((card, idx) => (
          <motion.div
            key={card.title}
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.25 }}
            transition={{ duration: 0.55, delay: idx * 0.08, ease: EDITORIAL_EASE }}
            className={`flex min-h-[260px] flex-col items-center justify-center rounded-[28px] p-8 text-center ${card.bg} ${card.border}`}
          >
            <p className={`font-mono text-[2.75rem] font-bold leading-none tracking-[-0.04em] tabular-nums ${card.fg}`}>
              {card.figure}
            </p>
            <p className={`mt-3 text-base font-bold ${card.bg.includes("cmd") ? "text-white" : "text-[var(--color-text-primary)]"}`}>
              {card.title}
            </p>
            <p className={`mt-2.5 text-sm leading-relaxed ${card.bodyColor}`}>
              {card.body}
            </p>
          </motion.div>
        ))}
      </div>
    </section>
  );
}
