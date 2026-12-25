import { z } from "zod";
import { NextRequest, NextResponse } from "next/server";
import {
  ALLOWED_MEDIA_MIME_TYPES,
  MAX_MEDIA_BYTES,
} from "@inboxhog/shared";
import { getActiveWorkspaceContext } from "@/lib/supabase/workspace";
import { getCanonicalAppUrl } from "@/lib/qstash";
import { isAllowedMutationOrigin, readBoundedJson } from "@/lib/http-security";
import { presignWorkspaceUpload } from "@/lib/r2";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { requireWorkspaceAccessResponse } from "@/lib/usage-quotas";
import { enforceRateLimit, rateLimitJsonResponse } from "@/lib/rate-limit";

const PresignRequestSchema = z.object({
  mimeType: z.enum(ALLOWED_MEDIA_MIME_TYPES),
  fileSizeBytes: z.number().int().positive().max(MAX_MEDIA_BYTES),
});

export async function POST(request: NextRequest) {
  const rl = enforceRateLimit(request, "media:presign", {
    windowMs: 5 * 60 * 1000,
    maxRequests: 30,
  });
  if (!rl.ok) return rateLimitJsonResponse(rl.retryAfterSec);

  const canonicalOrigin = getCanonicalAppUrl(request.nextUrl.origin);
  if (!isAllowedMutationOrigin(request, canonicalOrigin)) {
    return NextResponse.json(
      { error: "Cross-origin request denied." },
      { status: 403 }
    );
  }

  const { authenticated, context } = await getActiveWorkspaceContext();
  if (!authenticated || !context) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  }

  const entitlementErr = await requireWorkspaceAccessResponse(
    createSupabaseAdminClient(),
    context.workspaceId,
    "reel_scheduler",
    context.email
  );
  if (entitlementErr) return entitlementErr;

  const body = await readBoundedJson(request, 4_096);
  if (!body.ok) {
    return NextResponse.json({ error: body.error }, { status: body.status });
  }

  const parsed = PresignRequestSchema.safeParse(body.data);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid upload request.", details: parsed.error.flatten() },
      { status: 400 }
    );
  }

  const presigned = presignWorkspaceUpload({
    workspaceId: context.workspaceId,
    mimeType: parsed.data.mimeType,
    fileSizeBytes: parsed.data.fileSizeBytes,
  });

  if (!presigned.ok) {
    return NextResponse.json(
      { error: presigned.error },
      { status: presigned.status }
    );
  }

  return NextResponse.json({
    uploadUrl: presigned.uploadUrl,
    objectKey: presigned.objectKey,
    publicUrl: presigned.publicUrl,
    contentType: presigned.contentType,
    expiresInSeconds: presigned.expiresInSeconds,
  });
}
