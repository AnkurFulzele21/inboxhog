import { cache } from "react";
import { createSupabaseServerClient } from "./server";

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
  plan: string;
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

  const membership = await supabase
    .from("workspace_members")
    .select("workspace_id, role, workspaces(name, subscriptions(plan))")
    .eq("user_id", user.id)
    .order("created_at", { ascending: true })
    .limit(1)
    .maybeSingle();

  if (membership.error) {
    const msg = membership.error.message.toLowerCase();
    const schemaMissing =
      msg.includes("does not exist") || msg.includes("could not find the table");
    return {
      authenticated: true,
      userEmail: user.email ?? null,
      context: null,
      schemaMissing,
    };
  }

  if (!membership.data) {
    return {
      authenticated: true,
      userEmail: user.email ?? null,
      context: null,
      schemaMissing: false,
    };
  }

  type WorkspaceJoin = {
    name?: string;
    subscriptions?: { plan?: string } | Array<{ plan?: string }> | null;
  };
  const rawWs = membership.data.workspaces as
    | WorkspaceJoin
    | WorkspaceJoin[]
    | null;
  const wsObj = Array.isArray(rawWs) ? rawWs[0] : rawWs;
  const wsName = wsObj?.name;
  const rawSub = wsObj?.subscriptions;
  const plan = Array.isArray(rawSub) ? rawSub[0]?.plan : rawSub?.plan;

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
      workspaceId: membership.data.workspace_id,
      workspaceName: wsName || "My Studio",
      role: membership.data.role,
      plan: plan || "free",
    },
  };
});
