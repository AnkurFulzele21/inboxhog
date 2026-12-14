import Link from "next/link";
import { ArrowRight, Bot, CheckCircle2, Instagram, ShieldCheck, Terminal } from "lucide-react";

export default function HomePage() {
  return (
    <div className="min-h-screen bg-[#0b0f17] text-[#f5f7fb]">
      <header className="border-b border-white/10">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-4">
          <div className="flex items-center gap-3">
            <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-[#ff6b2b] text-sm font-bold text-white">
              IH
            </span>
            <span className="text-lg font-bold tracking-tight">InboxHog</span>
            <span className="rounded-full border border-white/10 bg-white/5 px-2.5 py-0.5 text-xs text-[#9aa4b8]">
              AGPL-3.0
            </span>
          </div>

          <nav className="flex items-center gap-4 text-sm">
            <Link
              href="/api/health"
              className="text-[#9aa4b8] transition hover:text-white"
            >
              System Health
            </Link>
            <a
              href="https://github.com/inboxhog/inboxhog"
              target="_blank"
              rel="noreferrer"
              className="rounded-lg border border-white/15 px-3.5 py-1.5 text-[#f5f7fb] transition hover:border-white/30"
            >
              GitHub
            </a>
            <span className="inline-flex items-center gap-1.5 rounded-lg bg-[#ff6b2b] px-4 py-1.5 font-semibold text-white">
              Start 7-Day Trial
              <ArrowRight className="h-4 w-4" />
            </span>
          </nav>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-6 py-16">
        <section className="max-w-3xl">
          <div className="mb-4 inline-flex items-center gap-2 rounded-full border border-[#ff6b2b]/30 bg-[#ff6b2b]/10 px-3.5 py-1 text-xs font-medium text-[#ff9b70]">
            Open-Source ManyChat + Reel Publisher for Instagram
          </div>
          <h1 className="text-4xl font-extrabold tracking-tight text-white sm:text-6xl sm:leading-[1.08]">
            Schedule Reels. Catch every comment. Close leads in DMs.
          </h1>
          <p className="mt-5 text-lg leading-relaxed text-[#9aa4b8]">
            Turn Instagram comments, Story replies, and DMs into captured emails,
            booked calls, and Dodo Payments checkouts — operated through a clean
            creator dashboard or by AI agents via CLI and Remote MCP.
          </p>
        </section>

        <section className="mt-14 grid gap-6 md:grid-cols-2">
          <div className="rounded-2xl border border-white/10 bg-[#121826] p-7">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#ff6b2b]/15 text-[#ff6b2b]">
                <Instagram className="h-5 w-5" />
              </div>
              <div>
                <h2 className="text-lg font-bold text-white">
                  Door 1: Creator Web Cloud
                </h2>
                <p className="text-sm text-[#9aa4b8]">
                  Zero code, flat pricing, live in 60 seconds
                </p>
              </div>
            </div>
            <ul className="mt-5 space-y-3 text-sm text-[#cbd5e1]">
              <li className="flex items-start gap-2.5">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#ff6b2b]" />
                <span>
                  Upload Reels and pre-attach your 3-field AI DM Playbook on one screen
                </span>
              </li>
              <li className="flex items-start gap-2.5">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#ff6b2b]" />
                <span>
                  Start in Draft &amp; Approve mode before switching to full Auto-Send
                </span>
              </li>
              <li className="flex items-start gap-2.5">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#ff6b2b]" />
                <span>
                  Unlimited contacts — never get penalized when a Reel goes viral
                </span>
              </li>
            </ul>
          </div>

          <div className="rounded-2xl border border-white/10 bg-[#121826] p-7">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-500/15 text-emerald-400">
                <Bot className="h-5 w-5" />
              </div>
              <div>
                <h2 className="text-lg font-bold text-white">
                  Door 2: Open-Source CLI &amp; MCP
                </h2>
                <p className="text-sm text-[#9aa4b8]">
                  Built for OpenClaw, Claude, ChatGPT &amp; n8n
                </p>
              </div>
            </div>
            <div className="mt-5 rounded-xl border border-white/10 bg-[#0b0f17] p-4 text-sm text-[#e2e8f0]">
              <div className="flex items-center gap-2 text-xs text-[#9aa4b8]">
                <Terminal className="h-3.5 w-3.5 text-emerald-400" />
                <span>Browser OAuth CLI (keys never enter LLM chat)</span>
              </div>
              <pre className="mt-2 overflow-x-auto font-mono text-xs text-emerald-300">
                <code>npx inboxhog login</code>
              </pre>
            </div>
            <p className="mt-4 text-sm text-[#9aa4b8]">
              Self-host free under AGPL-3.0 or connect through InboxHog Cloud MCP
              Proxy for ChatGPT &amp; Claude directories.
            </p>
          </div>
        </section>

        <section className="mt-8 rounded-2xl border border-white/10 bg-[#121826]/70 p-6">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <ShieldCheck className="h-5 w-5 text-emerald-400" />
              <div>
                <h3 className="text-sm font-semibold text-white">
                  Day 1 Engineering Milestone Active
                </h3>
                <p className="text-xs text-[#9aa4b8]">
                  Monorepo scaffolded · AES-256-GCM Token Vault · Meta HMAC Guard ·
                  AI URL Whitelist Validator · Next: Day 2 Multi-Channel Supabase RLS
                </p>
              </div>
            </div>
            <Link
              href="/api/health"
              className="rounded-lg border border-white/15 bg-white/5 px-3.5 py-2 text-xs font-medium text-white transition hover:bg-white/10"
            >
              Inspect /api/health
            </Link>
          </div>
        </section>
      </main>
    </div>
  );
}
