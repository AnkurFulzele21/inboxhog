import { NextRequest, NextResponse } from "next/server";
import { OAUTH_SCOPES } from "@inboxhog/shared";
import { getCanonicalAppUrl } from "@/lib/qstash";

export async function GET(request: NextRequest) {
  const issuer = getCanonicalAppUrl(request.nextUrl.origin);

  return NextResponse.json(
    {
      issuer,
      authorization_endpoint: `${issuer}/oauth/authorize`,
      token_endpoint: `${issuer}/oauth/token`,
      registration_endpoint: `${issuer}/oauth/register`,
      response_types_supported: ["code"],
      grant_types_supported: ["authorization_code", "refresh_token"],
      code_challenge_methods_supported: ["S256"],
      token_endpoint_auth_methods_supported: ["none"],
      scopes_supported: [...OAUTH_SCOPES],
    },
    {
      headers: {
        "Cache-Control": "public, max-age=300",
        "Access-Control-Allow-Origin": "*",
      },
    }
  );
}

