import Link from "next/link";
import {
  ArrowRight,
  ChatCircleDots,
  CheckCircle,
  Circle,
  FilmSlate,
  Users,
  WarningCircle,
} from "@phosphor-icons/react/dist/ssr";
import { getEnvReadiness } from "@/lib/env";
import { getActiveWorkspaceContext } from "@/lib/supabase/workspace";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export default async function DashboardOverviewPage() {
  const env = getEnvReadiness();
  const { context } = await getActiveWorkspaceContext();

  let inboundCaught = 0;
  let dmsSent = 0;
  let emailsCaptured = 0;
  let hotLeads = 0;
  let pendingDrafts = 0;
  let failedPosts = 0;
  let connectedAccounts: Array<{
    id: string;
    handle: string;
    token_expires_at: string | null;
  }> = [];

  if (context) {
    const supabase = await createSupabaseServerClient();
    const [inRes, outRes, emailRes, hotRes, draftRes, failRes, acctRes] =
      await Promise.all([
        supabase
          .from("messages")
          .select("id", { count: "exact", head: true })
          .eq("workspace_id", context.workspaceId)
          .eq("direction", "inbound"),
        supabase
          .from("messages")
          .select("id", { count: "exact", head: true })
          .eq("workspace_id", context.workspaceId)
          .eq("direction", "outbound")
          .eq("delivery_state", "sent"),
        supabase
          .from("leads")
          .select("id", { count: "exact", head: true })
          .eq("workspace_id", context.workspaceId)
          .not("email", "is", null),
        supabase
          .from("leads")
          .select("id", { count: "exact", head: true })
          .eq("workspace_id", context.workspaceId)
          .eq("intent", "hot"),
        supabase
          .from("messages")
          .select("id", { count: "exact", head: true })
          .eq("workspace_id", context.workspaceId)
          .eq("delivery_state", "draft_pending"),
        supabase
          .from("scheduled_posts")
          .select("id", { count: "exact", head: true })
          .eq("workspace_id", context.workspaceId)
          .eq("status", "failed"),
        supabase
          .from("social_accounts")
          .select("id, handle, token_expires_at")
          .eq("workspace_id", context.workspaceId)
          .eq("is_active", true),
      ]);

    inboundCaught = inRes.count ?? 0;
    dmsSent = outRes.count ?? 0;
    emailsCaptured = emailRes.count ?? 0;
    hotLeads = hotRes.count ?? 0;
    pendingDrafts = draftRes.count ?? 0;
    failedPosts = failRes.count ?? 0;
    connectedAccounts = acctRes.data ?? [];
  }

  const checklist = [
    { label: "Encryption key (AES-256-GCM)", ready: env.encryptionKey },
    { label: "Supabase Postgres & Auth", ready: env.supabase.ready },
    { label: "Meta Instagram Dev App", ready: env.meta.ready },
    { label: "Upstash QStash queues", ready: env.qstash.ready },
    { label: "Cloudflare R2 storage", ready: env.r2.ready },
    { label: "AI Provider key", ready: env.ai.ready },
    { label: "Dodo Payments billing", ready: env.dodoPayments.ready },
  ];

  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="font-mono text-xs uppercase tracking-[0.12em] text-[#60A5FA]">
            Phase 4 · Daily Outcomes
          </p>
          <h1 className="font-display mt-2 text-3xl font-medium tracking-[-0.03em] text-white">
            Overview
          </h1>
          <p className="mt-1.5 text-sm text-[#94A3B8]">
            Live outcomes from Supabase for your workspace. Zero fabricated numbers.
          </p>
        </div>

        <Link
          href="/dashboard/schedule"
          className="inline-flex items-center gap-2 rounded-xl bg-[#1D4ED8] px-4 py-2.5 text-sm font-medium text-white hover:bg-[#1E40AF]"
        >
          Schedule + Playbook
          <ArrowRight className="h-4 w-4" weight="bold" />
        </Link>
      </div>

      {/* Live Daily Outcomes */}
      <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
        {[
          { label: "Inbound Caught", value: inboundCaught },
          { label: "DMs Sent", value: dmsSent },
          { label: "Emails Captured", value: emailsCaptured },
          { label: "Hot Leads", value: hotLeads },
          { label: "Pending Drafts", value: pendingDrafts },
          { label: "Failed Reels", value: failedPosts, alert: failedPosts > 0 },
        ].map((card) => (
          <div
            key={card.label}
            className={`rounded-2xl border p-4 ${
              card.alert
                ? "border-red-500/40 bg-red-500/10"
                : "border-white/10 bg-[#121620]"
            }`}
          >
            <p className="text-[0.72rem] font-medium text-[#94A3B8]">
              {card.label}
            </p>
            <p className="mt-2 font-mono text-2xl font-semibold text-white tabular-nums">
              {card.value}
            </p>
          </div>
        ))}
      </div>

      {/* ManyChat-inspired Quick Start Cards */}
      <div className="mt-6 grid gap-4 md:grid-cols-3">
        {[
          {
            href: "/dashboard/schedule",
            title: "Schedule Reel + Playbook",
            desc: "Upload an MP4 to R2 and attach a 3-field automation in under 90s.",
            icon: FilmSlate,
          },
          {
            href: "/dashboard/inbox",
            title: "Review Pending Drafts",
            desc: "Approve, edit, or dismiss AI replies inside the Realtime 3-pane Inbox.",
            icon: ChatCircleDots,
          },
          {
            href: "/dashboard/leads",
            title: "Export Captured Leads",
            desc: "Filter hot leads and download formula-safe CSV or JSON.",
            icon: Users,
          },
        ].map((item) => {
          const Icon = item.icon;
          return (
            <Link
              key={item.href}
              href={item.href}
              className="group rounded-2xl border border-white/10 bg-[#121620] p-5 transition-colors hover:border-[#3B82F6]/50"
            >
              <Icon className="h-5 w-5 text-[#60A5FA]" weight="duotone" />
              <p className="mt-3 text-sm font-semibold text-white group-hover:text-[#93C5FD]">
                {item.title}
              </p>
              <p className="mt-1 text-xs leading-relaxed text-[#94A3B8]">
                {item.desc}
              </p>
            </Link>
          );
        })}
      </div>

      {/* IG Token Health */}
      {connectedAccounts.length > 0 ? (
        <div className="mt-6 rounded-2xl border border-white/10 bg-[#121620] p-5">
          <h2 className="font-display text-base font-medium text-white">
            Instagram Token Health
          </h2>
          <div className="mt-3 flex flex-wrap gap-2">
            {connectedAccounts.map((acct) => {
              const daysLeft = acct.token_expires_at
                ? Math.ceil(
                    (new Date(acct.token_expires_at).getTime() - Date.now()) /
                      (24 * 60 * 60 * 1000)
                  )
                : null;
              const expiringSoon = daysLeft !== null && daysLeft < 14;
              return (
                <span
                  key={acct.id}
                  className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 font-mono text-xs ${
                    expiringSoon
                      ? "border-amber-500/30 bg-amber-500/10 text-amber-200"
                      : "border-emerald-500/30 bg-emerald-500/10 text-emerald-200"
                  }`}
                >
                  {expiringSoon ? (
                    <WarningCircle className="h-3.5 w-3.5" weight="fill" />
                  ) : (
                    <CheckCircle className="h-3.5 w-3.5" weight="fill" />
                  )}
                  @{acct.handle}
                  {daysLeft !== null ? ` · ${daysLeft}d left` : ""}
                </span>
              );
            })}
          </div>
        </div>
      ) : null}

      {/* Live Env Readiness Panel */}
      <div className="mt-6 rounded-2xl border border-white/10 bg-[#121620] p-6">
        <h2 className="font-display text-lg font-medium text-white">
          Infrastructure Readiness
        </h2>
        <p className="mt-1 text-xs text-[#94A3B8]">
          Run <code className="font-mono text-[#60A5FA]">npm run doctor</code> locally to inspect individual keys without printing secrets.
        </p>

        <ul className="mt-5 grid gap-3 sm:grid-cols-2">
          {checklist.map((item) => (
            <li
              key={item.label}
              className="flex items-center gap-2.5 rounded-xl border border-white/8 bg-[#0B0D12] px-4 py-3 text-sm"
            >
              {item.ready ? (
                <CheckCircle className="h-4.5 w-4.5 shrink-0 text-emerald-400" weight="fill" />
              ) : (
                <Circle className="h-4.5 w-4.5 shrink-0 text-[#475569]" />
              )}
              <span className={item.ready ? "text-white" : "text-[#94A3B8]"}>
                {item.label}
              </span>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
