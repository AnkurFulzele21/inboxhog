import type { Metadata } from "next";
import Link from "next/link";
import { SignOut, UsersThree, WarningCircle } from "@phosphor-icons/react/dist/ssr";
import { InboxHogLogo } from "@/components/landing/InboxHogLogo";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { verifyTeamInviteToken } from "@/lib/team-invite-token";
import { AcceptInviteClient } from "@/components/dashboard/AcceptInviteClient";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Accept Team Invitation | InboxHog",
  robots: { index: false, follow: false },
};

export default async function AcceptInvitePage(props: {
  searchParams: Promise<{ token?: string }>;
}) {
  const { token: rawToken } = await props.searchParams;
  const token = typeof rawToken === "string" ? rawToken.trim() : "";
  const encryptionKey = (process.env.TOKEN_ENCRYPTION_KEY ?? "").trim();

  const payload = token ? verifyTeamInviteToken(token, encryptionKey) : null;

  let invite: {
    id: string;
    workspace_id: string;
    email: string;
    role: string;
    group_name: string;
    status: string;
    workspaceName: string;
  } | null = null;
  let errorMessage: string | null = null;

  if (!payload) {
    errorMessage = "This invitation link is missing, invalid, or has expired.";
  } else {
    try {
      const admin = createSupabaseAdminClient();
      const invRes = await admin
        .from("workspace_invitations")
        .select("id, workspace_id, email, role, group_name, status, workspaces(name)")
        .eq("id", payload.invitationId)
        .eq("workspace_id", payload.workspaceId)
        .maybeSingle();

      if (invRes.error || !invRes.data || invRes.data.status === "revoked") {
        errorMessage =
          "This invitation could not be found or was revoked by the workspace admin.";
      } else {
        const rawWs = invRes.data.workspaces as
          | { name?: string }
          | Array<{ name?: string }>
          | null;
        const workspaceName =
          (Array.isArray(rawWs) ? rawWs[0]?.name : rawWs?.name)?.trim() ||
          "InboxHog Workspace";
        invite = {
          id: invRes.data.id,
          workspace_id: invRes.data.workspace_id,
          email: invRes.data.email,
          role: invRes.data.role,
          group_name: invRes.data.group_name,
          status: invRes.data.status,
          workspaceName,
        };
      }
    } catch {
      errorMessage = "Invitation service is temporarily unavailable. Please try again.";
    }
  }

  let currentUserEmail: string | null = null;
  try {
    const supabase = await createSupabaseServerClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    currentUserEmail = user?.email ?? null;
  } catch {
    currentUserEmail = null;
  }

  const returnPath = `/invite/accept?token=${encodeURIComponent(token)}`;
  const emailMatches =
    Boolean(currentUserEmail) &&
    Boolean(invite) &&
    currentUserEmail!.trim().toLowerCase() === invite!.email.trim().toLowerCase();

  return (
    <div className="flex min-h-dvh flex-col items-center justify-center bg-[#EEF2F6] px-4 py-12 text-[#0B0D12]">
      <div className="mb-6">
        <Link href="/" className="inline-flex items-center">
          <InboxHogLogo size={28} wordmarkClassName="text-[1.15rem]" />
        </Link>
      </div>

      <main className="w-full max-w-[440px] rounded-[24px] border border-[#E4E7EC] bg-white p-7 text-center shadow-[0_24px_60px_-22px_rgba(11,13,18,0.18),0_1px_2px_rgba(11,13,18,0.04)]">
        {errorMessage || !invite ? (
          <div className="space-y-4">
            <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-[#FEF3F2] text-[#B42318]">
              <WarningCircle className="h-6 w-6" weight="fill" />
            </span>
            <div>
              <h1 className="font-display text-xl font-semibold tracking-[-0.02em] text-[#0B0D12]">
                Invitation unavailable
              </h1>
              <p className="mt-1.5 text-sm leading-relaxed text-[#525866]">
                {errorMessage || "Ask your workspace admin to send a fresh invite link."}
              </p>
            </div>
            <Link
              href="/login"
              className="inline-flex h-10 w-full items-center justify-center rounded-full bg-[#1D4ED8] px-5 text-sm font-semibold text-white transition-colors hover:bg-[#1E40AF]"
            >
              Go to sign in
            </Link>
          </div>
        ) : (
          <div className="space-y-5">
            <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl border border-[#DBEAFE] bg-[#EFF6FF] text-[#1D4ED8] shadow-[0_8px_20px_-10px_rgba(29,78,216,0.35)]">
              <UsersThree className="h-6 w-6" weight="fill" />
            </span>

            <div>
              <h1 className="font-display text-xl font-semibold tracking-[-0.02em] text-[#0B0D12]">
                Join {invite.workspaceName}
              </h1>
              <p className="mt-1.5 text-sm leading-relaxed text-[#525866]">
                You&apos;ve been invited as{" "}
                <strong className="capitalize text-[#0B0D12]">{invite.role}</strong>{" "}
                in the <strong className="text-[#0B0D12]">{invite.group_name}</strong>{" "}
                group.
              </p>
            </div>

            <div className="rounded-2xl border border-[#E4E7EC] bg-[#F8FAFC] px-4 py-3 text-left text-xs">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[#667085]">Invited email</span>
                <span className="truncate font-semibold text-[#0B0D12]">
                  {invite.email}
                </span>
              </div>
              <div className="mt-1.5 flex items-center justify-between gap-2">
                <span className="text-[#667085]">Workspace</span>
                <span className="truncate font-medium text-[#344054]">
                  {invite.workspaceName}
                </span>
              </div>
            </div>

            {!currentUserEmail ? (
              <div className="space-y-2.5">
                <Link
                  href={`/login?mode=signup&next=${encodeURIComponent(returnPath)}`}
                  className="inline-flex h-11 w-full items-center justify-center rounded-full bg-[#1D4ED8] px-5 text-sm font-semibold text-white shadow-[0_10px_24px_-8px_rgba(29,78,216,0.45)] transition-all hover:bg-[#1E40AF] active:scale-[0.98]"
                >
                  Create account &amp; join
                </Link>
                <Link
                  href={`/login?next=${encodeURIComponent(returnPath)}`}
                  className="inline-flex h-10 w-full items-center justify-center rounded-full border border-[#E4E7EC] bg-white px-5 text-xs font-semibold text-[#344054] transition-colors hover:bg-[#F8F9FB] hover:text-[#0B0D12]"
                >
                  Already have an account? Sign in
                </Link>
              </div>
            ) : emailMatches ? (
              <AcceptInviteClient token={token} workspaceName={invite.workspaceName} />
            ) : (
              <div className="space-y-3">
                <div className="rounded-xl border border-[#FECDCA] bg-[#FEF3F2] px-3.5 py-2.5 text-left text-xs text-[#B42318]">
                  You&apos;re signed in as <strong>{currentUserEmail}</strong>, but this invite was sent to <strong>{invite.email}</strong>.
                </div>
                <form action="/auth/signout" method="post">
                  <button
                    type="submit"
                    className="inline-flex h-10 w-full items-center justify-center gap-1.5 rounded-full border border-[#E4E7EC] bg-white px-5 text-xs font-semibold text-[#0B0D12] transition-colors hover:bg-[#F8F9FB]"
                  >
                    <SignOut className="h-3.5 w-3.5" />
                    Sign out and switch account
                  </button>
                </form>
              </div>
            )}
          </div>
        )}
      </main>
    </div>
  );
}
