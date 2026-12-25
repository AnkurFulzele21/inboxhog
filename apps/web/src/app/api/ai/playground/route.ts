import { z } from "zod";
import { NextRequest, NextResponse } from "next/server";
import { ApprovedLinkSchema, SlidingWindowRateLimiter } from "@inboxhog/shared";
import { getActiveWorkspaceContext } from "@/lib/supabase/workspace";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { runAiCloser } from "@/lib/ai-closer";
import { recordAiSpend, reserveAiCallQuota } from "@/lib/usage-quotas";
import { getCanonicalAppUrl } from "@/lib/qstash";
import { isAllowedMutationOrigin, readBoundedJson } from "@/lib/http-security";

const NO_STORE = { "Cache-Control": "no-store" };

const playgroundLimiter = new SlidingWindowRateLimiter({
  windowMs: 60_000,
  maxRequests: 20,
  maxTrackedKeys: 2_000,
});

const PlaygroundSchema = z.object({
  question: z.string().trim().min(1).max(600),
});

export async function POST(request: NextRequest) {
  const canonicalOrigin = getCanonicalAppUrl(request.nextUrl.origin);
  if (!isAllowedMutationOrigin(request, canonicalOrigin)) {
    return NextResponse.json(
      { error: "Cross-origin request denied." },
      { status: 403, headers: NO_STORE }
    );
  }

  const { authenticated, context } = await getActiveWorkspaceContext();
  if (!authenticated || !context) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 401, headers: NO_STORE });
  }

  const rl = playgroundLimiter.check(`ai-playground:${context.workspaceId}`);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: "Too many test prompts. Please wait a minute." },
      { status: 429, headers: { ...NO_STORE, "Retry-After": String(rl.retryAfterSec) } }
    );
  }

  const body = await readBoundedJson(request, 4_096);
  if (!body.ok) {
    return NextResponse.json({ error: body.error }, { status: body.status, headers: NO_STORE });
  }
  const parsed = PlaygroundSchema.safeParse(body.data);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Enter a test question between 1 and 600 characters." },
      { status: 400, headers: NO_STORE }
    );
  }

  const supabase = await createSupabaseServerClient();
  const [srcRes, pbRes] = await Promise.all([
    supabase
      .from("ai_knowledge_sources")
      .select("title, content, source_url, is_active")
      .eq("workspace_id", context.workspaceId)
      .eq("is_active", true)
      .limit(10),
    supabase
      .from("playbooks")
      .select("name, ai_closer_goal, approved_links")
      .eq("workspace_id", context.workspaceId)
      .eq("is_active", true)
      .order("created_at", { ascending: false })
      .limit(5),
  ]);

  const sources = !srcRes.error && Array.isArray(srcRes.data) ? srcRes.data : [];
  const playbooks = !pbRes.error && Array.isArray(pbRes.data) ? pbRes.data : [];

  const qLower = parsed.data.question.toLowerCase();
  const matchedSource =
    sources.find(
      (s) =>
        s.title.toLowerCase().split(/\s+/).some((w: string) => w.length > 3 && qLower.includes(w)) ||
        s.content.toLowerCase().includes(qLower.slice(0, 12))
    ) ?? sources[0] ?? null;

  const knowledgeSummary = sources
    .filter((s) => typeof s.content === "string" && s.content.trim().length > 0)
    .map((s) => `[${s.title}]: ${s.content.slice(0, 260)}`)
    .join("\n")
    .slice(0, 1200);

  const rawApproved = Array.isArray(playbooks[0]?.approved_links)
    ? playbooks[0].approved_links
    : [];
  const approvedParsed = z.array(ApprovedLinkSchema).safeParse(rawApproved);
  const approvedLinks = approvedParsed.success ? approvedParsed.data : [];

  // Optional BYO key & disclosure toggle lookup scoped strictly to this workspace.
  let byoProvider: string | null = null;
  let byoKeyEnc: string | null = null;
  let discloseAiAssistant = false;
  const admin = createSupabaseAdminClient();
  try {
    const [wsRes, skillsRes] = await Promise.all([
      admin
        .from("workspaces")
        .select("byo_llm_provider, byo_llm_key_enc")
        .eq("id", context.workspaceId)
        .maybeSingle(),
      admin
        .from("ai_skills_config")
        .select("disclose_ai_assistant")
        .eq("workspace_id", context.workspaceId)
        .maybeSingle(),
    ]);
    if (wsRes.error) {
      return NextResponse.json(
        { error: "Could not verify workspace AI settings. Please retry." },
        { status: 503, headers: NO_STORE }
      );
    }
    byoProvider = wsRes.data?.byo_llm_provider ?? null;
    byoKeyEnc = wsRes.data?.byo_llm_key_enc ?? null;
    if (!skillsRes.error && skillsRes.data?.disclose_ai_assistant === true) {
      discloseAiAssistant = true;
    }
  } catch {
    return NextResponse.json(
      { error: "Could not verify workspace AI settings. Please retry." },
      { status: 503, headers: NO_STORE }
    );
  }

  const isByoAi = Boolean(byoKeyEnc);
  const hasPlatformKey = Boolean(
    process.env.OPENAI_API_KEY?.trim() ||
      process.env.ANTHROPIC_API_KEY?.trim() ||
      process.env.GEMINI_API_KEY?.trim()
  );

  // Do not burn monthly or global AI quota when no LLM provider key exists.
  if (!isByoAi && !hasPlatformKey) {
    const fallbackReply = matchedSource?.content?.trim()
      ? `${matchedSource.content.slice(0, 220)}${matchedSource.content.length > 220 ? "…" : ""}`
      : playbooks[0]?.ai_closer_goal
        ? `Based on your "${playbooks[0].name}" Playbook goal: ${playbooks[0].ai_closer_goal.slice(0, 220)}`
        : "Add a Knowledge source (FAQ or brand text) and configure an AI provider key in Settings to run live AI replies here.";
    return NextResponse.json(
      {
        reply: fallbackReply,
        intent: "warm",
        citedSource: matchedSource?.title ?? playbooks[0]?.name ?? "Preview mode",
        provider: "preview",
        liveModel: false,
        fallbackReason: "no_key",
      },
      { status: 200, headers: NO_STORE }
    );
  }

  const aiQuota = await reserveAiCallQuota(admin, {
    workspaceId: context.workspaceId,
    isByo: isByoAi,
  });

  if (!aiQuota.allowed) {
    if (aiQuota.reason === "plan_upgrade_required") {
      return NextResponse.json(
        {
          error: "plan_upgrade_required",
          error_description:
            "AI Closer requires an active InboxHog Pro or Agency plan.",
          required_plan: "pro",
          current_plan: aiQuota.plan,
          upgrade_url: "/subscribe?plan=pro",
        },
        { status: 402, headers: NO_STORE }
      );
    }

    const fallbackReply = matchedSource?.content?.trim()
      ? `${matchedSource.content.slice(0, 220)}${matchedSource.content.length > 220 ? "…" : ""}`
      : "Monthly AI quota reached. Upgrade your plan or add a BYO AI key in Settings to keep running live AI tests.";

    return NextResponse.json(
      {
        reply: fallbackReply,
        intent: "warm",
        citedSource: matchedSource?.title ?? playbooks[0]?.name ?? "Quota reached",
        provider: "preview",
        liveModel: false,
        fallbackReason: "quota_exceeded",
      },
      { status: 200, headers: NO_STORE }
    );
  }

  const aiRes = await runAiCloser({
    aiCloserGoal:
      playbooks[0]?.ai_closer_goal ??
      "Helpfully answer questions about the workspace offer.",
    knowledgeBaseText: knowledgeSummary || undefined,
    approvedLinks,
    history: [],
    latestInboundText: parsed.data.question,
    safetyMode: "draft_approve",
    aiPaused: false,
    lastInboundAt: new Date().toISOString(),
    discloseAiAssistant,
    byoProvider,
    byoKeyEnc,
  });

  if (aiRes.ok) {
    await recordAiSpend(admin, {
      workspaceId: context.workspaceId,
      provider: aiRes.provider,
      inputTokens: aiRes.usage.inputTokens,
      outputTokens: aiRes.usage.outputTokens,
      isByo: isByoAi,
    });
    return NextResponse.json(
      {
        reply: aiRes.output.replyText,
        intent: aiRes.output.intent,
        citedSource: matchedSource?.title ?? playbooks[0]?.name ?? "Workspace Playbook",
        provider: aiRes.provider,
        liveModel: true,
      },
      { status: 200, headers: NO_STORE }
    );
  }

  // Grounded deterministic preview fallback when no LLM provider key is configured
  const fallbackReason = aiRes.reason.includes("byo_key")
    ? "byo_key_error"
    : aiRes.reason === "no_ai_provider_configured"
      ? "no_key"
      : "provider_error";

  const fallbackReply = matchedSource?.content?.trim()
    ? `${matchedSource.content.slice(0, 220)}${matchedSource.content.length > 220 ? "…" : ""}`
    : playbooks[0]?.ai_closer_goal
      ? `Based on your "${playbooks[0].name}" Playbook goal: ${playbooks[0].ai_closer_goal.slice(0, 220)}`
      : "Add a Knowledge source (FAQ or brand text) and configure an AI provider key in Settings to run live AI replies here.";

  return NextResponse.json(
    {
      reply: fallbackReply,
      intent: "warm",
      citedSource: matchedSource?.title ?? playbooks[0]?.name ?? "Preview mode",
      provider: "preview",
      liveModel: false,
      fallbackReason,
    },
    { status: 200, headers: NO_STORE }
  );
}
