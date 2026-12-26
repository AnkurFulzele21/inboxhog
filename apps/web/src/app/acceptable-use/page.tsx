import type { Metadata } from "next";
import Link from "next/link";
import { LegalPageShell } from "@/components/legal/LegalPageShell";
import { getBusinessIdentity } from "@/lib/legal-entity";
import { buildLegalPageGraph, serializeJsonLd } from "@/lib/seo-schema";

export const metadata: Metadata = {
  title: "Acceptable Use & Anti-Spam Policy",
  description:
    "Rules prohibiting spam, phishing, unauthorized incentives, and Meta Platform violations on InboxHog Cloud (Buildkar Media).",
  alternates: { canonical: "/acceptable-use" },
  openGraph: {
    type: "website",
    locale: "en_US",
    url: "https://inboxhog.com/acceptable-use",
    siteName: "InboxHog",
    title: "Acceptable Use & Anti-Spam Policy — InboxHog",
    description:
      "Mandatory Meta 24h window, STOP opt-out, anti-spam rules, and enforcement policies for InboxHog Cloud.",
    images: [{ url: "/brand/inboxhog-og.png", width: 1200, height: 630, alt: "InboxHog Acceptable Use Policy" }],
  },
  twitter: {
    card: "summary_large_image",
    title: "Acceptable Use & Anti-Spam Policy — InboxHog",
    description: "Anti-spam, opt-out, and Meta compliance rules for InboxHog Cloud.",
    images: ["/brand/inboxhog-og.png"],
  },
};

const TOC = [
  { id: "messaging-rules", label: "1. Meta messaging & opt-out rules" },
  { id: "prohibited", label: "2. Prohibited conduct & content" },
  { id: "incentives", label: "3. Promotions & link safety" },
  { id: "safeguards", label: "4. Automated rate limits" },
  { id: "enforcement", label: "5. Enforcement & reporting" },
] as const;

