import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { createClient } from "@supabase/supabase-js";

function loadEnv(filePath) {
  if (!fs.existsSync(filePath)) {
    throw new Error(`Missing ${filePath}. Run Phase 0 setup first.`);
  }
  const env = {};
  for (const rawLine of fs.readFileSync(filePath, "utf8").split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith("#")) continue;
    const eq = line.indexOf("=");
    if (eq === -1) continue;
    const key = line.slice(0, eq).trim();
    let val = line.slice(eq + 1).trim();
    if (
      (val.startsWith('"') && val.endsWith('"')) ||
      (val.startsWith("'") && val.endsWith("'"))
    ) {
      val = val.slice(1, -1);
    }
    env[key] = val.trim();
  }
  return env;
}

const env = loadEnv(path.resolve(process.cwd(), "apps/web/.env.local"));
const url = env.NEXT_PUBLIC_SUPABASE_URL;
const serviceKey = env.SUPABASE_SERVICE_ROLE_KEY;

if (!url || !serviceKey) {
  console.error("Missing Supabase URL or service role key in apps/web/.env.local");
  process.exit(1);
}

const admin = createClient(url, serviceKey, {
  auth: { autoRefreshToken: false, persistSession: false },
});

function assert(cond, msg) {
  if (!cond) {
    throw new Error(`PHASE 2 DEDUPE FAILURE: ${msg}`);
  }
}

async function insertDeduped(externalEventId, eventType = "comment") {
  const res = await admin
    .from("webhook_events")
    .upsert(
      {
        channel: "instagram",
        external_event_id: externalEventId,
        event_type: eventType,
        payload: { synthetic: true },
      },
      {
        onConflict: "channel,external_event_id",
        ignoreDuplicates: true,
      }
    )
    .select("id");

  if (res.error) throw res.error;
  return (res.data ?? []).length === 1;
}

async function main() {
  const runId = crypto.randomBytes(6).toString("hex");
  const prefix = `phase2-test-${runId}-`;
  const createdIds = [];

  try {
    // 1. Replay the exact same event 5 times — must insert exactly 1 row.
    const replayId = `${prefix}replay-1`;
    createdIds.push(replayId);
    const replayResults = await Promise.all(
      Array.from({ length: 5 }, () => insertDeduped(replayId))
    );
    const replayInserted = replayResults.filter(Boolean).length;
    assert(
      replayInserted === 1,
      `Expected 5x concurrent replay to insert exactly 1 row, got ${replayInserted}`
    );

    // 2. Simulated 500-event concurrent burst + 50 duplicate replays
    const burstIds = Array.from({ length: 500 }, (_, i) => `${prefix}burst-${i}`);
    createdIds.push(...burstIds);
    const duplicateIds = burstIds.slice(0, 50);
    const allAttempts = [...burstIds, ...duplicateIds];

    let insertedCount = 0;
    let deduplicatedCount = 0;
    const chunkSize = 50;

    for (let i = 0; i < allAttempts.length; i += chunkSize) {
      const chunk = allAttempts.slice(i, i + chunkSize);
      const outcomes = await Promise.all(chunk.map((id) => insertDeduped(id)));
      for (const inserted of outcomes) {
        if (inserted) insertedCount += 1;
        else deduplicatedCount += 1;
      }
    }

    assert(insertedCount === 500, `Expected 500 unique inserts, got ${insertedCount}`);
    assert(deduplicatedCount === 50, `Expected 50 deduplicated replays, got ${deduplicatedCount}`);

    console.log(
      "PASS: 5x replay inserted exactly 1 row; 500-event burst (+50 replays) completed with 0 errors and cleaned up."
    );
  } finally {
    // Clean up all synthetic rows in chunks to keep query size bounded.
    for (let i = 0; i < createdIds.length; i += 100) {
      const batch = createdIds.slice(i, i + 100);
      await admin
        .from("webhook_events")
        .delete()
        .eq("channel", "instagram")
        .in("external_event_id", batch);
    }
  }
}

main().catch((err) => {
  console.error(err.message || err);
  process.exit(1);
});
