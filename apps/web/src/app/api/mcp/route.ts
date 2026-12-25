import { z } from "zod";
import { after, NextRequest, NextResponse } from "next/server";
import {
  ApprovedLinkSchema,
  MAX_MEDIA_BYTES,
  decryptSecret,
  SafetyModeSchema,
  TriggerTypeSchema,
  type OAuthScope,
} from "@inboxhog/shared";
import { authenticateBearerToken, relayToSelfHostedInstance } from "@/lib/oauth";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { getCanonicalAppUrl } from "@/lib/qstash";
import { presignWorkspaceUpload } from "@/lib/r2";
import { readBoundedJson } from "@/lib/http-security";
import { enforceRateLimit, rateLimitJsonResponse, withRateLimitHeaders } from "@/lib/rate-limit";
import { enforceWorkspaceApiQuota } from "@/lib/usage-quotas";
import {
  approveOrReplyInInboxForWorkspace,
  createOrUpdatePlaybookForWorkspace,
  getDailyStatsForWorkspace,
  listInboxForWorkspace,
  listLeadsForWorkspace,
  listPlaybooksForWorkspace,
  scheduleReelForWorkspace,
} from "@/lib/inbox-actions";

const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, DELETE, OPTIONS",
  "Access-Control-Allow-Headers":
    "Authorization, X-API-Key, Content-Type, Accept, Mcp-Session-Id, Mcp-Protocol-Version",
  "Access-Control-Expose-Headers":
    "WWW-Authenticate, Mcp-Session-Id, X-RateLimit-Limit, X-RateLimit-Remaining, X-RateLimit-Reset, Retry-After",
  "Cache-Control": "no-store",
};

const SUPPORTED_PROTOCOL_VERSIONS = [
  "2025-06-18",
  "2025-03-26",
  "2024-11-05",
] as const;

const TOOL_SCOPES: Record<string, readonly OAuthScope[]> = {
  list_playbooks: ["playbooks:write", "inbox:read"],
  create_or_update_playbook: ["playbooks:write"],
  presign_media_upload: ["reels:write"],
  schedule_instagram_reel: ["reels:write"],
  list_inbox_conversations: ["inbox:read"],
  approve_or_send_dm: ["inbox:write"],
  list_leads: ["leads:read"],
  get_daily_lead_report: ["stats:read"],
};

const EmptyArgsSchema = z.object({}).strict();

const UpsertPlaybookArgsSchema = z
  .object({
    id: z.string().uuid().optional(),
    socialAccountId: z.string().uuid().optional(),
    name: z.string().trim().min(2).max(100).optional(),
    triggerType: TriggerTypeSchema.optional(),
    triggerKeywords: z.array(z.string().trim().min(1).max(40)).max(25).optional(),
    publicReplyTemplates: z.array(z.string().trim().min(1).max(200)).max(10).optional(),
    openingDmTemplate: z.string().trim().min(1).max(900).optional(),
    aiCloserGoal: z.string().trim().min(5).max(1000).optional(),
    approvedLinks: z.array(ApprovedLinkSchema).max(10).optional(),
    safetyMode: SafetyModeSchema.optional(),
  })
  .strict();

const PresignMediaArgsSchema = z
  .object({
    mimeType: z.enum(["video/mp4"]),
    fileSizeBytes: z.number().int().positive().max(MAX_MEDIA_BYTES),
  })
  .strict();

const ListLeadsArgsSchema = z
  .object({
    intent: z.enum(["hot", "warm", "cold"]).optional(),
    search: z.string().trim().max(100).optional(),
  })
  .strict();

const ScheduleReelArgsSchema = z
  .object({
    socialAccountId: z.string().uuid().optional(),
    playbookId: z.string().uuid().nullable().optional(),
    mediaObjectKey: z.string().trim().min(10).max(300),
    caption: z.string().max(2200).optional(),
    scheduledFor: z.string().datetime({ offset: true }),
  })
  .strict();

const ListInboxArgsSchema = z
  .object({
    status: z.enum(["all", "pending_drafts", "unread", "paused"]).optional(),
    conversationId: z.string().uuid().optional(),
  })
  .strict();