export default function AcceptableUsePage() {
  const biz = getBusinessIdentity();

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: serializeJsonLd(
            buildLegalPageGraph({
              name: "Acceptable Use & Anti-Spam Policy",
              description:
                "Anti-spam, Meta Platform compliance, and prohibited use rules for InboxHog Cloud.",
              path: "/acceptable-use",
            })
          ),
        }}
      />
      <LegalPageShell
        eyebrow="Platform Safety"
        title="Acceptable Use &"
        italicTitle="Anti-Spam Policy"
        effectiveDate={biz.effectiveDate}
        summary={`To protect creators, recipients, and platform integrity, every InboxHog Cloud workspace operated on ${biz.siteUrl} must follow this Acceptable Use & Anti-Spam Policy alongside Meta's Platform Terms and Instagram Community Guidelines. ${biz.metaDisclaimer}`}
        toc={TOC}
        activePath="/acceptable-use"
      >
        <section id="messaging-rules" className="scroll-mt-24">
          <h2 className="font-editorial-serif text-2xl font-normal text-[#0B0D12]">
            1. Meta Messaging Windows &amp; Opt-Out Compliance
          </h2>
          <ul className="mt-2.5 list-disc space-y-1.5 pl-5">
            <li>
              <strong className="font-semibold text-[#0B0D12]">24-hour customer window:</strong>{" "}
              Standard automated DMs may only be sent within 24 hours of a user&apos;s last
              inbound interaction.
            </li>
            <li>
              <strong className="font-semibold text-[#0B0D12]">7-day Private Reply window:</strong>{" "}
              Comment-to-DM workflows send at most one Private Reply per qualifying comment
              within 7 days.
            </li>
            <li>
              <strong className="font-semibold text-[#0B0D12]">Mandatory opt-out &amp; re-opt-in honoring:</strong>{" "}
              When any recipient replies{" "}
              <code className="rounded bg-[#F1F5F9] px-1.5 py-0.5 font-mono text-xs text-[#0B0D12]">STOP</code>,{" "}
              <code className="rounded bg-[#F1F5F9] px-1.5 py-0.5 font-mono text-xs text-[#0B0D12]">STOP ALL</code>,{" "}
              <code className="rounded bg-[#F1F5F9] px-1.5 py-0.5 font-mono text-xs text-[#0B0D12]">UNSUBSCRIBE</code>,{" "}
              <code className="rounded bg-[#F1F5F9] px-1.5 py-0.5 font-mono text-xs text-[#0B0D12]">UNSUB</code>,{" "}
              <code className="rounded bg-[#F1F5F9] px-1.5 py-0.5 font-mono text-xs text-[#0B0D12]">OPTOUT</code>,{" "}
              <code className="rounded bg-[#F1F5F9] px-1.5 py-0.5 font-mono text-xs text-[#0B0D12]">OPT OUT</code>,{" "}
              <code className="rounded bg-[#F1F5F9] px-1.5 py-0.5 font-mono text-xs text-[#0B0D12]">CANCEL</code>,{" "}
              <code className="rounded bg-[#F1F5F9] px-1.5 py-0.5 font-mono text-xs text-[#0B0D12]">NO MORE</code>,{" "}
              <code className="rounded bg-[#F1F5F9] px-1.5 py-0.5 font-mono text-xs text-[#0B0D12]">QUIT</code>,{" "}
              <code className="rounded bg-[#F1F5F9] px-1.5 py-0.5 font-mono text-xs text-[#0B0D12]">END</code>, or{" "}
              <code className="rounded bg-[#F1F5F9] px-1.5 py-0.5 font-mono text-xs text-[#0B0D12]">REMOVE ME</code>,
              InboxHog immediately marks the contact unsubscribed and pauses automated
              replies. Automation resumes only if the recipient explicitly replies{" "}
              <code className="rounded bg-[#F1F5F9] px-1.5 py-0.5 font-mono text-xs text-[#0B0D12]">START</code>,{" "}
              <code className="rounded bg-[#F1F5F9] px-1.5 py-0.5 font-mono text-xs text-[#0B0D12]">RESUME</code>,{" "}
              <code className="rounded bg-[#F1F5F9] px-1.5 py-0.5 font-mono text-xs text-[#0B0D12]">UNSTOP</code>, or{" "}
              <code className="rounded bg-[#F1F5F9] px-1.5 py-0.5 font-mono text-xs text-[#0B0D12]">OPT IN</code>.
              You may not attempt to bypass or override an active opt-out.
            </li>
            <li>
              <strong className="font-semibold text-[#0B0D12]">AI disclosure toggle:</strong>{" "}
              Where local rules or brand guidelines require automated-assistant
              disclosure, enable <strong className="font-semibold text-[#0B0D12]">discloseAiAssistant</strong>{" "}
              under <strong className="font-semibold text-[#0B0D12]">Dashboard → InboxHog AI → Skills &amp; goals</strong>.
            </li>
          </ul>
        </section>

        <section id="prohibited" className="scroll-mt-24">
          <h2 className="font-editorial-serif text-2xl font-normal text-[#0B0D12]">
            2. Prohibited Conduct &amp; Content
          </h2>
          <p className="mt-2.5">You may not use InboxHog Cloud, its CLI, REST API, or Remote MCP server to:</p>
          <ul className="mt-3 list-disc space-y-1.5 pl-5">
            <li>Send unsolicited bulk messages, cold spam, chain messages, or repetitive flooding comments/DMs.</li>
            <li>Distribute phishing pages, credential harvesters, malware, shortened obfuscated malware links, or deceptive redirects.</li>
            <li>Impersonate another person, brand, business, Meta, or Instagram — or misrepresent AI replies where disclosure is legally required.</li>
            <li>Harass, threaten, stalk, defame, discriminate against, or engage in hate speech or non-consensual sexual content.</li>
            <li>Promote illegal goods, unlicensed financial/crypto scams, fake giveaways, controlled substances, or age-restricted products to minors.</li>
            <li>Scrape Instagram data, automate personal (non-Professional) accounts, circumvent API rate limits, or probe/exploit InboxHog infrastructure or other tenants&apos; workspaces.</li>
          </ul>
        </section>

        <section id="incentives" className="scroll-mt-24">
          <h2 className="font-editorial-serif text-2xl font-normal text-[#0B0D12]">
            3. Promotions, Incentives &amp; Link Safety
          </h2>
          <p className="mt-2.5">
            You are solely responsible for ensuring that any comment-triggered offer,
            lead magnet, contest, or giveaway complies with Instagram Community Guidelines
            and applicable consumer-protection and advertising laws (including honest
            disclosure of sponsored content or material connections). Every link placed in
            your Automation&apos;s Approved URL Whitelist must lead transparently to the
            resource promised in your Reel or caption.
          </p>
        </section>

        <section id="safeguards" className="scroll-mt-24">
          <h2 className="font-editorial-serif text-2xl font-normal text-[#0B0D12]">
            4. Automated Technical Safeguards
          </h2>
          <p className="mt-2.5">
            InboxHog enforces defensive controls to protect account standing, including:
            per-account hourly and daily DM budgets, adaptive pacing on viral spikes,
            10-minute per-(account, contact, automation) cooldowns, live Meta API usage
            header throttling, automatic circuit breakers on policy-block errors (codes{" "}
            <code className="rounded bg-[#F1F5F9] px-1.5 py-0.5 font-mono text-xs text-[#0B0D12]">368</code>{" "}
            /{" "}
            <code className="rounded bg-[#F1F5F9] px-1.5 py-0.5 font-mono text-xs text-[#0B0D12]">2022</code>
            ), and AI Approved URL Whitelist enforcement.
          </p>
        </section>

        <section id="enforcement" className="scroll-mt-24">
          <h2 className="font-editorial-serif text-2xl font-normal text-[#0B0D12]">
            5. Enforcement &amp; Reporting Abuse
          </h2>
          <p className="mt-2.5">
            {biz.legalName} may throttle, pause automations, suspend, or permanently
            terminate any workspace that violates this policy without refund (as stated
            in our{" "}
            <Link href="/refund" className="font-medium text-[#1D4ED8] hover:underline">
              Refund Policy
            </Link>
            ). To report spam, phishing, or misuse originating from an InboxHog workspace,
            email{" "}
            <a
              href={`mailto:${biz.supportEmail}`}
              className="font-medium text-[#1D4ED8] hover:underline"
            >
              {biz.supportEmail}
            </a>{" "}
            with the subject <strong>&ldquo;Abuse Report&rdquo;</strong>, the sender&apos;s
            Instagram handle, and screenshots or timestamps.
          </p>
        </section>
      </LegalPageShell>
    </>
  );
}
