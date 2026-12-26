import crypto from "node:crypto";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";

export const TEAM_INVITE_TTL_MS = 7 * 24 * 60 * 60 * 1000;
export const ACTIVE_WORKSPACE_COOKIE = "inboxhog_workspace_id";

export interface TeamInviteTokenPayload {
  invitationId: string;
  workspaceId: string;
  email: string;
  iat: number;
}

function deriveInviteKey(tokenEncryptionKeyHex: string): Buffer {
  const normalized = tokenEncryptionKeyHex.trim();
  if (!/^[0-9a-f]{64}$/i.test(normalized)) {
    throw new Error("TOKEN_ENCRYPTION_KEY must be a 64-character hex string.");
  }
  // Domain-separated HMAC key derived from TOKEN_ENCRYPTION_KEY.
  return crypto
    .createHmac("sha256", Buffer.from(normalized, "hex"))
    .update("inboxhog:team-invite:v1", "utf8")
    .digest();
}

function toBase64Url(buf: Buffer): string {
  return buf
    .toString("base64")
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/g, "");
}

function fromBase64Url(input: string): Buffer | null {
  if (!/^[A-Za-z0-9\-_]+$/.test(input)) return null;
  const padded = input.replace(/-/g, "+").replace(/_/g, "/");
  return Buffer.from(padded, "base64");
}

export function signTeamInviteToken(
  payload: TeamInviteTokenPayload,
  tokenEncryptionKeyHex: string
): string {
  const key = deriveInviteKey(tokenEncryptionKeyHex);
  const normalized: TeamInviteTokenPayload = {
    invitationId: payload.invitationId,
    workspaceId: payload.workspaceId,
    email: payload.email.trim().toLowerCase(),
    iat: payload.iat,
  };
  const body = toBase64Url(Buffer.from(JSON.stringify(normalized), "utf8"));
  const sig = toBase64Url(
    crypto.createHmac("sha256", key).update(body, "utf8").digest()
  );
  return `${body}.${sig}`;
}

export function verifyTeamInviteToken(
  token: string | undefined | null,
  tokenEncryptionKeyHex: string,
  nowMs: number = Date.now()
): TeamInviteTokenPayload | null {
  if (
    !token ||
    typeof token !== "string" ||
    !/^[0-9a-f]{64}$/i.test(tokenEncryptionKeyHex.trim())
  ) {
    return null;
  }
  const parts = token.trim().split(".");
  if (parts.length !== 2) return null;
  const [body, sig] = parts;
  if (!body || !sig) return null;

  const actualSig = fromBase64Url(sig);
  const key = deriveInviteKey(tokenEncryptionKeyHex);
  const expectedSig = crypto
    .createHmac("sha256", key)
    .update(body, "utf8")
    .digest();
  if (!actualSig || actualSig.length !== expectedSig.length) return null;
  if (!crypto.timingSafeEqual(actualSig, expectedSig)) return null;

  const payloadBuf = fromBase64Url(body);
  if (!payloadBuf) return null;

  let parsed: TeamInviteTokenPayload;
  try {
    parsed = JSON.parse(payloadBuf.toString("utf8")) as TeamInviteTokenPayload;
  } catch {
    return null;
  }

  if (
    typeof parsed.invitationId !== "string" ||
    !parsed.invitationId ||
    typeof parsed.workspaceId !== "string" ||
    !parsed.workspaceId ||
    typeof parsed.email !== "string" ||
    !parsed.email ||
    typeof parsed.iat !== "number" ||
    !Number.isFinite(parsed.iat)
  ) {
    return null;
  }

  if (nowMs - parsed.iat > TEAM_INVITE_TTL_MS || parsed.iat > nowMs + 60_000) {
    return null;
  }

  return {
    invitationId: parsed.invitationId,
    workspaceId: parsed.workspaceId,
    email: parsed.email.trim().toLowerCase(),
    iat: parsed.iat,
  };
}

export function buildTeamInviteUrl(
  canonicalOrigin: string,
  payload: TeamInviteTokenPayload,
  tokenEncryptionKeyHex?: string
): string | null {
  const key = (
    tokenEncryptionKeyHex ?? process.env.TOKEN_ENCRYPTION_KEY ?? ""
  ).trim();
  if (!/^[0-9a-f]{64}$/i.test(key)) return null;
  try {
    const token = signTeamInviteToken(payload, key);
    return `${canonicalOrigin.replace(/\/+$/, "")}/invite/accept?token=${encodeURIComponent(token)}`;
  } catch {
    return null;
  }
}

export interface EnrichedTeamMember {
  user_id: string;
  role: string;
  created_at: string;
  email: string | null;
  full_name: string | null;
}

