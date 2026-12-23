import { NextRequest, NextResponse } from "next/server";
import { OAUTH_SCOPES } from "@inboxhog/shared";
import { getCanonicalAppUrl } from "@/lib/qstash";

export async function GET(request: NextRequest) {
  const origin = getCanonicalAppUrl(request.nextUrl.origin);

  return NextResponse.json(
    {
      resource: `${origin}/api/mcp`,
      authorization_servers: [origin],
      scopes_supported: [...OAUTH_SCOPES],
      bearer_methods_supported: ["header"],
    },
    {
      headers: {
        "Cache-Control": "public, max-age=300",
        "Access-Control-Allow-Origin": "*",
      },
    }
  );
}

