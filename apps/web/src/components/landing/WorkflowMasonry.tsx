"use client";

import { useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import {
  CheckCircle,
  Clock,
  PaperPlaneTilt,
  Play,
  Robot,
  ShieldCheck,
  TerminalWindow,
  X,
} from "@phosphor-icons/react";
import { cn } from "@/lib/utils";

const EDITORIAL_EASE: [number, number, number, number] = [0.22, 1, 0.36, 1];

interface ThreadDemo {
  id: string;
  handle: string;
  avatar: string;
  inbound: string;
  draft: string;
  window: string;
}

const DEMO_THREADS: ThreadDemo[] = [
  {
    id: "1",
    handle: "@maya.builds",
    avatar: "/images/creator-card-1.jpg",
    inbound: 'VIBE — can you send the self-host Docker Compose file?',
    draft: "Sent it right over! Grab it at inboxhog.com/guide and reply with your email for updates.",
    window: "23h 58m",
  },
  {
    id: "2",
    handle: "@arjun.ships",
    avatar: "/images/creator-card-2.jpg",
    inbound: "Does this connect directly to Claude Desktop over MCP?",
    draft: "Yes — Remote OAuth 2.1 MCP lives at /api/mcp with zero API keys pasted in chat.",
    window: "21h 14m",
  },
];

/**
 * Mirrors Fruitful frames 25–26 staggered 4-column editorial masonry grid
 * using 100% honest InboxHog workflows (zero fake Trustpilot reviews or stars)
 * plus a live interactive 3-pane Inbox preview modal.
 */
export function WorkflowMasonry() {
  const [modalOpen, setModalOpen] = useState(false);
  const [activeId, setActiveId] = useState("1");
  const [approved, setApproved] = useState<string[]>([]);

  const current = DEMO_THREADS.find((t) => t.id === activeId) ?? DEMO_THREADS[0];
  const isSent = approved.includes(current.id);

  return (
    <section className="overflow-x-clip bg-white px-4 py-14 sm:px-5 md:px-8 md:py-28">
      <div className="mx-auto max-w-[1260px]">
        <div className="mb-8 flex flex-col items-start justify-between gap-4 sm:mb-12 sm:flex-row sm:items-end">
          <h2 className="font-display text-[2.05rem] font-medium leading-[1.08] tracking-[-0.035em] text-[#0B0D12] sm:text-[clamp(2.5rem,4.8vw,4rem)]">
            Built for real workflows.
          </h2>
          <button
            type="button"
            onClick={() => setModalOpen(true)}
            className="inline-flex h-11 items-center gap-2 rounded-full border border-[#CBD5E1] bg-white px-5 text-sm font-semibold text-[#0B0D12] shadow-sm transition-all hover:bg-[#F8FAFC]"
          >
            <Play className="h-3.5 w-3.5 text-[#1D4ED8]" weight="fill" />
            <span>Try interactive Inbox</span>
          </button>
        </div>

        {/* Staggered 4-Column Editorial Grid */}
        <div className="grid gap-4 sm:gap-5 md:grid-cols-2 lg:grid-cols-4 lg:items-start">
          {/* Column 1 */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.15 }}
            transition={{ duration: 0.48, ease: EDITORIAL_EASE }}
            className="space-y-4 sm:space-y-5"
          >
            <div className="rounded-[24px] border border-[#E4E7EC]/80 bg-white p-6 shadow-[0_12px_34px_rgba(15,23,42,0.06)]">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-[#EFF6FF] px-2.5 py-1 font-mono text-[0.68rem] font-semibold text-[#1E40AF]">
                <ShieldCheck className="h-3.5 w-3.5" weight="fill" />
                Draft &amp; Approve
              </span>
              <h3 className="font-display mt-4 text-lg font-semibold leading-snug tracking-[-0.02em] text-[#0B0D12]">
                Review AI replies before they send
              </h3>
              <p className="mt-2.5 text-sm leading-relaxed text-[#475569]">
                New offers start in Draft &amp; Approve mode with a strict URL
                whitelist blocking any link outside your Playbook.
              </p>
              <button
                type="button"
                onClick={() => setModalOpen(true)}
                className="mt-5 rounded-full bg-[#F1F5F9] px-4 py-2 text-xs font-semibold text-[#0B0D12] transition-colors hover:bg-[#E2E8F0]"
              >
                Preview inbox
              </button>
            </div>

            <div
              onClick={() => setModalOpen(true)}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  setModalOpen(true);
                }
              }}
              className="group relative cursor-pointer overflow-hidden rounded-[24px] bg-[#DBEAFE] shadow-[0_14px_38px_rgba(15,23,42,0.08)]"
            >
              <img
                src="/images/creator-card-1.jpg"
                alt="Creator lead magnet workflow"
                className="aspect-[16/10] w-full object-cover object-top transition-transform duration-700 ease-[var(--ease-editorial)] group-hover:scale-[1.03] sm:aspect-[3/4]"
              />
              <div className="pointer-events-none absolute inset-x-0 bottom-0 h-32 bg-gradient-to-t from-black/70 via-black/25 to-transparent" />
              <div className="absolute inset-x-4 bottom-4 flex items-end justify-between gap-2 text-white">
                <div>
                  <p className="text-sm font-semibold leading-tight">
                    &ldquo;Comment VIBE for the checklist&rdquo;
                  </p>
                  <p className="mt-1 text-[0.72rem] text-white/80">
                    Creator lead magnet · Playbook
                  </p>
                </div>
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-white/90 text-[#0B0D12]">
                  <Play className="ml-0.5 h-3.5 w-3.5" weight="fill" />
                </span>
              </div>
            </div>
          </motion.div>

          {/* Column 2 (offset down for Fruitful staggered rhythm) */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.15 }}
            transition={{ duration: 0.48, delay: 0.05, ease: EDITORIAL_EASE }}
            className="space-y-4 sm:space-y-5 lg:pt-10"
          >
            <div className="group relative overflow-hidden rounded-[24px] bg-[#FEF3C7] shadow-[0_14px_38px_rgba(15,23,42,0.08)]">
              <img
                src="/images/video-hero-poster.jpg"
                alt="Founder Reel launch walkthrough"
                className="aspect-[16/10] w-full object-cover object-center transition-transform duration-700 ease-[var(--ease-editorial)] group-hover:scale-[1.03] sm:aspect-[4/5]"
              />
              <div className="pointer-events-none absolute inset-x-0 bottom-0 h-28 bg-gradient-to-t from-black/70 via-black/25 to-transparent" />
              <div className="absolute inset-x-4 bottom-4 text-white">
                <p className="text-sm font-semibold leading-tight">
                  Direct Cloudflare R2 Reel publishing
                </p>
                <p className="mt-1 text-[0.72rem] text-white/80">
                  Zero third-party upload relay
                </p>
              </div>
            </div>

            <div className="rounded-[24px] border border-[#E4E7EC]/80 bg-white p-6 shadow-[0_12px_34px_rgba(15,23,42,0.06)]">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-[#ECFDF5] px-2.5 py-1 font-mono text-[0.68rem] font-semibold text-[#047857]">
                <CheckCircle className="h-3.5 w-3.5" weight="fill" />
                Anti-Ban Pacing
              </span>
              <h3 className="font-display mt-4 text-lg font-semibold leading-snug tracking-[-0.02em] text-[#0B0D12]">
                3–15s jitter on viral spikes
              </h3>
              <p className="mt-2.5 text-sm leading-relaxed text-[#475569]">
                Upstash QStash staggers comment replies and rotates wording so
                sudden Reel spikes look genuinely human.
              </p>
            </div>
          </motion.div>

          {/* Column 3 */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.15 }}
            transition={{ duration: 0.48, delay: 0.1, ease: EDITORIAL_EASE }}
            className="space-y-4 sm:space-y-5"
          >
            <div className="rounded-[24px] border border-[#E4E7EC]/80 bg-white p-6 shadow-[0_12px_34px_rgba(15,23,42,0.06)]">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-[#F1F5F9] px-2.5 py-1 font-mono text-[0.68rem] font-semibold text-[#0B0D12]">
                <TerminalWindow className="h-3.5 w-3.5 text-[#1D4ED8]" />
                CLI + SKILL.md
              </span>
              <h3 className="font-display mt-4 text-lg font-semibold leading-snug tracking-[-0.02em] text-[#0B0D12]">
                Zero API keys pasted in chat
              </h3>
              <p className="mt-2.5 text-sm leading-relaxed text-[#475569]">
                Browser OAuth PKCE keeps scoped tokens locally while Claude and
                ChatGPT call your instance safely.
              </p>
              <a
                href="#pricing"
                className="mt-5 inline-flex rounded-full bg-[#F1F5F9] px-4 py-2 text-xs font-semibold text-[#0B0D12] transition-colors hover:bg-[#E2E8F0]"
              >
                See Pro plan
              </a>
            </div>

            <div className="group relative overflow-hidden rounded-[24px] bg-[#E2E8F0] shadow-[0_14px_38px_rgba(15,23,42,0.08)]">
              <img
                src="/images/creator-card-2.jpg"
                alt="Indie developer self-hosting InboxHog"
                className="aspect-[16/10] w-full object-cover object-top transition-transform duration-700 ease-[var(--ease-editorial)] group-hover:scale-[1.03] sm:aspect-[3/4]"
              />
              <div className="pointer-events-none absolute inset-x-0 bottom-0 h-28 bg-gradient-to-t from-black/70 via-black/25 to-transparent" />
              <div className="absolute inset-x-4 bottom-4 text-white">
                <p className="text-sm font-semibold leading-tight">
                  Self-hosted on your own infra
                </p>
                <p className="mt-1 font-mono text-[0.7rem] text-white/85">
                  docker compose up -d
                </p>
              </div>
            </div>
          </motion.div>

          {/* Column 4 (offset down) */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.15 }}
            transition={{ duration: 0.48, delay: 0.15, ease: EDITORIAL_EASE }}
            className="space-y-4 sm:space-y-5 lg:pt-14"
          >
            <div className="rounded-[24px] border border-[#E4E7EC]/80 bg-[#0F1117] p-6 text-white shadow-[0_18px_46px_rgba(15,17,23,0.18)]">
              <span className="inline-flex items-center gap-1.5 font-mono text-[0.7rem] font-semibold text-[#60A5FA]">
                <Robot className="h-4 w-4" weight="fill" />
                Remote OAuth 2.1 MCP
              </span>
              <h3 className="font-display mt-4 text-lg font-semibold leading-snug tracking-[-0.02em]">
                Plug straight into Claude &amp; ChatGPT
              </h3>
              <p className="mt-2.5 text-sm leading-relaxed text-[#CBD5E1]">
                Self-hosters toggle Cloud Proxy during OAuth consent to use the
                official connector with zero extra wiring.
              </p>
              <p className="mt-4 rounded-xl bg-white/10 px-3 py-2 font-mono text-[0.72rem] text-[#60A5FA]">
                POST /api/mcp
              </p>
            </div>

            <div className="rounded-[24px] border border-[#E4E7EC]/80 bg-white p-6 shadow-[0_12px_34px_rgba(15,23,42,0.06)]">
              <h3 className="font-display text-lg font-semibold leading-snug tracking-[-0.02em] text-[#0B0D12]">
                Signed outgoing webhooks
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-[#475569]">
                Push captured emails and Hot leads straight into n8n, HubSpot,
                or your custom CRM the second a DM converts.
              </p>
            </div>
          </motion.div>
        </div>

        <div className="mt-10 text-center sm:mt-12">
          <a
            href="#pricing"
            className="inline-flex h-12 w-full items-center justify-center rounded-full bg-[#1D4ED8] px-7 text-sm font-semibold text-white shadow-[0_8px_22px_rgba(29,78,216,0.24)] transition-all duration-200 hover:bg-[#1E40AF] active:scale-[0.98] sm:w-auto"
          >
            Start your 7-day trial
          </a>
        </div>
      </div>

      {/* Live Interactive 3-Pane Inbox Modal */}
      <AnimatePresence>
        {modalOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setModalOpen(false)}
            className="fixed inset-0 z-50 flex items-center justify-center bg-[#0B0D12]/55 p-3 backdrop-blur-sm sm:p-4"
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 18 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: 10 }}
              transition={{ duration: 0.3, ease: EDITORIAL_EASE }}
              onClick={(e) => e.stopPropagation()}
              className="max-h-[88dvh] w-full max-w-3xl overflow-y-auto rounded-[24px] border border-[#E4E7EC] bg-white shadow-2xl sm:rounded-[28px]"
            >
              <div className="flex items-center justify-between border-b border-[#E4E7EC] px-6 py-4">
                <div>
                  <p className="font-display text-base font-semibold text-[#0B0D12]">
                    Interactive 3-Pane Inbox Preview
                  </p>
                  <p className="text-xs text-[#64748B]">
                    Illustrative demo — click Approve &amp; Send to test Draft &amp; Approve
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  aria-label="Close inbox preview"
                  className="flex h-8 w-8 items-center justify-center rounded-full bg-[#F1F5F9] text-[#0B0D12] hover:bg-[#E2E8F0]"
                >
                  <X className="h-4 w-4" weight="bold" />
                </button>
              </div>

              <div className="grid sm:grid-cols-12">
                <div className="border-b border-[#E4E7EC] bg-[#F8FAFC] sm:col-span-4 sm:border-b-0 sm:border-r">
                  {DEMO_THREADS.map((t) => {
                    const selected = t.id === current.id;
                    const done = approved.includes(t.id);
                    return (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => setActiveId(t.id)}
                        className={cn(
                          "flex w-full items-center gap-3 border-b border-[#E4E7EC]/60 px-4 py-3.5 text-left transition-colors",
                          selected ? "bg-white" : "hover:bg-white/60"
                        )}
                      >
                        <img
                          src={t.avatar}
                          alt={t.handle}
                          className="h-9 w-9 shrink-0 rounded-full object-cover object-top"
                        />
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center justify-between gap-1">
                            <span className="truncate font-mono text-xs font-semibold text-[#0B0D12]">
                              {t.handle}
                            </span>
                            <span className="font-mono text-[0.65rem] text-[#64748B]">
                              {done ? "Sent" : t.window}
                            </span>
                          </div>
                          <p className="mt-0.5 truncate text-xs text-[#64748B]">
                            {t.inbound}
                          </p>
                        </div>
                      </button>
                    );
                  })}
                </div>

                <div className="p-6 sm:col-span-8">
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-xs font-semibold text-[#0B0D12]">
                      {current.handle}
                    </span>
                    <span className="inline-flex items-center gap-1 rounded-full bg-[#F1F5F9] px-2.5 py-1 font-mono text-[0.68rem] text-[#475569]">
                      <Clock className="h-3 w-3" /> {current.window} window
                    </span>
                  </div>

                  <div className="mt-4 max-w-[88%] rounded-2xl rounded-tl-sm bg-[#F1F5F9] px-4 py-3 text-sm text-[#0B0D12]">
                    {current.inbound}
                  </div>

                  <div
                    className={cn(
                      "mt-4 rounded-2xl border p-4 transition-colors",
                      isSent
                        ? "ml-auto max-w-[88%] border-[#1D4ED8] bg-[#1D4ED8] text-white"
                        : "border-[#BFDBFE] bg-[#EFF6FF] text-[#0B0D12]"
                    )}
                  >
                    <p className="text-sm leading-relaxed">{current.draft}</p>
                    {!isSent ? (
                      <button
                        type="button"
                        onClick={() =>
                          setApproved((p) => (p.includes(current.id) ? p : [...p, current.id]))
                        }
                        className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-[#1D4ED8] px-4 py-1.5 text-xs font-semibold text-white hover:bg-[#1E40AF]"
                      >
                        <PaperPlaneTilt className="h-3.5 w-3.5" weight="fill" />
                        Approve &amp; Send
                      </button>
                    ) : (
                      <p className="mt-2 font-mono text-[0.7rem] text-white/90">
                        Approved &amp; queued via Meta Graph API
                      </p>
                    )}
                  </div>
                </div>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </section>
  );
}
