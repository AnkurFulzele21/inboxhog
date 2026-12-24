import { z } from "zod";
import { NextRequest, NextResponse } from "next/server";
import { getActiveWorkspaceContext } from "@/lib/supabase/workspace";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getCanonicalAppUrl } from "@/lib/qstash";
import { isAllowedMutationOrigin, readBoundedJson } from "@/lib/http-security";

const NO_STORE = { "Cache-Control": "no-store" };

const MetaPatchSchema = z.object({
  isFavorite: z.boolean().optional(),
  isCompleted: z.boolean().optional(),
  reminderAt: z
    .string()
    .datetime({ offset: true })
    .nullable()
    .optional(),
  reminderNote: z.string().trim().max(240).nullable().optional(),
});

function isMissingColumn(
  err: { code?: string; message?: string } | null | undefined
): boolean {
  if (!err) return false;
  if (err.code === "42703" || err.code === "PGRST204") return true;
  const lower = (err.message ?? "").toLowerCase();
  return lower.includes("does not exist") && lower.includes("column");
}

export async function PATCH(
  request: NextRequest,
  ctx: { params: Promise<{ id: string }> }
) {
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

  const { id } = await ctx.params;
  if (!z.string().uuid().safeParse(id).success) {
    return NextResponse.json({ error: "Invalid conversation id." }, { status: 400, headers: NO_STORE });
  }

  const body = await readBoundedJson(request, 4_096);
  if (!body.ok) {
    return NextResponse.json({ error: body.error }, { status: body.status, headers: NO_STORE });
  }
  const parsed = MetaPatchSchema.safeParse(body.data);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid conversation metadata update." },
      { status: 400, headers: NO_STORE }
    );
  }

  const payload: Record<string, unknown> = {};
  if (parsed.data.isFavorite !== undefined) payload.is_favorite = parsed.data.isFavorite;
  if (parsed.data.isCompleted !== undefined) payload.is_completed = parsed.data.isCompleted;
  if (parsed.data.reminderAt !== undefined) payload.reminder_at = parsed.data.reminderAt;
  if (parsed.data.reminderNote !== undefined) {
    payload.reminder_note = parsed.data.reminderNote || null;
  }

  if (Object.keys(payload).length === 0) {
    return NextResponse.json(
      { error: "No metadata fields provided." },
      { status: 400, headers: NO_STORE }
    );
  }

  const supabase = await createSupabaseServerClient();
  const updated = await supabase
    .from("conversations")
    .update(payload)
    .eq("id", id)
    .eq("workspace_id", context.workspaceId)
    .select("id, is_favorite, is_completed, reminder_at, reminder_note")
    .maybeSingle();

  if (updated.error) {
    if (isMissingColumn(updated.error)) {
      return NextResponse.json(
        {
          error:
            "Apply supabase/migrations/0005_company_saas_os.sql in Supabase SQL Editor to use favorites, completed status, and reminders.",
          migrationRequired: true,
        },
        { status: 409, headers: NO_STORE }
      );
    }
    return NextResponse.json(
      { error: "Failed to update conversation metadata." },
      { status: 500, headers: NO_STORE }
    );
  }

  if (!updated.data) {
    return NextResponse.json(
      { error: "Conversation not found." },
      { status: 404, headers: NO_STORE }
    );
  }

  return NextResponse.json({ conversation: updated.data }, { status: 200, headers: NO_STORE });
}
