"use client";

import { useRef, useState } from "react";
import { AnimatePresence, motion, useMotionValueEvent, useScroll, useSpring } from "motion/react";
import {
  ChatCircleDots,
  CheckCircle,
  Clock,
  FilmSlate,
  LockKey,
  ShieldCheck,
  Sparkle,
} from "@phosphor-icons/react";

const EDITORIAL_EASE: [number, number, number, number] = [0.22, 1, 0.36, 1];

const STEPS = [
  {
    index: "01",
    eyebrow: "Schedule + Playbook",
    title: "Attach a Playbook right to your Reel",
    body: "Upload MP4s directly to Cloudflare R2, choose a publish time, and fill three plain-English fields: Trigger, AI Goal & Approved Links, and Safety Mode.",
  },
  {
    index: "02",
    eyebrow: "Anti-Ban Triggers",
    title: "Human-paced replies when Reels spike",
    body: "Meta webhooks pass HMAC-SHA256 verification and deduplicate once. Upstash QStash adds a 3–15s random pause, rotates your public reply, and opens a private DM.",
  },
  {
    index: "03",
    eyebrow: "Draft-Approve & CRM",
    title: "Approve drafts until AI earns your trust",
    body: "New offers default to Draft & Approve. Every outbound DM stays inside Meta's 24-hour window, blocks unapproved links, and logs Hot leads straight into your CRM.",
  },
] as const;

