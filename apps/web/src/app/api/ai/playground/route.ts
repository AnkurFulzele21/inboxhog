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

const STOP_WORDS = new Set([
  "about",
  "after",
  "also",
  "anything",
  "been",
  "before",
  "being",
  "could",
  "does",
  "from",
  "have",
  "here",
  "into",
  "just",
  "like",
  "make",
  "more",
  "much",
  "need",
  "offer",
  "only",
  "other",
  "over",
  "please",
  "question",
  "really",
  "should",
  "some",
  "still",
  "tell",
  "than",
  "that",
  "their",
  "them",
  "then",
  "there",
  "these",
  "they",
  "this",
  "very",
  "want",
  "what",
  "when",
  "where",
  "which",
  "while",
  "will",
  "with",
  "would",
  "your",
]);

const UNCERTAIN_DEFLECTION_REPLY =
  "Good question — let me double-check that with the team and get back to you shortly so I don't give you the wrong answer.";

const DEFINITIVE_NO_PATTERN =
  /\b(?:no\b|don'?t\s+(?:offer|have|provide|support|do)|do\s+not\s+(?:offer|have|provide|support|do)|not\s+(?:available|offered|eligible|supported)|never\s+offer|unfortunately\s+we\s+(?:don'?t|do\s+not|can'?t))/i;

function tokenizeForSourceMatch(text: string): string[] {
  return text
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((token) => token.length >= 4 && !STOP_WORDS.has(token));
}

function matchRelevantKnowledgeSource<
  T extends { title: string; content: string },
>(question: string, sources: ReadonlyArray<T>): T | null {
  const qTokens = Array.from(new Set(tokenizeForSourceMatch(question)));
  const qPhrase = question.trim().toLowerCase().replace(/\s+/g, " ");
  if (qTokens.length === 0 && qPhrase.length < 12) {
    return null;
  }

  let bestSource: T | null = null;
  let bestScore = 0;

  for (const src of sources) {
    const titleTokens = new Set(tokenizeForSourceMatch(src.title));
    const contentTokens = new Set(tokenizeForSourceMatch(src.content));
    const contentLower = src.content.toLowerCase();

    let titleHits = 0;
    let contentHits = 0;
    for (const token of qTokens) {
      if (titleTokens.has(token)) titleHits += 1;
      if (contentTokens.has(token)) contentHits += 1;
    }

    const phraseHit = qPhrase.length >= 12 && contentLower.includes(qPhrase);
    const score = titleHits * 3 + contentHits + (phraseHit ? 4 : 0);
    const isRelevant = titleHits >= 1 || contentHits >= 2 || phraseHit;

    if (isRelevant && score > bestScore) {
      bestScore = score;
      bestSource = src;
    }
  }

  return bestSource;
}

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

  const matchedSource = matchRelevantKnowledgeSource(parsed.data.question, sources);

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
    if (matchedSource?.content?.trim()) {
      return NextResponse.json(
        {
          reply: `${matchedSource.content.slice(0, 220)}${matchedSource.content.length > 220 ? "…" : ""}`,
          intent: "warm",
          citedSource: matchedSource.title,
          shouldPauseForHuman: false,
          heldForReview: false,
          provider: "preview",
          liveModel: false,
          fallbackReason: "no_key",
        },
        { status: 200, headers: NO_STORE }
      );
    }
    const fallbackReply =
      sources.length === 0
        ? "Add a Knowledge source (FAQ or brand text) so InboxHog AI has verified facts to answer from. Without sources, replies are held for human review."
        : UNCERTAIN_DEFLECTION_REPLY;
    return NextResponse.json(
      {
        reply: fallbackReply,
        intent: "warm",
        citedSource: null,
        shouldPauseForHuman: true,
        heldForReview: true,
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

    if (matchedSource?.content?.trim()) {
      return NextResponse.json(
        {
          reply: `${matchedSource.content.slice(0, 220)}${matchedSource.content.length > 220 ? "…" : ""}`,
          intent: "warm",
          citedSource: matchedSource.title,
          shouldPauseForHuman: false,
          heldForReview: false,
          provider: "preview",
          liveModel: false,
          fallbackReason: "quota_exceeded",
        },
        { status: 200, headers: NO_STORE }
      );
    }

    return NextResponse.json(
      {
        reply:
          sources.length === 0
            ? "Monthly AI quota reached. Upgrade your plan or add a BYO AI key in Settings to keep running live AI tests."
            : UNCERTAIN_DEFLECTION_REPLY,
        intent: "warm",
        citedSource: null,
        shouldPauseForHuman: true,
        heldForReview: true,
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
    const modelDeflectedUnsupportedNo =
      !matchedSource && DEFINITIVE_NO_PATTERN.test(aiRes.output.replyText);
    const shouldPauseForHuman =
      modelDeflectedUnsupportedNo || aiRes.output.shouldPauseForHuman;
    const reply = modelDeflectedUnsupportedNo
      ? UNCERTAIN_DEFLECTION_REPLY
      : aiRes.output.replyText;

    return NextResponse.json(
      {
        reply,
        intent: aiRes.output.intent,
        citedSource: modelDeflectedUnsupportedNo
          ? null
          : matchedSource?.title ?? null,
        shouldPauseForHuman,
        heldForReview: shouldPauseForHuman,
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

  if (matchedSource?.content?.trim()) {
    return NextResponse.json(
      {
        reply: `${matchedSource.content.slice(0, 220)}${matchedSource.content.length > 220 ? "…" : ""}`,
        intent: "warm",
        citedSource: matchedSource.title,
        shouldPauseForHuman: false,
        heldForReview: false,
        provider: "preview",
        liveModel: false,
        fallbackReason,
      },
      { status: 200, headers: NO_STORE }
    );
  }

  return NextResponse.json(
    {
      reply:
        sources.length === 0
          ? "Add a Knowledge source (FAQ or brand text) so InboxHog AI has verified facts to answer from. Without sources, replies are held for human review."
          : UNCERTAIN_DEFLECTION_REPLY,
      intent: "warm",
      citedSource: null,
      shouldPauseForHuman: true,
      heldForReview: true,
      provider: "preview",
      liveModel: false,
      fallbackReason,
    },
    { status: 200, headers: NO_STORE }
  );
}
