import { cache } from "react";
import { cookies } from "next/headers";
import {
  isOwnerBypassEmail,
  resolveWorkspaceEntitlement,
  type PlanId,
  type SubscriptionRecordInput,
} from "@inboxhog/shared";
import { createSupabaseServerClient } from "./server";
import { createSupabaseAdminClient } from "./admin";
import { ACTIVE_WORKSPACE_COOKIE } from "@/lib/team-invite-token";

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export interface WorkspaceContext {
  userId: string;
  email: string;
  userFullName: string | null;
  userAvatarUrl: string | null;
  userJobTitle: string | null;
  userBio: string | null;
  workspaceId: string;
  workspaceName: string;
  role: string;
  plan: PlanId;
  rawPlan: PlanId;
  subscriptionStatus: string;
  subscriptionProvider: string;
  hasActiveAccess: boolean;
  isTrialing: boolean;
  isNoCardTrial: boolean;
  trialUsed: boolean;
  trialEndsAt: string | null;
  isBypassed: boolean;
}

/**
 * Loads the authenticated user's primary workspace via RLS-scoped Supabase client.
 * Memoized per request with React `cache()`.
 * Returns null if unauthenticated or if the initial migration hasn't been applied yet.
 */
export const getActiveWorkspaceContext = cache(async (): Promise<{
  authenticated: boolean;
  userEmail: string | null;
  context: WorkspaceContext | null;
  schemaMissing: boolean;
}> => {
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return {
      authenticated: false,
      userEmail: null,
      context: null,
      schemaMissing: false,
    };
  }

  let preferredWorkspaceId: string | null = null;
  try {
    const cookieStore = await cookies();
    const rawCookie = cookieStore.get(ACTIVE_WORKSPACE_COOKIE)?.value?.trim() ?? "";
    if (UUID_RE.test(rawCookie)) {
      preferredWorkspaceId = rawCookie;
    }
  } catch {
    preferredWorkspaceId = null;
  }

  const membershipsRes = await supabase
    .from("workspace_members")
    .select(
      "workspace_id, role, workspaces(name, subscriptions(plan, status, provider, cancel_at_period_end, current_period_end, external_subscription_id))"
    )
    .eq("user_id", user.id)
    .order("created_at", { ascending: true })
    .limit(20);

  if (membershipsRes.error) {
    const msg = membershipsRes.error.message.toLowerCase();
    const schemaMissing =
      msg.includes("does not exist") || msg.includes("could not find the table");
    return {
      authenticated: true,
      userEmail: user.email ?? null,
      context: null,
      schemaMissing,
    };
  }

  const allMemberships = membershipsRes.data ?? [];
  if (allMemberships.length === 0) {
    return {
      authenticated: true,
      userEmail: user.email ?? null,
      context: null,
      schemaMissing: false,
    };
  }

  type WorkspaceJoin = {
    name?: string;
    subscriptions?:
      | SubscriptionRecordInput
      | SubscriptionRecordInput[]
      | null;
  };

  const subForMembership = (m: (typeof allMemberships)[number]) => {
    const rw = m.workspaces as WorkspaceJoin | WorkspaceJoin[] | null;
    const wo = Array.isArray(rw) ? rw[0] : rw;
    const rs = wo?.subscriptions;
    return Array.isArray(rs) ? rs[0] : rs;
  };

  const bypassOwnerEmails = new Map<string, string>();
  if (
    (process.env.OWNER_BYPASS_EMAILS ?? "").trim() &&
    !isOwnerBypassEmail(user.email ?? null)
  ) {
    const inactiveIds = allMemberships
      .filter((m) => {
        const ent = resolveWorkspaceEntitlement(subForMembership(m), {
          email: user.email ?? null,
        });
        return !ent.hasActiveAccess;
      })
      .map((m) => m.workspace_id);

    if (inactiveIds.length > 0) {
      try {
        const admin = createSupabaseAdminClient();
        const ownersRes = await admin
          .from("workspace_members")
          .select("workspace_id, user_id")
          .in("workspace_id", inactiveIds)
          .eq("role", "owner");
        if (!ownersRes.error && ownersRes.data?.length) {
          const uniqueOwnerIds = Array.from(
            new Set(ownersRes.data.map((row) => row.user_id))
          );
          const ownerEmailById = new Map<string, string>();
          await Promise.all(
            uniqueOwnerIds.map(async (uid) => {
              try {
                const res = await admin.auth.admin.getUserById(uid);
                const email = res.data?.user?.email;
                if (email && isOwnerBypassEmail(email)) {
                  ownerEmailById.set(uid, email);
                }
              } catch {
                // Skip individual lookup errors safely
              }
            })
          );
          for (const row of ownersRes.data) {
            const bypassEmail = ownerEmailById.get(row.user_id);
            if (bypassEmail) {
              bypassOwnerEmails.set(row.workspace_id, bypassEmail);
            }
          }
        }
      } catch {
        // Non-blocking fallback when admin client is unavailable
      }
    }
  }

  const entitlementFor = (m: (typeof allMemberships)[number]) =>
    resolveWorkspaceEntitlement(subForMembership(m), {
      email: bypassOwnerEmails.get(m.workspace_id) ?? user.email ?? null,
    });

  // Strict hierarchy: validated cookie matching user's own memberships -> active team workspace -> earliest membership
  const selectedMembership =
    (preferredWorkspaceId
      ? allMemberships.find((m) => m.workspace_id === preferredWorkspaceId)
      : undefined) ??
    allMemberships.find((m) => entitlementFor(m).hasActiveAccess) ??
    allMemberships[0];

  const rawWs = selectedMembership.workspaces as
    | WorkspaceJoin
    | WorkspaceJoin[]
    | null;
  const wsObj = Array.isArray(rawWs) ? rawWs[0] : rawWs;
  const wsName = wsObj?.name;

  const entitlement = entitlementFor(selectedMembership);

  const userMeta = (user.user_metadata ?? {}) as Record<string, unknown>;
  const userFullName =
    typeof userMeta.full_name === "string" && userMeta.full_name.trim()
      ? userMeta.full_name.trim()
      : typeof userMeta.name === "string" && userMeta.name.trim()
        ? userMeta.name.trim()
        : null;
  const rawAvatar =
    typeof userMeta.avatar_url === "string" && userMeta.avatar_url.trim()
      ? userMeta.avatar_url.trim()
      : userMeta.avatar_removed === true
        ? null
        : typeof userMeta.picture === "string" && userMeta.picture.trim()
          ? userMeta.picture.trim()
          : null;
  const r2PublicBase = (process.env.R2_PUBLIC_URL ?? "").trim().replace(/\/+$/, "");
  let allowedAvatarOrigin = "";
  try {
    if (r2PublicBase) allowedAvatarOrigin = new URL(r2PublicBase).origin;
  } catch {
    allowedAvatarOrigin = "";
  }
  const TRUSTED_AVATAR_HOSTS = new Set([
    "lh3.googleusercontent.com",
    "avatars.githubusercontent.com",
  ]);
  let userAvatarUrl: string | null = null;
  if (rawAvatar) {
    try {
      const parsedAvatar = new URL(rawAvatar);
      if (
        parsedAvatar.protocol === "https:" &&
        !parsedAvatar.username &&
        !parsedAvatar.password &&
        ((allowedAvatarOrigin && parsedAvatar.origin === allowedAvatarOrigin) ||
          TRUSTED_AVATAR_HOSTS.has(parsedAvatar.hostname.toLowerCase()))
      ) {
        userAvatarUrl = parsedAvatar.toString();
      }
    } catch {
      userAvatarUrl = null;
    }
  }
  const userJobTitle =
    typeof userMeta.job_title === "string" && userMeta.job_title.trim()
      ? userMeta.job_title.trim()
      : null;
  const userBio =
    typeof userMeta.bio === "string" && userMeta.bio.trim()
      ? userMeta.bio.trim()
      : null;

  return {
    authenticated: true,
    userEmail: user.email ?? null,
    schemaMissing: false,
    context: {
      userId: user.id,
      email: user.email ?? "Unknown",
      userFullName,
      userAvatarUrl,
      userJobTitle,
      userBio,
      workspaceId: selectedMembership.workspace_id,
      workspaceName: wsName || "My Studio",
      role: selectedMembership.role,
      plan: entitlement.effectivePlan,
      rawPlan: entitlement.rawPlan,
      subscriptionStatus: entitlement.status,
      subscriptionProvider: entitlement.provider,
      hasActiveAccess: entitlement.hasActiveAccess,
      isTrialing: entitlement.isTrialing,
      isNoCardTrial: entitlement.isNoCardTrial,
      trialUsed: entitlement.trialUsed,
      trialEndsAt: entitlement.trialEndsAt,
      isBypassed: entitlement.isBypassed,
    },
  };
});
