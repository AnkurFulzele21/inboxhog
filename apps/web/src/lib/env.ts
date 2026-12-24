export interface EnvReadiness {
  encryptionKey: boolean;
  supabase: {
    url: boolean;
    anonKey: boolean;
    serviceRoleKey: boolean;
    ready: boolean;
  };
  meta: {
    appId: boolean;
    appSecret: boolean;
    webhookVerifyToken: boolean;
    ready: boolean;
  };
  qstash: {
    token: boolean;
    currentSigningKey: boolean;
    nextSigningKey: boolean;
    ready: boolean;
  };
  r2: {
    accountId: boolean;
    accessKeyId: boolean;
    secretAccessKey: boolean;
    bucketName: boolean;
    publicUrl: boolean;
    ready: boolean;
  };
  ai: {
    openai: boolean;
    anthropic: boolean;
    gemini: boolean;
    ready: boolean;
  };
  dodoPayments: {
    apiKey: boolean;
    webhookKey: boolean;
    environment: string;
    ready: boolean;
  };
  razorpay: {
    keyId: boolean;
    keySecret: boolean;
    webhookSecret: boolean;
    ready: boolean;
  };
  resend: {
    apiKey: boolean;
    fromEmail: boolean;
    ready: boolean;
  };
  gates: {
    readyForPhase1: boolean;
    readyForMetaWebhook: boolean;
    readyForFullMvp: boolean;
  };
}

function has(name: string): boolean {
  return Boolean(process.env[name]?.trim());
}

function isHttpsUrl(name: string): boolean {
  const val = process.env[name]?.trim() ?? "";
  try {
    const parsed = new URL(val);
    return parsed.protocol === "https:" && Boolean(parsed.hostname);
  } catch {
    return false;
  }
}

function isHttpsOrigin(name: string): boolean {
  const val = process.env[name]?.trim() ?? "";
  try {
    const parsed = new URL(val);
    return (
      parsed.protocol === "https:" &&
      Boolean(parsed.hostname) &&
      parsed.pathname === "/" &&
      !parsed.search &&
      !parsed.hash
    );
  } catch {
    return false;
  }
}

/**
 * Computes Phase 0 environment readiness using strictly boolean/format checks.
 * Never returns secret values.
 */
export function getEnvReadiness(): EnvReadiness {
  const encryptionKey = /^[0-9a-f]{64}$/i.test(
    process.env.TOKEN_ENCRYPTION_KEY?.trim() ?? ""
  );

  const supabaseUrl = isHttpsOrigin("NEXT_PUBLIC_SUPABASE_URL");
  const supabaseAnon = has("NEXT_PUBLIC_SUPABASE_ANON_KEY");
  const supabaseService = has("SUPABASE_SERVICE_ROLE_KEY");
  const supabaseReady = supabaseUrl && supabaseAnon && supabaseService;

  const metaAppId = has("META_INSTAGRAM_APP_ID") || has("META_APP_ID");
  const metaAppSecret =
    has("META_INSTAGRAM_APP_SECRET") || has("META_APP_SECRET");
  const metaVerify = has("META_WEBHOOK_VERIFY_TOKEN");
  const metaReady = metaAppId && metaAppSecret && metaVerify;

  const qstashToken = has("QSTASH_TOKEN");
  const qstashCurr = has("QSTASH_CURRENT_SIGNING_KEY");
  const qstashNext = has("QSTASH_NEXT_SIGNING_KEY");
  const qstashReady = qstashToken && qstashCurr && qstashNext;

  const r2Account = has("R2_ACCOUNT_ID");
  const r2Access = has("R2_ACCESS_KEY_ID");
  const r2Secret = has("R2_SECRET_ACCESS_KEY");
  const r2Bucket = has("R2_BUCKET_NAME");
  const r2Public = isHttpsUrl("R2_PUBLIC_URL");
  const r2Ready = r2Account && r2Access && r2Secret && r2Bucket && r2Public;

  const openai = has("OPENAI_API_KEY");
  const anthropic = has("ANTHROPIC_API_KEY");
  const gemini = has("GEMINI_API_KEY");
  const aiReady = openai || anthropic || gemini;

  const dodoApiKey = has("DODO_PAYMENTS_API_KEY");
  const dodoWebhookKey = has("DODO_PAYMENTS_WEBHOOK_KEY");
  const dodoEnv = process.env.DODO_PAYMENTS_ENVIRONMENT?.trim() || "test_mode";
  const dodoReady = dodoApiKey && dodoWebhookKey;

  const razorpayKeyId = has("RAZORPAY_KEY_ID");
  const razorpayKeySecret = has("RAZORPAY_KEY_SECRET");
  const razorpayWebhookSecret = has("RAZORPAY_WEBHOOK_SECRET");
  const razorpayHasPlan =
    has("RAZORPAY_PLAN_STARTER_ID") ||
    has("RAZORPAY_PLAN_PRO_ID") ||
    has("RAZORPAY_PLAN_AGENCY_ID");
  const razorpayReady =
    razorpayKeyId && razorpayKeySecret && razorpayWebhookSecret && razorpayHasPlan;

  const resendApiKey = has("RESEND_API_KEY");
  const resendFrom = has("RESEND_FROM_EMAIL");
  const resendReady = resendApiKey && resendFrom;

  return {
    encryptionKey,
    supabase: {
      url: supabaseUrl,
      anonKey: supabaseAnon,
      serviceRoleKey: supabaseService,
      ready: supabaseReady,
    },
    meta: {
      appId: metaAppId,
      appSecret: metaAppSecret,
      webhookVerifyToken: metaVerify,
      ready: metaReady,
    },
    qstash: {
      token: qstashToken,
      currentSigningKey: qstashCurr,
      nextSigningKey: qstashNext,
      ready: qstashReady,
    },
    r2: {
      accountId: r2Account,
      accessKeyId: r2Access,
      secretAccessKey: r2Secret,
      bucketName: r2Bucket,
      publicUrl: r2Public,
      ready: r2Ready,
    },
    ai: {
      openai,
      anthropic,
      gemini,
      ready: aiReady,
    },
    dodoPayments: {
      apiKey: dodoApiKey,
      webhookKey: dodoWebhookKey,
      environment: dodoEnv,
      ready: dodoReady,
    },
    razorpay: {
      keyId: razorpayKeyId,
      keySecret: razorpayKeySecret,
      webhookSecret: razorpayWebhookSecret,
      ready: razorpayReady,
    },
    resend: {
      apiKey: resendApiKey,
      fromEmail: resendFrom,
      ready: resendReady,
    },
    gates: {
      readyForPhase1: encryptionKey && supabaseReady,
      readyForMetaWebhook: metaVerify && metaAppSecret,
      readyForFullMvp:
        encryptionKey &&
        supabaseReady &&
        metaReady &&
        qstashReady &&
        r2Ready &&
        aiReady &&
        (dodoReady || razorpayReady) &&
        resendReady,
    },
  };
}