const ApproveOrReplyArgsSchema = z
  .object({
    conversationId: z.string().uuid(),
    approve: z.boolean().optional(),
    text: z.string().trim().min(1).max(1000).optional(),
  })
  .strict()
  .refine((v) => v.approve === true || Boolean(v.text), {
    message: "Provide either approve: true or non-empty text.",
  });

const MCP_TOOLS = [
  {
    name: "list_playbooks",
    description:
      "List all Instagram Comment-to-DM & AI Closer playbooks in the connected workspace.",
    inputSchema: { type: "object", properties: {}, additionalProperties: false },
  },
  {
    name: "create_or_update_playbook",
    description:
      "Create or update a 3-field InboxHog Playbook (trigger & keywords, AI closer goal + approved links, draft_approve vs auto_send).",
    inputSchema: {
      type: "object",
      properties: {
        id: { type: "string", description: "Optional existing Playbook UUID to update." },
        socialAccountId: { type: "string", description: "Optional Instagram account UUID." },
        name: { type: "string" },
        triggerType: {
          type: "string",
          enum: ["keyword", "any_comment", "story_reply", "dm_inbound"],
        },
        triggerKeywords: { type: "array", items: { type: "string" } },
        publicReplyTemplates: { type: "array", items: { type: "string" } },
        openingDmTemplate: { type: "string" },
        aiCloserGoal: { type: "string" },
        approvedLinks: {
          type: "array",
          items: {
            type: "object",
            properties: {
              label: { type: "string" },
              url: { type: "string" },
            },
            required: ["label", "url"],
          },
        },
        safetyMode: { type: "string", enum: ["draft_approve", "auto_send"] },
      },
      additionalProperties: false,
    },
  },
  {
    name: "presign_media_upload",
    description:
      "Request a short-lived signed PUT URL to upload a vertical MP4 Reel before calling schedule_instagram_reel.",
    inputSchema: {
      type: "object",
      properties: {
        mimeType: { type: "string", enum: ["video/mp4"], description: "Vertical Reel MIME type (video/mp4)." },
        fileSizeBytes: { type: "integer", description: "Exact file size in bytes (max 100 MB)." },
      },
      required: ["mimeType", "fileSizeBytes"],
      additionalProperties: false,
    },
  },
  {
    name: "schedule_instagram_reel",
    description:
      "Schedule an uploaded workspace MP4 Reel on Instagram with an optional pre-attached Playbook.",
    inputSchema: {
      type: "object",
      properties: {
        socialAccountId: { type: "string" },
        playbookId: { type: ["string", "null"] },
        mediaObjectKey: { type: "string" },
        caption: { type: "string" },
        scheduledFor: { type: "string", description: "ISO 8601 timestamp with timezone offset." },
      },
      required: ["mediaObjectKey", "scheduledFor"],
      additionalProperties: false,
    },
  },
  {
    name: "list_inbox_conversations",
    description:
      "List recent Instagram DM threads and pending AI drafts (filter: all | pending_drafts | unread | paused).",
    inputSchema: {
      type: "object",
      properties: {
        status: {
          type: "string",
          enum: ["all", "pending_drafts", "unread", "paused"],
        },
        conversationId: { type: "string" },
      },
      additionalProperties: false,
    },
  },
  {
    name: "approve_or_send_dm",
    description:
      "Approve and send a pending AI draft (approve: true) or send a manual Instagram DM (text: string, auto-pauses AI).",
    inputSchema: {
      type: "object",
      properties: {
        conversationId: { type: "string" },
        approve: { type: "boolean" },
        text: { type: "string" },
      },
      required: ["conversationId"],
      additionalProperties: false,
    },
  },
  {
    name: "list_leads",
    description:
      "List captured Instagram leads in the connected workspace (optional filter by intent: hot | warm | cold and search string).",
    inputSchema: {
      type: "object",
      properties: {
        intent: { type: "string", enum: ["hot", "warm", "cold"] },
        search: { type: "string" },
      },
      additionalProperties: false,
    },
  },
  {
    name: "get_daily_lead_report",
    description:
      "Fetch daily Reel-to-Lead outcome metrics: inbound caught, DMs sent, pending drafts, hot leads, emails captured, and failed publishes.",
    inputSchema: { type: "object", properties: {}, additionalProperties: false },
  },
] as const;

