import { NextResponse } from "next/server";
import { SocialChannelSchema } from "@inboxhog/shared";

export async function GET() {
  return NextResponse.json({
    ok: true,
    service: "inboxhog",
    version: "0.1.0",
    license: "AGPL-3.0",
    billing: "dodo-payments",
    supportedChannels: SocialChannelSchema.options,
    configured: {
      encryptionKey: Boolean(process.env.TOKEN_ENCRYPTION_KEY),
      supabase: Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL),
      meta: Boolean(process.env.META_APP_ID),
      dodoPayments: Boolean(process.env.DODO_PAYMENTS_API_KEY),
    },
    timestamp: new Date().toISOString(),
  });
}
