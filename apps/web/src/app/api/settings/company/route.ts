import { z } from "zod";
import { NextRequest, NextResponse } from "next/server";
import { getActiveWorkspaceContext } from "@/lib/supabase/workspace";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { getCanonicalAppUrl } from "@/lib/qstash";
import { isAllowedMutationOrigin, readBoundedJson } from "@/lib/http-security";

const NO_STORE = { "Cache-Control": "no-store" };

function isValidIanaTimezone(tz: string): boolean {
  try {
    Intl.DateTimeFormat("en-US", { timeZone: tz });
    return true;
  } catch {
    return false;
  }
}

const CompanyPatchSchema = z.object({
  name: z.string().trim().min(1).max(100).optional(),
  timezone: z
    .string()
    .trim()
    .min(1)
    .max(64)
    .refine(isValidIanaTimezone, "Enter a valid IANA timezone.")
    .optional(),
  language: z.enum(["en", "es", "fr", "de", "pt", "hi"]).optional(),
  disableUrlShortener: z.boolean().optional(),
  notificationPrefs: z
    .object({
      desktopNewMessage: z.boolean().optional(),
      desktopAssigned: z.boolean().optional(),
      emailDigest: z.boolean().optional(),
      failedReelAlerts: z.boolean().optional(),
    })
    .optional(),
  notificationEmail: z.string().trim().email().max(180).optional().or(z.literal("")),
  notificationPhone: z
    .string()
    .trim()
    .regex(/^[+0-9\s\-()]{0,24}$/, "Enter a valid phone number.")
    .optional(),
  invoiceDetails: z
    .object({
      companyName: z.string().trim().max(120).optional(),
      taxId: z.string().trim().max(64).optional(),
      address: z.string().trim().max(240).optional(),
    })
    .optional(),
  onboardingCompleted: z.boolean().optional(),
});

function isMissingColumn(err: { code?: string; message?: string } | null | undefined): boolean {
  if (!err) return false;
  if (err.code === "42703" || err.code === "PGRST204") return true;
  const lower = (err.message ?? "").toLowerCase();
  return lower.includes("does not exist") && lower.includes("column");
}

export async function PATCH(request: NextRequest) {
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
  if (context.role !== "owner" && context.role !== "admin") {
    return NextResponse.json(
      { error: "Only workspace owners and admins can update company settings." },
      { status: 403, headers: NO_STORE }
    );
  }

  const body = await readBoundedJson(request, 8_192);
  if (!body.ok) {
    return NextResponse.json({ error: body.error }, { status: body.status, headers: NO_STORE });
  }
  const parsed = CompanyPatchSchema.safeParse(body.data);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid company settings payload." },
      { status: 400, headers: NO_STORE }
    );
  }

  const payload: Record<string, unknown> = {};
  if (parsed.data.name !== undefined) payload.name = parsed.data.name;
  if (parsed.data.timezone !== undefined) payload.timezone = parsed.data.timezone;
  if (parsed.data.language !== undefined) payload.language = parsed.data.language;
  if (parsed.data.disableUrlShortener !== undefined) {
    payload.disable_url_shortener = parsed.data.disableUrlShortener;
  }
  if (parsed.data.notificationPrefs !== undefined) {
    payload.notification_prefs = parsed.data.notificationPrefs;
  }
  if (parsed.data.notificationEmail !== undefined) {
    payload.notification_email = parsed.data.notificationEmail || null;
  }
  if (parsed.data.notificationPhone !== undefined) {
    payload.notification_phone = parsed.data.notificationPhone || null;
  }
  if (parsed.data.invoiceDetails !== undefined) {
    payload.invoice_details = parsed.data.invoiceDetails;
  }
  if (parsed.data.onboardingCompleted !== undefined) {
    payload.onboarding_completed = parsed.data.onboardingCompleted;
  }

  if (Object.keys(payload).length === 0) {
    return NextResponse.json(
      { error: "No settings provided." },
      { status: 400, headers: NO_STORE }
    );
  }

  const admin = createSupabaseAdminClient();

  if (
    parsed.data.notificationPrefs !== undefined ||
    parsed.data.invoiceDetails !== undefined
  ) {
    const existingRes = await admin
      .from("workspaces")
      .select("notification_prefs, invoice_details")
      .eq("id", context.workspaceId)
      .maybeSingle();

    if (existingRes.error) {
      if (isMissingColumn(existingRes.error)) {
        return NextResponse.json(
          {
            error:
              "Workspace settings are temporarily unavailable. Please try again shortly.",
            migrationRequired: true,
          },
          { status: 409, headers: NO_STORE }
        );
      }
      return NextResponse.json(
        { error: "Failed to load existing workspace settings." },
        { status: 500, headers: NO_STORE }
      );
    }

    if (parsed.data.notificationPrefs !== undefined) {
      const prevPrefs =
        existingRes.data?.notification_prefs &&
        typeof existingRes.data.notification_prefs === "object" &&
        !Array.isArray(existingRes.data.notification_prefs)
          ? (existingRes.data.notification_prefs as Record<string, unknown>)
          : {};
      payload.notification_prefs = {
        ...prevPrefs,
        ...parsed.data.notificationPrefs,
      };
    }
    if (parsed.data.invoiceDetails !== undefined) {
      const prevInvoice =
        existingRes.data?.invoice_details &&
        typeof existingRes.data.invoice_details === "object" &&
        !Array.isArray(existingRes.data.invoice_details)
          ? (existingRes.data.invoice_details as Record<string, unknown>)
          : {};
      payload.invoice_details = {
        ...prevInvoice,
        ...parsed.data.invoiceDetails,
      };
    }
  }

  const updated = await admin
    .from("workspaces")
    .update(payload)
    .eq("id", context.workspaceId)
    .select("id")
    .maybeSingle();

  if (updated.error) {
    if (isMissingColumn(updated.error)) {
      return NextResponse.json(
        {
          error:
            "Workspace settings are temporarily unavailable. Please try again shortly.",
          migrationRequired: true,
        },
        { status: 409, headers: NO_STORE }
      );
    }
    return NextResponse.json(
      { error: "Failed to save company settings." },
      { status: 500, headers: NO_STORE }
    );
  }

  if (!updated.data) {
    return NextResponse.json(
      { error: "Workspace not found." },
      { status: 404, headers: NO_STORE }
    );
  }

  const res = NextResponse.json({ saved: true }, { status: 200, headers: NO_STORE });
  if (parsed.data.onboardingCompleted === true) {
    res.cookies.set("ih_onboarded_ws", context.workspaceId, {
      httpOnly: true,
      sameSite: "lax",
      secure: canonicalOrigin.startsWith("https://"),
      path: "/",
      maxAge: 60 * 60 * 24 * 365,
    });
  }
  return res;
}
