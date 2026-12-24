import dns from "node:dns/promises";
import https from "node:https";
import {
  decryptSecret,
  isPrivateOrReservedIp,
  isSafeOutboundWebhookUrl,
  signOutboundWebhookPayload,
} from "@inboxhog/shared";
import type { createSupabaseAdminClient } from "@/lib/supabase/admin";

export type OutboundWebhookEvent =
  | "lead.captured"
  | "lead.hot"
  | "webhook.test";

function postPinnedHttps(params: {
  url: URL;
  ip: string;
  family: 4 | 6;
  headers: Record<string, string>;
  body: string;
  timeoutMs: number;
}): Promise<number> {
  return new Promise((resolve, reject) => {
    const req = https.request(
      {
        host: params.ip,
        port: params.url.port ? Number(params.url.port) : 443,
        path: `${params.url.pathname}${params.url.search}`,
        method: "POST",
        family: params.family,
        servername: params.url.hostname.replace(/^\[|\]$/g, ""),
        headers: {
          ...params.headers,
          Host: params.url.host,
          "Content-Length": String(Buffer.byteLength(params.body, "utf8")),
        },
        timeout: params.timeoutMs,
      },
      (res) => {
        res.resume();
        resolve(res.statusCode ?? 0);
      }
    );

    req.on("timeout", () => {
      req.destroy(new Error("Webhook request timed out"));
    });
    req.on("error", reject);
    req.write(params.body);
    req.end();
  });
}

/**
 * Dispatches a signed HMAC-SHA256 outgoing webhook (`lead.captured`, `lead.hot`)
 * for n8n/Zapier/custom CRM automations. Pins the validated DNS IP on the TLS
 * socket (zero DNS rebinding TOCTOU), never follows redirects, and fails closed
 * when a signing secret is configured but cannot be decrypted.
 */
export async function dispatchWorkspaceWebhook(
  admin: ReturnType<typeof createSupabaseAdminClient>,
  params: {
    workspaceId: string;
    event: OutboundWebhookEvent;
    payload: Record<string, unknown>;
  }
): Promise<{ dispatched: boolean; skipped?: boolean; reason?: string }> {
  try {
    const wsRes = await admin
      .from("workspaces")
      .select("webhook_url, webhook_secret_enc")
      .eq("id", params.workspaceId)
      .maybeSingle();

    const webhookUrl = wsRes.data?.webhook_url?.trim() ?? "";
    const secretEnc = wsRes.data?.webhook_secret_enc?.trim() ?? "";
    if (!webhookUrl) {
      return { dispatched: false, skipped: true };
    }

    if (!isSafeOutboundWebhookUrl(webhookUrl)) {
      await admin.from("audit_logs").insert({
        workspace_id: params.workspaceId,
        action: "webhook.outbound_blocked_ssrf",
        resource_type: "workspace",
        resource_id: params.workspaceId,
        metadata: { event: params.event },
      });
      return { dispatched: false, reason: "unsafe_webhook_url" };
    }

    const parsedUrl = new URL(webhookUrl);
    const hostname = parsedUrl.hostname.replace(/^\[|\]$/g, "").replace(/\.+$/, "");
    const resolvedIps = await dns.lookup(hostname, { all: true });
    if (
      resolvedIps.length === 0 ||
      resolvedIps.some((record) => isPrivateOrReservedIp(record.address))
    ) {
      await admin.from("audit_logs").insert({
        workspace_id: params.workspaceId,
        action: "webhook.outbound_blocked_private_ip",
        resource_type: "workspace",
        resource_id: params.workspaceId,
        metadata: { event: params.event },
      });
      return { dispatched: false, reason: "private_ip_blocked" };
    }

    // Fail closed if a secret exists in DB but cannot be decrypted.
    let secret = "";
    if (secretEnc) {
      const encryptionKey = process.env.TOKEN_ENCRYPTION_KEY?.trim() ?? "";
      if (!/^[0-9a-f]{64}$/i.test(encryptionKey)) {
        return { dispatched: false, reason: "encryption_key_unavailable" };
      }
      try {
        secret = decryptSecret(secretEnc, encryptionKey);
      } catch {
        return { dispatched: false, reason: "secret_decrypt_failed" };
      }
    }

    const bodyObj = {
      event: params.event,
      workspace_id: params.workspaceId,
      timestamp: new Date().toISOString(),
      data: params.payload,
    };
    const rawBody = JSON.stringify(bodyObj);

    const headers: Record<string, string> = {
      "Content-Type": "application/json",
      "X-InboxHog-Event": params.event,
    };
    if (secret) {
      headers["X-InboxHog-Signature"] = signOutboundWebhookPayload(
        rawBody,
        secret
      ).header;
    }

    const chosen = resolvedIps[0];
    const statusCode = await postPinnedHttps({
      url: parsedUrl,
      ip: chosen.address,
      family: chosen.family === 6 ? 6 : 4,
      headers,
      body: rawBody,
      timeoutMs: 8_000,
    });
    const ok = statusCode >= 200 && statusCode < 300;

    await admin.from("audit_logs").insert({
      workspace_id: params.workspaceId,
      action: ok ? "webhook.outbound_sent" : "webhook.outbound_failed",
      resource_type: "workspace",
      resource_id: params.workspaceId,
      metadata: { event: params.event, status: statusCode },
    });

    return { dispatched: ok, reason: ok ? undefined : `http_${statusCode}` };
  } catch (err) {
    const reason = err instanceof Error ? err.message.slice(0, 120) : "dispatch_error";
    await admin.from("audit_logs").insert({
      workspace_id: params.workspaceId,
      action: "webhook.outbound_failed",
      resource_type: "workspace",
      resource_id: params.workspaceId,
      metadata: { event: params.event, error: reason },
    });
    return { dispatched: false, reason };
  }
}
