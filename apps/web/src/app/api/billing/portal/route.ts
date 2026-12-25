import { NextRequest, NextResponse } from "next/server";
import { getActiveWorkspaceContext } from "@/lib/supabase/workspace";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getCanonicalAppUrl } from "@/lib/qstash";
import { isAllowedMutationOrigin } from "@/lib/http-security";
import { isAllowedDodoRedirectUrl } from "@/lib/dodo-url";
import { enforceRateLimit, rateLimitJsonResponse } from "@/lib/rate-limit";

function getDodoBaseUrl(): string {
  const env = process.env.DODO_PAYMENTS_ENVIRONMENT?.trim().toLowerCase();
  return env === "live_mode" || env === "live"
    ? "https://live.dodopayments.com"
    : "https://test.dodopayments.com";
}

export async function POST(request: NextRequest) {
  const rl = enforceRateLimit(request, "billing:portal", {
    windowMs: 5 * 60 * 1000,
    maxRequests: 15,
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
  if (context.role !== "owner" && context.role !== "admin") {
    return NextResponse.json(
      { error: "Only workspace owners and admins can manage billing." },
      { status: 403 }
    );
  }

  const apiKey = process.env.DODO_PAYMENTS_API_KEY?.trim() ?? "";
  if (!apiKey) {
    return NextResponse.json(
      { error: "Dodo Payments is not configured yet." },
      { status: 503 }
    );
  }

  const supabase = await createSupabaseServerClient();
  const sub = await supabase
    .from("subscriptions")
    .select("external_customer_id")
    .eq("workspace_id", context.workspaceId)
    .maybeSingle();

  if (sub.error) {
    return NextResponse.json(
      { error: "Failed to read billing profile." },
      { status: 500 }
    );
  }

  const customerId = sub.data?.external_customer_id?.trim() ?? "";
  if (!customerId) {
    return NextResponse.json(
      { error: "No active billing customer found for this workspace yet." },
      { status: 400 }
    );
  }

  try {
    const res = await fetch(
      `${getDodoBaseUrl()}/customers/${encodeURIComponent(customerId)}/customer-portal/session`,
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${apiKey}`,
          "Content-Type": "application/json",
        },
        signal: AbortSignal.timeout(15_000),
      }
    );

    const data = (await res.json().catch(() => ({}))) as {
      link?: string;
      message?: string;
    };

    if (!res.ok || !data.link) {
      return NextResponse.json(
        { error: data.message || `Customer portal error (${res.status}).` },
        { status: 502 }
      );
    }

    if (!isAllowedDodoRedirectUrl(data.link)) {
      return NextResponse.json(
        { error: "Rejected unexpected portal redirect host." },
        { status: 502 }
      );
    }

    return NextResponse.json({ portalUrl: data.link });
  } catch {
    return NextResponse.json(
      { error: "Unable to open Dodo Customer Portal right now." },
      { status: 502 }
    );
  }
}
