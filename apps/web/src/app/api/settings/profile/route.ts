import { z } from "zod";
import { NextRequest, NextResponse } from "next/server";
import { isWorkspaceMediaKey } from "@inboxhog/shared";
import { getActiveWorkspaceContext } from "@/lib/supabase/workspace";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getCanonicalAppUrl } from "@/lib/qstash";
import { isAllowedMutationOrigin, readBoundedJson } from "@/lib/http-security";
import { enforceRateLimit, rateLimitJsonResponse } from "@/lib/rate-limit";
import { getPublicMediaUrl } from "@/lib/r2";

const NO_STORE = { "Cache-Control": "no-store" };

const ProfileUpdateSchema = z.object({
  fullName: z.string().trim().max(80).optional(),
  jobTitle: z.string().trim().max(80).optional(),
  bio: z.string().trim().max(280).optional(),
  avatarObjectKey: z.string().trim().max(300).nullable().optional(),
  avatarUrl: z.string().trim().max(500).nullable().optional(),
});

function extractCanonicalWorkspaceAvatarUrl(
  raw: string,
  workspaceId: string
): string | null {
  const publicBase = (process.env.R2_PUBLIC_URL ?? "").trim().replace(/\/+$/, "");
  if (!publicBase) return null;
  try {
    const parsed = new URL(raw);
    const base = new URL(publicBase);
    if (
      parsed.protocol !== "https:" ||
      parsed.username ||
      parsed.password ||
      parsed.search ||
      parsed.hash ||
      parsed.origin !== base.origin
    ) {
      return null;
    }
    const basePath = base.pathname.replace(/\/+$/, "");
    const rawPath = parsed.pathname;
    if (basePath && !rawPath.startsWith(`${basePath}/`)) return null;
    const key = rawPath.slice(basePath ? basePath.length : 0).replace(/^\/+/, "");
    if (!key || key.includes("//")) return null;
    const lower = key.toLowerCase();
    if (!lower.endsWith(".jpg") && !lower.endsWith(".jpeg") && !lower.endsWith(".png")) {
      return null;
    }
    if (!isWorkspaceMediaKey(key, workspaceId)) return null;
    return getPublicMediaUrl(key);
  } catch {
    return null;
  }
}

export async function GET() {
  const { authenticated, context } = await getActiveWorkspaceContext();
  if (!authenticated || !context) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 401, headers: NO_STORE });
  }

  return NextResponse.json(
    {
      profile: {
        email: context.email,
        fullName: context.userFullName ?? "",
        jobTitle: context.userJobTitle ?? "",
        bio: context.userBio ?? "",
        avatarUrl: context.userAvatarUrl ?? null,
      },
    },
    { status: 200, headers: NO_STORE }
  );
}

export async function PATCH(request: NextRequest) {
  const rl = enforceRateLimit(request, "settings:profile:patch", {
    windowMs: 60_000,
    maxRequests: 20,
  });
  if (!rl.ok) {
    return rateLimitJsonResponse(rl.retryAfterSec);
  }

  const canonicalOrigin = getCanonicalAppUrl(request.nextUrl.origin);
  if (!isAllowedMutationOrigin(request, canonicalOrigin)) {
    return NextResponse.json(
      { error: "Cross-origin request denied." },
      { status: 403, headers: NO_STORE }
    );
  }

  const { authenticated, context } = await getActiveWorkspaceContext();
  if (!authenticated || !context) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 401, headers: NO_STORE });
  }

  const body = await readBoundedJson(request, 8_192);
  if (!body.ok) {
    return NextResponse.json(
      { error: body.error },
      { status: body.status, headers: NO_STORE }
    );
  }

  const parsed = ProfileUpdateSchema.safeParse(body.data);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid profile details.", details: parsed.error.flatten() },
      { status: 400, headers: NO_STORE }
    );
  }

  const supabase = await createSupabaseServerClient();
  const metaPatch: Record<string, unknown> = {};

  if (parsed.data.fullName !== undefined) {
    metaPatch.full_name = parsed.data.fullName;
  }
  if (parsed.data.jobTitle !== undefined) {
    metaPatch.job_title = parsed.data.jobTitle;
  }
  if (parsed.data.bio !== undefined) {
    metaPatch.bio = parsed.data.bio;
  }

  if (parsed.data.avatarObjectKey !== undefined) {
    if (!parsed.data.avatarObjectKey) {
      metaPatch.avatar_url = null;
      metaPatch.picture = null;
      metaPatch.avatar_removed = true;
    } else {
      const key = parsed.data.avatarObjectKey;
      const lower = key.toLowerCase();
      if (
        !isWorkspaceMediaKey(key, context.workspaceId) ||
        (!lower.endsWith(".jpg") && !lower.endsWith(".jpeg") && !lower.endsWith(".png"))
      ) {
        return NextResponse.json(
          { error: "Invalid profile photo key." },
          { status: 400, headers: NO_STORE }
        );
      }
      const resolvedUrl = getPublicMediaUrl(key);
      if (!resolvedUrl) {
        return NextResponse.json(
          { error: "Media public URL is not configured." },
          { status: 503, headers: NO_STORE }
        );
      }
      metaPatch.avatar_url = resolvedUrl;
      metaPatch.avatar_removed = false;
    }
  } else if (parsed.data.avatarUrl !== undefined) {
    if (!parsed.data.avatarUrl) {
      metaPatch.avatar_url = null;
      metaPatch.picture = null;
      metaPatch.avatar_removed = true;
    } else {
      const canonical = extractCanonicalWorkspaceAvatarUrl(
        parsed.data.avatarUrl,
        context.workspaceId
      );
      if (!canonical) {
        return NextResponse.json(
          { error: "Avatar URL must be a verified workspace image uploaded to R2." },
          { status: 400, headers: NO_STORE }
        );
      }
      metaPatch.avatar_url = canonical;
      metaPatch.avatar_removed = false;
    }
  }

  if (Object.keys(metaPatch).length === 0) {
    return NextResponse.json(
      { error: "No profile changes provided." },
      { status: 400, headers: NO_STORE }
    );
  }

  const { data: updatedUser, error: updateErr } = await supabase.auth.updateUser({
    data: metaPatch,
  });

  if (updateErr) {
    return NextResponse.json(
      { error: "Could not save profile changes." },
      { status: 500, headers: NO_STORE }
    );
  }

  const finalMeta = (updatedUser?.user?.user_metadata ?? {}) as Record<string, unknown>;
  return NextResponse.json(
    {
      profile: {
        email: context.email,
        fullName: typeof finalMeta.full_name === "string" ? finalMeta.full_name : "",
        jobTitle: typeof finalMeta.job_title === "string" ? finalMeta.job_title : "",
        bio: typeof finalMeta.bio === "string" ? finalMeta.bio : "",
        avatarUrl: typeof finalMeta.avatar_url === "string" ? finalMeta.avatar_url : null,
      },
    },
    { status: 200, headers: NO_STORE }
  );
}
