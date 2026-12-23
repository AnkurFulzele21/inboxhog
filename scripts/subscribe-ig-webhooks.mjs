#!/usr/bin/env node
/**
 * Lists connected Instagram accounts & active Playbooks from Supabase,
 * and with `--subscribe` binds each active account to Meta `comments,messages` webhooks.
 *
 * Security: NEVER prints access tokens, encryption keys, or service-role keys.
 */
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, "..");
function resolveEnvPath() {
  const flagIdx = process.argv.indexOf("--env-file");
  if (flagIdx !== -1 && process.argv[flagIdx + 1]) {
    return path.resolve(process.cwd(), process.argv[flagIdx + 1]);
  }
  const localWebEnv = path.join(rootDir, "apps", "web", ".env.local");
  if (fs.existsSync(localWebEnv)) return localWebEnv;
  return path.join(rootDir, ".env");
}

const envPath = resolveEnvPath();

function loadEnvFile(filePath) {
  const env = {};
  if (!fs.existsSync(filePath)) {
    throw new Error(`Missing env file: ${filePath}`);
  }
  const text = fs.readFileSync(filePath, "utf8");
  for (const rawLine of text.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith("#")) continue;
    const eqIdx = line.indexOf("=");
    if (eqIdx === -1) continue;
    const key = line.slice(0, eqIdx).trim();
    let value = line.slice(eqIdx + 1).trim();
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }
    env[key] = value;
  }
  return env;
}

function decryptSecret(encoded, hexKey) {
  const parts = encoded.split(":");
  if (parts.length !== 4 || parts[0] !== "v1") {
    throw new Error("Invalid encrypted secret format.");
  }
  const [, ivHex, authTagHex, ciphertextHex] = parts;
  if (!/^[0-9a-f]{24}$/i.test(ivHex)) {
    throw new Error("Invalid encrypted IV format.");
  }
  if (!/^[0-9a-f]{32}$/i.test(authTagHex)) {
    throw new Error("Invalid encrypted auth tag format.");
  }
  if (!/^[0-9a-f]+$/i.test(ciphertextHex) || ciphertextHex.length % 2 !== 0) {
    throw new Error("Invalid encrypted ciphertext format.");
  }
  if (!/^[0-9a-f]{64}$/i.test(hexKey)) {
    throw new Error("TOKEN_ENCRYPTION_KEY must be a 64-character hex string.");
  }
  const key = Buffer.from(hexKey, "hex");
  const iv = Buffer.from(ivHex, "hex");
  const authTag = Buffer.from(authTagHex, "hex");
  const ciphertext = Buffer.from(ciphertextHex, "hex");

  const decipher = crypto.createDecipheriv("aes-256-gcm", key, iv, {
    authTagLength: 16,
  });
  decipher.setAuthTag(authTag);
  return Buffer.concat([
    decipher.update(ciphertext),
    decipher.final(),
  ]).toString("utf8");
}

async function supabaseGet(baseUrl, serviceKey, tablePath) {
  const res = await fetch(`${baseUrl}/rest/v1/${tablePath}`, {
    method: "GET",
    headers: {
      apikey: serviceKey,
      Authorization: `Bearer ${serviceKey}`,
      Accept: "application/json",
    },
    signal: AbortSignal.timeout(15_000),
  });
  if (!res.ok) {
    const body = await res.text();
    throw new Error(`Supabase query failed (${res.status}): ${body.slice(0, 200)}`);
  }
  return res.json();
}

async function main() {
  const shouldSubscribe = process.argv.includes("--subscribe");
  const env = loadEnvFile(envPath);

  const supabaseUrl = (env.NEXT_PUBLIC_SUPABASE_URL || "").replace(/\/+$/, "");
  const serviceKey = env.SUPABASE_SERVICE_ROLE_KEY || "";
  const encryptionKey = env.TOKEN_ENCRYPTION_KEY || "";
  const isUnified = Boolean((env.META_LOGIN_CONFIG_ID || "").trim());
  const graphBase = isUnified
    ? "https://graph.facebook.com/v27.0"
    : "https://graph.instagram.com/v21.0";

  if (!supabaseUrl || !serviceKey) {
    throw new Error("NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY missing.");
  }

  const accounts = await supabaseGet(
    supabaseUrl,
    serviceKey,
    "social_accounts?select=id,handle,external_account_id,token_expires_at,is_active,access_token_enc&channel=eq.instagram&is_active=eq.true&order=created_at.desc"
  );

  const playbooks = await supabaseGet(
    supabaseUrl,
    serviceKey,
    "playbooks?select=id,name,trigger_type,trigger_keywords,safety_mode,is_active&is_active=eq.true&order=created_at.desc"
  );

  console.log(`Graph API mode: ${isUnified ? "Unified Login (v27.0)" : "Instagram Login (v21.0)"}`);
  console.log(`Active Instagram accounts: ${accounts.length}`);
  for (const acct of accounts) {
    console.log(
      `  - @${acct.handle} (external_account_id=${acct.external_account_id}, expires=${acct.token_expires_at ?? "never"})`
    );
  }

  console.log(`Active Playbooks: ${playbooks.length}`);
  for (const pb of playbooks) {
    console.log(
      `  - ${pb.name} (trigger=${pb.trigger_type}, keywords=${JSON.stringify(pb.trigger_keywords ?? [])}, safety=${pb.safety_mode})`
    );
  }

  if (!shouldSubscribe) {
    return;
  }

  if (!encryptionKey) {
    throw new Error("TOKEN_ENCRYPTION_KEY is required for --subscribe.");
  }

  for (const acct of accounts) {
    try {
      const accessToken = decryptSecret(acct.access_token_enc, encryptionKey);
      const subUrl = `${graphBase}/${encodeURIComponent(acct.external_account_id)}/subscribed_apps?subscribed_fields=messages,comments`;

      const postRes = await fetch(subUrl, {
        method: "POST",
        headers: { Authorization: `Bearer ${accessToken}` },
        signal: AbortSignal.timeout(15_000),
      });
      const postJson = await postRes.json().catch(() => ({}));
      console.log(
        `Subscribe POST @${acct.handle}: status=${postRes.status} success=${Boolean(postJson?.success)}`
      );
      if (!postRes.ok) {
        const errMsg = postJson?.error?.message || "Unknown Meta API error";
        console.log(`  error_code=${postJson?.error?.code ?? "n/a"} message=${errMsg}`);
        continue;
      }

      const getRes = await fetch(
        `${graphBase}/${encodeURIComponent(acct.external_account_id)}/subscribed_apps`,
        {
          method: "GET",
          headers: { Authorization: `Bearer ${accessToken}` },
          signal: AbortSignal.timeout(15_000),
        }
      );
      const getJson = await getRes.json().catch(() => ({}));
      const subscribedFields = Array.isArray(getJson?.data)
        ? getJson.data.flatMap((entry) => entry?.subscribed_fields ?? [])
        : [];
      console.log(
        `Subscribe GET @${acct.handle}: status=${getRes.status} subscribed_fields=${JSON.stringify(subscribedFields)}`
      );
    } catch (acctErr) {
      console.error(
        `ERROR subscribing @${acct.handle}:`,
        acctErr instanceof Error ? acctErr.message : String(acctErr)
      );
    }
  }
}

main().catch((err) => {
  console.error("ERROR:", err instanceof Error ? err.message : String(err));
  process.exit(1);
});