interface JsonRpcRequest {
  jsonrpc?: string;
  id?: string | number | null;
  method?: string;
  params?: Record<string, unknown>;
}

function rpcResult(id: string | number | null | undefined, result: unknown) {
  return NextResponse.json(
    { jsonrpc: "2.0", id: id ?? null, result },
    { headers: CORS_HEADERS }
  );
}

function rpcError(
  id: string | number | null | undefined,
  code: number,
  message: string,
  status = 200
) {
  return NextResponse.json(
    { jsonrpc: "2.0", id: id ?? null, error: { code, message } },
    { status, headers: CORS_HEADERS }
  );
}

export async function OPTIONS() {
  return new NextResponse(null, { status: 204, headers: CORS_HEADERS });
}

export async function DELETE() {
  return new NextResponse(null, { status: 204, headers: CORS_HEADERS });
}

export async function GET(request: NextRequest) {
  const rl = enforceRateLimit(request, "mcp:get", {
    windowMs: 60_000,
    maxRequests: 60,
  });
  if (!rl.ok) {
    return rateLimitJsonResponse(
      rl.retryAfterSec,
      { ...CORS_HEADERS, Allow: "POST, OPTIONS" },
      {
        jsonrpc: "2.0",
        id: null,
        error: { code: -32029, message: "Rate limit exceeded. Retry shortly." },
      }
    );
  }

  const auth = await authenticateBearerToken(request, "mcp:tools");
  if (!auth.ok) {
    return NextResponse.json(
      { jsonrpc: "2.0", id: null, error: { code: -32001, message: auth.error } },
      {
        status: auth.status,
        headers: {
          ...CORS_HEADERS,
          Allow: "POST, OPTIONS",
          "WWW-Authenticate": auth.wwwAuthenticate,
        },
      }
    );
  }
  return NextResponse.json(
    {
      jsonrpc: "2.0",
      id: null,
      error: {
        code: -32600,
        message: "Streamable HTTP MCP expects POST JSON-RPC requests.",
      },
    },
    {
      status: 405,
      headers: { ...CORS_HEADERS, Allow: "POST, OPTIONS" },
    }
  );
}