export async function resolveTeamMemberProfiles(
  members: Array<{ user_id: string; role: string; created_at: string }>
): Promise<EnrichedTeamMember[]> {
  if (members.length === 0) return [];
  let admin: ReturnType<typeof createSupabaseAdminClient> | null = null;
  try {
    admin = createSupabaseAdminClient();
  } catch {
    admin = null;
  }

  const slice = members.slice(0, 25);
  const resolved = await Promise.all(
    slice.map(async (m) => {
      if (!admin) {
        return { ...m, email: null, full_name: null };
      }
      try {
        const res = await admin.auth.admin.getUserById(m.user_id);
        const u = res.data?.user;
        const meta = (u?.user_metadata ?? {}) as Record<string, unknown>;
        const fullName =
          typeof meta.full_name === "string" && meta.full_name.trim()
            ? meta.full_name.trim()
            : typeof meta.name === "string" && meta.name.trim()
              ? meta.name.trim()
              : null;
        return {
          ...m,
          email: u?.email ?? null,
          full_name: fullName,
        };
      } catch {
        return { ...m, email: null, full_name: null };
      }
    })
  );

  if (members.length > 25) {
    return [
      ...resolved,
      ...members.slice(25).map((m) => ({ ...m, email: null, full_name: null })),
    ];
  }
  return resolved;
}

export type AcceptTeamInviteResult =
  | {
      ok: true;
      workspaceId: string;
      workspaceName: string;
      role: string;
      groupName: string;
      alreadyMember?: boolean;
    }
  | {
      ok: false;
      status: number;
      error: "invalid_token" | "not_found" | "email_mismatch" | "server_error";
      message: string;
      expectedEmail?: string;
    };

export async function acceptTeamInvitation(input: {
  token: string;
  userId: string;
  userEmail: string;
}): Promise<AcceptTeamInviteResult> {
  const encryptionKey = (process.env.TOKEN_ENCRYPTION_KEY ?? "").trim();
  const payload = verifyTeamInviteToken(input.token, encryptionKey);
  if (!payload) {
    return {
      ok: false,
      status: 400,
      error: "invalid_token",
      message: "This invitation link is invalid or has expired.",
    };
  }

  let admin: ReturnType<typeof createSupabaseAdminClient>;
  try {
    admin = createSupabaseAdminClient();
  } catch {
    return {
      ok: false,
      status: 500,
      error: "server_error",
      message: "Invitation acceptance is temporarily unavailable.",
    };
  }

  const invRes = await admin
    .from("workspace_invitations")
    .select("id, workspace_id, email, role, group_name, status, workspaces(name)")
    .eq("id", payload.invitationId)
    .eq("workspace_id", payload.workspaceId)
    .maybeSingle();

  if (invRes.error || !invRes.data) {
    return {
      ok: false,
      status: 404,
      error: "not_found",
      message: "This invitation could not be found or has been revoked.",
    };
  }

  const inv = invRes.data;
  const rawWs = inv.workspaces as { name?: string } | Array<{ name?: string }> | null;
  const wsName =
    (Array.isArray(rawWs) ? rawWs[0]?.name : rawWs?.name)?.trim() ||
    "InboxHog Workspace";

  const normalizedUserEmail = input.userEmail.trim().toLowerCase();
  const normalizedInviteEmail = inv.email.trim().toLowerCase();
  if (!normalizedUserEmail || normalizedUserEmail !== normalizedInviteEmail) {
    return {
      ok: false,
      status: 403,
      error: "email_mismatch",
      message: `Please sign in as ${inv.email} to accept this invitation.`,
      expectedEmail: inv.email,
    };
  }

  if (inv.status === "revoked") {
    return {
      ok: false,
      status: 404,
      error: "not_found",
      message: "This invitation has been revoked by the workspace admin.",
    };
  }

  if (inv.status === "accepted") {
    const existing = await admin
      .from("workspace_members")
      .select("workspace_id")
      .eq("workspace_id", inv.workspace_id)
      .eq("user_id", input.userId)
      .maybeSingle();
    if (existing.data) {
      return {
        ok: true,
        workspaceId: inv.workspace_id,
        workspaceName: wsName,
        role: inv.role,
        groupName: inv.group_name,
        alreadyMember: true,
      };
    }
  }

  const memberUpsert = await admin
    .from("workspace_members")
    .upsert(
      {
        workspace_id: inv.workspace_id,
        user_id: input.userId,
        role: inv.role === "admin" ? "admin" : "member",
      },
      { onConflict: "workspace_id,user_id" }
    );

  if (memberUpsert.error) {
    return {
      ok: false,
      status: 500,
      error: "server_error",
      message: "Could not add you to this workspace. Please try again.",
    };
  }

  await admin
    .from("workspace_invitations")
    .update({ status: "accepted" })
    .eq("id", inv.id)
    .eq("workspace_id", inv.workspace_id);

  return {
    ok: true,
    workspaceId: inv.workspace_id,
    workspaceName: wsName,
    role: inv.role,
    groupName: inv.group_name,
  };
}