function StepVisualCard({ stepIndex }: { stepIndex: number }) {
  if (stepIndex === 0) {
    return (
      <div className="rounded-[24px] border border-[var(--color-border-hairline)] bg-white p-6 shadow-[0_14px_40px_rgba(11,13,18,0.06)]">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[var(--color-bg-cmd)] text-white">
              <FilmSlate className="h-5 w-5" weight="regular" />
            </div>
            <div>
              <p className="text-sm font-semibold">reel-launch-demo.mp4</p>
              <p className="font-mono text-xs text-[var(--color-text-muted)]">
                Cloudflare R2 · Scheduled Tue 14:00
              </p>
            </div>
          </div>
          <span className="rounded-full bg-[var(--color-bg-ice)] px-3 py-1 text-xs font-semibold text-[var(--color-accent-text)]">
            Ready
          </span>
        </div>

        <div className="mt-5 grid gap-3">
          {[
            { label: "01 · Trigger", value: 'Comment includes "VIBE" or Story reply' },
            { label: "02 · Goal & Link", value: "Send guide URL and collect email for Docker kit" },
            { label: "03 · Safety Mode", value: "draft_approve (review before sending)" },
          ].map((item) => (
            <div
              key={item.label}
              className="rounded-xl border border-[var(--color-border-hairline)] bg-[var(--color-bg-subtle)] px-4 py-3"
            >
              <p className="font-mono text-[0.75rem] text-[var(--color-accent-text)]">
                {item.label}
              </p>
              <p className="mt-0.5 text-sm font-medium text-[var(--color-text-primary)]">
                {item.value}
              </p>
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (stepIndex === 1) {
    return (
      <div className="space-y-4">
        <div className="rounded-[22px] border border-[var(--color-border-hairline)] bg-white p-5 shadow-[0_12px_32px_rgba(11,13,18,0.05)]">
          <div className="flex items-center justify-between gap-2 text-xs">
            <span className="font-mono font-semibold text-[var(--color-text-primary)]">
              POST /api/webhooks/meta
            </span>
            <span className="rounded-full bg-[var(--color-bg-ice)] px-2.5 py-0.5 font-mono text-[var(--color-accent-text)]">
              200 OK · &lt; 200ms
            </span>
          </div>
          <div className="mt-3 flex items-center gap-2 text-sm text-[var(--color-text-muted)]">
            <LockKey className="h-4 w-4 text-[var(--color-accent-solid)]" />
            <span>HMAC-SHA256 verified · deduplicated in Postgres</span>
          </div>
        </div>

        <div className="rounded-[22px] border border-[var(--color-border-hairline)] bg-white p-5 shadow-[0_12px_32px_rgba(11,13,18,0.05)]">
          <div className="flex items-center gap-2 text-xs font-medium text-[var(--color-text-muted)]">
            <ChatCircleDots className="h-4 w-4 text-[var(--color-accent-solid)]" />
            <span>Rotated public comment reply (8s human jitter)</span>
          </div>
          <p className="mt-2.5 rounded-xl bg-[var(--color-bg-subtle)] px-4 py-3 text-sm font-medium">
            Just sent the full checklist to your DMs.
          </p>
        </div>

        <div className="rounded-[22px] bg-[var(--color-bg-cmd)] p-5 text-white shadow-[0_16px_38px_rgba(11,13,18,0.16)]">
          <div className="flex items-center justify-between font-mono text-xs text-[var(--color-cmd-accent)]">
            <span>Private Reply DM</span>
            <span>Queue #14</span>
          </div>
          <p className="mt-2.5 text-sm leading-relaxed text-[var(--color-text-inverse-muted)]">
            Hey — here is the setup guide you commented for. Want the
            self-hosted Docker Compose file too?
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="rounded-[24px] border border-[var(--color-accent-solid)]/30 bg-white p-6 shadow-[0_16px_42px_rgba(29,78,216,0.08)]">
        <div className="flex items-center justify-between">
          <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--color-accent-text)]">
            <Sparkle className="h-4 w-4" weight="fill" />
            AI Draft Awaiting Review
          </span>
          <span className="inline-flex items-center gap-1 font-mono text-xs text-[var(--color-text-muted)] tabular-nums">
            <Clock className="h-3.5 w-3.5" />
            23h 41m left
          </span>
        </div>
        <p className="mt-3 text-[0.9375rem] leading-relaxed text-[var(--color-text-primary)]">
          Got your email saved — I sent the Compose file and Playbook template
          right over. Reply here anytime if setup gets stuck.
        </p>
        <div className="mt-4 flex items-center gap-2 text-xs font-medium text-[var(--color-status-ok)]">
          <ShieldCheck className="h-4 w-4" weight="fill" />
          <span>URL whitelist passed · 0 unapproved links</span>
        </div>
      </div>

      <div className="rounded-[22px] border border-[var(--color-border-hairline)] bg-white p-5">
        <div className="flex items-center justify-between">
          <span className="font-mono text-xs font-semibold">@sample.founder</span>
          <span className="rounded-full bg-[var(--color-signal-solid)] px-2.5 py-0.5 text-xs font-medium text-white">
            Hot lead
          </span>
        </div>
        <div className="mt-2.5 flex items-center gap-2 font-mono text-xs text-[var(--color-text-muted)]">
          <CheckCircle className="h-4 w-4 text-[var(--color-status-ok)]" weight="fill" />
          <span>Saved to Leads CRM · Outgoing webhook dispatched</span>
        </div>
      </div>
    </div>
  );
}

/**
 * Mirrors Fruitful November's "How it works" section with unhurried spring-damped scroll progress.
 */
export function StickyWalkthrough() {
  const sectionRef = useRef<HTMLDivElement>(null);
  const [active, setActive] = useState(0);

  const { scrollYProgress } = useScroll({
    target: sectionRef,
    offset: ["start center", "end center"],
  });

  const smooth = useSpring(scrollYProgress, {
    stiffness: 32,
    damping: 24,
    mass: 1.25,
  });

  useMotionValueEvent(smooth, "change", (latest) => {
    const next = latest < 0.34 ? 0 : latest < 0.68 ? 1 : 2;
    if (next !== active) {
      setActive(next);
    }
  });

  return (
    <section
      id="how-it-works"
      ref={sectionRef}
      className="bg-transparent py-20 md:py-32"
    >
      <div className="mx-auto grid max-w-[1280px] gap-12 px-5 md:px-8 lg:grid-cols-12 lg:items-start lg:gap-16">
        <div className="lg:col-span-5">
          <h2 className="text-[clamp(2.25rem,4vw,3.35rem)] font-semibold tracking-[-0.035em] text-[var(--color-text-primary)]">
            How it works
          </h2>
          <p className="mt-3 max-w-sm text-[1rem] leading-[1.58] text-[var(--color-text-muted)]">
            Three calm steps from uploading your Reel to capturing qualified
            leads in your CRM.
          </p>

          <div className="mt-10 space-y-2 lg:space-y-0">
            {STEPS.map((step, idx) => {
              const isCurrent = idx === active;
              return (
                <button
                  key={step.index}
                  type="button"
                  onClick={() => setActive(idx)}
                  className={`block w-full border-l-2 py-5 pl-6 text-left transition-all duration-500 lg:min-h-[34vh] lg:py-10 ${
                    isCurrent
                      ? "border-[var(--color-accent-solid)] opacity-100"
                      : "border-[var(--color-border-hairline)] opacity-45 hover:opacity-75"
                  }`}
                >
                  <span className="font-mono text-xs font-medium text-[var(--color-accent-text)] tabular-nums">
                    {step.index} · {step.eyebrow}
                  </span>
                  <h3 className="mt-2 text-xl font-bold tracking-[-0.02em] text-[var(--color-text-primary)] md:text-2xl">
                    {step.title}
                  </h3>
                  <p className="mt-2.5 max-w-md text-sm leading-[1.62] text-[var(--color-text-muted)] md:text-[0.9375rem]">
                    {step.body}
                  </p>

                  <div className="mt-5 rounded-[22px] bg-[var(--color-bg-subtle)] p-4 lg:hidden">
                    <StepVisualCard stepIndex={idx} />
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        <div className="hidden lg:sticky lg:top-28 lg:col-span-7 lg:block">
          <div className="rounded-[32px] border border-[var(--color-border-hairline)] bg-white/90 p-8 shadow-[0_20px_60px_rgba(11,13,18,0.06)] md:p-10">
            <div className="mb-6 flex items-center justify-between">
              <div className="flex items-center gap-2">
                {STEPS.map((step, idx) => (
                  <button
                    key={step.index}
                    type="button"
                    onClick={() => setActive(idx)}
                    className={`h-2 rounded-full transition-all duration-400 ${
                      idx === active
                        ? "w-8 bg-[var(--color-accent-solid)]"
                        : "w-2 bg-[var(--color-border-control)]/35 hover:bg-[var(--color-border-control)]/60"
                    }`}
                    aria-label={`Jump to step ${step.index}`}
                  />
                ))}
              </div>
              <span className="font-mono text-xs text-[var(--color-text-muted)] tabular-nums">
                {STEPS[active].index} / 03
              </span>
            </div>

            <AnimatePresence mode="wait">
              <motion.div
                key={active}
                initial={{ opacity: 0, x: 28 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -20 }}
                transition={{ duration: 0.45, ease: EDITORIAL_EASE }}
                className="min-h-[340px]"
              >
                <StepVisualCard stepIndex={active} />
              </motion.div>
            </AnimatePresence>
          </div>
        </div>
      </div>
    </section>
  );
}