export async function POST(request: NextRequest) {
  const rl = enforceRateLimit(request, "mcp:rpc", {
    windowMs: 60_000,
    maxRequests: 120,
  });
  if (!rl.ok) {
    return rateLimitJsonResponse(rl.retryAfterSec, CORS_HEADERS, {
      jsonrpc: "2.0",
      id: null,
      error: { code: -32029, message: "Rate limit exceeded. Retry shortly." },
    });
  }

  const auth = await authenticateBearerToken(request, "mcp:tools");
  if (!auth.ok) {
    return NextResponse.json(
      { jsonrpc: "2.0", id: null, error: { code: -32001, message: auth.error } },
      {
        status: auth.status,
        headers: { ...CORS_HEADERS, "WWW-Authenticate": auth.wwwAuthenticate },
      }
    );
  }

  const body = await readBoundedJson<JsonRpcRequest>(request, 262_144);
  if (!body.ok) {
    return rpcError(null, -32700, body.error, body.status);
  }

  const rpc = body.data;
  if (!rpc || rpc.jsonrpc !== "2.0" || typeof rpc.method !== "string") {
    return rpcError(rpc?.id, -32600, "Invalid JSON-RPC 2.0 request.", 400);
  }

  const admin = createSupabaseAdminClient();
  const quota = await enforceWorkspaceApiQuota(
    admin,
    auth.agent.workspaceId,
    CORS_HEADERS,
    { requiredFeature: "mcp_server", authMethod: auth.agent.authMethod }
  );
  if (!quota.ok) {
    // Wrap 402/429 quota rejections in a valid JSON-RPC 2.0 envelope while keeping HTTP status & headers.
    const rawBody = (await quota.response.clone().json().catch(() => ({}))) as {
      error?: string;
      error_description?: string;
    };
    const msg =
      rawBody.error_description || rawBody.error || "Request blocked by plan quota.";
    const headers: Record<string, string> = { ...CORS_HEADERS };
    quota.response.headers.forEach((value, key) => {
      headers[key] = value;
    });
    return NextResponse.json(
      {
        jsonrpc: "2.0",
        id: rpc.id ?? null,
        error: {
          code: -32001,
          message: msg,
          data: rawBody,
        },
      },
      { status: quota.response.status, headers }
    );
  }

  const withQuota = (res: NextResponse) => withRateLimitHeaders(res, quota.headers);

  // Nevo's Self-Host Cloud MCP Proxy: fail closed whenever targetMode is self_hosted or proxyConnectionId is set.
  if (auth.agent.targetMode === "self_hosted" || auth.agent.proxyConnectionId) {
    if (!auth.agent.proxyConnectionId) {
      return withQuota(
        rpcError(
          rpc.id,
          -32002,
          "Linked self-hosted proxy is inactive or removed.",
          404
        )
      );
    }

    const rawHopHeader = request.headers.get("x-inboxhog-proxy-hop");
    let incomingHop = 0;
    if (rawHopHeader !== null && rawHopHeader.trim() !== "") {
      if (!/^\d+$/.test(rawHopHeader.trim())) {
        return withQuota(rpcError(rpc.id, -32600, "Invalid proxy hop header.", 400));
      }
      incomingHop = Number(rawHopHeader.trim());
      if (!Number.isSafeInteger(incomingHop) || incomingHop < 0) {
        return withQuota(rpcError(rpc.id, -32600, "Invalid proxy hop header.", 400));
      }
    }
    if (incomingHop >= 1) {
      return withQuota(rpcError(rpc.id, -32003, "Proxy relay loop detected.", 508));
    }

    const encryptionKey = process.env.TOKEN_ENCRYPTION_KEY?.trim() ?? "";
    if (!/^[0-9a-f]{64}$/i.test(encryptionKey)) {
      return withQuota(rpcError(rpc.id, -32603, "Proxy encryption key not configured.", 503));
    }

    const proxyRes = await admin
      .from("mcp_proxy_connections")
      .select("id, instance_url, api_key_enc, is_active")
      .eq("id", auth.agent.proxyConnectionId)
      .eq("workspace_id", auth.agent.workspaceId)
      .eq("is_active", true)
      .maybeSingle();

    if (proxyRes.error || !proxyRes.data) {
      return withQuota(
        rpcError(rpc.id, -32002, "Linked self-hosted proxy is inactive or removed.", 404)
      );
    }

    let apiKey: string;
    try {
      apiKey = decryptSecret(proxyRes.data.api_key_enc, encryptionKey);
    } catch {
      return withQuota(rpcError(rpc.id, -32603, "Failed to decrypt self-hosted proxy key.", 500));
    }

    const relay = await relayToSelfHostedInstance({
      instanceUrl: proxyRes.data.instance_url,
      apiKey,
      path: "/api/mcp",
      method: "POST",
      body: JSON.stringify(rpc),
      canonicalOrigin: getCanonicalAppUrl(request.nextUrl.origin),
      proxyHop: incomingHop,
    });

    if (!relay.ok) {
      return withQuota(rpcError(rpc.id, -32003, relay.error, relay.status));
    }

    const proxyId = proxyRes.data.id;
    const workspaceId = auth.agent.workspaceId;
    const touchProxy = async () => {
      const { error: pingErr } = await admin
        .from("mcp_proxy_connections")
        .update({ last_ping_at: new Date().toISOString() })
        .eq("id", proxyId)
        .eq("workspace_id", workspaceId);
      if (pingErr) {
        console.error("[mcp] last_ping_at update failed:", pingErr.message);
      }
    };
    try {
      after(touchProxy);
    } catch {
      void touchProxy();
    }

    if (
      relay.status === 204 ||
      relay.status === 205 ||
      relay.status === 304 ||
      (relay.status === 202 && !relay.body)
    ) {
      return withQuota(
        new NextResponse(null, {
          status: relay.status,
          headers: CORS_HEADERS,
        })
      );
    }

    return withQuota(
      new NextResponse(relay.body, {
        status: relay.status,
        headers: { ...CORS_HEADERS, "Content-Type": "application/json" },
      })
    );
  }

  // Native InboxHog Cloud MCP handling
  if (rpc.method === "initialize") {
    const requestedVersion =
      typeof rpc.params?.protocolVersion === "string"
        ? rpc.params.protocolVersion.trim()
        : "";
    const negotiatedVersion = (SUPPORTED_PROTOCOL_VERSIONS as readonly string[]).includes(
      requestedVersion
    )
      ? requestedVersion
      : "2025-03-26";
    return withQuota(
      rpcResult(rpc.id, {
        protocolVersion: negotiatedVersion,
        capabilities: { tools: {} },
        serverInfo: { name: "inboxhog", version: "0.2.0" },
      })
    );
  }

  if (rpc.method.startsWith("notifications/")) {
    return withQuota(new NextResponse(null, { status: 202, headers: CORS_HEADERS }));
  }

  if (rpc.method === "ping") {
    return withQuota(rpcResult(rpc.id, {}));
  }

  if (rpc.method === "tools/list") {
    return withQuota(rpcResult(rpc.id, { tools: MCP_TOOLS }));
  }

  if (rpc.method === "tools/call") {
    const toolName = String(rpc.params?.name ?? "");
    const rawArgsCandidate = rpc.params?.arguments;
    if (
      rawArgsCandidate !== undefined &&
      (rawArgsCandidate === null ||
        typeof rawArgsCandidate !== "object" ||
        Array.isArray(rawArgsCandidate))
    ) {
      return withQuota(
        rpcError(rpc.id, -32602, "Tool arguments must be a JSON object.")
      );
    }
    const rawArgs = rawArgsCandidate ?? {};

    const requiredToolScopes = Object.hasOwn(TOOL_SCOPES, toolName)
      ? TOOL_SCOPES[toolName]
      : undefined;
    if (!requiredToolScopes) {
      return withQuota(rpcError(rpc.id, -32601, `Unknown MCP tool: ${toolName}`));
    }
    if (!requiredToolScopes.some((scope) => auth.agent.scopes.includes(scope))) {
      const canonical = getCanonicalAppUrl(request.nextUrl.origin);
      const res = rpcError(
        rpc.id,
        -32001,
        `Missing required OAuth scope for ${toolName}: ${requiredToolScopes.join(" or ")}.`,
        403
      );
      res.headers.set(
        "WWW-Authenticate",
        `Bearer resource_metadata="${canonical}/.well-known/oauth-protected-resource", error="insufficient_scope"`
      );
      return withQuota(res);
    }

    const textContent = (data: unknown, isError = false) =>
      rpcResult(rpc.id, {
        content: [{ type: "text", text: JSON.stringify(data, null, 2) }],
        isError,
      });

    try {
      switch (toolName) {
        case "list_playbooks": {
          const parsed = EmptyArgsSchema.safeParse(rawArgs);
          if (!parsed.success) {
            return withQuota(
              rpcError(rpc.id, -32602, "list_playbooks accepts no arguments.")
            );
          }
          const playbooks = await listPlaybooksForWorkspace(
            admin,
            auth.agent.workspaceId
          );
          return withQuota(textContent({ playbooks }));
        }

        case "create_or_update_playbook": {
          const parsed = UpsertPlaybookArgsSchema.safeParse(rawArgs);
          if (!parsed.success) {
            return withQuota(
              rpcError(
                rpc.id,
                -32602,
                parsed.error.issues[0]?.message || "Invalid create_or_update_playbook arguments."
              )
            );
          }
          const res = await createOrUpdatePlaybookForWorkspace(
            admin,
            auth.agent.workspaceId,
            parsed.data
          );
          return withQuota(
            res.ok ? textContent(res.playbook) : textContent({ error: res.error }, true)
          );
        }

        case "presign_media_upload": {
          const parsed = PresignMediaArgsSchema.safeParse(rawArgs);
          if (!parsed.success) {
            return withQuota(
              rpcError(
                rpc.id,
                -32602,
                parsed.error.issues[0]?.message ||
                  "Provide mimeType and positive integer fileSizeBytes."
              )
            );
          }
          const presigned = presignWorkspaceUpload({
            workspaceId: auth.agent.workspaceId,
            mimeType: parsed.data.mimeType,
            fileSizeBytes: parsed.data.fileSizeBytes,
          });
          return withQuota(
            presigned.ok
              ? textContent(presigned)
              : textContent({ error: presigned.error }, true)
          );
        }

        case "schedule_instagram_reel": {
          const parsed = ScheduleReelArgsSchema.safeParse(rawArgs);
          if (!parsed.success) {
            return withQuota(
              rpcError(
                rpc.id,
                -32602,
                parsed.error.issues[0]?.message || "Invalid schedule_instagram_reel arguments."
              )
            );
          }
          const res = await scheduleReelForWorkspace(
            admin,
            auth.agent.workspaceId,
            parsed.data,
            getCanonicalAppUrl(request.nextUrl.origin)
          );
          return withQuota(
            res.ok ? textContent(res.post) : textContent({ error: res.error }, true)
          );
        }

        case "list_inbox_conversations": {
          const parsed = ListInboxArgsSchema.safeParse(rawArgs);
          if (!parsed.success) {
            return withQuota(
              rpcError(
                rpc.id,
                -32602,
                parsed.error.issues[0]?.message || "Invalid list_inbox_conversations arguments."
              )
            );
          }
          const data = await listInboxForWorkspace(
            admin,
            auth.agent.workspaceId,
            {
              status: parsed.data.status ?? "all",
              conversationId: parsed.data.conversationId,
            }
          );
          return withQuota(textContent(data));
        }

        case "approve_or_send_dm": {
          const parsed = ApproveOrReplyArgsSchema.safeParse(rawArgs);
          if (!parsed.success) {
            return withQuota(
              rpcError(
                rpc.id,
                -32602,
                parsed.error.issues[0]?.message || "Invalid approve_or_send_dm arguments."
              )
            );
          }
          const res = await approveOrReplyInInboxForWorkspace(
            admin,
            auth.agent.workspaceId,
            auth.agent.userId,
            parsed.data
          );
          return withQuota(
            res.ok ? textContent(res) : textContent({ error: res.error }, true)
          );
        }

        case "list_leads": {
          const parsed = ListLeadsArgsSchema.safeParse(rawArgs);
          if (!parsed.success) {
            return withQuota(
              rpcError(
                rpc.id,
                -32602,
                parsed.error.issues[0]?.message || "Invalid list_leads arguments."
              )
            );
          }
          const leads = await listLeadsForWorkspace(
            admin,
            auth.agent.workspaceId,
            parsed.data
          );
          return withQuota(textContent({ leads, count: leads.length }));
        }

        case "get_daily_lead_report": {
          const parsed = EmptyArgsSchema.safeParse(rawArgs);
          if (!parsed.success) {
            return withQuota(
              rpcError(rpc.id, -32602, "get_daily_lead_report accepts no arguments.")
            );
          }
          const stats = await getDailyStatsForWorkspace(
            admin,
            auth.agent.workspaceId
          );
          return withQuota(textContent(stats));
        }

        default:
          return withQuota(
            rpcError(rpc.id, -32601, `Unknown MCP tool: ${toolName}`)
          );
      }
    } catch (err) {
      console.error(
        "[mcp] tool error:",
        toolName,
        err instanceof Error ? err.message : "unknown"
      );
      return withQuota(textContent({ error: "Tool execution failed." }, true));
    }
  }

  return withQuota(rpcError(rpc.id, -32601, `Method not found: ${rpc.method}`));
}
