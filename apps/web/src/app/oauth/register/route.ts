import crypto from "node:crypto";
import { z } from "zod";
import { NextRequest, NextResponse } from "next/server";
import { isAllowedDcrRedirectUri } from "@inboxhog/shared";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { readBoundedJson } from "@/lib/http-security";
import { enforceRateLimit, rateLimitJsonResponse } from "@/lib/rate-limit";

const RegisterSchema = z.object({
  client_name: z
    .string()
    .trim()
    .max(100)
    .optional()
    .transform((v) => (v && v.length > 0 ? v : "MCP Agent Client")),
  redirect_uris: z.array(z.string().trim().url().max(1000)).min(1).max(10),
  token_endpoint_auth_method: z.literal("none").optional().default("none"),
});

const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type",
  "Access-Control-Expose-Headers": "Retry-After",
};

export async function OPTIONS() {
  return new NextResponse(null, { status: 204, headers: CORS_HEADERS });
}

export async function POST(request: NextRequest) {
  const rl = enforceRateLimit(request, "oauth:register", {
    windowMs: 15 * 60 * 1000,
    maxRequests: 10,
  });
  if (!rl.ok) {
    return rateLimitJsonResponse(rl.retryAfterSec, CORS_HEADERS, {
      error: "rate_limited",
      error_description: "Too many client registrations. Retry later.",
    });
  }

  const body = await readBoundedJson(request, 16_384);
  if (!body.ok) {
    return NextResponse.json(
      { error: body.error },
      { status: body.status, headers: { ...CORS_HEADERS, "Cache-Control": "no-store" } }
    );
  }

  const parsed = RegisterSchema.safeParse(body.data);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error: "invalid_client_metadata",
        error_description: "Provide a valid client_name and redirect_uris array.",
      },
      { status: 400, headers: { ...CORS_HEADERS, "Cache-Control": "no-store" } }
    );
  }

  for (const uri of parsed.data.redirect_uris) {
    if (!isAllowedDcrRedirectUri(uri)) {
      return NextResponse.json(
        {
          error: "invalid_redirect_uri",
          error_description: `Redirect URI rejected (must be public HTTPS or loopback HTTP): ${uri}`,
        },
        { status: 400, headers: { ...CORS_HEADERS, "Cache-Control": "no-store" } }
      );
    }
  }

  const clientId = `ih_dcr_${crypto.randomBytes(16).toString("hex")}`;
  const admin = createSupabaseAdminClient();
  const { error } = await admin.from("oauth_clients").insert({
    client_id: clientId,
    client_name: parsed.data.client_name,
    redirect_uris: parsed.data.redirect_uris,
    token_endpoint_auth_method: "none",
    is_public: true,
  });

  if (error) {
    return NextResponse.json(
      { error: "server_error", error_description: "Failed to register OAuth client." },
      { status: 500, headers: { ...CORS_HEADERS, "Cache-Control": "no-store" } }
    );
  }

  return NextResponse.json(
    {
      client_id: clientId,
      client_id_issued_at: Math.floor(Date.now() / 1000),
      client_name: parsed.data.client_name,
      redirect_uris: parsed.data.redirect_uris,
      token_endpoint_auth_method: "none",
      grant_types: ["authorization_code", "refresh_token"],
      response_types: ["code"],
    },
    { status: 201, headers: { ...CORS_HEADERS, "Cache-Control": "no-store" } }
  );
}
