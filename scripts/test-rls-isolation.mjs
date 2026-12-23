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
const anonKey = env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
const serviceKey = env.SUPABASE_SERVICE_ROLE_KEY;

if (!url || !anonKey || !serviceKey) {
  console.error("Missing Supabase URL, anon key, or service role key in apps/web/.env.local");
  process.exit(1);
}

try {
  const parsed = new URL(url);
  if (parsed.protocol !== "https:" || !parsed.hostname || parsed.pathname !== "/" || parsed.search || parsed.hash) {
    throw new Error("not root origin");
  }
} catch {
  console.error(
    "Invalid NEXT_PUBLIC_SUPABASE_URL in apps/web/.env.local. Use the root Project URL (https://<project-ref>.supabase.co) without /rest/v1/ or dashboard paths."
  );
  process.exit(1);
}

const admin = createClient(url, serviceKey, {
  auth: { autoRefreshToken: false, persistSession: false },
});

function assert(cond, msg) {
  if (!cond) {
    throw new Error(`RLS ISOLATION FAILURE: ${msg}`);
  }
}

async function main() {
  const runId = crypto.randomBytes(6).toString("hex");
  const emailA = `rls-test-a-${runId}@inboxhog.invalid`;
  const emailB = `rls-test-b-${runId}@inboxhog.invalid`;
  const pw = `RlsTest!${crypto.randomBytes(12).toString("hex")}`;

  let userAId = null;
  let userBId = null;
  let wsAId = null;
  let wsBId = null;

  try {
    console.log("Creating two isolated test accounts...");
    const resA = await admin.auth.admin.createUser({
      email: emailA,
      password: pw,
      email_confirm: true,
    });
    if (resA.error) throw resA.error;
    userAId = resA.data.user.id;

    const resB = await admin.auth.admin.createUser({
      email: emailB,
      password: pw,
      email_confirm: true,
    });
    if (resB.error) throw resB.error;
    userBId = resB.data.user.id;

    const clientA = createClient(url, anonKey, { auth: { persistSession: false } });
    const clientB = createClient(url, anonKey, { auth: { persistSession: false } });

    const signA = await clientA.auth.signInWithPassword({ email: emailA, password: pw });
    if (signA.error) throw signA.error;
    const signB = await clientB.auth.signInWithPassword({ email: emailB, password: pw });
    if (signB.error) throw signB.error;

    const wsA = await clientA.from("workspace_members").select("workspace_id").single();
    if (wsA.error) throw new Error(`Trigger failed to create Workspace A: ${wsA.error.message}`);
    wsAId = wsA.data.workspace_id;

    const wsB = await clientB.from("workspace_members").select("workspace_id").single();
    if (wsB.error) throw new Error(`Trigger failed to create Workspace B: ${wsB.error.message}`);
    wsBId = wsB.data.workspace_id;

    assert(wsAId !== wsBId, "Users A and B must have distinct workspaces");

    // Seed Workspace B lead
    const seedLead = await clientB
      .from("leads")
      .insert({ workspace_id: wsBId, ig_handle: "@secret_b_lead", intent: "hot" })
      .select("id")
      .single();
    if (seedLead.error) throw seedLead.error;
    const leadBId = seedLead.data.id;

    // 1. User A cannot SELECT Workspace B leads
    const crossSelect = await clientA.from("leads").select("*").eq("id", leadBId);
    assert((crossSelect.data ?? []).length === 0, "Workspace A read Workspace B lead!");

    // 2. User A cannot INSERT into Workspace B leads
    const crossInsert = await clientA
      .from("leads")
      .insert({ workspace_id: wsBId, ig_handle: "@attacker", intent: "hot" });
    assert(Boolean(crossInsert.error), "Workspace A inserted into Workspace B!");

    // 3. User A cannot UPDATE Workspace B leads
    const crossUpdate = await clientA
      .from("leads")
      .update({ notes: "hacked" })
      .eq("id", leadBId)
      .select("id");
    assert((crossUpdate.data ?? []).length === 0, "Workspace A updated Workspace B lead!");

    // 4. User A cannot DELETE Workspace B leads
    const crossDelete = await clientA
      .from("leads")
      .delete()
      .eq("id", leadBId)
      .select("id");
    assert((crossDelete.data ?? []).length === 0, "Workspace A deleted Workspace B lead!");

    // 5. Neither user can read service-role-only webhook_events
    const webhookRead = await clientA.from("webhook_events").select("*").limit(1);
    assert(
      Boolean(webhookRead.error) || (webhookRead.data ?? []).length === 0,
      "Authenticated user read service-role webhook_events!"
    );

    console.log("PASS: Cross-tenant RLS isolation verified (SELECT / INSERT / UPDATE / DELETE + webhook_events locked).");
  } finally {
    if (wsAId) await admin.from("workspaces").delete().eq("id", wsAId);
    if (wsBId) await admin.from("workspaces").delete().eq("id", wsBId);
    if (userAId) await admin.auth.admin.deleteUser(userAId);
    if (userBId) await admin.auth.admin.deleteUser(userBId);
    console.log("Cleaned up temporary test users and workspaces.");
  }
}

main().catch((err) => {
  console.error(err.message || err);
  process.exit(1);
});
