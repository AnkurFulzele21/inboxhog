import { z } from "zod";
import { NextRequest, NextResponse } from "next/server";
import { getActiveWorkspaceContext } from "@/lib/supabase/workspace";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getCanonicalAppUrl } from "@/lib/qstash";
import { isAllowedMutationOrigin, readBoundedJson } from "@/lib/http-security";

const UuidSchema = z.string().uuid();
const PauseSchema = z.object({
  aiPaused: z.boolean(),
});

export async function PATCH(
  request: NextRequest,
  ctx: { params: Promise<{ id: string }> }
) {
  const canonicalOrigin = getCanonicalAppUrl(request.nextUrl.origin);
  if (!isAllowedMutationOrigin(request, canonicalOrigin)) {
    return NextResponse.json(
      { error: "Cross-origin request denied." },
      { status: 403 }
    );
  }

  const { authenticated, context } = await getActiveWorkspaceContext();
  if (!authenticated || !context) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  }

  const { id } = await ctx.params;
  if (!UuidSchema.safeParse(id).success) {
    return NextResponse.json(
      { error: "Invalid conversation ID." },
      { status: 400 }
    );
  }

  const body = await readBoundedJson(request, 2_048);
  if (!body.ok) {
    return NextResponse.json({ error: body.error }, { status: body.status });
  }

  const parsed = PauseSchema.safeParse(body.data);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid pause payload." },
      { status: 400 }
    );
  }

  const supabase = await createSupabaseServerClient();
  const updated = await supabase
    .from("conversations")
    .update({ ai_paused: parsed.data.aiPaused })
    .eq("id", id)
    .eq("workspace_id", context.workspaceId)
    .select("id, ai_paused")
    .maybeSingle();

  if (updated.error || !updated.data) {
    return NextResponse.json(
      { error: "Conversation not found." },
      { status: 404 }
    );
  }

  await supabase.from("audit_logs").insert({
    workspace_id: context.workspaceId,
    actor_user_id: context.userId,
    action: "conversation.ai_pause_toggled",
    resource_type: "conversation",
    resource_id: id,
    metadata: { ai_paused: parsed.data.aiPaused },
  });

  return NextResponse.json({
    id: updated.data.id,
    aiPaused: updated.data.ai_paused,
  });
}
