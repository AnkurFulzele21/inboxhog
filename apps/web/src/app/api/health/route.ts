import crypto from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { SocialChannelSchema } from "@inboxhog/shared";
import { getEnvReadiness } from "@/lib/env";

function isAuthorizedHealthCheck(request: NextRequest): boolean {
  if (process.env.NODE_ENV !== "production") {
    return true;
  }
  const token = process.env.HEALTH_CHECK_TOKEN?.trim() ?? "";
  if (!token) return false;
  const auth = request.headers.get("authorization") ?? "";
  const expected = `Bearer ${token}`;
  const a = crypto.createHash("sha256").update(auth, "utf8").digest();
  const b = crypto.createHash("sha256").update(expected, "utf8").digest();
  return crypto.timingSafeEqual(a, b);
}

export async function GET(request: NextRequest) {
  const base = {
    ok: true,
    service: "inboxhog",
    timestamp: new Date().toISOString(),
  };

  if (!isAuthorizedHealthCheck(request)) {
    return NextResponse.json(base);
  }

  return NextResponse.json({
    ...base,
    version: "0.1.0",
    license: "AGPL-3.0",
    billing: "dodo-payments",
    supportedChannels: SocialChannelSchema.options,
    configured: getEnvReadiness(),
  });
}
