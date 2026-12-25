import Link from "next/link";
import { InboxHogLogo } from "@/components/landing/InboxHogLogo";
import { LEGAL_NAV_ITEMS, getBusinessIdentity } from "@/lib/legal-entity";
import { cn } from "@/lib/utils";

export interface LegalTocItem {
  id: string;
  label: string;
}

export function LegalPageShell({
  eyebrow,
  title,
  italicTitle,
  effectiveDate,
  summary,
  toc,
  activePath,
  children,
}: {
  eyebrow: string;
  title: string;
  italicTitle: string;
  effectiveDate?: string;
  summary: string;
  toc: readonly LegalTocItem[];
  activePath: string;
  children: React.ReactNode;
}) {
  const biz = getBusinessIdentity();

  return (
    <div className="min-h-screen bg-white text-[#0B0D12]">
      <header className="sticky top-0 z-20 border-b border-[#E4E7EC] bg-white/95 px-5 py-4 backdrop-blur-sm md:px-10">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4">
          <Link href="/" className="shrink-0">
            <InboxHogLogo size={26} />
          </Link>
          <div className="flex items-center gap-5 text-sm font-medium text-[#475569]">
            <Link href="/pricing" className="hidden hover:text-[#0B0D12] sm:inline">
              Pricing
            </Link>
            <Link href="/docs" className="hidden hover:text-[#0B0D12] sm:inline">
              Docs
            </Link>
            <Link href="/contact" className="hover:text-[#0B0D12]">
              Contact
            </Link>
            <Link href="/" className="text-[#1D4ED8] hover:underline">
              Back to home
            </Link>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-5 py-12 md:px-10 md:py-16">
        <div className="max-w-3xl">
          <p className="text-sm font-medium text-[#1D4ED8]">
            {eyebrow}
            {effectiveDate ? ` · Effective ${effectiveDate}` : ""}
          </p>
          <h1 className="font-editorial-serif mt-2.5 text-[clamp(2.4rem,4.8vw,3.6rem)] font-normal leading-[1.06] tracking-[-0.025em] text-[#0B0D12]">
            {title} <span className="italic text-[#1D4ED8]">{italicTitle}</span>
          </h1>
          <p className="mt-4 text-[1.03rem] leading-[1.68] text-[#475569]">
            {summary}
          </p>
        </div>

        <div className="mt-10 grid gap-10 lg:grid-cols-[240px_minmax(0,1fr)] lg:gap-14">
          {/* Sticky Desktop TOC & Operator Card */}
          <aside className="hidden lg:block">
            <div className="sticky top-24 space-y-6">
              {toc.length > 0 && (
                <nav aria-label="On this page" className="space-y-1">
                  <p className="font-display mb-2.5 text-xs font-semibold uppercase tracking-[0.06em] text-[#667085]">
                    Contents
                  </p>
                  <ul className="space-y-1.5 border-l border-[#E4E7EC] text-[13px]">
                    {toc.map((item) => (
                      <li key={item.id}>
                        <a
                          href={`#${item.id}`}
                          className="-ml-px block border-l border-transparent py-1 pl-3.5 text-[#475569] transition-colors hover:border-[#1D4ED8] hover:text-[#0B0D12]"
                        >
                          {item.label}
                        </a>
                      </li>
                    ))}
                  </ul>
                </nav>
              )}

              <div className="rounded-2xl border border-[#E4E7EC] bg-[#F7F8FA] p-4 text-xs leading-relaxed text-[#475569]">
                <p className="font-display font-semibold text-[#0B0D12]">
                  {biz.legalName}
                </p>
                <p className="mt-1 text-[#525866]">{biz.entityType}</p>
                <p className="mt-2 font-mono text-[11px] font-medium text-[#0B0D12]">
                  {biz.udyamId}
                </p>
                {biz.gstin ? (
                  <p className="mt-0.5 font-mono text-[11px] text-[#475569]">
                    GSTIN: {biz.gstin}
                  </p>
                ) : null}
                <p className="mt-2">{biz.registeredAddress}</p>
                <p className="mt-2">
                  <a
                    href={biz.supportPhoneHref}
                    className="font-medium text-[#0B0D12] hover:text-[#1D4ED8]"
                  >
                    {biz.supportPhone}
                  </a>
                </p>
                <p className="mt-0.5">
                  <a
                    href={`mailto:${biz.supportEmail}`}
                    className="font-medium text-[#1D4ED8] hover:underline"
                  >
                    {biz.supportEmail}
                  </a>
                </p>
              </div>
            </div>
          </aside>

          {/* Main Policy Content */}
          <div className="min-w-0 space-y-10 text-[0.96875rem] leading-[1.72] text-[#475569]">
            {children}

            {/* Verified Operator + Meta Non-Affiliation Block */}
            <section className="rounded-2xl border border-[#E4E7EC] bg-[#F7F8FA] p-6 text-sm leading-relaxed text-[#475569]">
              <p className="font-display text-sm font-semibold text-[#0B0D12]">
                Legal Operator &amp; Platform Notice
              </p>
              <p className="mt-2">
                <strong className="font-semibold text-[#0B0D12]">
                  {biz.legalName}
                </strong>{" "}
                (Proprietor &amp; Grievance Officer: {biz.proprietor} · Udyam:{" "}
                <span className="font-mono text-xs text-[#0B0D12]">{biz.udyamId}</span>
                {biz.gstin ? (
                  <>
                    {" "}
                    · GSTIN:{" "}
                    <span className="font-mono text-xs text-[#0B0D12]">{biz.gstin}</span>
                  </>
                ) : null}
                ) · {biz.registeredAddress} ·{" "}
                <a
                  href={biz.supportPhoneHref}
                  className="font-medium text-[#0B0D12] hover:text-[#1D4ED8]"
                >
                  {biz.supportPhone}
                </a>{" "}
                ·{" "}
                <a
                  href={`mailto:${biz.supportEmail}`}
                  className="font-medium text-[#1D4ED8] hover:underline"
                >
                  {biz.supportEmail}
                </a>
                .
              </p>
              <p className="mt-2.5 text-xs text-[#525866]">{biz.metaDisclaimer}</p>
            </section>

            {/* Complete 9-Page Legal Navigation */}
            <nav
              aria-label="Legal and compliance pages"
              className="flex flex-wrap gap-x-5 gap-y-2.5 border-t border-[#E4E7EC] pt-6 text-sm"
            >
              {LEGAL_NAV_ITEMS.map((item) => {
                const isActive = item.href === activePath;
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    className={cn(
                      isActive
                        ? "font-semibold text-[#1D4ED8]"
                        : "text-[#475569] hover:text-[#0B0D12]"
                    )}
                  >
                    {item.label}
                  </Link>
                );
              })}
            </nav>
          </div>
        </div>
      </main>
    </div>
  );
}
