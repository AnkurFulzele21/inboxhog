"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { ArrowLeft, ArrowRight, Check, Copy } from "@phosphor-icons/react";
import {
  HELP_ALL_ARTICLES,
  HELP_CATEGORIES,
  HELP_POPULAR_QUESTIONS,
  type HelpArticle,
} from "@/lib/public-docs-data";
import { cn } from "@/lib/utils";

export function HelpCenterClient() {
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    const syncFromHash = () => {
      const hash = window.location.hash.replace(/^#/, "");
      if (hash && HELP_ALL_ARTICLES.some((a) => a.id === hash)) {
        setSelectedId(hash);
      } else {
        setSelectedId(null);
      }
    };
    syncFromHash();
    window.addEventListener("hashchange", syncFromHash);
    return () => {
      window.removeEventListener("hashchange", syncFromHash);
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, []);

  const selectArticle = (id: string | null) => {
    setSelectedId(id);
    if (id) {
      window.history.replaceState(null, "", `#${id}`);
      window.scrollTo({ top: 0, behavior: "smooth" });
    } else {
      window.history.replaceState(null, "", window.location.pathname);
    }
  };

  const handleCopy = async (code: string, id: string) => {
    try {
      await navigator.clipboard.writeText(code);
      setCopiedId(id);
      if (timerRef.current) clearTimeout(timerRef.current);
      timerRef.current = setTimeout(() => setCopiedId(null), 1800);
    } catch {
      setCopiedId(null);
    }
  };

  const activeArticle: HelpArticle | null = selectedId
    ? HELP_ALL_ARTICLES.find((a) => a.id === selectedId) ?? null
    : null;

  return (
    <div className="bg-[#FFFFFF]">
      <div className="mx-auto grid max-w-[1280px] gap-10 px-4 py-10 md:grid-cols-[230px_minmax(0,1fr)] md:px-8 md:py-14">
        {/* Sticky Left Sidebar matching MailCheap f_06.jpg */}
        <aside className="hidden md:block">
          <div className="sticky top-24 space-y-6">
            <button
              type="button"
              onClick={() => selectArticle(null)}
              className={cn(
                "w-full rounded-lg px-3 py-2 text-left text-sm font-medium transition-colors",
                !selectedId
                  ? "bg-[#EFF6FF] text-[#1D4ED8]"
                  : "text-[#344054] hover:bg-[#F8F9FB]"
              )}
            >
              All articles
            </button>

            <nav aria-label="Help categories" className="space-y-5">
              {HELP_CATEGORIES.map((cat) => (
                <div key={cat.id}>
                  <p className="font-display px-3 pb-1.5 text-xs font-semibold text-[#475569]">
                    {cat.title}
                  </p>
                  <ul className="space-y-0.5">
                    {cat.articles.map((art) => (
                      <li key={art.id}>
                        <button
                          type="button"
                          onClick={() => selectArticle(art.id)}
                          className={cn(
                            "w-full rounded-lg px-3 py-1.5 text-left text-[0.84rem] transition-colors",
                            selectedId === art.id
                              ? "bg-[#EFF6FF] font-semibold text-[#1D4ED8]"
                              : "text-[#525866] hover:bg-[#F8F9FB] hover:text-[#0B0D12]"
                          )}
                        >
                          {art.title}
                        </button>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </nav>
          </div>
        </aside>

        {/* Main Content */}
        <div className="min-w-0">
          {!activeArticle ? (
            <div className="space-y-12">
              <header className="max-w-2xl">
                <h1 className="font-display text-[clamp(2.25rem,4vw,3.25rem)] font-semibold tracking-[-0.035em] text-[#0B0D12]">
                  Help center
                </h1>
                <p className="mt-2.5 text-base leading-relaxed text-[#525866]">
                  Plain answers about connecting Instagram, multi-step Automations, AI guardrails, and your account. Building with the REST API or MCP? See the{" "}
                  <Link href="/docs" className="font-medium text-[#1D4ED8] hover:underline">
                    API and MCP docs
                  </Link>
                  .
                </p>
              </header>

              {/* Categorized Card Grids */}
              {HELP_CATEGORIES.map((cat) => (
                <section key={cat.id} className="space-y-3.5">
                  <h2 className="font-display text-lg font-semibold text-[#0B0D12]">
                    {cat.title}
                  </h2>
                  <div className="grid gap-3.5 sm:grid-cols-2">
                    {cat.articles.map((art) => (
                      <button
                        key={art.id}
                        type="button"
                        onClick={() => selectArticle(art.id)}
                        className="group flex flex-col items-start justify-between rounded-2xl border border-[#E4E7EC] bg-white p-5 text-left shadow-[0_1px_2px_rgba(16,24,40,0.02)] transition-all hover:border-[#BFDBFE] hover:bg-[#F8FBFF]"
                      >
                        <div className="flex w-full items-start justify-between gap-2">
                          <h3 className="text-[0.95rem] font-semibold text-[#0B0D12] group-hover:text-[#1D4ED8]">
                            {art.title}
                          </h3>
                          <ArrowRight className="mt-0.5 h-4 w-4 shrink-0 text-[#98A2B3] transition-transform group-hover:translate-x-0.5 group-hover:text-[#1D4ED8]" />
                        </div>
                        <p className="mt-2 text-xs leading-relaxed text-[#525866]">
                          {art.summary}
                        </p>
                      </button>
                    ))}
                  </div>
                </section>
              ))}

              {/* Popular Questions matching MailCheap f_08.jpg */}
              <section className="border-t border-[#E4E7EC] pt-10">
                <h2 className="font-display text-xl font-semibold text-[#0B0D12]">
                  Popular questions
                </h2>
                <div className="mt-6 divide-y divide-[#EAECF0]">
                  {HELP_POPULAR_QUESTIONS.map((q) => (
                    <div key={q.id} className="py-5">
                      <h3 className="text-[0.98rem] font-semibold text-[#0B0D12]">
                        {q.question}
                      </h3>
                      <p className="mt-2 max-w-2xl text-sm leading-relaxed text-[#525866]">
                        {q.answer}{" "}
                        <button
                          type="button"
                          onClick={() => selectArticle(q.articleId)}
                          className="font-medium text-[#1D4ED8] hover:underline"
                        >
                          Read more
                        </button>
                      </p>
                    </div>
                  ))}
                </div>
              </section>

              {/* Bottom CTA Banner */}
              <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-[#E4E7EC] bg-[#F8F9FB] p-6">
                <div>
                  <p className="font-display text-base font-semibold text-[#0B0D12]">
                    Not on InboxHog yet?
                  </p>
                  <p className="mt-0.5 text-xs text-[#525866]">
                    Flat pricing from $29/month with unlimited contacts — or self-host free with Docker.
                  </p>
                </div>
                <div className="flex flex-wrap gap-2.5">
                  <a
                    href="https://discord.gg/NgKGDU7yxb"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="rounded-full border border-[#5865F2]/30 bg-white px-5 py-2 text-xs font-semibold text-[#5865F2] transition-colors hover:bg-[#5865F2]/5"
                  >
                    Join Discord Support
                  </a>
                  <Link
                    href="/login"
                    className="rounded-full bg-[#1D4ED8] px-5 py-2 text-xs font-semibold text-white hover:bg-[#1E40AF]"
                  >
                    Get started →
                  </Link>
                  <Link
                    href="/pricing"
                    className="rounded-full border border-[#D0D5DD] bg-white px-5 py-2 text-xs font-medium text-[#344054] hover:bg-[#F2F4F7]"
                  >
                    See pricing
                  </Link>
                </div>
              </div>
            </div>
          ) : (
            /* Selected Article Reader */
            <article className="max-w-2xl space-y-6">
              <button
                type="button"
                onClick={() => selectArticle(null)}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-[#525866] hover:text-[#1D4ED8]"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                All articles
              </button>

              <div>
                <p className="font-display text-xs font-semibold text-[#1D4ED8]">
                  {activeArticle.category} · {activeArticle.readTime} read
                </p>
                <h1 className="font-display mt-2 text-3xl font-semibold tracking-[-0.03em] text-[#0B0D12]">
                  {activeArticle.title}
                </h1>
                <p className="mt-3 text-base leading-relaxed text-[#525866]">
                  {activeArticle.summary}
                </p>
              </div>

              <div className="space-y-4 border-t border-[#E4E7EC] pt-6 text-sm leading-relaxed text-[#344054]">
                {activeArticle.body.map((para) => (
                  <p key={para}>{para}</p>
                ))}
              </div>

              {activeArticle.steps ? (
                <ol className="space-y-3 rounded-2xl border border-[#E4E7EC] bg-[#F8F9FB] p-5">
                  {activeArticle.steps.map((step, i) => (
                    <li key={step} className="flex gap-3 text-sm text-[#344054]">
                      <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#EFF6FF] font-mono text-xs font-semibold text-[#1D4ED8]">
                        {i + 1}
                      </span>
                      <span className="pt-0.5 leading-relaxed">{step}</span>
                    </li>
                  ))}
                </ol>
              ) : null}

              {activeArticle.codeSnippet ? (
                <div className="overflow-hidden rounded-xl bg-[#0F1117]">
                  <div className="flex items-center justify-between border-b border-white/10 px-4 py-2 text-[0.7rem] text-[#94A3B8]">
                    <span>{activeArticle.codeSnippet.label}</span>
                    <button
                      type="button"
                      aria-live="polite"
                      onClick={() =>
                        handleCopy(activeArticle.codeSnippet!.code, activeArticle.id)
                      }
                      className="inline-flex items-center gap-1 text-[#CBD5E1] hover:text-white"
                    >
                      {copiedId === activeArticle.id ? (
                        <>
                          <Check className="h-3.5 w-3.5 text-[#60A5FA]" weight="bold" />
                          Copied
                        </>
                      ) : (
                        <>
                          <Copy className="h-3.5 w-3.5" />
                          Copy
                        </>
                      )}
                    </button>
                  </div>
                  <pre className="overflow-x-auto px-4 py-3.5 font-mono text-xs leading-relaxed text-[#F8FAFC]">
                    {activeArticle.codeSnippet.code}
                  </pre>
                </div>
              ) : null}

              {activeArticle.relatedHref ? (
                <div className="pt-2">
                  <Link
                    href={activeArticle.relatedHref.href}
                    className="inline-flex items-center gap-2 rounded-full bg-[#1D4ED8] px-5 py-2.5 text-xs font-semibold text-white hover:bg-[#1E40AF]"
                  >
                    {activeArticle.relatedHref.label}
                    <ArrowRight className="h-3.5 w-3.5" weight="bold" />
                  </Link>
                </div>
              ) : null}
            </article>
          )}
        </div>
      </div>
    </div>
  );
}
