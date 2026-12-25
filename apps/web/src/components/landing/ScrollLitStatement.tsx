"use client";

import { useRef } from "react";
import { motion, type MotionValue, useScroll, useSpring, useTransform } from "motion/react";
import { ChatCircleDots, ShieldCheck } from "@phosphor-icons/react";

const WORDS = [
  "Automation",
  "that",
  "makes",
  "Instagram",
  "growth",
  "calm,",
  "safe,",
  "and",
  "effortless.",
];

function LitWord({
  word,
  index,
  total,
  progress,
}: {
  word: string;
  index: number;
  total: number;
  progress: MotionValue<number>;
}) {
  const start = (index / total) * 0.72;
  const end = Math.min(1, start + 0.28);
  const opacity = useTransform(progress, [start, end], [0.16, 1]);

  return (
    <motion.span style={{ opacity }} className="mr-[0.26em] inline-block">
      {word}
    </motion.span>
  );
}

/**
 * Mirrors Fruitful November's 3-stat strip + slow spring-damped scroll-illuminated
 * headline + rising angled editorial portrait cards (`1effea0e`).
 */
export function ScrollLitStatement() {
  const ref = useRef<HTMLDivElement>(null);
  const { scrollYProgress } = useScroll({
    target: ref,
    offset: ["start 85%", "end 30%"],
  });

  const smooth = useSpring(scrollYProgress, {
    stiffness: 32,
    damping: 24,
    mass: 1.25,
  });

  const leftCardY = useTransform(smooth, [0, 1], [85, -30]);
  const rightCardY = useTransform(smooth, [0, 1], [125, -48]);

  return (
    <section ref={ref} className="overflow-x-clip bg-transparent px-4 py-16 md:px-8 md:py-28">
      {/* Horizontal 3-stat bar */}
      <div className="mx-auto grid max-w-5xl gap-5 rounded-2xl border border-[var(--color-border-hairline)] bg-[var(--color-bg-subtle)] px-6 py-5 md:grid-cols-3 md:gap-8">
        <div className="flex items-center gap-3.5">
          <span className="font-mono text-2xl font-bold tracking-[-0.03em] text-[var(--color-text-primary)] tabular-nums">
            3 fields
          </span>
          <span className="text-xs leading-snug text-[var(--color-text-muted)]">
            Replace 40-box flowcharts with one plain-English Automation
          </span>
        </div>
        <div className="flex items-center gap-3.5 md:border-l md:border-[var(--color-border-hairline)] md:pl-8">
          <span className="font-mono text-2xl font-bold tracking-[-0.03em] text-[var(--color-text-primary)] tabular-nums">
            3–15s
          </span>
          <span className="text-xs leading-snug text-[var(--color-text-muted)]">
            Randomized anti-ban pause between viral comment triggers
          </span>
        </div>
        <div className="flex items-center gap-3.5 md:border-l md:border-[var(--color-border-hairline)] md:pl-8">
          <span className="font-mono text-2xl font-bold tracking-[-0.03em] text-[var(--color-text-primary)] tabular-nums">
            $0 extra
          </span>
          <span className="text-xs leading-snug text-[var(--color-text-muted)]">
            No surprise contact overage when a Reel takes off
          </span>
        </div>
      </div>

      {/* Scroll-illuminated giant statement */}
      <div className="mx-auto max-w-4xl pt-20 text-center md:pt-28">
        <h2 className="text-[clamp(2.35rem,5.5vw,4.75rem)] font-semibold leading-[1.04] tracking-[-0.04em] text-[var(--color-text-primary)] [text-wrap:balance]">
          {WORDS.map((word, idx) => (
            <LitWord
              key={word + idx}
              word={word}
              index={idx}
              total={WORDS.length}
              progress={smooth}
            />
          ))}
        </h2>
      </div>

      {/* Rising angled studio portrait cards (Fruitful `1effea0e` feel) */}
      <div className="mx-auto mt-16 flex max-w-3xl flex-col items-center justify-center gap-6 sm:flex-row sm:gap-10 md:mt-20">
        <motion.div
          style={{ y: leftCardY }}
          className="relative w-full max-w-[235px] -rotate-3 overflow-hidden rounded-[26px] border border-[var(--color-border-hairline)] bg-[#EFF6FF] shadow-[0_22px_50px_rgba(11,13,18,0.12)]"
        >
          <img
            src="/images/creator-card-1.jpg"
            alt="Creator portrait preview"
            className="aspect-[3/4] w-full object-cover object-top"
          />
          <div className="absolute inset-x-3 bottom-3 rounded-xl bg-white/94 px-3 py-2.5 shadow-sm backdrop-blur-sm">
            <div className="flex items-center gap-1.5 text-[0.7rem] font-semibold text-[var(--color-accent-text)]">
              <ChatCircleDots className="h-3.5 w-3.5" weight="fill" />
              <span>Draft &amp; Approve</span>
            </div>
            <p className="mt-0.5 text-xs font-semibold text-[var(--color-text-primary)]">
              Every reply reviewed first
            </p>
          </div>
        </motion.div>

        <motion.div
          style={{ y: rightCardY }}
          className="relative w-full max-w-[235px] rotate-3 overflow-hidden rounded-[26px] border border-[var(--color-border-hairline)] bg-[#F4F6FA] shadow-[0_22px_50px_rgba(11,13,18,0.12)]"
        >
          <img
            src="/images/creator-card-2.jpg"
            alt="Indie developer portrait preview"
            className="aspect-[3/4] w-full object-cover object-top"
          />
          <div className="absolute inset-x-3 bottom-3 rounded-xl bg-[var(--color-bg-cmd)]/94 px-3 py-2.5 text-white shadow-sm backdrop-blur-sm">
            <div className="flex items-center gap-1.5 text-[0.7rem] font-semibold text-[var(--color-cmd-accent)]">
              <ShieldCheck className="h-3.5 w-3.5" weight="fill" />
              <span>Self-host or Cloud</span>
            </div>
            <p className="mt-0.5 font-mono text-[0.72rem] text-white">
              npx inboxhog login
            </p>
          </div>
        </motion.div>
      </div>
    </section>
  );
}
