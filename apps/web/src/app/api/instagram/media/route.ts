import { z } from "zod";
import { NextRequest, NextResponse } from "next/server";
import { decryptSecret, SlidingWindowRateLimiter } from "@inboxhog/shared";
import { getActiveWorkspaceContext } from "@/lib/supabase/workspace";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { fetchInstagramMedia } from "@/lib/meta";
import { handleMetaComplianceError } from "@/lib/meta-compliance-runtime";
import { logError } from "@/lib/logger";

const mediaRateLimiter = new SlidingWindowRateLimiter({
  windowMs: 60_000,
  maxRequests: 30,
  maxTrackedKeys: 2_000,
});

const UuidSchema = z.string().uuid();

const NO_STORE_HEADERS = { "Cache-Control": "no-store" };

export async function GET(request: NextRequest) {
  const { authenticated, context } = await getActiveWorkspaceContext();
  if (!authenticated || !context) {
    return NextResponse.json(
      { error: "Unauthorized." },
      { status: 401, headers: NO_STORE_HEADERS }
    );
  }

  const rl = mediaRateLimiter.check(`ig-media:${context.workspaceId}`);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: "Too many Instagram feed refreshes. Please wait a moment." },
      {
        status: 429,
        headers: {
          ...NO_STORE_HEADERS,
          "Retry-After": String(rl.retryAfterSec),
        },
      }
    );
  }

  const requestedAccountId = request.nextUrl.searchParams.get("accountId")?.trim();
  if (requestedAccountId && !UuidSchema.safeParse(requestedAccountId).success) {
    return NextResponse.json(
      { error: "Invalid accountId parameter." },
      { status: 400, headers: NO_STORE_HEADERS }
    );
  }

  const encryptionKey = process.env.TOKEN_ENCRYPTION_KEY?.trim() ?? "";
  if (!/^[0-9a-f]{64}$/i.test(encryptionKey)) {
    return NextResponse.json(
      {
        accountId: requestedAccountId ?? null,
        handle: null,
        media: [],
        warning: "Encryption key is not configured on this server.",
      },
      { status: 200, headers: NO_STORE_HEADERS }
    );
  }

  // Verify tenant ownership via RLS-scoped server client first.
  const supabase = await createSupabaseServerClient();
  let query = supabase
    .from("social_accounts")
    .select("id, handle, external_account_id, is_active")
    .eq("workspace_id", context.workspaceId)
    .eq("is_active", true);

  if (requestedAccountId) {
    query = query.eq("id", requestedAccountId);
  } else {
    query = query.order("created_at", { ascending: false }).limit(1);
  }

  const acctCheck = await query.maybeSingle();
  if (acctCheck.error) {
    logError("instagram_media.account_lookup_failed", {
      workspaceId: context.workspaceId,
      message: acctCheck.error.message,
    });
    return NextResponse.json(
      { error: "Failed to load Instagram account." },
      { status: 500, headers: NO_STORE_HEADERS }
    );
  }

  if (!acctCheck.data) {
    return NextResponse.json(
      { accountId: null, handle: null, media: [] },
      { status: 200, headers: NO_STORE_HEADERS }
    );
  }

  // Fetch encrypted token with service-role scoped strictly to verified workspace + account.
  const admin = createSupabaseAdminClient();
  const secretRes = await admin
    .from("social_accounts")
    .select("access_token_enc")
    .eq("id", acctCheck.data.id)
    .eq("workspace_id", context.workspaceId)
    .eq("is_active", true)
    .maybeSingle();

  if (secretRes.error || !secretRes.data?.access_token_enc) {
    return NextResponse.json(
      {
        accountId: acctCheck.data.id,
        handle: acctCheck.data.handle,
        media: [],
        warning:
          "Instagram token could not be loaded. Reconnect this account in Settings.",
      },
      { status: 200, headers: NO_STORE_HEADERS }
    );
  }

  let accessToken: string;
  try {
    accessToken = decryptSecret(secretRes.data.access_token_enc, encryptionKey);
  } catch {
    return NextResponse.json(
      {
        accountId: acctCheck.data.id,
        handle: acctCheck.data.handle,
        media: [],
        warning:
          "Stored Instagram token could not be decrypted. Reconnect this account in Settings.",
      },
      { status: 200, headers: NO_STORE_HEADERS }
    );
  }

  try {
    const media = await fetchInstagramMedia({
      igAccountId: acctCheck.data.external_account_id,
      accessToken,
      limit: 18,
    });

    return NextResponse.json(
      {
        accountId: acctCheck.data.id,
        handle: acctCheck.data.handle,
        media,
      },
      { status: 200, headers: NO_STORE_HEADERS }
    );
  } catch (err) {
    await handleMetaComplianceError(admin, {
      workspaceId: context.workspaceId,
      accountId: acctCheck.data.id,
      handle: acctCheck.data.handle,
      error: err,
    });
    logError("instagram_media.fetch_failed", {
      workspaceId: context.workspaceId,
      accountId: acctCheck.data.id,
      error: err instanceof Error ? err.message : "unknown_error",
    });
    return NextResponse.json(
      {
        accountId: acctCheck.data.id,
        handle: acctCheck.data.handle,
        media: [],
        warning:
          "Could not refresh Instagram media right now. Check account connection in Settings.",
      },
      { status: 200, headers: NO_STORE_HEADERS }
    );
  }
}
