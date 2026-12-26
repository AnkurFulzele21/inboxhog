import { NextResponse } from "next/server";

const OPENAI_APPS_CHALLENGE = "UgUqBfgMtwn9_MKycpqV6WE6KzfbFdY3hdgnB84gG0k";

export async function GET() {
  return new NextResponse(OPENAI_APPS_CHALLENGE, {
    status: 200,
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "public, max-age=300",
    },
  });
}
