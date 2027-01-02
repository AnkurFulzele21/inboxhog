import { NextResponse } from "next/server";

const MUSE_CHALLENGE_BODY =
  "muse-challenge=1b4ba8935fe7c045a6bc926ee179901a842a2930be164616659e6d52be93fc50";

export async function GET() {
  return new NextResponse(MUSE_CHALLENGE_BODY, {
    status: 200,
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "public, max-age=300",
    },
  });
}
